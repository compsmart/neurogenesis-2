"""Observation-only exploration. The planner receives no map, key or gate location."""
from collections import deque
import random

PLACES = ['harbour','orchard','mill','garden','station','quarry','lake','market','vault']
ACTIONS = ['red','blue','green','take','unlock','eat']
N = len(PLACES)
K = len(ACTIONS)
GOAL = 4*N-1


class Island:
    """Simulator only. Positions 0..7, plus a locked vault at 8.
    The public observation encodes location and inventory/progress."""
    def __init__(self, seed):
        rng=random.Random(seed)
        order=list(range(N-1))
        rng.shuffle(order)
        self.key,self.gate=order[2],order[6]
        self.doors=[None]*(N-1)
        for i,r in enumerate(order):
            choices=[order[i-1],order[(i+1)%len(order)],order[(i+3)%len(order)]]
            rng.shuffle(choices)
            self.doors[r]=choices

    def step(self,state,action):
        progress,room=divmod(state,N)
        if state==GOAL:
            return state
        if progress==2:
            if action==5:
                return GOAL
            return N+self.gate if action<3 else state
        if action<3:
            return progress*N+self.doors[room][action]
        if not progress and action==3 and room==self.key:
            return room+N
        if progress==1 and room==self.gate and action==4:
            return 3*N-1
        return state

    def publish(self):
        return dict(key=self.key,gate=self.gate,doors=self.doors)


def sense(state,act,context):
    return 200000+context*512+state*K+act


def search(model,start,goal):
    """Predict candidate outcomes by expanding known transitions only."""
    queue=deque([(start,[])])
    seen={start}
    while queue:
        state,plan=queue.popleft()
        if goal(state):
            return plan
        for act in range(K):
            dest=model.get((state,act),-1)
            if dest>=0 and dest not in seen:
                seen.add(dest)
                queue.append((dest,plan+[act]))
    return None


class Explorer:
    def __init__(self, net, context, seed):
        self.net=net
        self.context=context
        self.random=random.Random(seed)
        self.tried=set()
        self.visited=set()
        self.surprises=0
        self.meals=0
        self.hunger=0
        self.interactions=0

    def addresses(self):
        return [sense(s,a,self.context) for s,a in sorted(self.tried)]

    def recall(self):
        if not self.tried:
            return {}
        values=self.net.read(self.addresses())
        return {p:v for p,v in zip(sorted(self.tried),values) if 0<=v<=GOAL}

    def choose(self,state,model,curious):
        rng=self.random
        if curious:
            missing=lambda s:[a for a in range(K) if (s,a) not in self.visited]
            # A drive to eat competes with a drive to sample untried actions.
            if self.hunger>=40:
                p=search(model,state,lambda s:s==GOAL)
                if p:
                    return p[0]
            if missing(state):
                return rng.choice(missing(state))
            path=search(model,state,lambda s:s!=GOAL and missing(s))
            if path:
                return path[0]
            path=search(model,state,lambda s:s==GOAL)
            if path:
                return path[0]
        return rng.randrange(K)

    def live(self,environment,steps,curious=True):
        state=0
        for _ in range(steps):
            model=self.recall()
            act=self.choose(state,model,curious)
            observed=environment.step(state,act)
            if (state,act) in model and model[state,act]!=observed:
                self.surprises+=1
                if self.tried==self.visited:
                    self.visited.clear()
            self.tried.add((state,act))
            self.visited.add((state,act))
            self.net.present([sense(state,act,self.context)],[observed])
            self.interactions+=1
            self.hunger+=1
            state=observed
            if state==GOAL:
                self.meals+=1
                self.hunger=0
                state=self.random.randrange(N-1)


def assess(explorer,environment):
    # Only the evaluator executes a frozen route on the real map.
    model=explorer.recall()
    stats=dict(success=0,failed=0,unknown=0,steps=0,observations=len(explorer.tried),
               meals=explorer.meals,surprises=explorer.surprises)
    for start in range(N-1):
        plan=search(model,start,lambda s:s==GOAL)
        if plan is None:
            stats['unknown']+=1
            continue
        state=start
        for a in plan:
            state=environment.step(state,a)
        stats['steps']+=len(plan)
        stats['success' if state==GOAL else 'failed']+=1
    return stats


def explore(net,seed,context,budget=256):
    island=Island(seed)
    agent=Explorer(net,context,seed+272)
    random_agent=Explorer(net,context+32,seed+272)
    stats={'seed':seed,'before':assess(agent,island)}
    for label,x,curious in [('curious',agent,True),('random',random_agent,False)]:
        x.live(island,budget,curious)
        stats[label]=assess(x,island)
    net.silent=True
    stats['silenced']=assess(agent,island)
    net.silent=False
    changed=Island(seed+10000)
    stats['changed']=assess(agent,changed)
    # Reset exploration counters only on a prediction error. Information
    # about the new environment is limited to the observed action outcomes.
    agent.live(changed,budget)
    stats['relearned']=assess(agent,changed)
    return agent,changed,stats
