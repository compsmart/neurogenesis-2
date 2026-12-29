"""Convert the TFJS MobileNet V1 0.50 backbone to local per-channel int8 kernels."""
from pathlib import Path
from hashlib import sha256
import base64,json,subprocess,concurrent.futures
import numpy as np
root=Path(__file__).resolve().parents[1]
out=root/'web/senses'
cache=root/'out/lens'
cache.mkdir(exist_ok=True,parents=True)
url='https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.50_224/'
def get(name):
    if Path(name).name!=name: raise ValueError('Bad filename')
    f=cache/name
    if not f.is_file():
        subprocess.run(['curl','-fsSL','--retry','2','-o',str(f)+'.tmp',url+name],check=True)
        Path(str(f)+'.tmp').rename(f)
    return f.read_bytes()
manifest=json.loads(get('model.json'))
def tensors(group):
    if group['weights'][0]['name'].startswith('conv_preds'):return {}
    data=b''.join(get(n) for n in group['paths'])
    z=np.frombuffer(data,dtype='<f4')
    result={}
    for spec in group['weights']:
        n=np.prod(spec['shape'])
        result[spec['name']]=z[:n].reshape(spec['shape'])
        z=z[n:]
    assert not z.size
    return result
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    weights={k:v for obj in pool.map(tensors,manifest['weightsManifest']) for k,v in obj.items()}
def pack(t):return base64.b64encode(t.tobytes()).decode()
layers=[]
for layer in manifest['modelTopology']['model_config']['config']['layers']:
    if layer['class_name'] not in ('Conv2D','DepthwiseConv2D') or layer['name']=='conv_preds':continue
    name=layer['name']
    dw=layer['class_name']=='DepthwiseConv2D'
    k=weights[name+('/depthwise_kernel' if dw else '/kernel')]
    gamma,beta,mean,var=[weights[name+'_bn/'+n] for n in ['gamma','beta','moving_mean','moving_variance']]
    gain=gamma/np.sqrt(var+.001)
    bias=beta-mean*gain
    matrix=k.reshape(-1,len(gain))*gain
    scale=np.maximum(1e-12,abs(matrix).max(axis=0)/127)
    q=np.rint(matrix/scale).clip(-127,127).astype('int8')
    layers.append(dict(op='depth' if dw else 'rgb' if name=='conv1' else 'point',size=len(gain),
        step=layer['config']['strides'][0],q=pack(q),scale=pack(scale.astype('<f4')),bias=pack(bias.astype('<f4'))))
assert len(layers)==27
payload=json.dumps(layers,separators=(',',':'))+'\n'
print(len(payload),sha256(payload.encode()).hexdigest())
(out/'lens.json').write_text(payload)
