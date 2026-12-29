"""Bundle a pre-trained checkpoint for local use without a server."""
from pathlib import Path
import base64
import gzip
import json
import sys
import re

root = Path(__file__).resolve().parents[1]
web = root/'web'
def read(name):
    return (web/name).read_text(encoding='utf8')

def js(name):
    return '<script>\n'+read(name)+'\n</script>'

def build(checkpoint):
    bundle = dict(gz=base64.b64encode(gzip.compress((checkpoint/'brain.bin').read_bytes(),mtime=0)).decode(),
                  index=json.loads((checkpoint/'index.json').read_text()),
                  weights=json.loads(read('hybrid/readout.json')))
    html = re.sub(r'<script src="([^"]+)"></script>',lambda m:js(m[1]),read('hybrid.html'))
    # This build is for a clean curriculum checkpoint only.
    if bundle['index']['episode'] != 144:
        raise ValueError("Use the unmodified teaching run")
    inline = '<script>window.HybridBundle='+json.dumps(bundle).replace('</','<\\/')+';\n'
    inline += 'const EnglishCourse='+read('hybrid/english/course.json')+';\n'
    inline += 'const EnglishWeights='+read('hybrid/english/weights.json')+';</script>'
    extra = inline+js('hybrid/english/mind.js')+js('hybrid/growth/learner.js')+js('hybrid/model.js')
    return html.replace('<script>\n'+read('hybrid/page.js'),extra+'<script>\n'+read('hybrid/page.js'))

if __name__=='__main__':
    Path(sys.argv[2]).write_text(build(Path(sys.argv[1])),encoding='utf8')
