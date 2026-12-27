# 產出 App 用的照片、深度圖、資料。CLIP 分數最高的直式裁切；放大 1.6 倍並去雜訊
import json,cv2,numpy as np,onnxruntime as ort,os,sys,re
__import__("os");R=json.load(open('rank_oi.json')); R2=json.load(open('rank_oi2.json')); WR=json.load(open('rank.json')); O='/home/claude/drink-water/claude/real/w/'
V=ort.InferenceSession('clip/vision_model_quantized.onnx'); D=ort.InferenceSession('/home/claude/real/da.onnx'); mean=np.array([.48145466,.4578275,.40821073]); sd=np.array([.26862954,.26130258,.27577711])
def sal(c):   # 深度＋邊緣找主體位置
    g=cv2.cvtColor(c,cv2.COLOR_BGR2GRAY).astype('f4'); s=cv2.GaussianBlur(np.abs(cv2.Laplacian(g,cv2.CV_32F)),(0,0),9); return s[:int(len(s)*.72)].sum(0)
def crop(a,ar,cx=None):
    h,w=a.shape[:2]; cw=min(w,int(h*ar)); 
    if cw==w: return a[:min(h,int(w/ar))] if h/w>1/ar*1.02 else a
    if cx is None: p=np.concatenate([[0],np.cumsum(sal(a))]); xs=np.arange(0,w-cw+1); m=(p[xs+cw]-p[xs])/p[-1]; m-=.22*np.abs(xs+cw/2-w/2)/(w/2); x=int(xs[m.argmax()])
    else: x=int(np.clip(cx*w-cw/2,0,w-cw))
    return a[:,x:x+cw]
def depth(c):
    h,w=c.shape[:2]; k=602/max(h,w); t=cv2.resize(c,(max(14,round(w*k/14))*14,max(14,round(h*k/14))*14),interpolation=cv2.INTER_AREA)[:,:,::-1]/255.; t=((t-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('f4'); d=D.run(None,{D.get_inputs()[0].name:t})[0].squeeze(); d=(d-d.min())/(np.ptp(d)+1e-6); d=(d**.75*255).astype('u1'); return cv2.GaussianBlur(cv2.resize(cv2.dilate(d,np.ones((5,5))),(w*2//5,h*2//5)),(0,0),1.6)
def out(id,a,cx=None,ar=.76,border=0):
    if border: h,w=a.shape[:2]; b=int(border*min(h,w)); a=a[b:h-b,b:w-b]
    c=crop(a,ar,cx); H=1360; k=H/c.shape[0]
    if k>1: c=cv2.resize(c,None,fx=k,fy=k,interpolation=cv2.INTER_LANCZOS4); f=cv2.bilateralFilter(c,5,14,3); c=cv2.addWeighted(f,1.45,cv2.GaussianBlur(f,(0,0),2.2),-.45,0)
    else: c=cv2.resize(c,None,fx=k,fy=k,interpolation=cv2.INTER_AREA)
    cv2.imwrite(O+id+'.webp',c,[cv2.IMWRITE_WEBP_QUALITY,74]); cv2.imwrite(O+id+'_d.jpg',depth(c),[cv2.IMWRITE_JPEG_QUALITY,84])
    t=cv2.resize(c[:int(c.shape[0]*.14)],(50,20)).mean(); return c.shape[1]/c.shape[0],float(t)
def oi(r): a=cv2.imread(f"oi/{r['ImageID']}.jpg"); k=int(r['Rotation'] if re.match(r'^\d+$',str(r['Rotation'])) else 0)//90%4; return np.rot90(a,k).copy() if k else a
