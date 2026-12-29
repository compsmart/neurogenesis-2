"""Paired language and perception. There is no pretrained text network."""
import re
from world import PLACES, ACTIONS, N, GOAL, search

THEN, AFTER, REACH = 200, 201, 202


def code(text):
    h=2166136261
    for ch in text.lower().encode('ascii'):
        h=((h^ch)*16777619)&0xffffffff
    return 1000000+h%90000000


def lesson():
    # Captions co-occur with individual place sensors and action channels.
    # Only the first two places occur together during temporal demonstrations.
    for i,word in enumerate(PLACES):
        yield word,i
    for i,word in enumerate(ACTIONS):
        yield word,100+i
    yield 'visit',REACH
    yield 'reach',REACH
    for word,named,observed in [('then',[0,1],[0,1]),('before',[0,1],[0,1]),('after',[1,0],[0,1])]:
        yield word,THEN if observed==named else AFTER


def pair(net,examples):
    items=list(examples)
    net.present([code(word) for word,_ in items],[i for _,i in items])


def meaning(net,words):
    return dict(zip(words,net.read([code(w) for w in words])))


def interpret(command,lex):
    # A fixed grammar separates phrases. Grounded codes supply the denotation.
    w=re.findall('[a-z]+',command.lower())
    d=[lex.get(t,-1) for t in w]
    if len(d)==1 and 100<=d[0]<100+len(ACTIONS):
        return 'action',[d[0]-100]
    if len(d) not in (2,4) or d[0]!=REACH or not (0<=d[1]<N):
        return None
    if len(d)==2:
        return 'goals',[d[1]]
    if d[2] not in (THEN,AFTER) or not 0<=d[3]<N:
        return None
    return 'goals',([d[1],d[3]] if d[2]==THEN else [d[3],d[1]])


def carry(instruction,model,env,start):
    if not instruction:
        return []
    kind,targets=instruction
    if kind=='action':
        return [env.step(start,targets[0])]
    state=start
    reached=[]
    for target in targets:
        plan=search(model,state,lambda x:x!=GOAL and x%N==target)
        if plan is None:
            break
        for a in plan:
            state=env.step(state,a)
        reached.append(state%N)
    return reached


def test_commands(net,explorer,env):
    lex=meaning(net,[w for w,_ in lesson()]+['pier'])
    model=explorer.recall()
    counts=dict(ordered=0,reverse=0,pairs=0,motor=0,synonym=0)
    for a in range(8):
        for b in range(8):
            if a==b or {a,b}=={0,1}:
                continue
            counts['pairs']+=1
            start=(a+1)%8
            for label,cmd in [('ordered','visit '+PLACES[a]+' then '+PLACES[b]),
                              ('reverse','reach '+PLACES[b]+' after '+PLACES[a])]:
                actual=carry(interpret(cmd,lex),model,env,start)
                counts[label]+=int(actual==[a,b])
    for i,name in enumerate(ACTIONS):
        counts['motor']+=int(interpret(name,lex)==('action',[i]))
    counts['synonym']=int(carry(interpret('visit pier',lex),model,env,3)==[0])
    return counts


def teach_alias(net,alias,source):
    value=net.read([code(source)])[0]
    if value<0:
        return False
    net.present([code(alias)],[value])
    return True
