// 置身其中：360 度實景＋真實光線。所有檔案都在自己的網站。
import * as T from "three";
import {Spirit,leafGeo} from "./spirit3.js";
import {Chick} from "./chick3.js";
performance.mark("js");
import P from "./places.js";
const $=i=>document.getElementById(i), wait=ms=>new Promise(r=>setTimeout(r,ms)), R=Math.PI/180, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
/* 40 國的資料在 places.js（由 tools/pano/build.py 產生）：yaw 一開始看的方向、go 跑出去的路線、sun 站的地方照得到多少太陽 */
const KS=Object.keys(P);
const EYE=1.55, pos=([a,d],y=-EYE)=>new T.Vector3(Math.sin(a*R)*d,y,-Math.cos(a*R)*d);
const cv=$("gl"), rd=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:"high-performance"}); rd.toneMapping=T.NoToneMapping; rd.shadowMap.enabled=true; rd.shadowMap.type=T.PCFSoftShadowMap; rd.autoClear=false;
const sc=new T.Scene(), bg=new T.Scene(), cam=new T.PerspectiveCamera(72,.5,.05,400);
/* ---------- 實景：雲會飄、水會動、葉子會晃 ---------- */
const U={C:{value:null},L:{value:null},M:{value:null},hf:{value:[0,0,0,0,0,0]},all:{value:0},t:{value:0},fade:{value:0},za:{value:0},cl:{value:0},lf:{value:.4}};
const sky=new T.Mesh(new T.BoxGeometry(20,20,20),new T.ShaderMaterial({side:T.BackSide,depthTest:false,depthWrite:false,uniforms:U,vertexShader:"varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}",fragmentShader:`
varying vec3 d;uniform samplerCube C,L,M;uniform float hf[6],all,t,fade,za,cl,lf;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 S(vec3 v){ if(all>.5) return textureCube(C,v).rgb; vec3 a=abs(v); float m=max(a.x,max(a.y,a.z)), k=a.x+a.y+a.z-m-min(a.x,min(a.y,a.z)); float w=m==a.x?(v.x>0.?hf[0]:hf[1]):m==a.y?(v.y>0.?hf[2]:hf[3]):(v.z>0.?hf[4]:hf[5]); w*=smoothstep(.998,.95,k/m); vec3 l=textureCube(L,v).rgb; return w>0.?mix(l,textureCube(C,v).rgb,w):l; }
vec3 ry(vec3 v,float a){float s=sin(a),c=cos(a);return vec3(c*v.x-s*v.z,v.y,s*v.x+c*v.z);}
void main(){ vec3 v=normalize(d); vec3 m=textureCube(M,v).rgb; vec3 c;     // m：r 天空、g 水、b 葉子（jpg 存成 bgr 已換回）
 vec2 a=vec2(atan(v.x,-v.z),asin(v.y));
 if(m.b>.04){ vec2 q=a*vec2(26.,30.); vec2 w=vec2(n(q+vec2(t*.9,0.))-.5,n(q.yx+vec2(0.,t*.8))-.5)*(.6+.4*sin(t*.7+a.x*3.)); c=S(normalize(v+vec3(w.x*cos(a.x),w.y,w.x*sin(a.x))*.0075*lf*m.b)); }
 else if(m.g>.04){ float dist=1./max(.012,-v.y); vec2 g=vec2(v.x,v.z)*dist;
   if(za>.5){ float p1=fract(t/7.),p2=fract(t/7.+.5); float k=abs(p1*2.-1.); vec3 f=vec3(0.,-1.,0.); float am=.016*smoothstep(.0,.10,-v.y+.012);      // 浪往岸上推
     vec2 r=(vec2(n(g*.55+vec2(0.,t*.35)),n(g*.7-vec2(t*.3,0.)))-.5)*.010*min(1.,-v.y*14.); vec3 b=vec3(r.x,r.y*.5,0.);
     vec3 v1=normalize(v-f*am*(p1-.5)+b),v2=normalize(v-f*am*(p2-.5)+b); vec3 c1=S(v1),c2=S(v2),c0=S(v); c1=mix(c0,c1,step(.35,textureCube(M,v1).g)); c2=mix(c0,c2,step(.35,textureCube(M,v2).g)); c=mix(c1,c2,k); c+=pow(n(g*vec2(3.1,3.1)+t*1.3)*n(g*2.3-t),5.)*vec3(1.,.85,.6)*.9*m.g; }
   else { vec2 r=vec2(n(g*3.+vec2(t*.7,t*.4))-.5,n(g*3.4-vec2(t*.5,t*.8))-.5)+.5*(vec2(n(g*9.+t),n(g*8.-t))-.5); vec3 w=normalize(v+vec3(r.x,r.y*.7,r.x*.4)*.017*m.g); c=S(w); if(textureCube(M,w).g<.3) c=S(v); }
 } else if(m.r>.04&&cl>.0){ float T0=46.; float p1=fract(t/T0),p2=fract(t/T0+.5); float A=cl; vec3 b=S(v),q1=ry(v,A*(p1-.5)),q2=ry(v,A*(p2-.5)); vec3 c1=mix(b,S(q1),smoothstep(.3,.9,textureCube(M,q1).r)),c2=mix(b,S(q2),smoothstep(.3,.9,textureCube(M,q2).r)); c=mix(b,mix(c1,c2,abs(p1*2.-1.)),m.r); }
 else c=S(v);
 gl_FragColor=vec4(mix(vec3(.93,.95,.98),c,fade),1.); }`})); sky.frustumCulled=false; bg.add(sky);

/* ---------- 光線 ---------- */
const probe=new T.LightProbe(), sun=new T.DirectionalLight("#fff",1); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.radius=5; sun.shadow.blurSamples=12; sun.shadow.bias=-.0006; sun.shadow.normalBias=.02; const sk=sun.shadow.camera; sk.left=sk.bottom=-3; sk.right=sk.top=3; sk.near=.5; sk.far=30; sc.add(probe,sun,sun.target);
const amb=new T.DirectionalLight("#fff",0); sc.add(amb);
const floor=new T.Mesh(new T.PlaneGeometry(160,160),new T.ShadowMaterial({opacity:.4,color:"#0a0806"})); floor.rotation.x=-Math.PI/2; floor.position.y=-EYE; floor.receiveShadow=true; sc.add(floor);
const blobT=(()=>{ const c=document.createElement("canvas"); c.width=c.height=128; const g=c.getContext("2d"), q=g.createRadialGradient(64,64,4,64,64,62); q.addColorStop(0,"rgba(0,0,0,.85)"); q.addColorStop(.35,"rgba(0,0,0,.50)"); q.addColorStop(.7,"rgba(0,0,0,.14)"); q.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=q; g.fillRect(0,0,128,128); return new T.CanvasTexture(c); })();
const blob=w=>{ const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:blobT,transparent:true,depthWrite:false,color:"#080605"})); m.rotation.x=-Math.PI/2; m.position.y=-EYE+.004; m.scale.setScalar(w); sc.add(m); return m; };   // 腳底貼地的陰影

/* ---------- 角色 ---------- */
const S=new Spirit(sc), SZ=.245; S.size=SZ; const teaB=blob(.8);
const pot=new T.Group(), potB=blob(.86); sc.add(pot);
{ const pts=[[0,0],[.55,0],[.80,.07],[1,.35],[1.08,.68],[1,.98],[.9,1.1],[.94,1.16],[1.03,1.22],[1.03,1.33],[.94,1.38],[.85,1.33],[.82,1.18],[.82,1.1]].map(p=>new T.Vector2(...p)), cr=new T.SplineCurve(pts).getPoints(70).map(p=>new T.Vector2(Math.max(0,p.x),p.y));
  const m=new T.Mesh(new T.LatheGeometry(cr,64),new T.MeshPhysicalMaterial({color:"#e9dcc4",roughness:.32,clearcoat:.5,clearcoatRoughness:.25,side:T.DoubleSide})); m.castShadow=m.receiveShadow=true; pot.add(m);
  const soil=new T.Mesh(new T.CircleGeometry(.86,40),new T.MeshStandardMaterial({color:"#3b281a",roughness:1})); soil.rotation.x=-Math.PI/2; soil.position.y=1.18; soil.receiveShadow=true; pot.add(soil);
  const cg=new T.IcosahedronGeometry(.055,1), cm=new T.InstancedMesh(cg,new T.MeshStandardMaterial({color:"#4a3423",roughness:1}),150), o=new T.Object3D; for(let i=0;i<150;i++){ const a=i*2.4, q=.80*Math.sqrt((i+.5)/150); o.position.set(Math.cos(a)*q,1.19,Math.sin(a)*q); o.scale.setScalar(.5+((i*37)%10)/10); o.updateMatrix(); cm.setMatrixAt(i,o.matrix); } pot.add(cm); pot.scale.setScalar(.245); }
const plant=new T.Group(); plant.position.y=1.15; pot.add(plant);
{ const lm=new T.MeshPhysicalMaterial({color:"#4c9a2c",roughness:.5,clearcoat:.25,side:T.DoubleSide}), l2=lm.clone(); l2.color.set("#69b23a"); const st=new T.Mesh(new T.CylinderGeometry(.045,.07,1,12),new T.MeshStandardMaterial({color:"#86b944",roughness:.6})); st.position.y=.45; st.castShadow=true; plant.add(st);
  for(const [y,L,w,a,u,m] of [[.42,.82,.30,.3,.12,lm],[.47,.82,.30,2.95,.12,lm],[.90,1.2,.46,.12,.40,l2],[.90,1.2,.46,3.05,.40,l2],[.93,.62,.2,1.5,1.0,l2]]){ const g=new T.Group(); g.position.y=y; g.rotation.y=a; const q=new T.Mesh(leafGeo(L,w),m); q.rotation.z=u; q.castShadow=true; g.add(q); plant.add(g); } }
const UP=new T.Vector3(0,1,0), dv=new T.Vector3;
const chicks=["yellow","white"].map((k,i)=>{ const c=new Chick(sc,k); c.sz=i?.33:.37; c.root.scale.setScalar(c.sz); c.blob=blob(.46); return c; });

/* ---------- 飛鳥、落葉 ---------- */
const birdG=new T.BufferGeometry(); birdG.setAttribute("position",new T.Float32BufferAttribute([0,0,-.13, 0,0,.10, 1,0,.22,  0,0,-.13, -1,0,.22, 0,0,.10],3)); const birds=[]; for(let i=0;i<8;i++){ const m=new T.Mesh(birdG.clone(),new T.MeshBasicMaterial({color:"#3b4048",side:T.DoubleSide,transparent:true,opacity:.85})); m.visible=false; sc.add(m); birds.push(m); }
const LV=110, lg=new T.PlaneGeometry(.055,.075), leaves=new T.InstancedMesh(lg,new T.MeshStandardMaterial({color:"#e8b92c",roughness:.9,side:T.DoubleSide}),LV); leaves.visible=false; leaves.frustumCulled=false; sc.add(leaves); const lf=[...Array(LV)].map((_,i)=>({a:Math.random()*360,d:1.6+Math.random()*9,y:Math.random()*6,s:.35+Math.random()*.4,p:Math.random()*9})), ob=new T.Object3D;
const dust=[]; const dm=new T.SpriteMaterial({map:blobT,transparent:true,depthWrite:false,color:"#c9b397",opacity:0}); for(let i=0;i<10;i++){ const s=new T.Sprite(dm.clone()); s.visible=false; sc.add(s); dust.push({s,t:9}); }

/* ---------- 載入：小預覽先出現，再由正在看的那一面開始變清楚 ---------- */
const gl=rd.getContext(), CN="pano-v2", KEEP=6, box=()=>self.caches?caches.open(CN).catch(()=>null):Promise.resolve(null);
const wake=window.__pre||{}, pre=(u)=>{ const p=wake[u]; delete wake[u]; return p; };
async function blobOf(u,o={}){ const c=await box(); try{ const h=await c?.match(u); if(h) return await h.blob(); }catch{} const r=await (pre(u)||fetch(u,o)); if(!r.ok) throw Error(r.status); c?.put(u,r.clone()).catch(()=>{}); return r.blob(); }
const bmp=async b=>{ if(self.createImageBitmap) try{ return await createImageBitmap(b,{premultiplyAlpha:"none",colorSpaceConversion:"none"}); }catch{ try{ return await createImageBitmap(b); }catch{} } return new Promise((ok,no)=>{ const g=new Image, u=URL.createObjectURL(b); g.onload=()=>{ URL.revokeObjectURL(u); ok(g); }; g.onerror=no; g.src=u; }); };
async function strip(u){ const g=await bmp(await blobOf(u)), n=g.height, im=[...Array(6)].map((_,i)=>{ const c=document.createElement("canvas"); c.width=c.height=n; c.getContext("2d").drawImage(g,i*n,0,n,n,0,0,n,n); return c; }); g.close?.(); const t=new T.CubeTexture(im); t.colorSpace=T.NoColorSpace; t.generateMipmaps=false; t.minFilter=t.magFilter=T.LinearFilter; t.needsUpdate=true; return t; }
/* 高畫質貼圖自己上傳，一面好了就換一面，不用等六面 */
function cubeRaw(n){ const t=new T.CubeTexture(), g=gl.createTexture(); rd.state.bindTexture(gl.TEXTURE_CUBE_MAP,g); gl.texStorage2D(gl.TEXTURE_CUBE_MAP,1,gl.RGBA8,n,n); for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP,a,b); const q=rd.properties.get(t); q.__webglTexture=g; q.__webglInit=true; t.userData={n,g}; return t; }
function put(t,i,im){ const n=t.userData.n; if(im.width!==n){ const c=document.createElement("canvas"); c.width=c.height=n; const x=c.getContext("2d"); x.imageSmoothingQuality="high"; x.drawImage(im,0,0,n,n); im.close?.(); im=c; } rd.state.bindTexture(gl.TEXTURE_CUBE_MAP,t.userData.g); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,im); im.close?.(); }
const drop=t=>{ if(t?.userData?.g){ gl.deleteTexture(t.userData.g); rd.state.reset(); rd.properties.remove(t); } else t?.dispose?.(); };
const NV=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]], order=(y,p=-9)=>{ const d=[Math.sin(y*R)*Math.cos(p*R),Math.sin(p*R),-Math.cos(y*R)*Math.cos(p*R)]; return [0,1,2,3,4,5].sort((a,b)=>NV[b].reduce((s,v,i)=>s+v*d[i],0)-NV[a].reduce((s,v,i)=>s+v*d[i],0)); };
let hq=[0,0,0,0,0,0], upQ=[];
async function faces(k,t){ window.__took=1; const o=order(cur.yaw); let left=6; const get=i=>{ const q=blobOf(`pano/${k}_${i}.webp`,{priority:i===o[0]?"high":"low"}); q.catch(()=>{}); return q; }, one=async q=>{ const i=q.i, g=await bmp(await q.b); await new Promise(r=>upQ.push(()=>{ if(U.C.value===t){ put(t,i,g); hq[i]=1; performance.mark("face"+i); } else g.close?.(); r(); })); if(!--left&&K===k){ $("hq").textContent=""; document.body.dataset.sharp=k; idle(k); } }; const A=o.slice(0,2).map(i=>({i,b:get(i)})); const B=Promise.all(A.map(x=>x.b)).then(()=>o.slice(2).map(i=>({i,b:get(i)}))); B.catch(()=>{}); await one(A[0]); await one(A[1]); for(const x of await B) await one(x); }
/* 看完這一國，趁空先把下一國抓好；只留最近幾國，不佔手機空間 */
async function idle(k){ await wait(1500); if(K!==k) return; const c=await box(); if(!c) return; let L=[]; try{ L=JSON.parse(localStorage.panoRecent||"[]"); }catch{} const nx=nextOf(k); L=[nx,k,...L.filter(x=>x!==k&&x!==nx)]; for(const x of L.splice(KEEP)) for(const s of ["s","m",0,1,2,3,4,5]) c.delete(`pano/${x}_${s}.webp`); try{ localStorage.panoRecent=JSON.stringify(L); }catch{} const n=navigator.connection; if(n?.saveData||/2g/.test(n?.effectiveType||"")) return; for(const s of ["s","m",...order(P[nx].yaw)]){ if(K!==k) return; await blobOf(`pano/${nx}_${s}.webp`,{priority:"low"}).catch(()=>{}); } }
const nextOf=k=>{ const o=window.__order||KS; return o[(o.indexOf(k)+1)%o.length]; };
const lin=(v,k=1)=>new T.Color().setRGB(v[0]*k,v[1]*k,v[2]*k,T.LinearSRGBColorSpace);
let cur=null, K="", busy=true, env=null, req=0; const pm=new T.PMREMGenerator(rd);
async function go(k){
  const id=++req; busy=true; mood.snd(null); $("say").classList.remove("on"); $("sheet").classList.remove("on"); document.body.classList.add("fly"); fadeTo=0; const p=P[k], L=p.L;
  let lo,ma; try{ [lo,ma]=await Promise.all([strip(`pano/${k}_s.webp`),strip(`pano/${k}_m.webp`),wait(U.fade.value>.1?320:0)]); }catch{ if(id===req){ say("照片沒有載入成功，請檢查網路再試一次。"); busy=false; document.body.classList.remove("fly"); fadeTo=1; } return; } if(id!==req) return;
  performance.mark("strip"); for(const o of [U.L.value,U.M.value,U.C.value]) if(o) drop(o); hq=[0,0,0,0,0,0]; U.hf.value.fill(0); U.all.value=0; U.L.value=lo; U.M.value=ma; const hi=U.C.value=cubeRaw(L.n); U.za.value=p.wave?1:0; U.cl.value=p.cl||0; U.lf.value=p.lf||.4; cur=p; K=k; $("hq").textContent="變清楚中…";
  faces(k,hi).catch(()=>{ if(K===k) $("hq").textContent="網路較慢，先看簡易版"; });
  probe.sh.coefficients.forEach((c,i)=>c.set(...L.sh[i])); const E=Math.max(...L.sun,.001), d=new T.Vector3(...L.dir); d.y=Math.max(d.y,.20); d.normalize(); sun.userData.d=d; const up=L.up.reduce((a,b)=>a+b)/3, sh=p.sun<.2;
  sun.color.copy(lin(L.sun,1/E)); if(p.warm) sun.color.lerp(new T.Color("#ffb45e"),.55); sun.intensity=sh?up*.55:p.sun*up*.83; floor.material.opacity=sh?.16:.20+.24*Math.min(1,p.sun);
  [teaB,potB,...chicks.map(c=>c.blob)].forEach(b=>b.material.opacity=sh?.62:.72);
  pot.position.copy(pos(p.pot)); potB.position.x=pot.position.x; potB.position.z=pot.position.z; pot.rotation.y=-p.pot[0]*R; chicks.forEach((c,i)=>{ c.root.position.copy(pos(p.chick[i])); c.blob.position.x=c.root.position.x; c.blob.position.z=c.root.position.z; c.jump=.5; c.jv=0; });
  leaves.visible=!!p.leaves; birds.forEach((b,i)=>b.visible=i<p.birds[0]); home(); S.jump=1.6; S.jv=0; view.yaw=view.ty=p.yaw; view.pitch=view.tp=p.pit; view.oy=null;
  $("country").textContent=p.c; $("spot").textContent=p.s; credit(p); document.querySelectorAll("#list button").forEach(b=>b.classList.toggle("on",b.dataset.k===k)); n=0; label(); clock(); weather(p);
  fadeTo=1; fovAt=88; document.body.dataset.seen=k; await new Promise(r=>requestAnimationFrame(r)); document.body.classList.remove("fly"); performance.mark("seen"); if(!ready){ await new Promise(r=>requestAnimationFrame(r)); await (rd.compileAsync?rd.compileAsync(sc,cam):0); S.jump=1.6; S.jv=0; chicks.forEach(c=>{ c.jump=.5; c.jv=0; }); ready=true; performance.mark("cast"); } if(!env||env.k!==k) setTimeout(()=>{ if(K!==k) return; env?.dispose(); const e=new T.Scene(), m=new T.ShaderMaterial({side:T.BackSide,uniforms:{L:{value:lo}},vertexShader:"varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"varying vec3 d;uniform samplerCube L;void main(){gl_FragColor=vec4(pow(textureCube(L,d).rgb,vec3(2.2)),1.);}"}), b=new T.Mesh(new T.BoxGeometry(20,20,20),m); e.add(b); env=pm.fromScene(e,0,.1,50); env.k=k; b.geometry.dispose(); m.dispose(); chicks.forEach(c=>c.root.traverse(o=>{ const q=o.material; if(q?.isMeshPhysicalMaterial){ const nw=!q.envMap; q.envMap=env.texture; q.envMapIntensity=.5; if(nw) q.needsUpdate=true; } })); },700);
  await wait(250); busy=false; if(sndOn) mood.snd(p.sound);
}
let fadeTo=0, fovAt=72, ready=false;

/* ---------- 環顧：手指拖曳或轉動手機 ---------- */
const view={yaw:0,pitch:-11,ty:0,tp:-11,oy:null,op:0,vy:0}; let drag=null, gyro=false, touched=-9e9;
cv.addEventListener("pointerdown",e=>{ drag=[e.clientX,e.clientY]; view.vy=0; cv.setPointerCapture(e.pointerId); });
cv.addEventListener("pointermove",e=>{ if(!drag||!cur) return; const k=cam.fov/cv.clientHeight*1.05, dx=(e.clientX-drag[0])*k, dy=(e.clientY-drag[1])*k; drag=[e.clientX,e.clientY]; touched=performance.now(); view.vy=-dx; if(gyro) view.oy-=dx; else view.ty-=dx; view.tp=clamp(view.tp+dy,cur?.dn??-52,48); if(gyro) view.op+=dy; });
for(const e of ["pointerup","pointercancel"]) cv.addEventListener(e,()=>drag=null);
const q0=new T.Quaternion, q1=new T.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2), eu=new T.Euler, zz=new T.Vector3(0,0,1), fw=new T.Vector3;
function onOri(e){ if(e.beta==null) return; const o=(screen.orientation?.angle??window.orientation??0)*R; eu.set(e.beta*R,(e.alpha||0)*R,-e.gamma*R,"YXZ"); q0.setFromEuler(eu).multiply(q1).multiply(new T.Quaternion().setFromAxisAngle(zz,-o)); fw.set(0,0,-1).applyQuaternion(q0); const y=Math.atan2(fw.x,-fw.z)/R, p=Math.asin(clamp(fw.y,-1,1))/R;
  if(!gyro){ gyro=true; view.oy=null; $("tilt").textContent="🧭 轉動手機環顧中"; } if(view.oy===null){ view.oy=view.ty-y; view.op=view.tp-p; } let w=y+view.oy; w=view.ty+(((w-view.ty+180)%360+360)%360-180); view.ty=w; view.tp=clamp(p+view.op,cur?.dn??-52,48); touched=performance.now(); }
$("tilt").onclick=async()=>{ if(gyro) return; try{ if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=="granted") throw 0; addEventListener("deviceorientation",onOri); setTimeout(()=>{ if(!gyro) say("這裡讀不到手機方向，用手指左右滑也可以環顧四周。"); },1200); }catch{ say("沒有開啟權限，用手指左右滑也可以環顧四周。"); } };
$("back").onclick=()=>{ const a=lookAt(); if(gyro) view.oy+=a-view.ty; view.ty=a; view.tp=cur.pit; if(gyro) view.op=0; };
const azOf=v=>Math.atan2(v.x,-v.z)/R; function lookAt(){ const t=S.root.visible?azOf(S.root.position):cur.yaw; const w=S.root.visible&&n===0?cur.yaw:t; return view.ty+(((w-view.ty+180)%360+360)%360-180); }

/* ---------- 茶芽精移動 ---------- */
const tp=new T.Vector3, hv=new T.Vector3; let goal=null;
function home(){ goal=null; hv.set(0,0,0); tp.copy(pos(cur.home)); S.root.visible=true; S.opacity=1; S.setStamp(null); S.faceTo=faceCam(tp)+.12; S.yaw=S.faceTo; S.act=""; S.mood=0; alpha=1; }
const faceCam=v=>Math.atan2(-v.x,-v.z);
const runTo=(v,{stop=true,sp=3}={})=>new Promise(ok=>goal={v,stop,sp,ok,t:0});
let alpha=1, foot=0;
function step(dt,t){
  if(goal){ const g=goal; g.t+=dt; const dx=g.v.x-tp.x, dz=g.v.z-tp.z, d=Math.hypot(dx,dz), sp=g.stop?Math.min(g.sp,Math.sqrt(2*7*Math.max(0,d-.01))):g.sp, f=1-Math.exp(-(g.stop&&d<.5?16:5.5)*dt); hv.x+=(dx/(d||1)*sp-hv.x)*f; hv.z+=(dz/(d||1)*sp-hv.z)*f; if(d<(g.stop?.04:.7)||g.t>16){ goal=null; if(g.stop){ hv.set(0,0,0); } g.ok(); } } else hv.multiplyScalar(Math.exp(-12*dt));
  tp.x+=hv.x*dt; tp.z+=hv.z*dt; const u=SZ*1.55; S.vx=clamp(hv.x/u/1.6,-6,6); S.vy=clamp(hv.z/u/1.6,-6,6); S.update(dt,t); S.root.position.copy(tp); teaB.position.x=tp.x; teaB.position.z=tp.z; const k=1-Math.min(.55,(S.air||0)*.45); teaB.scale.setScalar(.82*k); teaB.visible=S.root.visible;
  const s=Math.floor(S.ph/Math.PI); if(cur.soft&&S.run>.5&&s!==foot&&tp.length()<12){ const q=dust.find(o=>o.t>1); if(q){ q.t=0; q.s.position.set(tp.x,-EYE+.05,tp.z); } } foot=s;
  for(const o of dust){ o.t+=dt*1.7; o.s.visible=o.t<1; if(o.s.visible){ o.s.scale.setScalar(.1+.28*o.t); o.s.position.y+=dt*.12; o.s.material.opacity=.45*(1-o.t); } }
  chicks.forEach((c,i)=>{ const g=c.root.position, look=S.root.visible&&(S.run>.3||i===0&&Math.sin(t*.23)>.7)&&tp.length()<20; c.base=Math.atan2(-g.x,-g.z); if(look){ const a=Math.atan2(tp.x-g.x,tp.z-g.z)-c.base; c.look=clamp(((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI,-1.15,1.15); c.lt=Math.max(c.lt,.5); } if(!c.Y){ dv.copy(cam.position).sub(g).applyAxisAngle(UP,-c.root.rotation.y); c.gaze.set(Math.atan2(dv.x,dv.z)*.8,-(EYE-.2)*.12*0+.10,1); } c.update(dt,t); c.blob.scale.setScalar(c.sz*1.45*(1-Math.min(.5,c.jump*1.6))); });
  plant.rotation.z=.03*Math.sin(t*1.3)+.012*Math.sin(t*3.1); plant.rotation.x=.018*Math.sin(t*1.05);
}
function life(t){
  const [m,a0,d0]=cur?.birds||[0,0,0]; for(let i=0;i<m;i++){ const b=birds[i], q=t*.045+i*.13, a=(a0+Math.sin(q*1.3+i)*34)*R, d=d0*(.7+.3*Math.sin(q+i*2)); b.position.set(Math.sin(a)*d,8+5*Math.sin(q*1.7+i*1.9)+i*.8,-Math.cos(a)*d); const v=Math.cos(q*1.3+i)>0?1:-1; b.rotation.set(0,-a+(v>0?Math.PI/2:-Math.PI/2),0); const f=Math.sin(t*(7+i*.6)+i)*(Math.sin(t*.5+i*2)>-.2?.55:.12), p=b.geometry.attributes.position; p.setY(2,f); p.setY(4,f); p.needsUpdate=true; b.scale.setScalar(.75); }
  if(leaves.visible) for(let i=0;i<LV;i++){ const l=lf[i], y=((l.y-t*l.s)%6+6)%6, a=(l.a+Math.sin(t*.3+l.p)*4)*R; ob.position.set(Math.sin(a)*l.d+.35*Math.sin(t*1.1+l.p),-EYE+y,-Math.cos(a)*l.d+.3*Math.cos(t*.9+l.p)); ob.rotation.set(t*1.6+l.p,t*1.1+l.p*2,l.p); if(y<.03) ob.rotation.set(-Math.PI/2,0,l.p); ob.updateMatrix(); leaves.setMatrixAt(i,ob.matrix); } leaves.instanceMatrix.needsUpdate=true;
}

/* ---------- 聲音：現場合成，不用音檔 ---------- */
let sndOn=false; const mood=(()=>{ let ac,mg,now=null; const noise=()=>{ const b=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate), d=b.getChannelData(0); let l=0; for(let i=0;i<d.length;i++){ l=(l+.02*(Math.random()*2-1))/1.02; d[i]=l*3.2; } const s=ac.createBufferSource(); s.buffer=b; s.loop=true; return s; };
  const layer=(type,f,q,g,lfo,dep)=>{ const s=noise(), fl=ac.createBiquadFilter(), v=ac.createGain(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; v.gain.value=g; s.connect(fl).connect(v); if(lfo){ const o=ac.createOscillator(), a=ac.createGain(); o.frequency.value=lfo; a.gain.value=dep; o.connect(a).connect(v.gain); o.start(); } s.start(); return v; };
  const gull=out=>{ const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime, b=950+Math.random()*350; o.type="triangle"; g.gain.setValueAtTime(0,t); for(let i=0;i<3;i++){ const k=t+i*.32; o.frequency.setValueAtTime(b,k); o.frequency.exponentialRampToValueAtTime(b*1.5,k+.09); o.frequency.exponentialRampToValueAtTime(b*.9,k+.27); g.gain.linearRampToValueAtTime(.03,k+.05); g.gain.linearRampToValueAtTime(0,k+.29); } o.connect(g).connect(out); o.start(t); o.stop(t+1.2); };
  const tweet=out=>{ const t=ac.currentTime, b=2300+Math.random()*1500, m=2+Math.floor(Math.random()*4); for(let i=0;i<m;i++){ const o=ac.createOscillator(), g=ac.createGain(), k=t+i*.17; o.frequency.setValueAtTime(b,k); o.frequency.exponentialRampToValueAtTime(b*(i%2?1.35:.8),k+.09); g.gain.setValueAtTime(0,k); g.gain.linearRampToValueAtTime(.018,k+.02); g.gain.exponentialRampToValueAtTime(.0004,k+.12); o.connect(g).connect(out); o.start(k); o.stop(k+.14); } };
  return {snd(kind){ if(!kind){ if(now){ const o=now; now=null; clearInterval(o.i); o.g.gain.linearRampToValueAtTime(0,ac.currentTime+.6); setTimeout(()=>o.g.disconnect(),800); } return; } ac||=new (window.AudioContext||webkitAudioContext)(); ac.resume(); this.snd(null); const g=ac.createGain(); g.gain.value=0; g.connect(ac.destination); g.gain.linearRampToValueAtTime(1,ac.currentTime+1.5);
    const L=kind==="birds"||kind==="wind"?[["lowpass",340,.3,.20,.06,.10],["bandpass",900,.5,.05,.11,.04]]:kind==="town"?[["lowpass",240,.3,.20,.05,.04],["bandpass",540,1.1,.09,.21,.04]]:kind==="sea"?[["lowpass",520,.4,.55,.11,.38],["bandpass",1500,.5,.30,.13,.24],["highpass",3200,.3,.10,.09,.08]]:kind==="canal"?[["lowpass",260,.3,.20,.05,.05],["bandpass",620,1.4,.10,.5,.07],["highpass",2600,.3,.05,.17,.04]]:[["lowpass",300,.3,.22,.07,.08],["bandpass",780,1.2,.12,.37,.08]]; L.forEach(a=>layer(...a).connect(g)); now={g,i:setInterval(()=>{ if(!document.hidden&&Math.random()<.6) kind==="birds"?tweet(g):kind==="wind"?0:gull(g); },5200)}; } }; })();
$("snd").onclick=()=>{ sndOn=!sndOn; $("snd").textContent=sndOn?"🔊 聲音開":"🔈 開聲音"; mood.snd(sndOn?cur.sound:null); };

/* ---------- 介面與流程 ---------- */
let n=0, sayT=0; const got=new Set; function say(s,ms=4200){ const e=$("say"); e.textContent=s; e.classList.add("on"); clearTimeout(sayT); sayT=setTimeout(()=>e.classList.remove("on"),ms); }
function clock(){ if(!cur) return; $("now").textContent="此刻當地 "+new Intl.DateTimeFormat("zh-TW",{timeZone:cur.tz,hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date())+(cur.wx?"・"+cur.wx:""); } setInterval(clock,10000);
const WX=c=>c<1?"晴":c<3?"晴時多雲":c<4?"陰":c<50?"有霧":c<70?"下雨":c<80?"下雪":c<83?"陣雨":c<87?"陣雪":"雷雨"; async function weather(p){ if(p.wx) return; try{ const r=await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.la}&longitude=${p.lo}&current=temperature_2m,weather_code`,{credentials:"omit",referrerPolicy:"no-referrer"})).json(), c=+r.current.temperature_2m, w=+r.current.weather_code; if(Number.isFinite(c)&&Number.isFinite(w)){ p.wx=`${Math.round(c)}°C ${WX(w)}`; clock(); } }catch{} }
function label(){ $("dl").textContent=["我喝了 💧","再一杯，牠就回來 💧","再玩一次"][n]; $("fill").style.width=n*50+"%"; }
function stamp(){ const c=document.createElement("canvas"), g=c.getContext("2d"); c.width=250; c.height=300; g.fillStyle="#fffdf6"; g.fillRect(0,0,250,300); g.drawImage(shot,24,24,202,212); g.fillStyle="#17324a"; g.textAlign="center"; g.font='800 30px -apple-system,"PingFang TC","Noto Sans TC",sans-serif'; g.fillText(cur.c,125,268); g.globalCompositeOperation="destination-out"; const o=(a,b)=>{ g.beginPath(); g.arc(a,b,7.5,0,7); g.fill(); }; for(let i=0;i<=10;i++){ o(i*25,0); o(i*25,300); } for(let i=0;i<=12;i++){ o(0,i*25); o(250,i*25); } return c; }
let shot=document.createElement("canvas"); shot.width=202; shot.height=212; function snap(){ const g=shot.getContext("2d"), w=cv.width, h=w*212/202; render(); g.drawImage(cv,0,Math.max(0,cv.height*.30),w,Math.min(h,cv.height*.7),0,0,202,212); }
async function leave(){ busy=true; $("say").classList.remove("on"); snap(); S.faceTo=null; const [a,b,c]=cur.run.map(v=>pos(v)); await runTo(a); S.faceTo=faceCam(tp); await wait(1150); S.faceTo=null; await runTo(b,{stop:false,sp:4.2}); await runTo(c,{stop:false,sp:6}); S.root.visible=false; hv.set(0,0,0); busy=false; }
async function back(){ busy=true; const [a,b,c]=cur.run.map(v=>pos(v)); tp.copy(c); hv.set(0,0,0); S.setStamp(stamp()); S.faceTo=null; S.yaw=faceCam(tp); S.root.visible=true; $("back").onclick(); await runTo(b,{stop:false,sp:6.5}); await runTo(a,{stop:false,sp:4.4}); await runTo(pos(cur.home)); S.faceTo=faceCam(tp)+.12; S.play("joy"); S.mood=2; chicks.forEach((q,i)=>[0,520,1040].forEach(d=>setTimeout(()=>q.hop(1.9),d+i*160))); say(`我回來了！這是${cur.c}的郵票。`); await wait(2200); S.setStamp(null); got.add(K); busy=false; }
$("drink").onclick=async()=>{ if(busy) return; if(n===2){ n=0; label(); home(); return; } n++; label(); chicks[n%2].hop(); if(n===1) await leave(); else await back(); };
const AREA=["亞洲","歐洲","非洲","美洲","大洋洲"]; $("list").innerHTML=AREA.map(a=>{ const l=KS.filter(k=>P[k].a===a); return `<h3>${a}<small>${l.length}</small></h3><div>`+l.map(k=>`<button data-k="${k}"><i>${P[k].f}</i>${P[k].c}</button>`).join("")+"</div>"; }).join(""); $("cnt").textContent=`${KS.length} 個國家`;
$("list").onclick=e=>{ const b=e.target.closest("button"); if(!b) return; if(b.dataset.k===K) $("sheet").classList.remove("on"); else go(b.dataset.k); };
$("all").onclick=()=>{ if(busy&&!cur) return; document.querySelectorAll("#list button").forEach(b=>b.classList.toggle("got",got.has(b.dataset.k))); $("sheet").classList.add("on"); $("list").querySelector(".on")?.scrollIntoView({block:"center"}); }; $("shut").onclick=()=>$("sheet").classList.remove("on"); $("sheet").onclick=e=>{ if(e.target===$("sheet")) $("shut").onclick(); };
$("next").onclick=()=>{ if(!busy) go(nextOf(K)); };
function credit(p){ $("by").textContent=p.by; }

/* ---------- 每一格 ---------- */
let prev=0, acc=0, cnt=0, lv=0; const size=()=>{ const w=cv.clientWidth, h=cv.clientHeight; rd.setPixelRatio(Math.min(devicePixelRatio||1,[2.25,1.75,1.3][lv])); rd.setSize(w,h,false); cam.aspect=w/h; }; addEventListener("resize",size); size();
const tv=new T.Vector3; function render(){ rd.clear(); rd.render(bg,cam); if(ready) rd.render(sc,cam); }
function frame(ms){ requestAnimationFrame(frame); const d=ms-prev, dt=clamp(d/1000,.001,.05), t=ms/1000; prev=ms; if(!cur) return; if(d<200&&!document.hidden){ acc+=d; if(++cnt===90){ if(acc/cnt>25&&lv<2){ lv++; size(); } acc=cnt=0; } }
  U.t.value=t%5000; U.fade.value+=clamp(fadeTo-U.fade.value,-dt*3.6,dt*3); if(upQ.length) upQ.shift()(); { let a=1; const h=U.hf.value; for(let i=0;i<6;i++){ h[i]=clamp(h[i]+dt*2.4*hq[i],0,1); a=Math.min(a,h[i]); } U.all.value=a>=1?1:0; } fovAt=damp(fovAt,72,2.4,dt); cam.fov=fovAt; cam.updateProjectionMatrix();
  if(!drag&&!gyro){ view.ty+=view.vy; view.vy*=Math.exp(-4*dt); } view.yaw=damp(view.yaw,view.ty,gyro?14:11,dt); view.pitch=damp(view.pitch,view.tp,gyro?14:11,dt); const id=!gyro&&ms-touched>2500?1:0; cam.rotation.order="YXZ"; cam.rotation.set((view.pitch+id*.5*Math.sin(t*.55))*R,-(view.yaw+id*1.6*Math.sin(t*.28))*R,.0025*Math.sin(t*.7));
  step(dt,t); life(t); const c=S.root.visible&&tp.length()<14?tp:pot.position; sun.target.position.set((c.x+pot.position.x)/2,-EYE+.4,(c.z+pot.position.z)/2); if(sun.userData.d) sun.position.copy(sun.target.position).addScaledVector(sun.userData.d,14);
  render();
  const e=$("say"); if(e.classList.contains("on")){ tv.set(tp.x,-EYE+.98,tp.z); if(!S.root.visible) tv.copy(pot.position).setY(-EYE+.8); tv.project(cam); const w=e.offsetWidth, W=cv.clientWidth, X=(tv.x*.5+.5)*W, l=clamp(X-w/2,12,W-w-12), Yy=clamp((-.5*tv.y+.5)*cv.clientHeight-e.offsetHeight-10,150,cv.clientHeight-230); e.style.transform=`translate(${l}px,${Yy}px)`; e.style.setProperty("--tail",clamp(X-l,20,w-20)+"px"); }
  const off=Math.abs(((( (S.root.visible?azOf(tp):cur.yaw)-view.yaw)+180)%360+360)%360-180); $("back").classList.toggle("show",off>32&&!busy); }
window.__p={get busy(){return busy},view,U,S,tp,P,go,chicks,cam,snap:()=>render()}; requestAnimationFrame(frame); go(P[window.__k]?window.__k:KS[0]).then(()=>{ if(cur) say("左右滑，或轉動手機，看看四周！",4600); });
