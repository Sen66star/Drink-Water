from PIL import Image
import os
o=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../claude/world/')
for f in sorted(os.listdir('out')):
    if not f.endswith('.png'): continue
    a=Image.open('out/'+f); n=f[:-4]
    if n.startswith('sv_'): a=a.crop(a.getbbox())
    if n=='cloud': a=a.crop(a.getbbox()).resize((560,int(560*a.crop(a.getbbox()).height/a.crop(a.getbbox()).width)))
    a.save(o+n+'.webp',quality=80,method=6,alpha_quality=85); print(n,a.size,os.path.getsize(o+n+'.webp')//1024,'KB')
