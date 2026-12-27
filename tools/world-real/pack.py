from PIL import Image
import os,glob,shutil
o='/home/claude/drink-water/claude/real/'; os.makedirs(o,exist_ok=True); tot=0
def sv(a,n,q=82):
    a.save(o+n,quality=q,method=6,alpha_quality=88); print(n,a.size,os.path.getsize(o+n)//1024,'KB')
for k,n in dict(idle=16,wave=12,side=12,out=12,back=12).items():
    w,h=300,352; m=Image.new('RGBA',(w*4,h*-(-n//4)))
    for i in range(n): m.paste(Image.open(f'out/{k}_{i:02d}.png').convert('RGBA').resize((w,h),Image.LANCZOS),(i%4*w,i//4*h))
    sv(m,f'tea_{k}.webp')
a,b=[Image.open(f'out/{k}.png').convert('RGBA') for k in('pot','plant')]; bb=Image.alpha_composite(a,b).getbbox(); print('pot box',bb,b.getbbox())
sv(a.crop(bb),'pot.webp'); sv(b.crop(bb),'plant.webp')
for k in('eg','pe','ch'): a=Image.open(f'out/sv_{k}.png').convert('RGBA'); sv(a.crop(a.getbbox()),f'sv_{k}.webp')
for k in('gr','jp','eg','ch','pe'): sv(Image.open(f'out/g_{k}.png').convert('RGBA'),f'g_{k}.webp',74)
for f in glob.glob('w/*'):
    if f.endswith(('.webp','.jpg')): shutil.copy(f,o)
os.system('du -sh '+o)
