"""Generate geometric moving targets and a non-musical audio calibration tone."""
from pathlib import Path
import subprocess
out=Path('out/senses')
out.mkdir(parents=True,exist_ok=True)
for name,x,size,colour,hz in [('first','20+t*110',38,'yellow',640),('other','290-t*110',30,'red',780),('left','30+t*122',30,'aqua',660)]:
    src=f'color=c=0x101826:s=360x200:r=20:d=2[bg];color=c={colour}:s={size}x{size}:r=20:d=2[s];[bg][s]overlay=x={x}:y=80'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i',src,'-f','lavfi','-i',f'sine=frequency={hz}:duration=2',
        '-pix_fmt','yuv420p','-c:v','libvpx','-threads','2','-c:a','libopus','-shortest',str(out/(name+'.webm'))],check=True)
