"""Prepare the exact blinded media trials. No image library or model required."""
from pathlib import Path
from hashlib import sha256
import argparse, json, random, tarfile, zipfile, subprocess
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument('--data',type=Path,default=root/'out/sources')
args=p.parse_args()
sources=args.data
sources.mkdir(parents=True,exist_ok=True)
out=root/'out/senses'
out.mkdir(parents=True,exist_ok=True)
urls={'photos':'https://www.robots.ox.ac.uk/~vgg/data/pets/data/images.tar.gz',
      'annotations':'https://www.robots.ox.ac.uk/~vgg/data/pets/data/annotations.tar.gz',
      'speech':'https://storage.googleapis.com/download.tensorflow.org/data/mini_speech_commands.zip'}
for k,url in urls.items():
    if not (sources/k).exists():
        subprocess.run(['curl','-fLSs','--retry','2','-o',str(sources/(k+'.tmp')),url],check=True)
        (sources/(k+'.tmp')).rename(sources/k)

rng=random.Random(10517)
items=[]
def put(part,label,source,data):
    index=sha256(data).hexdigest()
    path=index+Path(source).suffix
    assert not (part=='test' and any(i['file']==path and i['part']=='train' for i in items))
    (out/path).write_bytes(data)
    items.append(dict(file=path,part=part,label=label,source=source))

photos={}
with tarfile.open(sources/'annotations','r:gz') as annotations:
    for part,stem,n in [('train','trainval',20),('test','test',40)]:
        rows=annotations.extractfile('annotations/'+stem+'.txt').read().decode().splitlines()
        for species,name in [('1','cat'),('2','dog')]:
            selection=sorted(r.split()[0] for r in rows if r.split()[2]==species)
            rng.shuffle(selection)
            for i,token in enumerate(selection[:n]):
                photos['images/'+token+'.jpg']=(part,name,i)
with tarfile.open(sources/'photos','r|gz') as archive:
    for member in archive:
        if member.name in photos:
            part,label,pos=photos[member.name]
            put(part,label,member.name,archive.extractfile(member).read())
assert len(items)==120
items.sort(key=lambda r:(r['part'],photos[r['source']][2],r['label']))
with zipfile.ZipFile(sources/'speech') as speech:
    used=set()
    for part,n in [('train',18),('test',16)]:
        for label in ['yes','no','left','right']:
            files=sorted(x for x in speech.namelist() if x.startswith('mini_speech_commands/'+label+'/') and x.endswith('.wav'))
            rng.shuffle(files)
            count=0
            for f in files:
                speaker=Path(f).name.split('_')[0]
                if speaker in used: continue
                used.add(speaker)
                put(part,label,f,speech.read(f))
                count+=1
                if count==n:break
            assert count==n
(out/'plan.json').write_text(json.dumps(items,indent=2)+'\n')
print(len(items),'media files',len(used),'distinct speakers')
