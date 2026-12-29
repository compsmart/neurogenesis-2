"""Bundle offline V10 and the user-initiated snapshot companion."""
from pathlib import Path
import argparse,json,re,zipfile
root=Path(__file__).resolve().parents[1]
web=root/'web'
src=root/'senses'
def read(name):
    return json.loads((web/(name+'.json')).read_text(encoding='utf8'))
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--out',type=Path,default=root/'out')
    args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    bundle=dict(lobe=dict(gz=read('lobe')[0]['gz']),pop=read('bio8'),gym=read('v9/gym'),
        course=read('senses/course'),lens=read('senses/lens'),credits=read('senses/credits'))
    html=(web/'v10.html').read_text(encoding='utf8')
    def inline(match):
        code=(web/match[1]).read_text(encoding='utf8')
        if '</script' in code.lower():raise ValueError('Script closing tag in '+match[1])
        return '<script>'+code+'</script>'
    html=re.sub('<script src="([^"]+)"></script>',inline,html)
    payload=json.dumps(bundle,separators=(',',':')).replace('<',r'\u003c')
    html=html.replace('</head>','<script>window.V10Bundle='+payload+'</script></head>')
    file=args.out/'NeuroGenesis-V10.html'
    file.write_text(html,encoding='utf8')
    print(file,file.stat().st_size)
    ext=args.out/'NeuroGenesis-Page-Sample.zip'
    with zipfile.ZipFile(ext,'w',zipfile.ZIP_DEFLATED) as z:
        for item in sorted((src/'extension').iterdir()):
            if item.is_file():z.write(item,item.name)
    print(ext,ext.stat().st_size)
if __name__=='__main__':main()
