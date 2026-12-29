"""Bundle the portable lab and both checkpoints for offline use."""
import json
from pathlib import Path
import argparse

p = argparse.ArgumentParser()
p.add_argument('output', type=Path, nargs='?', default=Path('out/NeuroGenesis-V8.html'))
args = p.parse_args()
web = Path(__file__).resolve().parents[1] / 'web'
html = (web/'bio8.html').read_text()
bundle = dict(pop=json.loads((web/'bio8.json').read_text()),
              lobe=dict(gz=json.loads((web/'lobe.json').read_text())[0]['gz']))
payload = json.dumps(bundle, separators=(',', ':')).replace('<', r'\u003c')
html = html.replace('</head>', '<script>window.BioBundle='+payload+'</script></head>')
for name in ('brain.js','bio8.js','bio8-ui.js'):
    script = (web/name).read_text()
    if '</script' in script.lower():
        raise ValueError('Unsafe script termination')
    html = html.replace(f'<script src="{name}"></script>', '<script>'+script+'</script>')
args.output.parent.mkdir(exist_ok=True, parents=True)
args.output.write_text(html)
print(args.output, args.output.stat().st_size)
