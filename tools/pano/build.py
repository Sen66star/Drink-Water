# 40 國設定 → places.js（畫面用）＋ boot.js（最先下載）＋ credits.html（授權）
import json,re,os,sys,html
S=json.load(open('sel0.json')); CM=json.load(open('cm_sel.json')) if os.path.exists('cm_sel.json') else {}
A,E,F,M,O='亞洲','歐洲','非洲','美洲','大洋洲'
# k: 洲,國,地點,時區,緯,經, yaw, go, dist, sun, 其他
C=dict(
tw=(A,'台灣','汐止・金龍湖步道','Asia/Taipei',25.0747,121.6324,3,1,9,.6,dict(snd='birds',lf=.8,home=[11.5,3.0],pot=[-3.5,3.3])),
jp=(A,'日本','名古屋城・二之丸庭園','Asia/Tokyo',35.1849,136.902,-6,3,14,.5,dict(snd='birds',lf=.8,warm=1)),
cn=(A,'中國','北京頤和園・諧趣園','Asia/Shanghai',39.9991,116.276,52,95,8,.8,dict(snd='birds',lf=.6,run=[[72,4.2],[95,5],[150,14]])),
th=(A,'泰國','大城・瑪哈泰寺遺跡','Asia/Bangkok',14.357,100.5672,-44,-24,30,.15,dict(snd='birds',cl=.09)),
my=(A,'馬來西亞','檳城・山中廟宇','Asia/Kuala_Lumpur',5.3237,100.2424,-26,-17,13,.5,dict(snd='birds',cl=.09)),
ph=(A,'菲律賓','宿霧・定光寶殿','Asia/Manila',10.3341,123.888,48,62,11,.12,dict(snd='birds',cl=.10)),
in_=(A,'印度','奧里薩邦・椰林湖畔','Asia/Kolkata',19.5465,84.8607,-50,-60,26,.45,dict(snd='birds',cl=.08)),
kz=(A,'哈薩克','阿拉木圖・天山山路','Asia/Almaty',43.0557,76.976,9,13,32,.12,dict(snd='wind')),
ge=(A,'喬治亞','高加索・烏樹故里','Asia/Tbilisi',42.9188,43.019,14,8,30,.15,dict(snd='wind',cl=.08)),
it=(E,'義大利','威尼斯・聖馬可廣場','Europe/Rome',45.4335,12.3403,-20,-14,34,1.35,dict(snd='lagoon',warm=1)),
nl=(E,'荷蘭','阿姆斯特丹・運河橋','Europe/Amsterdam',52.376,4.898,130,142,30,.05,dict(snd='canal',leaves=90,lf=1)),
va=(E,'梵蒂岡','聖彼得廣場的夜晚','Europe/Rome',41.902,12.457,-72,-80,34,.1,dict(snd='town',birds=0)),
es=(E,'西班牙','塞維亞・皇家騎士鬥牛場','Europe/Madrid',37.386,-5.9984,40,30,34,.95,dict(snd='town')),
pt=(E,'葡萄牙','亞速群島・七城湖','Atlantic/Azores',37.8643,-25.7905,-90,-107,28,.7,dict(snd='wind')),
fr=(E,'法國','諾曼第・象鼻海岸','Europe/Paris',49.7068,.198,-22,2,30,.15,dict(snd='sea')),
gb=(E,'英國','多塞特・侏羅紀海岸','Europe/London',50.7256,-2.8435,25,20,14,.4,dict(snd='sea',cl=.10)),
ie=(E,'愛爾蘭','凱爾斯修道院','Europe/Dublin',52.5389,-7.266,-72,-42,26,.9,dict(snd='birds')),
de=(E,'德國','萊茵蘭－普法茲・田野小路','Europe/Berlin',49.5649,7.7357,4,2,26,.9,dict(snd='birds')),
lu=(E,'盧森堡','盧森堡市・自由大道','Europe/Luxembourg',49.6054,6.1294,-126,-164,30,.9,dict(snd='town',cl=.08)),
ch=(E,'瑞士','尚佩里・阿爾卑斯雪坡','Europe/Zurich',46.2051,6.849,12,20,22,1,dict(snd='wind')),
at=(E,'奧地利','呂納湖・高山湖泊','Europe/Vienna',47.0493,9.7421,4,0,20,1,dict(snd='wind')),
pl=(E,'波蘭','什切青・瓦維赫羅布雷廣場','Europe/Warsaw',53.4298,14.5656,-64,-40,24,.45,dict(snd='town',cl=.09)),
cz=(E,'捷克','布爾諾・紅磚老廠街區','Europe/Prague',49.1877,16.6155,4,22,26,.3,dict(snd='town',cl=.08)),
sk=(E,'斯洛伐克','布拉提斯拉瓦・森林石板路','Europe/Bratislava',48.1798,17.0729,5,0,30,.15,dict(snd='birds',lf=.8)),
hu=(E,'匈牙利','塔塔・春天的公園','Europe/Budapest',47.6501,18.333,-86,-91,28,.5,dict(snd='birds',lf=.9,pit=-8,dn=-10)),
si=(E,'斯洛維尼亞','馬里博爾・德拉瓦河畔','Europe/Ljubljana',46.5565,15.6449,34,8,30,1,dict(snd='town',pot=[27,3.3],home=[42,3.1])),
hr=(E,'克羅埃西亞','烏格連島・亞得里亞海灣','Europe/Zagreb',44.036,15.1296,-8,-33,16,.3,dict(snd='sea',cl=.08)),
ro=(E,'羅馬尼亞','克盧日・聯合廣場','Europe/Bucharest',46.7694,23.59,58,26,32,.15,dict(snd='town')),
md=(E,'摩爾多瓦','奇西瑙・林間步道','Europe/Chisinau',47.0134,28.7975,5,0,9,.75,dict(snd='birds',lf=.7)),
ua=(E,'烏克蘭','羅姆內・黃昏的草原','Europe/Kyiv',50.7,33.6,28,20,36,.5,dict(snd='wind',warm=1,cl=.07)),
gr=(E,'希臘','克里特島・小漁港','Europe/Athens',35.5455,23.7795,-28,-58,30,1,dict(snd='lagoon')),
cy=(E,'賽普勒斯','貝拉佩斯修道院遺跡','Asia/Nicosia',35.3074,33.3558,34,36,18,.1,dict(snd='wind',birds=0)),
no=(E,'挪威','羅弗敦・雷訥布林根山頂','Europe/Oslo',67.9278,13.0714,125,121,6,.5,dict(snd='wind')),
se=(E,'瑞典','梅拉倫湖畔','Europe/Stockholm',59.7842,17.6465,-14,5,20,.9,dict(snd='birds')),
dk=(E,'丹麥','日德蘭・鄉間小河橋','Europe/Copenhagen',55.4348,9.1092,74,72,30,.3,dict(snd='birds',cl=.09)),
be=(E,'比利時','布魯塞爾・證券交易所廣場','Europe/Brussels',50.848,4.3512,18,2,16,.15,dict(snd='town')),
za=(F,'南非','烏姆蘭加海灘的日出','Africa/Johannesburg',-29.727,31.087,40,-13,36,2,dict(snd='sea',warm=1,wave=1,cl=.16,soft=1,run=[[44,5],[14,11],[-13,36]])),
tz=(F,'坦尚尼亞','尚吉巴・石頭城古堡','Africa/Dar_es_Salaam',-6.1613,39.1894,-52,-44,8,.5,dict(snd='birds',cl=.09)),
ma=(F,'摩洛哥','撒哈拉・梅爾祖卡沙丘','Africa/Casablanca',31.1448,-3.968,-8,-22,34,.4,dict(snd='wind',soft=1,cl=.09)),
us=(M,'美國','亞利桑那・塞多納紅岩','America/Phoenix',34.8796,-111.8117,8,22,8,1,dict(snd='wind',cl=.09)),
br=(M,'巴西','歐魯普雷圖・殖民古城','America/Sao_Paulo',-20.385,-43.5036,12,34,20,.12,dict(snd='town',pit=-6,dn=-7)),
nz=(O,'紐西蘭','基督城・雅芳河畔','Pacific/Auckland',-43.5281,172.6353,6,4,26,.7,dict(snd='birds')),
kg=(A,'吉爾吉斯','伊塞克湖・童話峽谷','Asia/Bishkek',42.155,77.353,0,0,20,.9,dict(snd='wind')),
kh=(A,'柬埔寨','金邊・中央市場','Asia/Phnom_Penh',11.5696,104.921,0,0,20,.5,dict(snd='town')),
am=(A,'亞美尼亞','葉里溫・共和國廣場','Asia/Yerevan',40.1777,44.5126,0,0,20,.3,dict(snd='town')),
mx=(M,'墨西哥','墨西哥城・憲法廣場','America/Mexico_City',19.4326,-99.1332,0,0,20,.9,dict(snd='town')),
cl=(M,'智利','聖地牙哥・公民廣場','America/Santiago',-33.4436,-70.6538,0,0,20,.9,dict(snd='town')),
ca=(M,'加拿大','尼加拉瀑布','America/Toronto',43.0797,-79.0785,0,0,14,.9,dict(snd='sea')),
is_=(E,'冰島','黃金瀑布','Atlantic/Reykjavik',64.3271,-20.1199,0,0,14,.3,dict(snd='sea')),
)
DROP=set(sys.argv[1].split(',')) if len(sys.argv)>1 else {'be','cz'}
FLAG=lambda k:''.join(chr(0x1F1E6+ord(c)-97) for c in k[:2])
PH=dict(it='venice_sunrise',nl='tears_of_steel_bridge',za='umhlanga_sunrise',jp='ninomaru_teien',cn='xiequ_yuan',cy='bellapais_abbey_ruins',tz='amphitheatre_zanzibar_fort',kz='orbita',va='st_peters_square_night',ua='scythian_tombs_2')
PX=dict(ie='IE19',tw='TW3',es='a88',fr='a95',at='b17',ch='b60',pl='b312',ro='b329',ma='a192',th='b360',in_='a145',us='b394',gb='b136',hr='b168',si='b345',sk='b356',my='b273',pt='b320',no='b291',de='b88',ge='b146',gr='b162',hu='a136',ph='a256',cz='b82',md='b257',lu='a185',nz='b297',br='a46',dk='b97',se='b340',be='a26')
LIC={'CC-BY-SA-4.0':('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'),'etalab-2.0':('Licence Ouverte 2.0','https://www.etalab.gouv.fr/licence-ouverte-open-licence/')}
P={}; T=[]
for k,(a,c,s,tz,la,lo,yaw,go,far,sun,o) in C.items():
    f=k.strip('_')
    if f in DROP or not os.path.exists(f'out/{f}.json'): continue
    if k in PH: by='Poly Haven・CC0'; T.append((c,s,'Poly Haven',f'https://polyhaven.com/a/{PH[k]}','CC0（公眾領域）','https://creativecommons.org/publicdomain/zero/1.0/'))
    elif k in PX and not (k in ('br',) and os.path.exists('out/.brc')):
        q=S[PX[k]]; n=re.sub(r'@.*','',(q['by'].split(',')[0]).strip()); l=LIC[q['lic']]; by=f'{n}・Panoramax・{l[0]}'; T.append((c,s,n+'（Panoramax）',f"https://api.panoramax.xyz/?focus=pic&pic={q['id']}",*l))
    else:
        q=CM[k]; n=html.unescape(re.sub(r'<[^>]+>','',q['m'].get('Artist',''))).strip(); l=q['m']['LicenseShortName']; u=re.search(r'(\d\.\d)',l); by=f'{n}・Wikimedia・{l}'; T.append((c,s,n+'（Wikimedia Commons）','https://commons.wikimedia.org/wiki/'+q['title'].replace(' ','_'),l,'https://creativecommons.org/publicdomain/zero/1.0/' if l=='CC0' else f"https://creativecommons.org/licenses/{'by-sa' if 'SA' in l else 'by'}/{u.group(1)}/"))
    L=json.load(open(f'out/{f}.json')); L.pop('ex',None); sg=1 if go>=yaw-.01 else -1
    d=dict(a=a,c=c,f=FLAG(f),s=s,tz=tz,la=la,lo=lo,yaw=yaw,pit=o.get('pit',-9),pot=o.get('pot',[yaw-7,3.3]),home=o.get('home',[yaw+8,3.1]),chick=[[o.get('pot',[yaw-7])[0]-7.5,2.75],[o.get('pot',[yaw-7])[0]+6,2.45]],run=o.get('run',[[yaw+8+(go-yaw-8)*.12,min(5,far*.62)],[yaw+8+(go-yaw-8)*.7,min(12,far*.85)],[go,far]]),sun=sun,birds=[o.get('birds',4),yaw+10,60],sound=o['snd'],by=by,L=L)
    for q in('cl','lf','warm','wave','soft','leaves','dn'):
        if q in o: d[q]=o[q]
    P[f]=d
W='/home/claude/drink-water/claude/pano/'; os.makedirs('/home/claude/spirit',exist_ok=True)
open('/home/claude/spirit/places.js','w').write('export default '+json.dumps(P,ensure_ascii=False,separators=(',',':'))+';')
import math
NV=[(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]
def top(y): r=math.radians; d=(math.sin(r(y))*math.cos(r(9)),-math.sin(r(9)),-math.cos(r(y))*math.cos(r(9))); return sorted(range(6),key=lambda i:-sum(a*b for a,b in zip(NV[i],d)))[:2]
# 洗牌順序固定：同一天每個人因為「自己的號碼」不同，會落在不同國家
ks=list(P); import random; random.Random(20).shuffle(ks)
boot='''/* 最先執行的小檔：決定今天去哪一國，馬上開始抓照片，不等主程式 */
(()=>{const O=%s,F=%s;let me=0;try{me=+localStorage.panoMe;if(!(me>=0&&localStorage.panoMe))localStorage.panoMe=me=Math.floor(Math.random()*O.length)}catch{}
const d=new Date,day=Math.floor((d-d.getTimezoneOffset()*6e4)/864e5),q=new URLSearchParams(location.search).get("p"),k=F[q]?q:O[(day+me)%%O.length];window.__k=k;window.__order=O;const p=window.__pre={};
const g=(s,i)=>{const u=`pano/${k}_${s}.webp`;return(p[u]=fetch(u,{priority:i?"low":"high"})).catch(()=>{})};
const go=()=>Promise.all([g("s",0),g("m",0)]).then(()=>{const u=`pano/${k}_${F[k][0]}.webp`;if(!window.__took)g(F[k][0],1)});
if(!self.caches)go();else caches.open("pano-v2").then(c=>c.match(`pano/${k}_s.webp`)).then(h=>h||go(),go)})();
'''%(json.dumps(ks,separators=(',',':')),json.dumps({k:top(v['yaw']) for k,v in P.items()},separators=(',',':')))
open('boot.js','w').write(boot)
rows=''.join(f'<li><b>{html.escape(c)}・{html.escape(s)}</b><br><a href="{html.escape(u)}" rel="noopener noreferrer">{html.escape(n)}</a>・<a href="{html.escape(lu)}" rel="noopener noreferrer">{html.escape(l)}</a></li>' for c,s,n,u,l,lu in T)
open('credits.html','w').write(f'''<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><title>照片來源與授權</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>body{{margin:0 auto;max-width:640px;padding:24px 18px 60px;font:16px/1.6 -apple-system,"PingFang TC","Noto Sans TC",sans-serif;color:#17263a;background:#f4f7fb}}h1{{font-size:24px}}ul{{list-style:none;padding:0}}li{{background:#fff;border-radius:12px;padding:12px 14px;margin:0 0 8px}}a{{color:#1769b8}}</style></head><body><h1>照片來源與授權</h1><p>{len(T)} 個國家都是真實拍攝的 360 度照片。原圖經過裁成方塊貼圖、縮小、壓縮與少量銳利化；採 CC BY-SA 的改作圖同樣以 CC BY-SA 分享。天氣資料：<a href="https://open-meteo.com/" rel="noopener noreferrer">Open-Meteo</a>。</p><ul>{rows}</ul></body></html>''')
print(len(P),sorted(P)); 
