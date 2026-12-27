import json,urllib.request,io,sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw
by=json.load(open('by.json')); UA={'User-Agent':'DrinkWaterDemo/1.0 (https://github.com/sen66star/Drink-Water)'}
S=[]; 
for c in sorted(by,key=lambda c:-len(by[c])): S+=[(c,)+tuple(x) for x in by[c][:(26 if c=='ZA' else 12)]]
def g(x):
    try: return Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(f'https://cdn.polyhaven.com/asset_img/thumbs/{x[2]}.png?width=300&height=150',headers=UA),timeout=40).read())).convert('RGB').resize((300,150))
    except Exception as e: return None
with ThreadPoolExecutor(4) as ex: I=list(ex.map(g,S))
print(len(S),sum(i is None for i in I)); P=54
for p in range(0,len(S),P):
    m=Image.new('RGB',(6*303,9*168)); D=ImageDraw.Draw(m)
    for j,(x,i) in enumerate(zip(S[p:p+P],I[p:p+P])):
        X,Y=j%6*303,j//6*168
        if i: m.paste(i,(X,Y+16))
        D.text((X+2,Y+1),f'{x[0]} {x[2]} {x[5]//1024}k',fill='white',font_size=12)
    m.save(f'p{p//P}.jpg',quality=85)
