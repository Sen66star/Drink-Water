import json,urllib.parse,time
from wm import *
A=lambda q:urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',formatversion=2,generator='search',gsrsearch=q,gsrnamespace=6,gsrlimit=30,prop='imageinfo',iiprop='size|extmetadata',iiextmetadatafilter='LicenseShortName|Artist|LicenseUrl')),headers=UA),timeout=60).read()
S=[]
for q in ('Mogadishu beach','Berbera Somalia','Laas Geel'):
    for _ in range(12):
        try: j=json.loads(A(q)); break
        except urllib.error.HTTPError as e: time.sleep(int(e.headers.get('Retry-After') or 20)+2)
    for p in j.get('query',{}).get('pages',[]):
        ii=(p.get('imageinfo') or [None])[0]
        if ii: m=ii['extmetadata']; g=lambda k:re.sub('<[^>]+>','',m.get(k,{}).get('value','')); S.append(dict(img=p['title'][5:],w=ii['width'],h=ii['height'],lic=g('LicenseShortName'),lu=g('LicenseUrl'),by=g('Artist')[:80]))
    time.sleep(5)
json.dump(S,open('so.json','w'),ensure_ascii=False)
for s in S: print(s['img'][:80],s['w'],s['h'],s['lic'],flush=True)
r=json.load(open('rank.json'))
for c,i in (('DJ',0),('DZ',2),('NG',0),('SS',0),('CG',0),('GQ',1),('KM',0),('DZ',1),('GQ',0)):
    f=f'wm/{c}_{i}.jpg'
    if not os.path.exists(f): print(c,i,fetch(r[c][i],f),flush=True); time.sleep(3)
for t in ('Somalia (Somaliland), Woqooyi Galbeed, Berbera (1).jpg','Berbera, Somaliland.jpg'):
    e=[s for s in S if s['img']==t][0]; f='wm/SO_%d.jpg'%(0 if '(1)' in t else 1)
    if not os.path.exists(f): print('SO',fetch(e,f),flush=True); time.sleep(3)
print('END')
