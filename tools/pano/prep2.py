# 全景 → 方塊貼圖（6 張高畫質＋1 條預覽＋1 條動態遮罩）、天空／水／樹自動辨識、現場光線
import cv2,numpy as np,json,os,sys,onnxruntime as ort
sys.argv,ARG=[sys.argv[0]],sys.argv[1:]
O='out/'; os.makedirs(O,exist_ok=True); PH='/home/claude/pano/src/'
so=ort.SessionOptions(); so.intra_op_num_threads=1; SG=ort.InferenceSession('seg/model.onnx',so)
def face(i,n):
    t=(np.arange(n)+.5)/n*2-1; s,t=np.meshgrid(t,t); o=np.ones_like(s)
    return np.stack([(o,-t,-s),(-o,-t,s),(s,o,t),(s,-o,-t),(s,-t,o),(-s,-t,-o)][i],-1)
def samp(a,d,it=cv2.INTER_LINEAR):
    h,w=a.shape[:2]; d=d/np.linalg.norm(d,axis=-1,keepdims=True); lon=np.arctan2(d[...,0],-d[...,2]); lat=np.arcsin(d[...,1]); p=cv2.copyMakeBorder(a,0,0,8,8,cv2.BORDER_WRAP)
    return cv2.remap(p,((lon/2/np.pi+.5)*w+7.5).astype('f4'),np.clip((.5-lat/np.pi)*h-.5,0,h-1).astype('f4'),it)
def seg(s):       # s：2048×1024；回傳 天空、水、樹 的機率
    W,H=2048,1024; T=np.concatenate([s,s[:,:512]],1); acc=np.zeros((4,H,W),'f4'); y0,y1=100,860
    for x in range(0,W,256):
        c=cv2.resize(T[y0:y1,x:x+512] if x+512<=T.shape[1] else T[y0:y1,-512:],(512,512),interpolation=cv2.INTER_AREA)[:,:,::-1]/255.
        l=SG.run(None,{SG.get_inputs()[0].name:((c-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('f4')})[0][0]; e=np.exp(l-l.max(0)); e/=e.sum(0)
        g=np.stack([e[2],e[[21,26,60,128,113,109,104]].sum(0),e[[4,17,72,66]].sum(0),np.ones_like(e[0])]); wx=np.interp(np.arange(512),[0,128,384,511],[.05,1,1,.05]).astype('f4')
        for q in range(4): r=cv2.resize(g[q],(512,y1-y0))*wx; ix=np.arange(x,x+512)%W; acc[q][y0:y1,ix]+=r
    m=acc[:3]/np.maximum(acc[3],1e-6); m[0,:y0]=m[0,y0:y0+4].mean(0); m[2,:y0]=m[2,y0]; return m
def light(a,h,sunny):
    if h is None:
        j=(cv2.resize(a,(1024,512),interpolation=cv2.INTER_AREA)[...,::-1]/255.).astype('f4')**2.2; L=j.copy(); hh,hw=512,1024
    else: L=h[...,::-1].astype('f4'); hh,hw=L.shape[:2]
    lo=(np.arange(hw)+.5)/hw*2*np.pi-np.pi; la=np.pi/2-(np.arange(hh)+.5)/hh*np.pi; LO,LA=np.meshgrid(lo,la); d=np.stack([np.cos(LA)*np.sin(LO),np.sin(LA),-np.cos(LA)*np.cos(LO)],-1); dw=np.cos(LA)*(2*np.pi/hw)*(np.pi/hh)
    if h is None:
        lum=cv2.GaussianBlur(L.mean(2),(0,0),5)*(LA>.05); t=lum.max()*.985; n,lb,st,ce=cv2.connectedComponentsWithStats((lum>=t).astype('u1')); i=lb[np.unravel_index(lum.argmax(),lum.shape)]; w=(lb==i)*dw; c=(d*w[...,None]).sum((0,1)); c/=np.linalg.norm(c); E=np.array([1.,.93,.80]); Lc=L; ex=1.
        # 天空爆白的地方，實際比照片亮
        Lc=L*(1+1.2*np.clip((L.mean(2)-.75)/.25,0,1)*(LA>0))[...,None]
    else:
        j=(cv2.resize(a,(hw,hh),interpolation=cv2.INTER_AREA)[...,::-1]/255.)**2.2; mid=(np.abs(LA)<1.2)&(j.mean(2)>.02)&(j.mean(2)<.6); ex=float(np.median(j.mean(2)[mid]/np.maximum(L.mean(2)[mid],1e-5))); L=L*ex; lum=L.mean(2); clip=max(2.5,float(np.percentile(lum,99.6))); Lc=L*np.minimum(1,clip/np.maximum(lum,1e-6))[...,None]; Sx=(L-Lc)*dw[...,None]; E=Sx.sum((0,1)); c=(d*Sx.mean(2)[...,None]).sum((0,1)); c/=np.linalg.norm(c)+1e-9
    x,y,z=d[...,0],d[...,1],d[...,2]; Y=[.282095+0*x,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)]
    r3=lambda v:round(float(v),3); return dict(sh=[[r3((Lc[...,q]*w*dw).sum()) for q in range(3)] for w in Y],sun=[r3(v) for v in E],dir=[r3(v) for v in c],up=[r3((Lc[...,q]*np.clip(y,0,None)*dw).sum()) for q in range(3)])
def enc(f,q,cap=400):     # 每面最多約 400 KB：先降品質，碎石草地這種太細的再縮一點尺寸
    for Q,z in((70,1),(60,1),(50,1),(50,.8),(44,.7)):
        w=q if z==1 else cv2.resize(q,None,fx=z,fy=z,interpolation=cv2.INTER_AREA); ok,b=cv2.imencode('.webp',w,[cv2.IMWRITE_WEBP_QUALITY,Q])
        if len(b)<cap*1024: break
    open(f,'wb').write(b)
def load(k,f):
    a=cv2.imread(f); H,W=a.shape[:2]
    if k=='us': b=np.zeros((4864,9728,3),'u1'); b[350:350+H]=a; b[:350]=a[0:1]; b[350+H:]=a[-1:]; a=b
    if a.shape[1]>12000: a=cv2.resize(a,(12000,6000),interpolation=cv2.INTER_AREA)
    return a
def run(k,f,hdr=None,sunny=1):
    a=load(k,f); H,W=a.shape[:2]; s=cv2.resize(a,(2048,1024),interpolation=cv2.INTER_AREA); m=seg(s) if k not in('it','nl','za') else np.zeros((3,1024,2048),'f4')
    n=min(2048,int(round(W/4*1.18/64)*64)); tot=[]
    m=[cv2.GaussianBlur(m[2]*(m[2]>.5),(0,0),2.2),cv2.GaussianBlur((m[1]>.6).astype('f4'),(0,0),1.8),cv2.GaussianBlur(cv2.erode((m[0]>.6).astype('f4'),np.ones((9,9))),(0,0),2.5)]; M=(np.clip(np.stack(m,-1),0,1)*255).astype('u1')
    A={2048:a} ; half=cv2.resize(a,(4096,2048),interpolation=cv2.INTER_AREA)
    for i in range(6):
        N=n if i not in(2,3) else 1024; q=samp(a if N>1024 else half,face(i,N),cv2.INTER_CUBIC); q=cv2.addWeighted(q,1.18,cv2.GaussianBlur(q,(0,0),1.1),-.18,0) if N>1024 else q; enc(O+f'{k}_{i}.webp',q); tot.append(os.path.getsize(O+f'{k}_{i}.webp')//1024)
    lo=cv2.resize(a,(1024,512),interpolation=cv2.INTER_AREA); cv2.imwrite(O+f'{k}_s.webp',np.concatenate([samp(lo,face(i,256)) for i in range(6)],1),[cv2.IMWRITE_WEBP_QUALITY,62]); cv2.imwrite(O+f'{k}_m.webp',np.concatenate([samp(M,face(i,320)) for i in range(6)],1),[cv2.IMWRITE_WEBP_QUALITY,55])
    if k in('it','nl','za'): cv2.imwrite(O+f'{k}_m.webp',np.concatenate([cv2.resize(cv2.imread(f'/home/claude/pano/out/{k}_m{i}.jpg'),(320,320),interpolation=cv2.INTER_AREA) for i in range(6)],1),[cv2.IMWRITE_WEBP_QUALITY,60])
    h=cv2.imread(hdr,cv2.IMREAD_UNCHANGED) if hdr else None; L=light(a,h,sunny); L['n']=n; json.dump(L,open(O+f'{k}.json','w'))
    cv2.imwrite(f'mk_{k}.jpg',cv2.addWeighted(cv2.resize(M,(960,480)),.55,cv2.resize(s,(960,480)),.65,0)[90:390]); d=L['dir']; print(k,W,n,tot,'預覽',os.path.getsize(O+f'{k}_s.webp')//1024,'遮罩',os.path.getsize(O+f'{k}_m.webp')//1024,'太陽 高%d 方位%d'%(np.degrees(np.arcsin(d[1])),np.degrees(np.arctan2(d[0],-d[2]))),flush=True)
POLY=dict(it='venice_sunrise',nl='tears_of_steel_bridge',za='umhlanga_sunrise',jp='ninomaru_teien',cn='xiequ_yuan',cy='bellapais_abbey_ruins',tz='amphitheatre_zanzibar_fort',kz='orbita',va='st_peters_square_night',ua='scythian_tombs_2')
for k in ARG:
    if k in POLY: run(k,PH+POLY[k]+'.jpg',PH+POLY[k]+'.hdr')
    else: run(k,f'src/p_{k}.jpg' if os.path.exists(f'src/p_{k}.jpg') else f'src/c_{k}.jpg')
