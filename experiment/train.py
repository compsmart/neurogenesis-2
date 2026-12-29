"""Fit a small spiking readout to noisy evidence, export for JS inference."""
import argparse
import json
import time
from pathlib import Path
import torch
import torch.nn.functional as F

def sample(n, count, reliability, generator, device):
    # 0 = negative, 1 = positive, 2 = unstructured
    y = torch.randint(3, (n,), device=device, generator=generator)
    p = torch.tensor([1.0 - reliability, reliability, .5], device=device)[y]
    total = (torch.randint(1, 25, (n,), device=device, generator=generator)
             if count is None else torch.full_like(y, count))
    j = torch.arange(24, device=device)
    votes = torch.rand((n, 24), device=device, generator=generator) < p[:, None]
    yes = (votes & (j < total[:, None])).sum(1).float()
    return yes, total - yes, y

def features(a, b):
    return torch.stack([a / (a+b), b / (a+b), a / (a+2), b / (b+2)], dim=1)

class Readout(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.input = torch.nn.Linear(4, 16)
        self.output = torch.nn.Linear(16, 3)
        with torch.no_grad():
            self.input.bias.add_(.42)

    def forward(self, x):
        drive = self.input(x)
        voltage = spikes = 0
        for _ in range(8):
            voltage = .75 * voltage + drive
            fired = (voltage >= 1).float()
            soft = torch.sigmoid((voltage - 1) * 6)
            spikes = spikes + fired + (soft - soft.detach())
            voltage = voltage - fired
        return self.output(spikes / 8)

    def logits(self, a, b):
        # Enforce symmetry under exchanging evidence for and against.
        x = torch.cat([features(a, b), features(b, a)])
        left, right = self(x).chunk(2)
        return (left + right[:, [1, 0, 2]]) * .5

def synchronise(device):
    if device == 'cuda':
        torch.cuda.synchronize()

def run(seed, steps, device):
    torch.manual_seed(seed)
    generator = torch.Generator(device=device).manual_seed(seed+1000)
    net = Readout().to(device)
    optimizer = torch.optim.Adam(net.parameters(), lr=.018)
    losses = []
    synchronise(device)
    start = time.perf_counter()
    for i in range(steps):
        a, b, y = sample(2048, None, .97, generator, device)
        loss = F.cross_entropy(net.logits(a, b), y)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        optimizer.step()
        if i == 0 or (i+1) % 200 == 0:
            losses.append([i+1, round(loss.item(), 6)])
    synchronise(device)
    seconds = time.perf_counter() - start
    scores = []
    with torch.no_grad():
        for regime in [.97, .90]:
            for n in [3, 6, 12, 24]:
                rng = torch.Generator(device=device).manual_seed(97100 + n + int(regime*100))
                a,b,y = sample(12288, n, regime, rng, device)
                p = net.logits(a,b).softmax(1)
                learned = torch.where(p[:,:2].amax(1) >= .85, p[:,:2].argmax(1), 2)
                fixed = torch.where(((a+b) >= 6) & ((torch.maximum(a,b)+1)/(a+b+2) >= .8), (a>b).long(), 2)
                def confusion(pred):
                    return torch.bincount(y*3+pred,minlength=9).reshape(3,3).tolist()
                scores.append(dict(reliability=regime,n=n,learned=confusion(learned),fixed=confusion(fixed)))
    weights = {k: v.detach().cpu().tolist() for k,v in net.state_dict().items()}
    return dict(seed=seed, seconds=round(seconds,3), loss=losses, results=scores), weights

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--device', choices=['cpu','cuda'],default='cuda')
    p.add_argument('--steps',type=int,default=1200)
    p.add_argument('--out',type=Path,default=Path('out'))
    p.add_argument('--dev',action='store_true')
    args=p.parse_args()
    if args.steps < 1:
        raise ValueError('steps must be positive')
    torch.set_num_threads(2)
    args.out.mkdir(parents=True,exist_ok=True)
    info=dict(torch=torch.__version__, device=args.device, steps=args.steps, batch=2048,
              hardware=torch.cuda.get_device_name() if args.device=='cuda' else 'CPU',
              cuda=torch.version.cuda, runs=[])
    print('Trainer',info,flush=True)
    for seed in ([31] if args.dev else [31,71,151]):
        stats, weights=run(seed,args.steps,args.device)
        print(seed,stats['seconds'],stats['loss'][-1],flush=True)
        info['runs'].append(stats)
        if seed==31:
            (args.out/'readout.json').write_text(json.dumps(weights,separators=(',',':'))+'\n')
    (args.out/'training.json').write_text(json.dumps(info,indent=2)+'\n')

if __name__=='__main__':
    main()
