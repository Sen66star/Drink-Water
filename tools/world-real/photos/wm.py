# 每國依「精選／優質照片、直式、知名度」排序，一次一張，遵守 Retry-After
import json,math,re,hashlib,urllib.request,urllib.parse,time,os,sys,io
from PIL import Image
UA={'User-Agent':'DrinkWaterDemo/1.0 (https://github.com/sen66star/Drink-Water)'}
sel=json.load(open('sel.json')); os.makedirs('wm',exist_ok=True)
def score(e):
    a=(e.get('a') or '').lower(); r=e['w']/e['h']; k=e['k']
    return 5*('featured' in a or 'potd' in a)+3*('quality' in a)+1.5*('valued' in a)+(2 if r<1 else 1 if r<1.6 else -2.5 if r>1.9 else 0)+1.6*math.log10(e['sl']+1)+1.5*('whs' in k)+1.2*bool({'mount','fall','lake','volcano','canyon','glacier','beach','castle','temple','tower','fort'}&set(k))-3*(k==['capital'])-2*(k==['park'] and e['sl']<15)-(2 if e['h']<1500 else 0)
rank={c:sorted([e for e in L if e['ok']],key=score,reverse=True) for c,L in sel.items()}
json.dump(rank,open('rank.json','w'),ensure_ascii=False)
def url(t,w,W):
    t=t.replace(' ','_'); h=hashlib.md5(t.encode()).hexdigest(); q=urllib.parse.quote(t,safe="()!,*'~"); return f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{w}px-{q}'
def fetch(e,out):
    W=1280 if e['w']<=e['h']*1.05 else 1920
    if e['w']<=W: W=1280 if e['w']>1280 else 960
    for _ in range(12):
        try:
            b=urllib.request.urlopen(urllib.request.Request(url(e['img'],W,e['w']),headers=UA),timeout=90).read(); im=Image.open(io.BytesIO(b)); im.load(); im.convert('RGB').save(out,quality=93); return im.size
        except urllib.error.HTTPError as x:
            if x.code!=429: return 'HTTP %d'%x.code
            time.sleep(int(x.headers.get('Retry-After') or 15)+1)
        except Exception as x: return str(x)[:60]
    return 'limited'
if __name__=='__main__':
    todo=[a.split(':') for a in sys.argv[1:]] if len(sys.argv)>1 else [(c,0) for c in json.load(open('order.json'))]
    for c,i in todo:
        i=int(i); 
        if i>=len(rank.get(c,[])): print(c,'none',flush=True); continue
        f=f'wm/{c}_{i}.jpg'
        if not os.path.exists(f): print(c,i,rank[c][i]['img'][:60],rank[c][i].get('a'),fetch(rank[c][i],f),flush=True); time.sleep(2)
