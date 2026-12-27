import json,numpy as np,cv2,onnxruntime as ort,math
from tokenizers import Tokenizer
so=ort.SessionOptions(); V=ort.InferenceSession('clip/vision_model_quantized.onnx',so); T=ort.InferenceSession('clip/text_model_quantized.onnx',so); tk=Tokenizer.from_file('clip/tokenizer.json').compile()
P=['a breathtaking travel postcard photo of a famous landmark','a beautiful scenic landscape with mountains and sky','a stunning view of an old town','a beautiful tropical beach with blue water','an ancient temple or castle in a scenic landscape']
Ng=['people posing for a photo','a blurry low quality snapshot','the inside of a room','a close-up of an object','a sign with text','cars on a street','a black and white old photo','food on a table','an animal','a construction site or ugly buildings','a picture taken from an airplane window','a crowd of people','a dull grey foggy photo']
ids=lambda e:list(getattr(e,'ids',e))
def txt(L):
    o=[]
    for s in L: i=np.array([ids(tk.encode(s))],dtype='i8'); r=T.run(None,{k.name:(i if 'ids' in k.name else np.ones_like(i)) for k in T.get_inputs()}); e=[x for x in r if x.ndim==2][0][0]; o.append(e/np.linalg.norm(e))
    return np.array(o)
tp,tn=txt(P),txt(Ng); d=json.load(open('oi_c.json')); mean=np.array([.48145466,.4578275,.40821073],'f4'); sd=np.array([.26862954,.26130258,.27577711],'f4'); oname=V.get_outputs()[0].name
R=json.load(open('rank_oi.json')) if False else {}
def load(r):
    a=cv2.imread(f"oi/{r['ImageID']}.jpg")
    if a is None: return None
    k=(int(r['Rotation']) if r['Rotation']==r['Rotation'] and r['Rotation'] else 0)//90%4
    return np.rot90(a,k).copy() if k else a
n=0
for c,L in d.items():
    ims=[];ok=[]
    for r in L:
        a=load(r)
        if a is None: continue
        h,w=a.shape[:2]
        if h<560 or w/h>2: continue
        s=224/min(h,w); q=cv2.resize(a,(max(224,round(w*s)),max(224,round(h*s))),interpolation=cv2.INTER_AREA); y=(q.shape[0]-224)//2; x=(q.shape[1]-224)//2; hsv=cv2.cvtColor(q,cv2.COLOR_BGR2HSV)
        ims.append(((q[y:y+224,x:x+224,::-1]/255.-mean)/sd).transpose(2,0,1).astype('f4')); ok.append(dict(r,w=w,h=h,sat=float(hsv[...,1].mean()),sharp=float(cv2.Laplacian(cv2.cvtColor(q,cv2.COLOR_BGR2GRAY),cv2.CV_64F).var())))
    if not ims: print('EMPTY',c); continue
    E=np.concatenate([V.run([oname],{V.get_inputs()[0].name:np.stack(ims[i:i+16])})[0] for i in range(0,len(ims),16)]); E/=np.linalg.norm(E,axis=1)[:,None]; sp,sn=E@tp.T,E@tn.T
    for i,r in enumerate(ok): r['s']=float(100*(sp[i].max()-sn[i].max())+(1.6 if r['h']>r['w'] else 0)+min(r['sat'],110)/45+(-3 if r['sat']<28 else 0)+(-2 if r['sharp']<120 else 0)-(0 if r['h']>=680 else 1)); r['e']=E[i].tolist()
    ok.sort(key=lambda r:-r['s']); keep=[]   # 去掉太像的
    for r in ok:
        if all(np.dot(r['e'],k['e'])<.93 for k in keep): keep.append(r)
        if len(keep)==6: break
    for r in keep: r.pop('e')
    R[c]=keep; n+=1
json.dump(R,open('rank_oi.json','w'),ensure_ascii=False); print(n,[c for c in d if len(R.get(c,[]))<3])
