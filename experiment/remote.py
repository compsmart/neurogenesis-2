"""Run inside a disposable PyTorch CUDA container after checkout."""
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import urllib.request
import zlib

def emit(name, value):
    blob = base64.b64encode(zlib.compress(value, 9)).decode()
    for i in range(0, len(blob), 240):
        print('NGDATA', name, i//240, blob[i:i+240], flush=True)
    print('NGSHA', name, hashlib.sha256(value).hexdigest(), flush=True)

def node():
    pinned = 'R9k0h0zCZkX4/rlJbwS2c/CaOlmbAz3FkcQnQTJneQgJFaMntb8GVT64oArZEvrnzSyck8tGpcss6u3nT7hqxg=='
    uri='https://registry.npmjs.org/node-linux-x64/-/node-linux-x64-22.14.0.tgz'
    data=urllib.request.urlopen(uri,timeout=90).read()
    if hashlib.sha512(data).digest()!=base64.b64decode(pinned):
        raise RuntimeError('Node archive checksum')
    with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as archive:
        fn = Path('out/node')
        fn.write_bytes(archive.extractfile('package/bin/node').read())
        fn.chmod(0o700)
    return str(fn)

if __name__=='__main__':
    subprocess.run([sys.executable,'-u','experiment/train.py','--device','cuda'],check=True)
    for name in ['readout','training']:
        emit(name, Path('out',name+'.json').read_bytes())
    print('NGNODE',flush=True)
    run = node()
    subprocess.run([run,'experiment/evaluate.js','out'],check=True,
                   env={**os.environ,'NG_GATE':'out/readout.json'})
    emit('evaluation', Path('out/evaluation.json').read_bytes())
    print('NGDONE',flush=True)
