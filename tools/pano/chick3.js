// 立體小雞：一層層的真絨毛（一次繪製），跟著現場光線變亮變暗，會眨眼、張嘴、轉頭、拍翅膀。
import {Group,Mesh,InstancedMesh,SphereGeometry,MeshStandardMaterial,MeshPhysicalMaterial,MeshBasicMaterial,CanvasTexture,SRGBColorSpace,DataTexture,RGBAFormat,LinearMipmapLinearFilter,LinearFilter,RepeatWrapping,TubeGeometry,CatmullRomCurve3,Vector3,Color,Matrix4,ShapeGeometry,Shape,CustomBlending,OneFactor,ZeroFactor,BufferAttribute} from "three";
const {sin,cos,PI,abs,min,max,exp,sqrt,hypot,floor}=Math, lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a=0,b=1)=>min(b,max(a,v)), damp=(a,b,k,dt)=>lerp(a,b,1-exp(-k*dt)), ss=(a,b,x)=>{ x=clamp((x-a)/(b-a)); return x*x*(3-2*x); };
/* 毛的分布圖：每一小格一根毛，記錄離毛中心多遠、這根毛多長、顏色深淺 */
let FT; const furTex=()=>{ if(FT) return FT; const N=256,G=52,d=new Uint8Array(N*N*4), rnd=(i,j,k)=>{ const x=sin(((i+G)%G)*127.1+((j+G)%G)*311.7+k*74.7)*43758.5453; return x-floor(x); };
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const u=x/N*G,v=y/N*G,ci=floor(u),cj=floor(v); let b=9,bi=0,bj=0; for(let a=-1;a<2;a++) for(let c=-1;c<2;c++){ const i=ci+a,j=cj+c, e=hypot(i+.2+.6*rnd(i,j,1)-u,j+.2+.6*rnd(i,j,2)-v); if(e<b){ b=e; bi=i; bj=j; } } const o=(y*N+x)*4; d[o]=255*clamp(b/.8); d[o+1]=255*rnd(bi,bj,3); d[o+2]=255*rnd(bi,bj,4); d[o+3]=255; }
  FT=new DataTexture(d,N,N,RGBAFormat); FT.wrapS=FT.wrapT=RepeatWrapping; FT.magFilter=LinearFilter; FT.minFilter=LinearMipmapLinearFilter; FT.generateMipmaps=true; FT.anisotropy=4; FT.needsUpdate=true; return FT; };
/* 毛的亂度只算一次存在模型上，每一格畫面就不用重算 */
const n3=(x,y,z)=>{ const i=floor(x),j=floor(y),k=floor(z), f=t=>t*t*(3-2*t), u=f(x-i),v=f(y-j),w=f(z-k), h=(a,b,c)=>{ const q=sin((i+a)+(j+b)*57+(k+c)*113)*43758.5453; return q-floor(q); }; return lerp(lerp(lerp(h(0,0,0),h(1,0,0),u),lerp(h(0,1,0),h(1,1,0),u),v),lerp(lerp(h(0,0,1),h(1,0,1),u),lerp(h(0,1,1),h(1,1,1),u),v),w); };
const rough=(g,seed)=>{ const p=g.attributes.position,a=new Float32Array(p.count*4),b=new Float32Array(p.count); for(let i=0;i<p.count;i++){ const x=p.getX(i),y=p.getY(i),z=p.getZ(i),X=x*6.5+seed,Y=y*6.5+seed,Z=z*6.5+seed; a[i*4]=n3(X,Y,Z)-.5; a[i*4+1]=n3(X+17,Y+17,Z+17)-.5; a[i*4+2]=n3(X+31,Y+31,Z+31)-.5; a[i*4+3]=n3(X*1.3+5,Y*1.3+5,Z*1.3+5); b[i]=n3(x*5,y*5,z*5); } g.setAttribute("aC",new BufferAttribute(a,4)); g.setAttribute("aN",new BufferAttribute(b,1)); };
function fur(geo,{root,mid,tip,len,shells=16,rep=5,bare="1.",seed=0}){
  rough(geo,seed); const m=new MeshStandardMaterial({roughness:.95,color:"#fff"}), W={value:new Vector3()}, L={value:len}; m.alphaToCoverage=true; Object.assign(m,{blending:CustomBlending,blendSrc:OneFactor,blendDst:ZeroFactor,blendSrcAlpha:ZeroFactor,blendDstAlpha:OneFactor});
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,{uT:{value:furTex()},uW:W,uL:L,uR:{value:new Color(root)},uM:{value:new Color(mid)},uP:{value:new Color(tip)}});
    s.vertexShader=`uniform vec3 uW;uniform float uL;attribute vec4 aC;attribute float aN;varying float vH,vL,vN;varying vec2 vF;\n`+s.vertexShader.replace("#include <begin_vertex>",`
      float H=float(gl_InstanceID)/${(shells-1).toFixed(1)}; vH=H; vF=uv*vec2(${(rep*2).toFixed(1)},${rep.toFixed(1)}); vN=aN; vec3 P=position; float bare=${bare}; vL=bare;
      vec3 clump=aC.xyz; vec3 dn=vec3(0.,-1.,0.); dn-=normal*dot(dn,normal);
      float ll=uL*bare*(.72+.75*aC.w); vec3 transformed=position+normal*ll*H*(1.-.16*H)+(clump*2.1+dn*.75+uW)*ll*H*H;`);
    s.fragmentShader=`uniform sampler2D uT;uniform vec3 uR,uM,uP;varying float vH,vL,vN;varying vec2 vF;\n`+s.fragmentShader.replace("#include <map_fragment>",`
      vec4 f=texture2D(uT,vF+vec2(.012,-.02)*vH*vH); float th=.95*(1.-vH*.80), lim=.25+.75*f.g, a=1.; if(vH>0.){ a=smoothstep(th,th-.30,f.r*1.25)*smoothstep(lim,lim-.10,vH); if(a<.12||vL<.03) discard; }
      vec3 col=mix(uR,uM,smoothstep(0.,.55,vH*vL)); col=mix(col,uP,smoothstep(.45,1.,vH)*.85*vL); col*=mix(1.,.86+.28*f.b,vL)*(.90+.20*vN); diffuseColor=vec4(col,a);`).replace("#include <normal_fragment_begin>","#include <normal_fragment_begin>\n normal*=faceDirection; ")
      .replace("#include <opaque_fragment>",`{ float r=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.4); outgoingLight+=reflectedLight.indirectDiffuse*r*vH*.75+reflectedLight.directDiffuse*r*vH*.35; vec3 lt=outgoingLight/max(diffuseColor.rgb,vec3(.02)); outgoingLight=diffuseColor.rgb*mix(lt,vec3(dot(lt,vec3(.333))),.55)*1.42; }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey=()=>"fur"+shells+rep+bare; const o=new InstancedMesh(geo,m,shells), I=new Matrix4; for(let i=0;i<shells;i++) o.setMatrixAt(i,I); o.frustumCulled=false; o.receiveShadow=true; o.userData={W,L}; return o;
}
/* 身體：球的兩極放在左右（被翅膀遮住），毛才不會在頭頂打結 */
const ball=(w,h,fn)=>{ const g=new SphereGeometry(1,w,h); g.rotateZ(PI/2); const p=g.attributes.position, v=new Vector3; for(let i=0;i<p.count;i++){ v.set(p.getX(i),p.getY(i),p.getZ(i)); fn(v); p.setXYZ(i,v.x,v.y,v.z); } g.computeVertexNormals();
  const n=g.attributes.normal, M=new Map; for(let i=0;i<p.count;i++){ const k=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(4)).join(); (M.get(k)||M.set(k,[]).get(k)).push(i); } for(const l of M.values()) if(l.length>1){ let x=0,y=0,z=0; for(const i of l){ x+=n.getX(i); y+=n.getY(i); z+=n.getZ(i); } const q=hypot(x,y,z)||1; for(const i of l) n.setXYZ(i,x/q,y/q,z/q); } return g; };
const tube=(pts,r,mat,seg=20)=>{ const c=new CatmullRomCurve3(pts.map(p=>new Vector3(...p))), g=new TubeGeometry(c,seg,r,8), p=g.attributes.position; for(let i=0;i<=seg;i++){ const u=i/seg, k=.25+.75*Math.pow(sin(PI*clamp(u,.04,.96)),.55), q=c.getPointAt(u); for(let j=0;j<=8;j++){ const a=i*9+j; p.setXYZ(a,lerp(q.x,p.getX(a),k),lerp(q.y,p.getY(a),k),lerp(q.z,p.getZ(a),k)); } } return new Mesh(g,mat); };
function iris(){ const c=document.createElement("canvas"); c.width=c.height=256; const x=c.getContext("2d"), g=x.createRadialGradient(128,128,40,128,128,128); g.addColorStop(0,"#0b2f86"); g.addColorStop(.45,"#1c63d6"); g.addColorStop(.78,"#4a9cf6"); g.addColorStop(.93,"#1a50b8"); g.addColorStop(1,"#0a2a70"); x.fillStyle=g; x.fillRect(0,0,256,256);
  x.globalAlpha=.35; for(let i=0;i<150;i++){ const a=i*2.399, r0=62+((i*13)%16), r1=94+((i*29)%26); x.strokeStyle=i%3?"#9fd2ff":"#0c3a9c"; x.lineWidth=1.6; x.beginPath(); x.moveTo(128+cos(a)*r0,128+sin(a)*r0); x.lineTo(128+cos(a+.03)*r1,128+sin(a+.03)*r1); x.stroke(); }
  x.globalAlpha=1; x.fillStyle="#04060c"; x.beginPath(); x.arc(128,128,71,0,7); x.fill(); const t=new CanvasTexture(c); t.colorSpace=SRGBColorSpace; t.anisotropy=4; return t; }
export class Chick{
  constructor(parent,kind="yellow"){ const Y=this.Y=kind==="yellow"; const g=this.root=new Group(), tl=this.tilt=new Group(), h=this.h=new Group(); parent.add(g); g.add(tl); tl.add(h); h.scale.y=1.08;
    const prof=y=>y>0?1-(Y?.26:.10)*y*(.35+.65*y):1-.03*y*y; const shape=v=>{ const y=v.y, a=Math.atan2(v.z,v.x); const k=prof(y); v.x*=.50*k*(Y?1.03:1.05); v.z*=.45*k; v.y=y*(y>0?(Y?.54:.50):.40); if(v.y<-.33) v.y=-.33-(-.33-v.y)*.25; const b=exp(-((v.x+(Y?.04:0))**2+(v.z*.8)**2)/.011)*(y>0?1:0); v.y+=b*(Y?.10:.075); if(Y&&y>0) v.y+=exp(-((v.x-.17)**2+(v.z*.8)**2)/.005)*.055; v.y+=.36; };
    const face=Y?`min(smoothstep(.055,.17,length((P.xy-vec2(0.,.555))*vec2(1.,.55))),min(smoothstep(.02,.10,length((vec2(abs(P.x),P.y)-vec2(.165,.635))*vec2(.62,1.3))),1.))`:`smoothstep(.150,.215,length(vec2(abs(P.x),P.y)-vec2(.150,.565)))*smoothstep(.02,.08,length(P.xy-vec2(0.,.43)))`;
    const crest=`(1.+${Y?".55":".60"}*smoothstep(.72,.95,P.y))`;
    const C=Y?{root:"#ef9200",mid:"#ffc425",tip:"#ffec9a"}:{root:"#ecd0b2",mid:"#fdeedb",tip:"#ffffff"};
    const bd=this.body=fur(ball(46,34,shape),{...C,len:.135,shells:14,rep:3.2,bare:`${crest}*(P.z>0.?mix(.10,1.,${face}):1.)`,seed:Y?1:7}); h.add(bd);
    const cast=new Mesh(ball(28,20,v=>{ shape(v); v.x*=1.1; v.z*=1.1; }),new MeshBasicMaterial({colorWrite:false,depthWrite:false})); cast.castShadow=true; h.add(cast);
    const front=(x,y)=>{ const yy=(y-.36)/(Y?.54:.50), k=prof(yy), rx=.50*k*(Y?1.03:1.05), c=sqrt(max(.02,1-min(.99,yy*yy))); return .45*k*sqrt(max(0,c*c-(x/rx*c*c/c)**2)); };
    this.wing=[-1,1].map(d=>{ const w=new Group(); w.position.set(d*.36,.37,.20); const f=fur(ball(18,13,v=>{ v.x*=.125; v.y*=.155; v.z*=.13; }),{...C,len:.075,shells:9,rep:1.6,seed:3+d}); f.position.set(d*.03,-.09,.05); w.add(f); h.add(w); return w; });
    const org=new MeshPhysicalMaterial({color:Y?"#ff9a1f":"#f79a2e",roughness:.42,clearcoat:.3}), dark=new MeshPhysicalMaterial({color:"#2a130a",roughness:.35,clearcoat:.6}), wh=new MeshBasicMaterial({color:"#fff"});
    if(Y){
      this.eyes=[-1,1].map(d=>{ const e=new Group(); e.position.set(d*.168,.628,front(.168,.628)+.016); e.rotation.set(-.30,d*.42,0); e.add(tube([[-.082,d*-.010-.012,-.004],[-.03,.020,.008],[.03,.020,.008],[.082,d*.010-.012,-.004]],.0135,dark)); for(const q of [-1,1]) e.add(tube([[q*.074,-.006,0],[q*.092,.006,0],[q*.104,.026,-.006]],.006,dark,8)); const hl=new Mesh(new SphereGeometry(.006,8,6),wh); hl.position.set(-.02,.026,.018); e.add(hl); h.add(e);
        const b=tube([[-.05,d*.012-.012,0],[0,.012,.006],[.05,-d*.012-.012,0]],.013,new MeshStandardMaterial({color:"#a85a10",roughness:.9})); b.position.set(d*.145,.733,front(.145,.733)+.025); b.rotation.set(-.5,d*.34,-d*.12); h.add(b); return {e,b}; });
      const mo=this.mouth=new Group(); mo.position.set(0,.575,front(0,.575)+.012); mo.rotation.x=-.16; h.add(mo);
      const up=new Mesh(new SphereGeometry(1,28,20),org); up.scale.set(.062,.034,.075); up.position.set(0,.022,.026); up.rotation.x=.28; mo.add(up);
      const jw=this.jaw=new Group(); mo.add(jw); const sh=new Shape(); sh.moveTo(-.058,0); sh.bezierCurveTo(-.060,-.07,-.050,-.165,0,-.172); sh.bezierCurveTo(.050,-.165,.060,-.07,.058,0); sh.quadraticCurveTo(0,.016,-.058,0);
      const mm=new Mesh(new ShapeGeometry(sh,18),new MeshStandardMaterial({color:"#8e1710",roughness:.7})); mm.position.z=.026; jw.add(mm);
      const lip=[[-.060,.004,.024],[-.062,-.05,.034],[-.050,-.125,.034],[0,-.176,.030],[.050,-.125,.034],[.062,-.05,.034],[.060,.004,.024]]; const lm=new Mesh(new TubeGeometry(new CatmullRomCurve3(lip.map(p=>new Vector3(...p))),40,.0125,10),org); jw.add(lm);
      const to=new Mesh(new SphereGeometry(1,22,16),new MeshPhysicalMaterial({color:"#f0777a",roughness:.35,clearcoat:.4})); to.scale.set(.033,.052,.014); to.position.set(0,-.112,.030); jw.add(to);
    } else {
      const it=iris(), sc=new MeshPhysicalMaterial({color:"#f7f4f2",roughness:.18,clearcoat:1,clearcoatRoughness:.05}), im=new MeshPhysicalMaterial({map:it,roughness:.12,clearcoat:1,clearcoatRoughness:.03}), lid=new MeshStandardMaterial({color:"#f3d9bc",roughness:.9});
      this.eyes=[-1,1].map(d=>{ const e=new Group(); e.position.set(d*.148,.565,front(.148,.565)-.082); e.rotation.set(-.10,d*.20,0); const b=new Group(); const w=new Mesh(new SphereGeometry(.158,28,20),sc); b.add(w);
        const cg=new SphereGeometry(.1605,36,14,0,2*PI,0,.86), u=cg.attributes.uv, p=cg.attributes.position; for(let i=0;i<p.count;i++) u.setXY(i,.5+p.getX(i)/.120*.5,.5-p.getZ(i)/.120*.5); cg.rotateX(PI/2); const c=new Mesh(cg,im); b.add(c);
        const h1=new Mesh(new SphereGeometry(.021,14,10),wh); h1.scale.z=.3; h1.position.set(-.035,.050,.150); const h2=new Mesh(new SphereGeometry(.010,12,8),wh); h2.scale.z=.3; h2.position.set(.034,-.028,.156); e.add(b,h1,h2);
        const lg=new SphereGeometry(.168,32,14,0,2*PI,0,PI/2+.10); const l=new Mesh(lg,lid); l.rotation.x=-1.6; e.add(l); const ls=tube(Array.from({length:7},(_,i)=>{ const a=-.72+i*.24; return [sin(a)*.171,-.012,cos(a)*.171]; }),.0085,dark); l.add(ls); ls.visible=false; h.add(e); return {e,b,l,ls,h1,h2}; });
      const bk=new Mesh(new SphereGeometry(1,24,18),org); { const p=bk.geometry.attributes.position; for(let i=0;i<p.count;i++){ const y=p.getY(i), k=y<0?1+y*.55:1-.25*y; p.setXYZ(i,p.getX(i)*.034*k,y*.052,p.getZ(i)*.042*k); } bk.geometry.computeVertexNormals(); } bk.position.set(0,.432,front(0,.432)+.018); h.add(bk); this.bk=bk;
    }
    Object.assign(this,{jump:0,jv:0,sq:1,sqv:0,blink:0,nb:1+Math.random()*3,look:0,lt:0,lx:0,joy:0,seed:Math.random()*9,yaw:0,base:0,flap:0,open:1,sleepy:0,wx:0,gaze:new Vector3(0,0,1)}); }
  hop(p=2.1){ this.jv=p; this.flap=.7; this.joy=1.2; this.sleepy=0; }
  update(dt,t){ dt=min(dt,.05); const T=t+this.seed;
    this.jv-=9.8*dt; this.jump+=this.jv*dt; if(this.jump<=0){ if(this.jv<-.7) this.sqv-=min(3.2,-this.jv)*1.6; this.jump=0; this.jv=max(0,this.jv); }
    this.sqv+=((1+.012*sin(T*2.6)-this.sq)*190+clamp(this.jv,-1,2)*3)*dt; this.sqv*=exp(-9*dt); this.sq=clamp(this.sq+this.sqv*dt,.74,1.24); const q=this.sq; this.tilt.scale.set(1/sqrt(q),q,1/sqrt(q)); this.tilt.position.y=this.jump;
    this.lt-=dt; if(this.lt<0){ this.lt=1.4+Math.random()*2.8; this.look=(Math.random()-.5)*(Math.random()<.6?.9:.2); this.tz=(Math.random()-.5)*.22; } const px=this.lx; this.lx=damp(this.lx,this.look,3.2,dt); this.rz=damp(this.rz||0,this.tz||0,3,dt);
    this.root.rotation.y=this.base+this.lx; this.tilt.rotation.set(.03*sin(T*1.3)-clamp(this.jv,-1,1)*.06,0,this.rz+.018*sin(T*1.1));
    this.wx=damp(this.wx,clamp((px-this.lx)/dt*.7,-.8,.8),8,dt); const w=this.body.userData.W.value; w.set(this.wx*.9+.10*sin(T*1.7),-clamp(this.jv,-2,2)*.55+.06*sin(T*2.3),.06*sin(T*1.2)); for(const g of this.wing) g.children[0].userData.W.value.copy(w);
    this.flap=max(0,this.flap-dt); this.joy=max(0,this.joy-dt); this.wing.forEach((g,i)=>{ const d=i?1:-1, f=min(1,this.flap*4); g.rotation.z=d*(.06+.05*sin(T*2.6)+f*(1.1+.55*sin(t*30))); g.rotation.x=-.12*f; });
    this.nb-=dt; if(this.nb<0){ this.blink=1; this.nb=Math.random()<.25?.24:2+Math.random()*3.4; } this.blink=max(0,this.blink-dt*(6)); const bl=sin(PI*clamp(this.blink));
    if(this.Y){ this.open=damp(this.open,this.joy>0?1.12:.62+.38*max(0,sin(T*1.9)),10,dt); this.jaw.scale.set(1,max(.12,this.open*(1+.05*sin(t*17)*(this.joy>0))),1); for(const o of this.eyes){ o.b.position.y=.733+.010*max(0,sin(T*1.9)); o.e.scale.y=1+.25*bl; } }
    else { const cl=max(bl,this.sleepy); for(const o of this.eyes){ o.l.rotation.x=lerp(-1.75,.64,cl); o.ls.visible=cl>.6; o.h1.visible=o.h2.visible=cl<.45; const gx=clamp(this.gaze.x,-.34,.34)+.05*sin(T*.9), gy=clamp(this.gaze.y,-.25,.25); o.b.rotation.y=damp(o.b.rotation.y,gx,9,dt); o.b.rotation.x=damp(o.b.rotation.x,-gy,9,dt); } }
  }
}
