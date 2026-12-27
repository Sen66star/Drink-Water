import json,os,html,sys
from fin import *
import zoneinfo,math
Z={}; import tzdata,pathlib
zt=pathlib.Path(tzdata.__file__).parent/'zoneinfo'/'zone.tab'
def dms(s):
    a=re.match(r'([+-]\d+)([+-]\d+)',s).groups()
    def f(x,n): g=-1 if x[0]=='-' else 1; x=x[1:]; return g*(int(x[:n])+int(x[n:n+2])/60)
    return f(a[0],2),f(a[1],3)
for l in open(zt):
    if l[0]!='#': c,co,z=l.split('\t')[:3]; Z.setdefault(c,[]).append((*dms(co),z.strip()))
Z['XK']=[(42,21,'Europe/Belgrade')]
C=json.load(open('C.json')); CO={x.split()[0]:tuple(map(float,x.split()[1:])) for x in open('coord.txt').read().replace('\n','|').split('|') if x.strip()}; CO['LY']=(32.8,12.48)
CT={c:l.split(':')[0] for l in open('cont.txt') for c in l.split(':')[1].split()}
SH=dict(BA='波赫',KN='聖克里斯多福',VC='聖文森',TT='千里達',AE='阿聯酋',ST='聖多美',AG='安地卡',PS='巴勒斯坦',CG='剛果共和國',CD='民主剛果',DO='多明尼加',CF='中非')
old={p['id']:p for p in json.load(open('/home/claude/drink-water/claude/real/places.json'))}; KEEP={'gr','jp','eg','pe','ch'}
CX=json.load(open('cx.json')) if os.path.exists('cx.json') else {}
SO={s['img']:s for s in json.load(open('so.json'))} if os.path.exists('so.json') else {}
only=set(sys.argv[1:]); P=[];cred=[]; cache=json.load(open('meta.json')) if os.path.exists('meta.json') else {}
for l in open('sel.txt'):
    c,i,g,s=l.split(); id=c.lower()
    if i[0]=='w':
        f=f'wm/{c}_{i[1:]}.jpg'
        if not os.path.exists(f): print('missing',c); continue
        e=SO['Somalia (Somaliland), Woqooyi Galbeed, Berbera (1).jpg' if i=='w0' else 'Berbera, Somaliland.jpg'] if c=='SO' else WR[c][int(i[1:])]; t=e['img'].rsplit('.',1)[0]; u='https://commons.wikimedia.org/wiki/File:'+e['img'].replace(' ','_'); by=e['by'] or '見原始頁面'; lic=e['lic']; load=lambda:cv2.imread(f)
    else:
        r=(R2 if i[0]=='x' else R)[c][int(i.lstrip('x'))]; t=r['Title']; u=r['OriginalLandingURL']; by=r['Author']; lic='CC BY 2.0'; load=lambda:oi(r)
    if id not in cache or c in only:
        x=CX.get(c,{}); ar,top=out(id,load(),x.get('cx'),x.get('ar',.76),.035 if c=='PS' else x.get('b',0)); cache[id]=[ar,top]
    ar,top=cache[id]; la,lo=CO[c]; tz=min(Z.get(c,[(0,0,'UTC')]),key=lambda z:(z[0]-la)**2+((z[1]-lo)*math.cos(math.radians(la)))**2)[2]
    x=CX.get(c,{}); p=dict(id=id,c=SH.get(c,C[c]['zh']),s=s,g=x.get('g',g),tz=tz,la=la,lo=lo,hp=.78,z=CT[c]); 
    if top>188: p['lite']=1
    P.append(p); cred.append((p['c'],s,t,by,lic,u))
for k in KEEP: o=old[k]; o['z']=CT[k.upper()]; P.append(o)
SS=dict(gr='oia-santorini-CAA02FC040',jp='architecture-building-AQ9PBVW6L6',eg='egypt-desert-15GPJRG4RQ',pe='machupicchu-peru-15B3406D7A',ch='mountain-lake-5IGV8IZMBT')
for k,v in SS.items(): cred.append((old[k]['c'],old[k]['s'],v,'StockSnap 投稿者','CC0','https://stocksnap.io/photo/'+v))
P.sort(key=lambda p:p['id']); json.dump(cache,open('meta.json','w')); base='/home/claude/drink-water/claude/real/'
open(base+'places.json','w').write('[\n'+',\n'.join(json.dumps(p,ensure_ascii=False,separators=(',',':')) for p in P)+'\n]\n')
LU={'CC BY 2.0':'https://creativecommons.org/licenses/by/2.0/','CC0':'https://creativecommons.org/publicdomain/zero/1.0/'}
def lu(l):
    m=re.match(r'CC (BY(?:-SA)?) (\d\.\d)',l); return LU.get(l) or (f'https://creativecommons.org/licenses/{m[1].lower()}/{m[2]}/' if m else '')
E=html.escape; rows=''.join(f'<tr><td>{E(a)}・{E(b)}</td><td><a href="{E(u)}" rel="noopener noreferrer">{E(t)}</a><br>{E(by)}</td><td>{f"<a href={chr(34)}{lu(l)}{chr(34)} rel={chr(34)}noopener noreferrer{chr(34)}>{E(l)}</a>" if lu(l) else E(l)}</td></tr>' for a,b,t,by,l,u in sorted(cred))
open(base+'credits.html','w').write(f'''<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><title>照片來源與授權</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>body{{font:16px/1.5 -apple-system,"PingFang TC",sans-serif;margin:0 auto;padding:20px 16px;max-width:820px;color:#17263a}}table{{border-collapse:collapse;width:100%;font-size:14px}}td{{border-top:1px solid #ddd;padding:8px 6px;vertical-align:top;overflow-wrap:anywhere}}td:first-child{{width:28%;font-weight:600}}td:last-child{{width:20%}}</style></head><body><h1>照片來源與授權</h1><p>照片都經過裁切、縮放和調整；原本採 CC BY-SA 的照片，修改後的版本也以相同授權提供。</p><table>{rows}</table></body></html>''')
print(len(P),'places',sorted(set(C)-{p['id'].upper() for p in P}))
