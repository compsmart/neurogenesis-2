"""Continual reading, confidence-driven questions and explicit correction."""
import random
import re
from ground import code

TEXT = """A sparrow is a bird.
A robin is a bird.
A bird is an animal.
A salmon is a fish.
A fish is an animal.
A poodle is a dog.
A dog is a mammal.
A cat is a mammal.
A mammal is an animal.
A tulip is a flower.
A flower is a plant.
An oak is a tree.
A tree is a plant.
A violin is an instrument.
A piano is an instrument.
A tram is a vehicle.
A bus is a vehicle.
A triangle is a polygon.
A square is a polygon.
A polygon is a shape."""


def fact(word):
    return code('class '+word)


def word_id(word):
    return code('word '+word)


class Reader:
    def __init__(self,net):
        self.net=net
        self.words={}

    def read(self,text):
        accepted,skipped=[],[]
        for line in re.split(r'[.\n]+',text.lower()):
            if not line.strip():
                continue
            m=re.fullmatch(r'\s*(?:an? )?([a-z]+) is an? ([a-z]+)\s*',line)
            if not m or m[1]==m[2]:
                skipped.append(line)
                continue
            a,b=m.groups()
            for w in (a,b):
                if word_id(w) in self.words and self.words[word_id(w)]!=w:
                    raise ValueError('Word collision')
                self.words[word_id(w)]=w
            self.net.present([fact(a)],[word_id(b)],correction=True)
            accepted.append(fact(a))
        return accepted,skipped

    def explain(self,word,limit=6):
        result=[word]
        for _ in range(limit):
            token=self.net.read([fact(result[-1])])[0]
            nxt=self.words.get(token)
            if not nxt or nxt in result:
                break
            result.append(nxt)
        return result


def tutoring(net,seed,budget=96):
    # Each arm has 384 apparent names and an independent address space.
    # The first pass misses 96 associations. No learner sees the missing map.
    rng=random.Random(seed)
    names=list(range(384))
    rng.shuffle(names)
    known=names[:288]
    truth=[rng.randrange(1000,1500) for _ in names]
    positions=list(range(len(names)))
    rng.shuffle(positions)
    scores={}
    for policy,offset in [('active',0),('random',1000),('coverage',2000)]:
        start=400000+offset
        keys=[start+i for i in range(384)]
        net.present([keys[i] for i in known],[truth[i] for i in known])
        predicted,support=net.predict(keys)
        values=predicted.tolist()
        confidence=support.tolist()
        if policy=='active':
            selected=sorted(positions,key=lambda i:confidence[i])[:budget]
        elif policy=='coverage':
            seen=set(known)
            selected=[i for i in positions if i not in seen][:budget]
        else:
            selected=positions[:budget]
        before=sum(x==y for x,y in zip(values,truth))
        net.present([keys[i] for i in selected],[truth[i] for i in selected],correction=True)
        after=net.read(keys)
        scores[policy]=dict(before=before,after=sum(x==y for x,y in zip(after,truth)),
                            unknown=after.count(-1),budget=len(selected))
        # Change 24 labels after rehearsal and measure unrelated retention.
        net.sleep(keys)
        replacement=[2000+i for i in range(24)]
        net.present(keys[:24],replacement,correction=True)
        net.sleep(keys[:24])
        final=net.read(keys)
        scores[policy].update(corrected=sum(x==y for x,y in zip(final[:24],replacement)),
                              unaffected=sum(x==y for x,y in zip(final[24:],truth[24:])))
    return scores
