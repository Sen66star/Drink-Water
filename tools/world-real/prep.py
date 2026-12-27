# 照片裁切＋深度圖
import cv2, numpy as np, onnxruntime as ort
C=dict(gr=(0,1.0,1),jp=(2080,.78,1),eg=(0,.666,1),pe=(1330,.72,.97),ch=(1400,.76,1))
s=ort.InferenceSession('da.onnx'); inp=s.get_inputs()[0].name
import os; os.makedirs('w',exist_ok=True); sh=[]
for k,(x,ar,z) in C.items():
    a=cv2.imread(f'ph/{k}.jpg'); h=int(a.shape[0]*z); w=min(int(h*ar),a.shape[1]-x); c=a[:h,x:x+w]; H=1500; W=round(H*w/h)
    if k=='pe': c=np.clip(c*np.array([.93,.98,1.04]),0,255).astype('u1')
    c=cv2.resize(c,(W,H),interpolation=cv2.INTER_AREA)
    t=cv2.cvtColor(cv2.resize(c,(W//28*14,H//28*14),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype('f4')/255; t=((t-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('f4')
    d=s.run(None,{inp:t})[0].squeeze(); d=(d-d.min())/(d.max()-d.min()); print(k,c.shape,d.shape,np.percentile(d,[5,50,95]).round(2))
    d8=(d**.75*255).astype('u1'); d8=cv2.dilate(d8,np.ones((5,5))); d8=cv2.GaussianBlur(cv2.resize(d8,(W*2//5,H*2//5)),(0,0),1.6)
    cv2.imwrite(f'w/{k}.webp',c,[cv2.IMWRITE_WEBP_QUALITY,80]); cv2.imwrite(f'w/{k}_d.png',d8); cv2.imwrite(f'w/{k}_d.jpg',d8,[cv2.IMWRITE_JPEG_QUALITY,88]); os.remove(f'w/{k}_d.png'); print(os.path.getsize(f'w/{k}.webp')//1024,os.path.getsize(f'w/{k}_d.jpg')//1024,'KB')
    sh.append(np.hstack([cv2.resize(c,(W//3,500)),cv2.cvtColor(cv2.resize(d8,(80,500)),cv2.COLOR_GRAY2BGR)]) )
cv2.imwrite('d.jpg',np.hstack(sh))
