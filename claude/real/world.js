// 環遊世界・實景試看。資料在 real/places.json，圖片都放在自己的網站，不連外部圖庫。
import {Spirit} from "./spirit.js";
const $ = i => document.getElementById(i), A = $("app"), wait = ms => new Promise(r => setTimeout(r,ms));
const esc = s => String(s).replace(/[&<>"']/g, c => "&#"+c.charCodeAt(0)+";");
const flag = i => String.fromCodePoint(...[...i.toUpperCase()].map(c => 127397+c.charCodeAt(0)));
/* 地面：圖、邊緣是否淡出、塵土顏色、影子、光線 */
const G = {
 grass:{i:"g_ch",dust:"#a8b56e",sh:["#0d1a08",.5]}, meadow:{i:"g_pe",dust:"#9fb27a",sh:["#0d1a08",.5]},
 terrace:{i:"g_gr",dust:"#e9e4da",sh:["#1c2440",.45],wall:1}, stone:{i:"g_jp",soft:1,dust:"#8d7a70",sh:["#0c0608",.6],dusk:1},
 sand:{i:"g_eg",soft:1,dust:"#d8b67c",sh:["#3a2208",.5]}, beach:{i:"g_be",soft:1,dust:"#efe2c6",sh:["#4a3a20",.42]},
 cobble:{i:"g_cb",soft:1,dust:"#b3a9a0",sh:["#14121a",.5]},
 snow:{i:"g_sn",dust:"#ffffff",sh:["#2a3f6a",.42]}, wood:{i:"g_wd",dust:"#b99a78",sh:["#140a04",.55]} };
const SAY = {gr:"海風好舒服，今天在希臘！",jp:"天快黑了，八坂之塔亮起來了。",eg:"沙子軟軟的，在沙漠更要記得喝水！",pe:"爬好高才到，雲就在旁邊飄。",ch:"湖水是藍綠色的，山上還有雪！"};
const HI = [p=>`到${p.c}了！那就是${p.s}。`,p=>`哇，是${p.s}！`,p=>`今天的家在${p.c}，先喝口水再逛。`,p=>`你看你看，${p.s}！`,p=>`${p.c}，我們來了！`];
const PC = ["走好多路，腿好短，可是好開心。","這裡的風聞起來不一樣。","我站在這裡看了好久，想給你看。","拍照的時候葉子被風吹歪了。","今天也要記得喝水喔，我在這裡也有喝！","下次換你來，我當導遊。","我跟路邊的小花打了招呼。","照片裝不下，真的好大！"];
let P=[], ID={};
const ORDER=[]; const WHO=[["我",0],["媽媽",49],["爸爸",98],["妹妹",147]];     // 示範用的家人：同一天一定在不同國家

/* ---------- 實景照片：用深度圖做出立體視差 ---------- */
const cv=$("gl"), gl=cv.getContext("webgl",{antialias:false,alpha:false});
const FS=`precision highp float;
uniform sampler2D T,D;uniform vec2 R,O,S,K;uniform float t,cl,zm,fx,wy;varying vec2 v;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
float dp(vec2 q){return texture2D(D,q).r;}
void main(){
 vec2 u=v; u=(u-vec2(.5,.38))/zm+vec2(.5,.38);
 vec2 p=(u*R-O)/S, o=K, q=p; float L=1.,w=1.;
 for(int i=0;i<18;i++){ L=1.-float(i)/18.; q=p-o*(L-.12); if(dp(q)>=L-.03) break; }
 for(int i=0;i<3;i++){ L=mix(L,dp(q),.6); q=p-o*(L-.12); }
 q=clamp(q,.001,.999); float d=dp(q); vec3 c=texture2D(T,q).rgb; vec3 c0=c;
 if(fx<.5){ // 雲影慢慢飄過
  float k=fb(vec2(q.x*1.5-t*.022,q.y*2.4+t*.006)); c*=mix(1.,.86+.24*k,smoothstep(.03,.12,d));
 } else if(fx<1.5){ // 海、湖：水波和反光
  float m=smoothstep(.10,.24,c.b-c.r)*smoothstep(wy,wy+.02,q.y)*step(c.r,.42)*(1.-smoothstep(.75,.9,d));
  float pr=1./(.06+max(q.y-wy,0.)); vec2 g=vec2(q.x*8.,q.y*40.*pr*.35);
  vec2 r=vec2(n(g*2.+vec2(t*.5,t*.9))-.5,n(g*2.3-vec2(t*.4,t*.7))-.5);
  c=mix(c,texture2D(T,clamp(q+r*vec2(.010,.004)*m,.001,.999)).rgb,m);
  float gx=n(vec2(q.x*150.,q.y*420.)+vec2(t*.5,t*.9))*n(vec2(q.x*61.-t*.7,q.y*230.+t)); c+=m*smoothstep(.62,.86,gx)*vec3(.85,.92,1.)*.75*n(vec2(q.x*7.+t*.2,q.y*16.));
 } else if(fx<2.5){ // 山嵐在山和遺跡之間飄
  float a=fb(vec2(q.x*2.2-t*.035,q.y*4.5+t*.008)), far=1.-smoothstep(.16,.50,d);
  float f=smoothstep(.40,.74,a)*far*smoothstep(.02,.22,q.y)*(1.-smoothstep(.50,.72,q.y)); c=mix(c,vec3(.97,.98,.97),f*.88);
 } else if(fx<3.5){ // 熱氣和風沙
  float b=exp(-pow((q.y-.69)*18.,2.)); c=mix(c,texture2D(T,q+vec2((n(vec2(q.x*40.,q.y*120.-t*3.))-.5)*.005,0.)).rgb,b);
  float a=fb(vec2(q.x*2.5-t*.30,q.y*26.)); c=mix(c,vec3(.93,.78,.52),smoothstep(.48,.80,a)*smoothstep(.70,.78,q.y)*.55);
 } else { // 街燈的光
  float k=.85+.15*n(vec2(t*2.4,3.)); vec2 e=(q-vec2(.592,.558))*vec2(.78,1.); c+=vec3(1.,.55,.18)*exp(-dot(e,e)*230.)*.65*k+vec3(1.,.5,.2)*exp(-dot(e,e)*22.)*.13*k;
 }
 if(cl>0.){ float a=fb(v*vec2(2.1,3.1)*(1.5-.6*cl)+vec2(t*.10,-cl*2.2)), e=smoothstep(1.02-cl*1.25,1.25-cl*1.05,a+.28); vec3 w=mix(vec3(.80,.86,.93),vec3(1.),fb(v*5.-cl*3.)); c=mix(c,w,clamp(e+smoothstep(.75,1.,cl),0.,1.)); }
 gl_FragColor=vec4(c,1.);
}`;
const mk = (t,s) => { const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
const pr = gl.createProgram(); gl.attachShader(pr,mk(gl.VERTEX_SHADER,"attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0,1);}")); gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,FS)); gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr,0,"a"); gl.vertexAttribPointer(gl.getAttribLocation(pr,"a"),2,gl.FLOAT,false,0,0);
const U = n => gl.getUniformLocation(pr,n), un = Object.fromEntries(["T","D","R","O","S","K","t","cl","zm","fx","wy"].map(k => [k,U(k)])); gl.uniform1i(un.T,0); gl.uniform1i(un.D,1);
const img = s => new Promise((ok,no) => { const i=new Image; i.onload=()=>ok(i); i.onerror=no; i.src=s; });
const tex = i => { const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i); for(const [a,b] of [["MIN_FILTER","LINEAR"],["MAG_FILTER","LINEAR"],["WRAP_S","CLAMP_TO_EDGE"],["WRAP_T","CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_2D,gl["TEXTURE_"+a],gl[b]); return t; };
const load=new Map();       // 只留最近看過的 3 個地方，省記憶體
function get(p){ let v=load.get(p.id); if(v){ load.delete(p.id); load.set(p.id,v); return v; }
  v=Promise.all([img(`real/w/${p.id}.webp`),img(`real/w/${p.id}_d.jpg`),img(`real/${G[p.g].i}.webp`)]).then(([a,b])=>({ar:a.width/a.height,a:tex(a),b:tex(b),im:a})); load.set(p.id,v);
  if(load.size>4){ const [k,o]=load.entries().next().value; load.delete(k); o.then(t=>{ if(t!==tx0){ gl.deleteTexture(t.a); gl.deleteTexture(t.b); } }).catch(()=>{}); } v.catch(()=>load.delete(p.id)); return v; }
const S=new Spirit($("sp3")), S2=new Spirit($("pcs")); S2.resize(180,200,2);
let W=1,H=1; const size=()=>{ W=A.clientWidth; H=A.clientHeight; const q=[2,1.5,1][lvl()], r=Math.min(devicePixelRatio||1,q); cv.width=W*r; cv.height=H*r; gl.viewport(0,0,cv.width,cv.height); S.resize(W,H,Math.min(devicePixelRatio||1,[2.5,2,1.5][lvl()])); }; function lvl(){ return S.lvl||0; } addEventListener("resize",size); size();

/* ---------- 傾斜 ---------- */
let tx=0,ty=0,x=0,y=0,manual=-9e9,sensor=false,base=null; const clamp = v => Math.max(-1,Math.min(1,v));
const onTilt = e => { if(e.gamma==null) return; if(!sensor){ sensor=true; $("tilt").textContent="📱 傾斜已開啟"; } base ||= [e.gamma,e.beta]; base[0]+=(e.gamma-base[0])*.004; base[1]+=(e.beta-base[1])*.004; tx=clamp((e.gamma-base[0])/20); ty=clamp((e.beta-base[1])/20); };
$("tilt").onclick = async () => { try { if(window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission()!=="granted") throw 0; addEventListener("deviceorientation",onTilt); setTimeout(() => { if(!sensor) say("這裡讀不到傾斜，用手指拖曳也看得到深度。"); },1200); } catch { say("沒有開啟傾斜權限，用手指拖曳也看得到深度。"); } };
A.addEventListener("pointermove", e => { if(sensor||(e.pointerType!=="mouse"&&!e.buttons)) return; const r=A.getBoundingClientRect(); manual=performance.now(); tx=clamp((e.clientX-r.left)/r.width*2-1); ty=clamp((e.clientY-r.top)/r.height*2-1); });

/* ---------- 地面座標：x 0~1 左右，z 0(遠)~1(近) ---------- */
$("svs").innerHTML=[.07,.215,.605,.94,.90].map((x,i)=>`<div class="it sv" data-x="${x}" data-z="${[.30,.25,.25,.27,.80][i]}" data-w=".105" data-sw="1"><i class="sh"></i><div class="b"><img alt=""></div></div>`).join("");
const its=[...document.querySelectorAll(".it")].map(e=>({e,b:e.querySelector(".b"),s:e.querySelector(".sh"),x:+e.dataset.x,z:+e.dataset.z,w:+e.dataset.w,sw:+e.dataset.sw,bob:0}));
const tea=its.find(i=>i.e.id==="tea"), potI=its[0], slots=its.filter(i=>i.e.classList.contains("sv"));
const Y=z=>H*(.655+.275*z), SC=z=>Math.max(.12,.62+.62*z), M=()=>Math.min(W,430), PH=z=>M()*.108*SC(z);     // PH：茶芽精一個身高單位有幾像素
function place(i){ const s=SC(i.z), w=i.w*M()*s, px=i.x*W+x*(8+30*i.z);
  i.e.style.transform=`translate3d(${px.toFixed(1)}px,${(Y(i.z)+y*(3+6*i.z)).toFixed(1)}px,0)`; i.e.style.zIndex=10+Math.round(i.z*40);
  i.b.style.width=w+"px"; i.b.style.left=-w/2+"px"; const k=1-Math.min(.5,i.bob*.45); i.s.style.width=w*i.sw*k+"px"; i.s.style.height=w*i.sw*.24*k+"px"; }

/* ---------- 茶芽精走路：給目的地，牠自己加速、轉彎、煞車；身體永遠朝著真正移動的方向 ---------- */
const HOME={x:.77,z:.44}; let goal=null, busy=false, sunk=0, sunkTo=0, behind=false; const KY=.275/.30;   // 地面縱深換算
let hv={x:0,z:0};
const runTo=(to,{stop=true,v=2.7}={})=>new Promise(ok=>{ goal={to,stop,v,ok,t:0}; });
function step(dt,t){
  const u=PH(tea.z); let dx=0,dz=0;
  if(goal){ const g=goal; g.t+=dt; dx=(g.to.x-tea.x)*W/u; dz=(g.to.z-tea.z)*H*KY/u; const d=Math.hypot(dx,dz), sp=g.stop?Math.min(g.v,Math.sqrt(2*5.5*Math.max(0,d-.02))):g.v; const f=1-Math.exp(-(g.stop&&d<.6?14:6.5)*dt);
    hv.x+=(dx/(d||1)*sp-hv.x)*f; hv.z+=(dz/(d||1)*sp-hv.z)*f; if(d<(g.stop?.05:.35)||g.t>9){ goal=null; if(g.stop){ hv.x=hv.z=0; tea.x=g.to.x; tea.z=g.to.z; } g.ok(); } }
  else { const f=1-Math.exp(-12*dt); hv.x-=hv.x*f; hv.z-=hv.z*f; }
  tea.x+=hv.x*dt*u/W; tea.z+=hv.z*dt*u/(H*KY); sunk+=(sunkTo-sunk)*(1-Math.exp(-9*dt));
  S.vx=hv.x; S.vy=hv.z; S.x=tea.x*W+x*(8+30*tea.z); S.y=Y(tea.z)+y*(3+6*tea.z)+sunk*u; S.size=u; S.update(dt,t); tea.bob=S.air; tea.s.style.opacity=behind||S.opacity<.5?0:"";
  $("sp3").style.zIndex=behind?4:10+Math.round(tea.z*40);
  const ft=Math.floor(S.ph/Math.PI); if(S.run>.6&&ft!==step.f&&!behind) puff(); step.f=ft;
}
function puff(){ const e=document.createElement("i"); e.className="puff"; e.style.left=tea.x*W+x*(8+30*tea.z)+"px"; e.style.top=Y(tea.z)+"px"; e.style.scale=SC(tea.z); e.style.zIndex=9+Math.round(tea.z*40); $("stage").append(e); setTimeout(()=>e.remove(),650); }
const face=async(a,ms)=>{ S.faceTo=a; await wait(ms); };

/* ---------- 說話 ---------- */
let sayI=tea, sayT=0;
function say(s,who=tea,ms=5200){ sayI=who; const e=$("say"); e.textContent=s; e.classList.add("on"); clearTimeout(sayT); sayT=setTimeout(()=>e.classList.remove("on"),ms); }
function putSay(){ const e=$("say"), w=e.offsetWidth, h=e.offsetHeight, hh=sayI===tea?PH(tea.z)*3.15:SC(sayI.z)*sayI.w*M()*1.08, cx=sayI.x*W+x*20, l=Math.max(12,Math.min(W-w-12,cx-w/2)); e.style.transform=`translate(${l}px,${Y(sayI.z)-hh-h-10}px)`; e.style.setProperty("--tail",Math.max(20,Math.min(w-20,cx-l))+"px"); }

/* 手機跟不上就自動降畫質：少一半毛、少一點解析度，省電也不發燙 */
let lv=0, acc=0, cnt=0; function slow(d){ if(d>200||document.hidden) return; acc+=d; if(++cnt<90) return; const a=acc/cnt; acc=cnt=0; if(a>24&&lv<2){ S.lvl=++lv; S.low=1; size(); } }
/* ---------- 每一格 ---------- */
let cur=null, tx0=null, cloud=1, cloudTo=1, zoom=1.4, zoomTo=1.4, prev=0;
function frame(ms){
  slow(ms-prev); const dt=Math.min(.05,Math.max(.001,(ms-prev)/1000)); prev=ms; const t=ms/1000;
  if(!sensor&&ms-manual>2500){ tx=Math.sin(ms/3600)*.6; ty=Math.sin(ms/5100)*.35; }
  x+=(tx-x)*.08; y+=(ty-y)*.08; cloud+=Math.sign(cloudTo-cloud)*Math.min(Math.abs(cloudTo-cloud),dt/(cloudTo>cloud?.7:2.3)); zoom+=(zoomTo-zoom)*Math.min(1,dt*1.6);
  if(tx0){ const p=cur; let h=p.hp*H, w=h*tx0.ar; const k=Math.max(1,1.13*W/w); w*=k; h*=k; const oy=Math.min(0,(p.hp*H-h)*(p.cy??.3));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tx0.a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,tx0.b);
    gl.uniform2f(un.R,W,H); gl.uniform2f(un.O,(W-w)/2+x*3,oy+y*2); gl.uniform2f(un.S,w,h); gl.uniform2f(un.K,x*.055,y*.022); gl.uniform1f(un.t,t%4000); gl.uniform1f(un.cl,cloud); gl.uniform1f(un.zm,zoom); gl.uniform1f(un.fx,p.fx||0); gl.uniform1f(un.wy,p.wy||0); gl.drawArrays(gl.TRIANGLES,0,3); }
  $("ground").style.transform=`translateX(-50%) translate3d(${(x*8).toFixed(1)}px,${(y*3).toFixed(1)}px,0) skewX(${(-Math.atan(x*30/(H*.36))*57.3).toFixed(2)}deg)`;
  step(dt,t); its.forEach(place); putSay(); if($("card").classList.contains("on")){ S2.x=90; S2.y=196; S2.size=56; S2.update(dt,t); }
  requestAnimationFrame(frame);
}

/* ---------- 郵票（紀念品） ---------- */
const stamps=new Map();
function stamp(p,im){ if(stamps.has(p.id)) return stamps.get(p.id); const c=document.createElement("canvas"), g=c.getContext("2d"); c.width=250; c.height=300; g.fillStyle="#fffdf6"; g.fillRect(0,0,250,300); const a=202/212, sw=Math.min(im.width,im.height*.92*a), sh=sw/a; g.drawImage(im,(im.width-sw)/2,Math.max(0,(im.height*.86-sh)*.5),sw,sh,24,24,202,212);
  g.fillStyle="#17324a"; g.textAlign="center"; let f=30; do g.font=`800 ${f--}px -apple-system,"PingFang TC","Noto Sans TC",sans-serif`; while(g.measureText(p.c).width>200&&f>13); g.fillText(p.c,125,268); g.globalCompositeOperation="destination-out"; for(let i=0;i<=10;i++) for(const q of [0,300]) dot(g,i*25,q); for(let i=0;i<=12;i++) for(const q of [0,250]) dot(g,q,i*25); g.globalCompositeOperation="source-over"; stamps.set(p.id,c); return c; }
const dot=(g,a,b)=>{ g.beginPath(); g.arc(a,b,7.5,0,7); g.fill(); };

/* ---------- 每日流程 ---------- */
let day=0,n=0,visit=0,free=null; const got=[];
const at=k=>ID[ORDER[((k%ORDER.length)+ORDER.length)%ORDER.length]], mine=()=>free||at(day), whoAt=i=>i?at(day+WHO[i][1]):mine();
function clock(){ if(!cur) return; const p=cur; let s=""; try{ s="此刻當地 "+new Intl.DateTimeFormat("zh-TW",{timeZone:p.tz,hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date()); }catch{} if(p.wx) s+="・"+p.wx; $("now").textContent=s; }
const WX=c=>c<1?"晴":c<3?"晴時多雲":c<4?"陰":c<50?"有霧":c<70?"下雨":c<80?"下雪":c<83?"陣雨":c<87?"陣雪":"雷雨";
async function weather(p){ if(p.wx) return; try{ const r=await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${+p.la}&longitude=${+p.lo}&current=temperature_2m,weather_code`,{credentials:"omit",referrerPolicy:"no-referrer"})).json(); const c=+r.current.temperature_2m, w=+r.current.weather_code; if(Number.isFinite(c)&&Number.isFinite(w)){ p.wx=`${Math.round(c)}°C ${WX(w)}`; clock(); } }catch{} }
setInterval(clock,10000);
function label(){ $("dl").textContent=visit?"回到我的"+mine().c:n>=3?"明天去哪裡？✈️":`我喝了 💧 ${n}/3`; $("fill").style.width=(visit?0:n/3*100)+"%"; }
function fam(){ $("fam").innerHTML=WHO.map(([w],i)=>`<button class="chip${i===visit?" on":""}" data-i="${i}">${w} ${flag(whoAt(i).id)} ${esc(whoAt(i).c)}</button>`).join(""); }
const hiOf=p=>SAY[p.id]||HI[(p.id.charCodeAt(0)*7+p.id.charCodeAt(1))%HI.length](p);
async function travel(p,show=true){
  busy=true; $("say").classList.remove("on"); A.classList.add("fly"); cloudTo=1; let t;
  try{ [t]=await Promise.all([get(p),wait(cloud<1?750:0)]); }catch{ cloudTo=0; A.classList.remove("fly"); busy=false; say("照片沒有載入成功，請檢查網路再試一次。"); return false; }
  tx0=t; cur=p; const k=G[p.g], g=$("ground"); g.src=`real/${k.i}.webp`; g.classList.toggle("soft",!!k.soft); A.classList.toggle("lite",!!p.lite);
  A.style.setProperty("--dust",k.dust); A.style.setProperty("--shc",k.sh[0]); A.style.setProperty("--sho",k.sh[1]); its.forEach(i=>i.b.style.filter=k.dusk?"brightness(.80) saturate(.95) sepia(.18)":""); k.dusk?S.tint("#ffd9c0","#ffb070",.80):S.tint("#ffffff","#fff1d8",1); $("svs").style.display=visit?"none":"";
  $("country").textContent=p.c; $("spot").textContent=p.s; fam(); clock(); weather(p); label();
  goal=null; hv.x=hv.z=0; behind=false; sunk=sunkTo=0; Object.assign(tea,HOME); S.yaw=-.15; S.faceTo=-.15; S.setStamp(null); S.opacity=show?1:0; zoom=1.5; zoomTo=1; cloudTo=0; await wait(1100); A.classList.remove("fly"); await wait(700); busy=false; return true;
}
const edge=()=>{ const k=G[cur.g]; return k.wall?.27:.05; };
async function leave(p){   // 揮手 → 轉身往風景裡跑 → 回頭再看一眼 → 跑到盡頭
  busy=true; S.faceTo=-.1; S.play("wave"); say("我出門囉！"); await wait(1450); $("say").classList.remove("on"); S.faceTo=null;
  const z=edge(), a={x:.66,z:z+(HOME.z-z)*.34}; await runTo(a); await face(-.2,420); S.play("wave"); S.mood=1.3; await wait(1350); S.faceTo=null;
  if(G[p.g].soft){ setTimeout(()=>{ const t0=performance.now(), f=()=>{ S.opacity=Math.max(0,1-(performance.now()-t0)/700); if(S.opacity>0) requestAnimationFrame(f); }; f(); },900); await runTo({x:.55,z:-.34},{stop:false}); hv.x=hv.z=0; }
  else { await runTo({x:.57,z},{stop:false}); S.play("joy"); S.actT=9; S.jv=G[p.g].wall?6.2:4.9; goal={to:{x:.52,z:z-.10},stop:false,v:2,ok(){},t:0}; await wait(G[p.g].wall?390:310); behind=true; sunkTo=3.6; await wait(620); goal=null; hv.x=hv.z=0; }
  S.opacity=0; behind=false; sunk=sunkTo=0; busy=false; if(!visit&&n<3) say("茶芽精出門逛"+p.s+"了，再喝兩杯就回來。",potI);
}
async function comeBack(p){
  busy=true; $("say").classList.remove("on"); const c=stamp(p,(await get(p)).im); S.setStamp(c); S.faceTo=null; const z=edge();
  if(G[p.g].soft){ Object.assign(tea,{x:.52,z:-.24}); S.yaw=.2; S.opacity=0; const t0=performance.now(), f=()=>{ S.opacity=Math.min(1,(performance.now()-t0)/500); if(S.opacity<1) requestAnimationFrame(f); }; f(); }
  else { Object.assign(tea,{x:.55,z}); S.yaw=.2; behind=true; sunk=3.4; sunkTo=0; S.opacity=1; S.jv=5.4; await wait(330); behind=false; await wait(260); }
  await runTo(HOME); S.faceTo=0; S.play("joy"); S.mood=2.2; [$("c1"),$("c2")].forEach(hop); say(`我回來了！這是${p.c}的郵票。`); await wait(1250); S.setStamp(null);
  const i=got.indexOf(p); if(i<0) got.push(p); got.slice(-slots.length).reverse().forEach((q,k)=>{ const s=slots[k]; s.b.querySelector("img").src=stamps.get(q.id).toDataURL(); s.b.querySelector("img").alt=q.c+"郵票"; s.e.classList.add("on"); }); const b=slots[0].b.querySelector("img"); b.classList.add("hop"); setTimeout(()=>b.classList.remove("hop"),700);
  $("pn").textContent=got.length; await wait(700); S.faceTo=-.15; busy=false; label();
}
function hop(e){ e=e.firstElementChild; e.classList.remove("breathe","hop"); void e.offsetWidth; e.classList.add("hop"); setTimeout(()=>{ e.classList.remove("hop"); if(e.src?.includes("chick")) e.classList.add("breathe"); },620); }
async function goHome(){ visit=0; const away=n===1||n===2; if(await travel(mine(),!away)) say(away?"茶芽精還在外面玩，再喝幾杯牠就回來。":hiOf(mine()),away?potI:tea); }
async function newDay(p=null){ if(p) free=p; else { free=null; day++; } n=0; visit=0; if(await travel(mine())){ say(hiOf(mine())); get(at(day+1)).catch(()=>{}); } }
$("drink").onclick=async()=>{ if(busy) return; if(visit) return goHome(); if(n>=3) return newDay(); const p=mine(); n++; label(); hop($("pot"));
  if(n===1) await leave(p);
  if(n===2){ $("ph").style.backgroundImage=`url(real/w/${p.id}.webp)`; S2.fur=S2.furTo=S.furTo; S2.faceTo=-.35; S2.yaw=-.35; S2.play("wave"); S2.mood=0; $("pt").textContent=`${p.c}・${p.s}。${PC[(p.id.charCodeAt(0)*3+p.id.charCodeAt(1))%PC.length]}`; $("card").classList.add("on"); }
  if(n===3) await comeBack(p); };
$("fam").onclick=async e=>{ const b=e.target.closest("button"); if(!b||busy) return; const i=+b.dataset.i; if(i===visit) return; if(!i) return goHome(); visit=i; const p=whoAt(i); if(!await travel(p,false)){ visit=0; return; }
  busy=true; Object.assign(tea,{x:-.18,z:.66}); S.faceTo=null; S.yaw=1.3; S.opacity=1; await runTo(HOME); S.faceTo=-.35; S.play("wave"); S.mood=1.6; say(`跑來${p.c}找${WHO[i][0]}玩！`); await wait(1600); busy=false; };
$("next").onclick=()=>{ if(!busy) newDay(); };
$("look").onclick=()=>{ S.furTo=S.furTo?0:1; if(!busy&&S.opacity) S.play("joy"); if(!busy) say(S.furTo?"毛茸茸版！":"光滑版！",tea,1800); };
$("bud").onclick=()=>{ if(busy||!S.opacity) return; S.play("joy"); S.mood=1.4; };
for(const i of ["pot","c1","c2"]) $(i).onclick=()=>hop($(i));
$("card").onclick=()=>$("card").classList.remove("on");
$("open").onclick=()=>{ const Z={}; P.forEach(p=>(Z[p.z]||=[]).push(p)); $("st").innerHTML=Object.entries(Z).map(([z,l])=>`<h3>${esc(z)}（${l.length}）</h3><div class="g4">${l.map(p=>{ const y=got.includes(p); return `<button data-p="${p.id}" class="${y?"y":""}">${y?`<img src="${stamps.get(p.id).toDataURL()}" alt="">`:`<span>${flag(p.id)}</span>`}${esc(p.c)}</button>`; }).join("")}</div>`).join(""); $("pass").classList.add("on"); };
$("st").onclick=e=>{ const b=e.target.closest("[data-p]"); if(!b||busy) return; $("pass").classList.remove("on"); newDay(ID[b.dataset.p]); };
$("close").onclick=()=>$("pass").classList.remove("on"); $("pass").onclick=e=>{ if(e.target===$("pass")) $("pass").classList.remove("on"); };

const d=await (await fetch("real/places.json")).json(); P=d.filter(p=>/^[a-z]{2}$/.test(p.id)&&G[p.g]); P.forEach(p=>ID[p.id]=p); document.querySelector("#open").lastChild.textContent="/"+P.length;
{ let s=20261227; const a=P.map(p=>p.id), r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648; for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } ORDER.push(...a); }
day=Math.floor((Date.now()+288e5)/864e5)%P.length; const q=new URLSearchParams(location.search).get("p"); if(q&&ID[q]) free=ID[q];
window.__t={S,tea,get busy(){return busy}}; requestAnimationFrame(frame); if(await travel(mine())){ say(hiOf(mine())); }
