"""Make an offline lab from the same modules used by the served application."""
import argparse
import json
import re
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('output',type=Path,nargs='?',default=Path('out/NeuroGenesis-V9.html'))
args=p.parse_args()
web=Path(__file__).resolve().parents[1]/'web'
def read(path):
    return json.loads((web/path).read_text(encoding='utf8'))
bundle={'lobe':{'gz':read('lobe.json')[0]['gz']},'pop':read('bio8.json'),'gym':read('v9/gym.json')}
html=(web/'v9.html').read_text(encoding='utf8')
payload=json.dumps(bundle,separators=(',',':')).replace('<',r'\u003c')
html=html.replace('</head>','<script>window.V9Bundle='+payload+'</script></head>')
def inline(match):
    content=(web/match[1]).read_text(encoding='utf8')
    if '</script' in content.lower():
        raise ValueError('Unsafe script termination')
    return '<script>'+content+'</script>'
html=re.sub('<script src="([^"]+)"></script>',inline,html)
args.output.parent.mkdir(parents=True,exist_ok=True)
args.output.write_text(html,encoding='utf8')
print(args.output,args.output.stat().st_size)
