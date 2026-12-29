"""Offline integrity checks. Pass --cpu to compare independent reruns of the course."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import zlib

root = Path(__file__).resolve().parent
evidence = root/'results'
source = ['cortex.py','world.py','ground.py','education.py','experiment.py']
log = (evidence/'run.txt').read_text().splitlines()
manifest = hashlib.sha256()
for name in source:
    manifest.update(hashlib.sha256((root/name).read_bytes()).digest())
assert log[0].split()[-1] == manifest.hexdigest()
data = (evidence/'vast.json').read_bytes()
assert log[-2] == 'NGSHA results '+hashlib.sha256(data).hexdigest()
assert log[-1]=='NGDONE'
results = json.loads(data)
assert results['device']=='cuda' and results['gradients'] is False
runs = results['runs']
assert [r['trained']['cells'] for r in runs]==[1000000,5000000,20000000,100000000]
checkpoint = (root.parent/'web'/'bio8.json').read_bytes()
packed = json.loads(checkpoint)
cells = zlib.decompress(base64.b64decode(packed['rows'],validate=True))
assert len(cells)==16*runs[-1]['trained']['active']
assert hashlib.sha256(cells).hexdigest()==runs[-1]['checkpoint']
p = argparse.ArgumentParser()
p.add_argument('--cpu',action='store_true')
args = p.parse_args()
for r in runs:
    size = r['trained']['cells']
    assert any(s.startswith(f"STUDIED {size} {r['checkpoint']} ") for s in log)
    assert [q['count'] for q in r['stream']]==[100000,1000000,5000000,24000000]
    for q in r['stream']:
        assert q['stats']['active']<=size
        for key in ('first','recent'):
            hits,unknown,total=q[key]
            assert 0<=hits+unknown<=total==4096
    if args.cpu:
        import torch
        from experiment import study,Cortex,SEEDS
        torch.set_num_threads(2)
        with torch.no_grad():
            result,worlds,reader,export=study(Cortex(size),SEEDS)
            for k,v in result.items():
                assert v==r[k],(size,k)
            if size==packed['cells']:
                assert export==checkpoint
            del result,worlds,reader,export
    print(size,'verified', 'including CPU repeat' if args.cpu else 'from evidence files')
