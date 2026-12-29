"""Sparse, pulse-driven associative population. CPU and CUDA execute the same equations."""
from math import exp
import torch

BANKS = 16
MASK = 0xffffffff


def mix(x):
    # Integer arithmetic also used by the portable JS implementation.
    x = (x ^ (x >> 16)) * 0x7feb352d & MASK
    x = (x ^ (x >> 15)) * 0x846ca68b & MASK
    return x ^ (x >> 16)


class Cortex:
    """Each cell can sprout one fast output and store one consolidated output.

    State is addressed solely by presynaptic cues. No key or expected answer
    is stored for collision detection. An unrelated cue can overwrite an axon.
    """
    def __init__(self, cells, device='cpu', seed=73):
        if cells < BANKS or cells % BANKS:
            raise ValueError('Use a multiple of 16')
        self.cells, self.device, self.seed = cells, device, seed
        self.width = cells // BANKS
        self.banks = torch.arange(BANKS, device=device)
        self.salt = ((self.banks + 1) * 0x9e3779b1 + seed) & MASK
        self.target = torch.full((cells,), -1, dtype=torch.int32, device=device)
        self.slow = torch.full_like(self.target, -1)
        self.weight = torch.zeros(cells, device=device)
        self.adapt = torch.zeros_like(self.weight)
        self.seen = torch.zeros(cells, dtype=torch.bool, device=device)
        self.last = torch.zeros_like(self.target)
        self.clock = 0
        self.counters = torch.zeros(3, dtype=torch.long, device=device)
        self.silent = False

    def vector(self, values):
        return torch.as_tensor(values, device=self.device, dtype=torch.long).reshape(-1)

    def addresses(self, cues):
        codes = self.vector(cues)
        return mix((codes[:, None] & MASK) ^ self.salt) % self.width + self.banks*self.width

    def pulses(self, cells):
        # Two sensory volleys in one trial, with rest to baseline between trials.
        # Early spikes recruit the following cell of the active assembly.
        drive = .55 + (cells % 11).float() * .012
        threshold = .98 + self.adapt[cells]
        first = drive + .46 * (self.banks % 4 == 0)
        early = first >= threshold
        voltage = .68 * first * (~early) + drive + .15 * early.roll(1, dims=1)
        late = (~early) & (voltage >= threshold)
        return early, late

    @torch.no_grad()
    def present(self, cues, outcomes, reward=1., delay=1, replay=False, correction=False):
        """A positive pulse follows an observed consequence or rewarded action.
        Reversed timing and negative reward depress the selected contact.
        A batch is one synchronous volley. Last input wins a within-batch collision.
        """
        cue, out = self.vector(cues), self.vector(outcomes)
        if not len(cue) or self.silent:
            return
        if len(cue) != len(out):
            raise ValueError('One outcome per cue')
        if self.clock+len(cue) >= 2**31:
            self.last.zero_()
            self.clock=0
        rows = self.addresses(cue)
        first, second = self.pulses(rows)
        fire = first | second
        order = torch.arange(self.clock+1, self.clock+1+len(cue),device=self.device,dtype=torch.int32)
        self.clock += len(cue)
        stamp = order[:,None].expand_as(rows)
        self.last.scatter_reduce_(0,rows.flatten(),torch.where(fire,stamp,0).flatten(),reduce='amax')
        win = fire & (self.last[rows] == stamp)
        trials, columns = torch.where(win)
        idx = rows[trials,columns]
        old, w = self.target[idx], self.weight[idx]
        target = out[trials].int()
        r = torch.as_tensor(reward,device=self.device,dtype=torch.float32).flatten()
        if len(r)!=1 and len(r)!=len(cue):
            raise ValueError('Bad reward shape')
        # The two pre-spike times have different eligibility when the post
        # neuron fires. The signed modulator is common to that trial.
        trace = exp(-abs(delay)/4.) * (1. - .2*first[trials,columns].float())
        delta = (r if len(r)==1 else r[trials]) * trace * (1 if delay>0 else -1 if delay<0 else 0)
        match = old == target
        grow = (~match) & (delta >= .35)
        new_w = torch.where(grow,delta,torch.where(match,w+delta,w)).clamp(0,1)
        dest = torch.where(grow,target,old)
        dest = torch.where(new_w<.15,-1,dest)
        self.weight[idx] = new_w
        self.target[idx] = dest
        self.adapt[idx] = self.adapt[idx]*.60 + .038
        self.seen[idx] = True
        # A contradictory motor teaching pulse locally suppresses its
        # superseded slow contact when the same fast contact is still active.
        if correction:
            self.slow[idx]=torch.where(grow,-1,self.slow[idx])
        if replay:
            stable = (new_w >= .85) & (dest >= 0) & (delta>0)
            self.slow[idx] = torch.where(stable,dest,self.slow[idx])
        self.counters += torch.stack((fire.sum(),grow.sum(),((old>=0)&(old!=dest)).sum()))

    @torch.no_grad()
    def predict(self, cues, fast=True, slow=True):
        """Return the winning motor label and the number of supporting spikes."""
        cells=self.addresses(cues)
        first,second=self.pulses(cells)
        mask=first|second
        if self.silent:
            mask.zero_()
        def pool(motors,allowed):
            votes=torch.where(allowed,motors,-1)
            support=((votes[:,:,None]==votes[:,None,:]) & (votes[:,:,None]>=0)).sum(2)
            n,k=support.max(1)
            return votes.gather(1,k[:,None]).squeeze(1).long(),n
        n=torch.zeros(len(cells),dtype=torch.long,device=self.device)
        labels=n-1
        if fast:
            labels,n=pool(self.target[cells],mask&(self.weight[cells]>=.35))
        if slow:
            other,m=pool(self.slow[cells],mask)
            # A coherent fast response wins ties, allowing immediate corrections.
            labels=torch.where(m>n,other,labels)
            n=torch.maximum(n,m)
        return torch.where(n>=3,labels,-1),n

    def read(self, cues, **kw):
        return self.predict(cues,**kw)[0].tolist()

    def sleep(self, cues):
        # Rehearse the actual prediction, never the teacher label. Live replay
        # can consolidate a mistake. Reject low consensus.
        c=self.vector(cues)
        y,n=self.predict(c)
        valid=(y>=0)&(n>=8)
        self.present(c[valid],y[valid],replay=True)
        return int(valid.sum())

    def stats(self):
        n,g,p=self.counters.tolist()
        return dict(cells=self.cells,active=int(torch.count_nonzero(self.seen)),
                    spikes=n,sprouted=g,pruned=p,fast=int(torch.count_nonzero(self.target>=0)),
                    consolidated=int(torch.count_nonzero(self.slow>=0)))

    def snapshot(self):
        """All nonempty/sensitised cells. Only use for small checkpoints."""
        i=torch.where(self.seen)[0]
        cols=[u[i].tolist() for u in (self.target,self.weight,self.adapt,self.slow)]
        return dict(version=1,cells=self.cells,seed=self.seed,
                    rows=[list(x) for x in zip(i.tolist(),*cols)])

    def restore(self, data):
        if (data['version'],data['cells'],data['seed'])!=(1,self.cells,self.seed):
            raise ValueError('Incompatible checkpoint')
        if not data['rows']:
            return
        i,a,w,h,s=zip(*data['rows'])
        ix=self.vector(i)
        self.seen[ix]=True
        for dest,src in zip((self.target,self.weight,self.adapt,self.slow),(a,w,h,s)):
            dest[ix]=torch.tensor(src,dtype=dest.dtype,device=self.device)


def strategy(net, seed, n=32):
    """Learn to choose among four given comparators from scalar feedback."""
    import random
    rng=random.Random(seed)
    context=[110000+i for i in range(n)]
    hidden=[rng.randrange(4) for _ in context]
    # The four candidates each share exactly one attribute with the cue.
    def trial(start):
        goal=rng.sample(range(start,start+100),4)
        options=[rng.sample(range(start+100,start+200),4) for _ in range(4)]
        for j in range(4):
            options[j][j]=goal[j]
        rng.shuffle(options)
        return [next(k for k,v in enumerate(options) if v[j]==goal[j]) for j in range(4)]
    def test():
        choices=net.read(context)
        hits=0
        for i,choice in enumerate(choices):
            for _ in range(8):
                options=trial(800)
                hits+=int(choice>=0 and options[choice]==options[hidden[i]])
        return hits
    def learn(enabled):
        # Explore each operator. The teacher emits one signed outcome, never
        # the correct choice. Query values in the quiz are outside this range.
        for j in range(4):
            batch=[trial(0) for _ in context]
            feedback=[float(1 if v[j]==v[h] else -1)*enabled for v,h in zip(batch,hidden)]
            net.present(context,[j]*n,reward=feedback)
    cold=test()
    learn(0)
    control=test()
    learn(1)
    correct=test()
    hidden[:]=[(x+1)%4 for x in hidden]
    reversed_score=test()
    learn(1)
    return dict(total=n*8,contexts=n,cold=cold,noReward=control,learned=correct,
                reversed=reversed_score,retrained=test())
