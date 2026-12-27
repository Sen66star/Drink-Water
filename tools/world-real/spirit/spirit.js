// 茶芽精：即時 3D。面向永遠跟著實際移動方向，跑步節奏跟著實際速度，所以腳不會打滑。
import {WebGLRenderer,Scene,OrthographicCamera,Group,Mesh,SphereGeometry,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial,MeshPhysicalMaterial,HemisphereLight,DirectionalLight,CanvasTexture,SRGBColorSpace,TorusGeometry,CapsuleGeometry,CylinderGeometry,CircleGeometry,PlaneGeometry,MeshBasicMaterial,DoubleSide,Color,Vector3,NoToneMapping,LatheGeometry,Vector2,TubeGeometry,CatmullRomCurve3} from "three";
const {sin,cos,PI,abs,min,max,sqrt,exp,atan2} = Math, lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a=0,b=1)=>min(b,max(a,v)), damp=(a,b,k,dt)=>lerp(a,b,1-exp(-k*dt));
const SHELLS=18;
function furry(base,{map=null,color="#fff",len=.075,dens=44,rough=1,face=0}={}){          // 一層一層的短絨毛
  const g=new Group(), U={fur:{value:1},wind:{value:new Vector3()}};
  for(let i=0;i<SHELLS;i++){ const h=i/(SHELLS-1), m=new MeshStandardMaterial({color,map,roughness:rough});
    m.onBeforeCompile=s=>{ s.uniforms.uF=U.fur; s.uniforms.uW=U.wind; s.uniforms.uH={value:h};
      s.vertexShader="uniform float uF,uH;uniform vec3 uW;varying vec3 vO;varying float vK;\n"+s.vertexShader.replace("#include <begin_vertex>",`vO=position; vK=1.; ${face?`{vec2 e=vec2(abs(position.x)-.40,position.y+.20); float k=smoothstep(.20,.52,length(e*vec2(1.,1.))); vec2 e2=vec2(position.x,position.y+.38); k=min(k,smoothstep(.14,.42,length(e2))); vK=position.z>0.?mix(.10,1.,k):1.;}`:``} vec3 transformed=position+(normal+(uW+vec3(0.,-.35,0.))*uH*uH)*(uH*${len.toFixed(3)}*uF*vK);`);
      s.fragmentShader="uniform float uF,uH;varying vec3 vO;varying float vK;\nfloat hh(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}\n"+s.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
        if(uH>0.){ if(uF<.05) discard; vec3 q=vO*${dens.toFixed(1)}, c=floor(q); float r=hh(c); vec3 f=fract(q)-.5; if(uH>.30+.70*r || length(f)>.86*(1.-uH*.70)) discard; }
        diffuseColor.rgb*=mix(1.,mix(.90,1.08,uH),uF*vK);`); };
    m.customProgramCacheKey=()=>"f"+len+dens+face; const o=new Mesh(base,m); o.renderOrder=i; g.add(o); }
  g.userData.U=U; return g;
}
function faceTex(P){   // 頭的顏色：主色＋奶油色臉＋腮紅。畫在球面展開圖上，正面在 u=.25
  const c=document.createElement("canvas"); c.width=1024; c.height=512; const x=c.getContext("2d"); x.fillStyle=P.main; x.fillRect(0,0,1024,512);
  const X=a=>256+a/PI/2*1024, Y=b=>256-b/PI*512;       // 角度（弧度）→ 畫布
  const el=(a,b,ra,rb,col,blur=0)=>{ x.save(); x.filter=blur?`blur(${blur}px)`:"none"; x.fillStyle=col; x.beginPath(); x.ellipse(X(a),Y(b),ra/PI/2*1024,rb/PI*512,0,0,7); x.fill(); x.restore(); };
  { const g=x.createLinearGradient(0,0,0,512); g.addColorStop(.08,P.light); g.addColorStop(.62,P.main); x.fillStyle=g; x.fillRect(0,0,1024,512); }
  el(-.38,-.06,.54,.52,P.face,2); el(.38,-.06,.54,.52,P.face,2); el(0,-.32,.90,.50,P.face,2);
  if(x.filter!==undefined){ for(let k=0;k<2;k++){ el(-.76,-.44,.17,.12,P.blush,9); el(.76,-.44,.17,.12,P.blush,9); } } else { el(-.70,-.36,.15,.10,P.blush); el(.70,-.36,.15,.10,P.blush); }
  const t=new CanvasTexture(c); t.colorSpace=SRGBColorSpace; t.anisotropy=4; return t;
}
function bodyTex(P){ const c=document.createElement("canvas"); c.width=512; c.height=256; const x=c.getContext("2d"); x.fillStyle=P.main; x.fillRect(0,0,512,256); x.fillStyle=P.face; x.beginPath(); x.ellipse(128,140,58,56,0,0,7); x.fill(); const t=new CanvasTexture(c); t.colorSpace=SRGBColorSpace; return t; }
const ell=(rx,ry,rz,w=48,h=32)=>{ const g=new SphereGeometry(1,w,h); g.scale(rx,ry,rz); g.computeVertexNormals(); 
  const p=g.attributes.position,n=g.attributes.normal; for(let i=0;i<p.count;i++){ const v=new Vector3(p.getX(i)/rx/rx,p.getY(i)/ry/ry,p.getZ(i)/rz/rz).normalize(); n.setXYZ(i,v.x,v.y,v.z); } return g; };
function leafGeo(L,W){ const nu=22,nv=10,v=[],f=[]; for(let i=0;i<=nu;i++){ const u=i/nu, w=W*pow01(u); for(let j=0;j<=nv;j++){ const t=j/nv*2-1; v.push(u*L, .30*L*sin(u*2.1)-.10*L*u*u+.30*abs(t)*w, t*w); } }
  for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){ const a=i*(nv+1)+j; f.push(a,a+1,a+nv+1,a+1,a+nv+2,a+nv+1); } const g=new BufferGeometry(); g.setAttribute("position",new Float32BufferAttribute(v,3)); g.setIndex(f); g.computeVertexNormals(); return g; }
const pow01=u=>u<=0||u>=1?0:Math.pow(sin(PI*Math.pow(u,.70)),.80);
export class Spirit{
  constructor(canvas,P={main:"#9fdc58",light:"#c3ee7e",face:"#fffaf0",blush:"#ffbdb8",leaf:"#5fc03a",vein:"#d6f59a",bud:"#f6f59a",foot:"#7cc23c"}){
    this.cv=canvas; const r=this.r=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"}); r.toneMapping=NoToneMapping; r.setClearColor(0,0);
    this.s=new Scene(); this.cam=new OrthographicCamera(0,1,1,0,-4000,4000); this.hemi=new HemisphereLight("#ffffff","#cfd8b4",2.7); this.sun=new DirectionalLight("#fff1d8",1.7); this.sun.position.set(-1.1,1.7,1.5); this.s.add(this.hemi,this.sun);
    const root=this.root=new Group(), yaw=this.yawG=new Group(), hips=this.hips=new Group(), head=this.head=new Group(); this.s.add(root); root.add(yaw); yaw.add(hips); hips.add(head);
    this.furs=[]; const F=(g,o)=>{ const m=furry(g,o); this.furs.push(m); return m; };
    const hs=[1.10,.90,.98]; const hm=F(ell(...hs,64,44),{map:faceTex(P),face:1}); head.position.y=.98; hm.position.y=.60; head.add(hm); this.hm=hm;
    const b=F(ell(.66,.58,.58),{map:bodyTex(P)}); b.position.y=.62; hips.add(b);
    // 眼睛：大、低、分得開
    const dk=new MeshPhysicalMaterial({color:"#2b1710",roughness:.12,clearcoat:1,clearcoatRoughness:.05}), wt=new MeshBasicMaterial({color:"#ffffff"}), am=new MeshBasicMaterial({color:"#8a4a22",transparent:true,opacity:.75});
    const at=(a,b,k=1)=>new Vector3(sin(a)*cos(b)*hs[0]*k,sin(b)*hs[1]*k+.60,cos(a)*cos(b)*hs[2]*k);
    this.eyes=[-1,1].map(d=>{ const g=new Group(); g.position.copy(at(d*.40,-.24,1.0)); g.rotation.set(.16,d*.40,0); const o=new Group(); o.add(new Mesh(ell(.18,.245,.085),dk)); const c=new Mesh(ell(.115,.082,.03),am); c.position.set(0,-.125,.060); o.add(c); const h1=new Mesh(ell(.073,.086,.02),wt); h1.position.set(-.048,.100,.080); const h2=new Mesh(ell(.03,.034,.014),wt); h2.position.set(.066,-.060,.084); o.add(h1,h2); g.add(o);
      const j=new Mesh(new TorusGeometry(.13,.030,10,24,PI),dk); j.scale.y=.85; j.position.set(0,-.06,.05); j.visible=false; g.add(j); head.add(g); return {g,o,j}; });
    const mo=this.mouth=new Group(); mo.position.copy(at(0,-.43,1.015)); mo.rotation.x=.36; head.add(mo); const line=new MeshStandardMaterial({color:"#5a2c1c",roughness:.6});
    this.m1=new Group(); for(const d of[-1,1]){ const t=new Mesh(new TorusGeometry(.055,.016,8,18,PI),line); t.rotation.z=PI; t.position.set(d*.054,0,.03); this.m1.add(t); } mo.add(this.m1);
    this.m2=new Group(); const sh=new CircleGeometry(.12,28,PI,PI); const mm=new Mesh(sh,new MeshBasicMaterial({color:"#a13a37"})); mm.position.set(0,.03,.05); const tg=new Mesh(new CircleGeometry(.062,20),new MeshBasicMaterial({color:"#ff8f8a"})); tg.position.set(0,-.045,.055); tg.scale.y=.55; const rim=new Mesh(new TorusGeometry(.12,.013,8,28,PI),line); rim.rotation.z=PI; rim.position.set(0,.03,.05); this.m2.add(mm,tg,rim); this.m2.visible=false; mo.add(this.m2);
    // 手、腳
    this.arm=[-1,1].map(d=>{ const g=new Group(); g.position.set(d*.52,.92,.04); const a=F(ell(.155,.27,.165,24,18),{color:P.main,len:.06}); a.position.y=-.19; g.add(a); hips.add(g); return g; });
    this.leg=[-1,1].map(d=>{ const g=new Group(); g.position.set(d*.27,.34,0); const a=F(ell(.19,.20,.20,24,18),{color:P.main,len:.05}); a.position.y=-.10; const f=F(ell(.20,.125,.27,24,18),{color:P.foot,len:.04}); f.position.set(0,-.215,.07); g.add(a,f); yaw.add(g); return g; });
    // 頭上的茶葉：會晚半拍跟著甩
    const top=this.top=new Group(); top.position.set(0,1.46,0); head.add(top); const lm=new MeshPhysicalMaterial({color:P.leaf,roughness:.42,clearcoat:.35,side:DoubleSide}), vm=new MeshStandardMaterial({color:P.vein,roughness:.5});
    const st=new Mesh(new CylinderGeometry(.05,.075,.34,14),new MeshStandardMaterial({color:P.vein,roughness:.5})); st.position.y=.12; top.add(st);
    this.lv=[0,PI].map(a=>{ const g=new Group(); g.position.y=.26; g.rotation.y=a; const m=new Mesh(leafGeo(1.16,.50),lm); g.add(m); const pts=[]; for(let i=0;i<=14;i++){ const u=i/15.5; pts.push(new Vector3(u*1.16,.30*1.16*sin(u*2.1)-.10*1.16*u*u+.012,0)); } g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts),28,.016,6),vm)); top.add(g); return g; });
    const pf=[]; for(let i=0;i<=22;i++){ const u=i/22; pf.push(new Vector2(.20*Math.pow(max(0,sin(PI*Math.pow(u,.62))),.9)*(1-.25*u)+.001,u*.60)); } const bd=this.bud=new Mesh(new LatheGeometry(pf,28),new MeshPhysicalMaterial({color:P.bud,roughness:.45,clearcoat:.3})); bd.position.y=.24; top.add(bd);
    this.stamp=new Mesh(new PlaneGeometry(1.25,1.5),new MeshBasicMaterial({transparent:true,side:DoubleSide})); this.stamp.position.set(0,2.95,.25); this.stamp.visible=false; hips.add(this.stamp);
    Object.assign(this,{x:0,y:0,size:100,vx:0,vy:0,yaw:0,ph:0,run:0,lx:0,lv1:0,lvv:0,tilt:0,tiltv:0,blink:0,nextBlink:1.5,mood:0,low:0,act:"",actT:0,look:0,lookT:0,fur:1,furTo:1,jump:0,jv:0,sq:1,sqv:0,carry:0,opacity:1,faceTo:null,cr:0});
  }
  resize(w,h,d){ this.w=w; this.h=h; this.r.setPixelRatio(d); this.r.setSize(w,h,false); this.cam.right=w; this.cam.top=0; this.cam.bottom=-h; this.cam.updateProjectionMatrix(); }
  tint(sky,sun,k=1){ this.hemi.color.set(sky); this.sun.color.set(sun); this.hemi.intensity=2.7*k; this.sun.intensity=1.7*k; }
  play(a){ this.act=a; this.actT=0; if(a==="joy"||a==="hop") this.jv=a==="joy"?4.6:3.4; }
  setStamp(canvas){ const m=this.stamp.material; m.map?.dispose(); if(canvas){ m.map=new CanvasTexture(canvas); m.map.colorSpace=SRGBColorSpace; } m.needsUpdate=true; this.carry=canvas?1:0; }
  update(dt,t){   // x,y：螢幕上腳的位置；size：身高單位的像素；vx,vy：地面速度（身高單位／秒，vy 正＝朝鏡頭）
    const sp=sqrt(this.vx**2+this.vy**2), run=this.run=damp(this.run,clamp(sp/2.2),sp>.05?9:7,dt);
    let want=this.faceTo!=null?this.faceTo:sp>.08?atan2(this.vx,this.vy):this.yaw; let dy=((want-this.yaw+PI)%(2*PI)+2*PI)%(2*PI)-PI; const pv=this.yaw; this.yaw+=dy*(1-exp(-9*dt)); const turn=(this.yaw-pv)/max(dt,.001);
    this.ph+=dt*(sp*3.0+ (sp>.05?3.2:0)); const p=this.ph, s=sin(p), c=cos(p); this.actT+=dt;
    // 跳
    this.jv-=17*dt; this.jump+=this.jv*dt; if(this.jump<=0){ if(this.jv<-1.5) this.sqv-=min(5,-this.jv)*.9; this.jump=0; this.jv=max(0,this.jv); }
    const bob=run*.17*abs(sin(p)); this.sqv+=((1+run*.05*cos(2*p)+(1-run)*.018*sin(t*2.3)-this.cr*.22)-this.sq)*230*dt; this.sqv*=exp(-13*dt); this.sq+=this.sqv*dt; const q=clamp(this.sq,.72,1.25);
    this.hips.scale.set(1/sqrt(q),q,1/sqrt(q)); this.hips.position.y=bob+run*.15+this.jump; this.air=bob+this.jump;
    const wave=this.act==="wave"&&this.actT<1.7?min(1,this.actT*6,(1.7-this.actT)*5):0, joy=this.act==="joy"&&this.actT<1.5?1:0;
    this.hips.rotation.set(run*.20,s*run*.10,c*run*.07+sin(t*1.15)*.018*(1-run)+wave*.05*sin(t*9)-clamp(turn*.02,-.18,.18));
    this.lookT-=dt; if(this.lookT<0){ this.lookT=1.6+Math.random()*2.6; this.look=(Math.random()-.5)*.55*(Math.random()<.55?1:0); } this.lx=damp(this.lx,run>.2?0:this.look,4,dt);
    this.head.rotation.set(-run*.12+run*.05*sin(2*p+.7)+.02*sin(t*2.3-.5),this.lx-s*run*.06,-c*run*.06+this.lx*.25+wave*.10);
    const stride=1.1*run, L=this.leg; [0,1].forEach(i=>{ const a=p+i*PI, sw=sin(a); L[i].rotation.x=-sw*stride; L[i].position.y=.34+max(0,cos(a))*.17*run+run*.04+this.jump*.92; L[i].position.z=sw*.13*run; 
      const A=this.arm[i], d=i?1:-1, up=max(this.carry,joy); A.rotation.x=lerp(sw*1.15*run-.25*run,-.35,up); let z=d*(.42+run*.25+.04*sin(t*2.3)); if(up) z=lerp(z,d*(2.65+.12*sin(t*16)*joy),up); if(wave&&i===1) z=lerp(z,2.45+.42*sin(t*13),wave); A.rotation.z=z; A.scale.setScalar(up||(wave&&i)?1.22:1); });
    // 葉子的彈性
    const tgt=-run*.30-this.hips.position.y*.0-this.jv*.035; this.tiltv+=((tgt-this.tilt)*150-(run*3.2*sin(2*p)))*dt; this.tiltv*=exp(-7*dt); this.tilt+=this.tiltv*dt; this.lvv+=((-clamp(turn*.05,-.5,.5)-this.lv1)*120)*dt; this.lvv*=exp(-6*dt); this.lv1+=this.lvv*dt;
    this.top.rotation.set(this.tilt*.75,0,this.lv1*.6+.03*sin(t*1.7)); const fl=-.06+.05*sin(t*2.1)+this.jv*.05+run*.26*sin(2*p-1.1); this.lv[0].rotation.z=fl+this.lv1*.4; this.lv[1].rotation.z=fl-this.lv1*.4;
    // 表情
    this.nextBlink-=dt; if(this.nextBlink<0){ this.blink=1; this.nextBlink=Math.random()<.2?.22:2+Math.random()*3; } this.blink=max(0,this.blink-dt*7); const happy=joy||this.mood>0; this.mood=max(0,this.mood-dt); const open=1-sin(PI*clamp(this.blink))*.94;
    for(const e of this.eyes){ e.o.visible=!happy; e.j.visible=!!happy; e.o.scale.y=max(.06,open); } const talk=wave||run>.35||happy; this.m1.visible=!talk; this.m2.visible=!!talk; this.m2.scale.setScalar(1+.10*sin(t*9)*(talk?1:0));
    this.stamp.visible=this.carry>.5; this.stamp.rotation.set(-.2,-this.yaw*.55,.05*sin(p));
    this.fur=damp(this.fur,this.furTo,6,dt); for(const f of this.furs){ f.userData.U.fur.value=this.fur; f.userData.U.wind.value.set(-this.lv1*.8+.06*sin(t*1.9),0,-run*.7); for(let i=1;i<f.children.length;i++) f.children[i].visible=this.fur>.05&&!(this.low&&i%2); }
    const k=this.size; this.root.position.set(this.x,-this.y,0); this.root.scale.setScalar(k); this.root.rotation.x=.24; this.yawG.rotation.y=this.yaw; this.cv.style.opacity=this.opacity; if(this.opacity>.01) this.r.render(this.s,this.cam);
  }
}
