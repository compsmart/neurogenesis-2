"""Learn two perceptual channels from successful pickups in real MiniGrid Fetch."""
import argparse
import json
from collections import deque
from pathlib import Path
import random
import sys
import os
os.environ['PYGAME_HIDE_SUPPORT_PROMPT']='1'
import gymnasium as gym
import minigrid
from minigrid.wrappers import FullyObsWrapper
from minigrid.core.constants import COLOR_TO_IDX, COLORS
import torch

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'bio'))
from cortex import Cortex
from ground import code
from education import word_id

TRAIN='MiniGrid-Fetch-5x5-N2-v0'
TEST='MiniGrid-Fetch-8x8-N3-v0'
HOLD={'red key','blue ball','yellow key','green ball'}
SEEDS=[4711,5161,7103]
MOVES=[(1,0),(0,1),(-1,0),(0,-1)]

def candidates(image):
    # The wrapper supplies categorical tiles and pose, no target coordinates.
    x,y=map(int,((image[:,:,0]==10).nonzero()[i][0] for i in range(2)))
    start=(x,y,int(image[x,y,2]))
    queue=deque([(start,[])])
    seen={start}
    options={}
    while queue:
        (x,y,d),path=queue.popleft()
        dx,dy=MOVES[d]
        f=(x+dx,y+dy)
        obj,col,_=map(int,image[f])
        if obj in (5,6):
            options.setdefault(f,((col,obj),path+[3]))
        for action,pose in enumerate(((x,y,(d-1)%4),(x,y,(d+1)%4),(*f,d))):
            if pose not in seen and (action!=2 or obj==1):
                seen.add(pose)
                queue.append((pose,path+[action]))
    return list(options.values())

def run_episode(env,options,index):
    if not options:
        return False,0
    _,actions=options[index]
    for i,a in enumerate(actions):
        _,reward,done,truncated,_=env.step(a)
        if done or truncated:
            return reward>0,i+1
    return False,len(actions)

def stream(env,seed,training,n):
    for i in range(n*20):
        obs,_=env.reset(seed=seed+i)
        words=obs['mission'].split()[-2:]
        if (' '.join(words) in HOLD)==training:
            continue
        yield seed+i,obs,words
        n-=1
        if not n:return
    raise RuntimeError('Episode budget not met')

def learn(seed):
    net=Cortex(160000,seed=seed)
    rng=random.Random(seed)
    env=FullyObsWrapper(gym.make(TRAIN))
    learned=set()
    pairs=set()
    cues=set()
    successes=0
    try:
        for _,obs,words in stream(env,seed*10000,True,160):
            options=candidates(obs['image'])
            index=rng.randrange(max(1,len(options)))
            ok,_=run_episode(env,options,index)
            if not ok:continue
            successes+=1
            # Only a reward permits binding. Word order and sensory
            # channel factorisation are supplied. Values are never translated.
            values,_=options[index]
            pairs.add(' '.join(words))
            for j,(w,v) in enumerate(zip(words,values)):
                learned.add(w)
                keys=[code('visual '+w),code(f'sense {j} {v}')]
                net.present(keys,[v+100*j,word_id(w)])
                cues.update(keys)
        net.sleep(sorted(cues))
    finally:
        env.close()
    assert not pairs.intersection(HOLD)
    return net,learned,dict(episodes=160,rewarded=successes,trainedPairs=sorted(pairs))

def evaluate(net,seed):
    env=FullyObsWrapper(gym.make(TEST))
    rng=random.Random(seed+1)
    held={}
    log=[]
    try:
        for s,obs,words in stream(env,seed*10000+5000,False,120):
            options=candidates(obs['image'])
            pair=' '.join(words)
            held[pair]=held.get(pair,0)+1
            indexes=[code('visual '+w) for w in words]
            preds=net.read(indexes)
            matches=[i for i,(v,_) in enumerate(options) if [v[0],100+v[1]]==preds]
            chosen=matches[0] if matches else 0
            # Abstention counts as failure, never fall through to a lucky move.
            ok,n=run_episode(env,options,chosen) if matches else (False,0)
            env.reset(seed=s)
            random_ok,_=run_episode(env,options,rng.randrange(max(1,len(options))))
            # Rotate the learned colour channel, retaining the learned noun.
            rotated=[i for i,(v,_) in enumerate(options) if v[0]==(preds[0]+1)%6 and 100+v[1]==preds[1]]
            env.reset(seed=s)
            bad,_=run_episode(env,options,rotated[0]) if rotated else (False,0)
            log.append([s,pair,ok,n,random_ok,bad,bool(matches)])
    finally:
        env.close()
    return dict(episodes=len(log),held=held,success=sum(t[2] for t in log),
        steps=sum(t[3] for t in log),random=sum(t[4] for t in log),
        rotated=sum(t[5] for t in log),abstained=sum(not t[6] for t in log),trials=log)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--write',action='store_true')
    args=p.parse_args()
    torch.set_num_threads(2)
    torch.set_grad_enabled(False)
    report=dict(gym=gym.__version__,minigrid=minigrid.__version__,train=TRAIN,test=TEST,runs=[])
    for seed in SEEDS:
        net,learned,training=learn(seed)
        evaluation=evaluate(net,seed)
        report['runs'].append(dict(seed=seed,training=training,evaluation=evaluation))
        print(seed,training,{k:v for k,v in evaluation.items() if k!='trials'})
        if seed==SEEDS[0]:
            snap=net.snapshot()
            snap['words']={str(word_id(w)):w for w in sorted(learned)}
            # The renderer uses the same supplied colour channel as MiniGrid.
            snap['palette']={str(index):[int(c) for c in COLORS[name]] for name,index in COLOR_TO_IDX.items()}
            snap['training']=TRAIN
    for path,obj in [(root/'cognition/results/gym.json',report),(root/'web/v9/gym.json',snap)]:
        text=json.dumps(obj,separators=(',',':'),sort_keys=True)+'\n'
        if args.write:
            path.parent.mkdir(exist_ok=True)
            path.write_text(text)
        elif path.read_text()!=text:raise AssertionError('Different results at '+str(path))

if __name__=='__main__':
    main()
