"""Run the same learning problems on progressively larger spiking populations."""
from pathlib import Path
import argparse
import base64
import gc
import hashlib
import json
import platform
import struct
import time
import zlib
import torch
from cortex import Cortex, mix, strategy
from world import explore, assess
from ground import code, pair, lesson, test_commands, teach_alias
from education import Reader, TEXT, tutoring

SIZES=[1_000_000,5_000_000,20_000_000,100_000_000]
SEEDS=[81201,81202,81203]


def sync(device):
    if device=='cuda':
        torch.cuda.synchronize()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def pack(net,worlds,reader):
    # Little endian per active cell. Never include the memory stress stream.
    data=bytearray()
    for i,y,w,h,s in net.snapshot()['rows']:
        data.extend(struct.pack('<IiiHH',i,y,s,round(w*10000),round(h*10000)))
    obj=dict(version=1,cells=net.cells,seed=net.seed,
             rows=base64.b64encode(zlib.compress(data,9)).decode(),
             island=worlds[0][1].publish(),names=reader.words,
             cues=[s*6+a for s,a in sorted(worlds[0][0].tried)])
    return json.dumps(obj,sort_keys=True,separators=(',',':')).encode()+b'\n',digest(data)


def study(net,seeds):
    strategy_stats=strategy(net,421)
    worlds=[]
    navigation=[]
    for context,seed in enumerate(seeds):
        agent,island,report=explore(net,seed,context)
        worlds.append((agent,island))
        navigation.append(report)
    before=test_commands(net,*worlds[0])
    pair(net,lesson())
    paired=test_commands(net,*worlds[0])
    teach_alias(net,'pier','harbour')
    language=[test_commands(net,*w) for w in worlds]
    reader=Reader(net)
    cues,skipped=reader.read(TEXT)
    assert not skipped
    cues+=list(range(110000,110032))
    cues+=[code(w) for w,i in lesson()]+[code('pier')]
    for agent,env in worlds:
        cues+=agent.addresses()
    replay=net.sleep(cues)
    snapshot,hash_cells=pack(net,worlds,reader)
    answer=reader.explain('poodle')
    result=dict(strategy=strategy_stats,navigation=navigation,
                language=dict(before=before,paired=paired,after=language),
                reading=answer,replay=replay,checkpoint=hash_cells,trained=net.stats())
    return result,worlds,reader,snapshot


def sample(net,start,stop,expected,**kwargs):
    cues=torch.arange(start,stop,device=net.device,dtype=torch.long)
    got,_=net.predict(cues,**kwargs)
    return [int((got==expected(cues)).sum()),int((got<0).sum()),len(cues)]


def stress(net,worlds,reader,loads,batch):
    # Equal traffic and order at every size. Sensory inputs and outcomes
    # have disjoint generation paths. No answers go into the probe.
    offset=200000000
    def expected(x):
        return 700000+mix(x^0xac821c)%65536
    old=offset
    n=min(4096,loads[0]//2)
    probes=[]
    for count in loads:
        sync(net.device)
        start=time.perf_counter()
        for first in range(old,offset+count,batch):
            x=torch.arange(first,min(first+batch,offset+count),device=net.device,dtype=torch.long)
            net.present(x,expected(x))
        sync(net.device)
        duration=time.perf_counter()-start
        old=offset+count
        probes.append(dict(count=count,seconds=round(duration,5),
                           first=sample(net,offset,offset+n,expected),
                           recent=sample(net,old-n,old,expected),stats=net.stats()))
    # Same damaged network, slow contacts available vs disconnected.
    def skills():
        return dict(rooms=[assess(a,w)['success'] for a,w in worlds],
                    language=[test_commands(net,a,w) for a,w in worlds],
                    poodle=reader.explain('poodle'))
    retained=skills()
    net.slow.fill_(-1)
    disconnected=skills()
    return dict(stream=probes,retained=retained,withoutSlow=disconnected)


def run(device,sizes,out,small=False,checkpoint_only=False):
    torch.set_num_threads(2)
    torch.set_grad_enabled(False)
    out.mkdir(parents=True,exist_ok=True)
    result=dict(torch=torch.__version__,python=platform.python_version(),
                device=device,hardware=torch.cuda.get_device_name() if device=='cuda' else 'CPU',
                cuda=torch.version.cuda,gradients=torch.is_grad_enabled(),runs=[])
    print('DEVICE',result,flush=True)
    for i,cells in enumerate(sizes):
        if device=='cuda':
            torch.cuda.empty_cache()
            torch.cuda.reset_peak_memory_stats()
        begin=time.perf_counter()
        net=Cortex(cells,device)
        row,worlds,reader,snapshot=study(net,SEEDS if not small else [911])
        if i==len(sizes)-1:
            (out/'population.json').write_bytes(snapshot)
        row['study_s']=round(time.perf_counter()-begin,4)
        print('STUDIED',cells,row['checkpoint'],row['study_s'],flush=True)
        if not checkpoint_only:
            row['tutoring']=tutoring(net,7219)
            loads=[4096,32768] if small else [100000,1000000,5000000,24000000]
            row.update(stress(net,worlds,reader,loads,32768))
            print('STRESSED',cells,row['stream'][-1]['stats'],flush=True)
        row['peak_cuda_bytes']=torch.cuda.max_memory_allocated() if device=='cuda' else 0
        row['total_s']=round(time.perf_counter()-begin,3)
        result['runs'].append(row)
        (out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
        del net,worlds,reader,snapshot
        gc.collect()
    return result


def emit(path):
    data=path.read_bytes()
    text=base64.b64encode(zlib.compress(data,9)).decode()
    for i in range(0,len(text),228):
        print('NGDATA',path.stem,i//228,text[i:i+228],flush=True)
    print('NGSHA',path.stem,digest(data),flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--device',choices=['cpu','cuda'],default='cpu')
    p.add_argument('--out',type=Path,default=Path('out/bio'))
    p.add_argument('--smoke',action='store_true')
    p.add_argument('--checkpoint-only',action='store_true')
    p.add_argument('--sizes',type=int,nargs='+')
    p.add_argument('--emit',action='store_true')
    a=p.parse_args()
    sizes=a.sizes or ([100000] if a.smoke else SIZES)
    run(a.device,sizes,a.out,a.smoke,a.checkpoint_only)
    if a.emit:
        emit(a.out/'results.json')
    print('NGDONE',flush=True)
