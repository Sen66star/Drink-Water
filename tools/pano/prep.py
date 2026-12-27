# 全景 → 6 面方塊貼圖（高畫質＋預覽）、動態遮罩、真實光線資料
import cv2,numpy as np,json,os,sys,onnxruntime as ort
D=ort.InferenceSession('/home/claude/real/da.onnx'); O='out/'
P=dict(it=dict(f='venice_sunrise'),nl=dict(f='tears_of_steel_bridge'),za=dict(f='umhlanga_sunrise'))
def face(i,n):     # WebGL 方塊貼圖的方向定義；x 右、y 上、-z 前（經度 0）
    t=(np.arange(n)+.5)/n*2-1; s,t=np.meshgrid(t,t); o=np.ones_like(s)
    return np.stack([(o,-t,-s),(-o,-t,s),(s,o,t),(s,-o,-t),(s,-t,o),(-s,-t,-o)][i],-1)
def uv(d,w,h):
    d=d/np.linalg.norm(d,axis=-1,keepdims=True); lon=np.arctan2(d[...,0],-d[...,2]); lat=np.arcsin(d[...,1]); return ((lon/2/np.pi+.5)*w-.5).astype('f4'),((.5-lat/np.pi)*h-.5).astype('f4')
def samp(a,d,it=cv2.INTER_AREA):
    h,w=a.shape[:2]; p=np.concatenate([a[:,-8:],a,a[:,:8]],1); x,y=uv(d,w,h); return cv2.remap(p,x+8,np.clip(y,0,h-1),cv2.INTER_LANCZOS4 if it is None else it)
def sky(a):        # 深度最遠＝天空
    m=np.zeros(a.shape[:2],'f4'); W=a.shape[1]; T=np.concatenate([a,a[:,:W//4]],1); acc=np.zeros((a.shape[0],T.shape[1]),'f4')
    for x in range(0,W,W//8):
        c=T[a.shape[0]//8:int(a.shape[0]*.62),x:x+W//4]; H,w=c.shape[:2]; k=602/max(H,w); t=cv2.resize(c,(round(w*k/14)*14,round(H*k/14)*14),interpolation=cv2.INTER_AREA)[:,:,::-1]/255.; t=((t-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('f4'); d=D.run(None,{D.get_inputs()[0].name:t})[0].squeeze(); d=cv2.resize(d,(w,H)); s=(d<d.max()*.012+.02).astype('f4'); r=acc[a.shape[0]//8:int(a.shape[0]*.62),x:x+w]; r[...]=np.maximum(r,s[:,:r.shape[1]])
    m=acc[:,:W]; m[:a.shape[0]//8]=1; m[:,:W//4]=np.maximum(m[:,:W//4],acc[:,W:W+W//4]); m[a.shape[0]//2:]=0; return m
for k in sys.argv[1:] or P:
    f=P[k]['f']; a=cv2.imread(f'src/{f}.jpg'); H,W=a.shape[:2]; s=cv2.resize(a,(2048,1024),interpolation=cv2.INTER_AREA); hsv=cv2.cvtColor(s,cv2.COLOR_BGR2HSV); b,g,r=[s[...,i].astype('f4') for i in range(3)]
    lon=np.linspace(-180,180,2048)[None].repeat(1024,0); lat=np.linspace(90,-90,1024)[:,None].repeat(2048,1)
    sk=sky(s); wa=np.zeros_like(sk); le=np.zeros_like(sk)
    if k=='za': wa=((lat<-.15)&(lat>-13)&(lon>-26)&(lon<158)&(b>r*.90)).astype('f4'); wa=cv2.morphologyEx(cv2.morphologyEx(wa,cv2.MORPH_OPEN,np.ones((3,3))),cv2.MORPH_CLOSE,np.ones((9,9)))
    if k=='nl':
        q=np.zeros((1024,2048),'u1'); X=lambda L:np.array([[(o+180)/360*2048,(90-t)/180*1024] for o,t in L],'i4'); cv2.fillPoly(q,[X([(-122,-6),(-112,-6),(-108,-13),(-100,-20),(-85,-24),(-70,-32),(-60,-42),(-62,-70),(-150,-70),(-179,-36),(-179,-31),(-150,-20),(-132,-11)])],1); cv2.fillPoly(q,[X([(-179,-33),(-179,-60),(-175,-60)])],1); wa=q*((r+g+b)/3<105)*(~((g>r*1.06)&(g>60)&(lat<-24))); wa=wa.astype('f4')
        le=((hsv[...,0]>14)&(hsv[...,0]<42)&(hsv[...,1]>95)&(lat>2)).astype('f4'); le=cv2.morphologyEx(le,cv2.MORPH_CLOSE,np.ones((5,5)))
    m=np.stack([cv2.GaussianBlur(q,(0,0),q_) for q,q_ in((le,2.2),(wa,1.6),(cv2.erode(sk,np.ones((7,7))),2.))],-1); M=(np.clip(m,0,1)*255).astype('u1'); cv2.imwrite(f'm_{k}.jpg',cv2.addWeighted(cv2.resize(M,(1024,512)),.6,cv2.resize(s,(1024,512)),.6,0))
    big=cv2.GaussianBlur(a,(0,0),.6)
    tot=0
    for i in range(6):
        n=2048 if i not in(2,3) else 1024; d=face(i,n); q=samp(a if n==2048 else cv2.resize(a,(4096,2048),interpolation=cv2.INTER_AREA),d,cv2.INTER_CUBIC); cv2.imwrite(O+f'{k}_{i}.webp',q,[cv2.IMWRITE_WEBP_QUALITY,80]); cv2.imwrite(O+f'{k}_s{i}.jpg',samp(cv2.resize(a,(1024,512),interpolation=cv2.INTER_AREA),face(i,256),cv2.INTER_LINEAR),[cv2.IMWRITE_JPEG_QUALITY,80]); cv2.imwrite(O+f'{k}_m{i}.jpg',samp(M,face(i,512),cv2.INTER_LINEAR),[cv2.IMWRITE_JPEG_QUALITY,85]); tot+=os.path.getsize(O+f'{k}_{i}.webp')
    # 光線：HDR → 環境光（球諧）＋太陽
    h=cv2.imread(f'src/{f}.hdr',cv2.IMREAD_UNCHANGED)[...,::-1].astype('f4'); hh,hw=h.shape[:2]; lo=(np.arange(hw)+.5)/hw*2*np.pi-np.pi; la=np.pi/2-(np.arange(hh)+.5)/hh*np.pi; LO,LA=np.meshgrid(lo,la); d=np.stack([np.cos(LA)*np.sin(LO),np.sin(LA),-np.cos(LA)*np.cos(LO)],-1); dw=np.cos(LA)*(2*np.pi/hw)*(np.pi/hh)
    j=(cv2.resize(a,(hw,hh),interpolation=cv2.INTER_AREA)[...,::-1]/255.)**2.2; mid=(np.abs(LA)<1.2)&(j.mean(2)>.02)&(j.mean(2)<.6); ex=float(np.median(j.mean(2)[mid]/np.maximum(h.mean(2)[mid],1e-5))); L=h*ex
    lum=L.mean(2); clip=max(2.5,float(np.percentile(lum,99.6))); scale=np.minimum(1,clip/np.maximum(lum,1e-6))[...,None]; Lc=L*scale; Sx=(L-Lc)*dw[...,None]; E=Sx.sum((0,1)); c=(d*Sx.mean(2)[...,None]).sum((0,1)); c/=np.linalg.norm(c)+1e-9
    x,y,z=d[...,0],d[...,1],d[...,2]; Yb=[.282095+0*x,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)]
    sh=[[float((Lc[...,q]*w*dw).sum()) for q in range(3)] for w in Yb]; up=[float((Lc[...,q]*np.clip(y,0,None)*dw).sum()) for q in range(3)]
    json.dump(dict(sh=sh,sun=[float(v) for v in E],dir=[float(v) for v in c],up=up,ex=ex),open(O+f'{k}.json','w')); print(k,round(tot/1e6,2),'MB ex',round(ex,3),'sunE',E.round(2),'dir el',round(float(np.degrees(np.arcsin(c[1]))),1),'az',round(float(np.degrees(np.arctan2(c[0],-c[2]))),1),'amb up',np.round(up,2))
