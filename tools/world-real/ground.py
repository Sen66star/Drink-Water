from clay import *
import clay, numpy as np
RR=np.random.default_rng(5)
def nm(name): 
    m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links,m.node_tree.nodes.get('Principled BSDF')
def N(n,t,**k):
    o=n.new(t)
    for a,v in k.items():
        if a.startswith('i_'): o.inputs[a[2:].replace('_',' ')].default_value=v
        else: setattr(o,a,v)
    return o
def ramp(n,stops):
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for x,(p,c) in zip(e,stops): x.position=p; x.color=rgb(c)
    return r
def surf(fn,x0,x1,y0,y1,nx,ny,m):
    xs=np.linspace(x0,x1,nx+1); ys=np.linspace(y0,y1,ny+1); X,Y=np.meshgrid(xs,ys); Z=fn(X,Y); v=np.stack([X,Y,Z],-1).reshape(-1,3)
    i=(np.arange(ny)[:,None]*(nx+1)+np.arange(nx)[None]).ravel(); f=np.stack([i,i+1,i+nx+2,i+nx+1],1)
    me=bpy.data.meshes.new('s'); me.from_pydata(v.tolist(),[],f.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(f)); o=bpy.data.objects.new('s',me); clay.S.collection.objects.link(o); me.materials.append(m); return o
def camg(): cam((0,-17,5.6),16.5,3900,1000,sy=-.14)
def go(n,sun,sc,sky,skc,ang=SUN):
    reset(1700,1000,56); camg(); light(sun,sc,ang,sky,skc)
def petals(cx,s,k,pk,gl):   # 九重葛：很多小花瓣做成一個網格
    p=RR.normal(0,1,(k,3))*np.array([.62,.24,.27])*s; c=np.array([cx,3.35,.98])+p; c[:,2]-=.12*np.abs(p[:,0])
    col=np.where(RR.random(k)<.72,RR.integers(0,4,k),4+RR.integers(0,2,k)); u=RR.normal(0,1,(k,3)); u/=np.linalg.norm(u,axis=1)[:,None]; w=np.cross(u,RR.normal(0,1,(k,3))); w/=np.linalg.norm(w,axis=1)[:,None]; q=np.cross(u,w); r=(.075*RR.uniform(.7,1.3,k))[:,None]
    V=np.stack([c-u*r*1.2,c-w*r*.8+q*r*.35,c+u*r*1.2,c+w*r*.8+q*r*.35],1)
    for t in range(6):
        v=V[col==t].reshape(-1,3); n=len(v)//4; me=bpy.data.meshes.new('p'); me.from_pydata(v.tolist(),[],(np.arange(n)[:,None]*4+np.arange(4)).tolist()); me.materials.append(mat((pk+gl)[t],rough=.6,bump=0)); o=bpy.data.objects.new('p',me); clay.S.collection.objects.link(o)
def terrace():   # 聖托里尼：石板＋白色勾縫、白色矮牆
    go(0,3.4,'#fff2dc',.7,'#b9d6f5')
    m,n,l,b=nm('t'); g=N(n,'ShaderNodeNewGeometry'); w=N(n,'ShaderNodeTexNoise',i_Scale=1.3); mixv=N(n,'ShaderNodeVectorMath',operation='MULTIPLY_ADD'); mixv.inputs[1].default_value=(.35,.35,0); l.new(g.outputs['Position'],w.inputs['Vector']); l.new(w.outputs['Color'],mixv.inputs[0]); l.new(g.outputs['Position'],mixv.inputs[2])
    v=N(n,'ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE',voronoi_dimensions='2D',i_Scale=.95); v2=N(n,'ShaderNodeTexVoronoi',voronoi_dimensions='2D',i_Scale=.95); [l.new(mixv.outputs[0],q.inputs['Vector']) for q in(v,v2)]
    mr=N(n,'ShaderNodeMapRange'); mr.inputs[1].default_value=.05; mr.inputs[2].default_value=.085; l.new(v.outputs['Distance'],mr.inputs[0])
    st=ramp(n,((0,'#6f6a66'),(.5,'#968c84'),(1,'#b9a998'))); sx=N(n,'ShaderNodeSeparateColor'); l.new(v2.outputs['Color'],sx.inputs[0]); l.new(sx.outputs[0],st.inputs[0])
    d=N(n,'ShaderNodeTexNoise',i_Scale=9,i_Detail=8); l.new(g.outputs['Position'],d.inputs['Vector']); ov=N(n,'ShaderNodeMix',data_type='RGBA',blend_type='OVERLAY'); ov.inputs[0].default_value=.55; l.new(st.outputs[0],ov.inputs[6]); l.new(d.outputs['Fac'],ov.inputs[7])
    c=N(n,'ShaderNodeMix',data_type='RGBA'); c.inputs[6].default_value=rgb('#efece4'); l.new(mr.outputs[0],c.inputs[0]); l.new(ov.outputs[2],c.inputs[7]); l.new(c.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.75
    a=N(n,'ShaderNodeMath',operation='MULTIPLY_ADD'); a.inputs[1].default_value=.35; l.new(d.outputs['Fac'],a.inputs[0]); l.new(mr.outputs[0],a.inputs[2]); bu=N(n,'ShaderNodeBump',i_Strength=.6,i_Distance=.05); l.new(a.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    surf(lambda x,y:0*x+.03*np.sin(x*1.1+y),-8,8,-9,3.3,60,60,m)
    wl=mat('#f4f1ea',rough=.85,bump=.35,scale=7); box(0,3.5,-.3,18,.55,.95,wl,.2)
    pk=['#d6247f','#e8469a','#c21c6c','#f06cb0']; gl=['#3f7a34','#54923f']
    for cx,s in((-4.2,1.),(4.6,.8)): petals(cx,s,1700,pk,gl)
def stone():   # 京都：石板路，傍晚微濕
    go(0,1.5,'#ffb06a',.55,'#7f8fb8',(math.radians(62),0,math.radians(-20)))
    m,n,l,b=nm('k'); g=N(n,'ShaderNodeNewGeometry'); br=N(n,'ShaderNodeTexBrick',i_Scale=1,i_Mortar_Size=.014,i_Mortar_Smooth=.5,i_Brick_Width=1.9,i_Row_Height=1.02,offset=.5); br.inputs['Color1'].default_value=rgb('#7a6f6c'); br.inputs['Color2'].default_value=rgb('#57504f'); br.inputs['Mortar'].default_value=rgb('#241f20'); l.new(g.outputs['Position'],br.inputs['Vector'])
    d=N(n,'ShaderNodeTexNoise',i_Scale=3.2,i_Detail=12); l.new(g.outputs['Position'],d.inputs['Vector']); ov=N(n,'ShaderNodeMix',data_type='RGBA',blend_type='OVERLAY'); ov.inputs[0].default_value=.7; l.new(br.outputs['Color'],ov.inputs[6]); l.new(d.outputs['Fac'],ov.inputs[7]); l.new(ov.outputs[2],b.inputs['Base Color'])
    r=N(n,'ShaderNodeMapRange'); r.inputs[1].default_value=.35; r.inputs[2].default_value=.65; r.inputs[3].default_value=.28; r.inputs[4].default_value=.7; l.new(d.outputs['Fac'],r.inputs[0]); l.new(r.outputs[0],b.inputs['Roughness'])
    a=N(n,'ShaderNodeMath',operation='MULTIPLY_ADD'); a.inputs[1].default_value=-1.; l.new(br.outputs['Fac'],a.inputs[0]); l.new(d.outputs['Fac'],a.inputs[2]); bu=N(n,'ShaderNodeBump',i_Strength=.55,i_Distance=.05); l.new(a.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    surf(lambda x,y:0*x+.02*np.sin(x*.8),-9,9,-9,7,60,60,m); lamp(-3,6,2.6,230,'#ff9a45',.5); lamp(4.5,7,2.4,170,'#ff9a45',.5)
def sand(pale=False):   # 埃及：風吹出來的沙紋
    go(0,3.4,'#fff2dc' if pale else '#ffe6bd',.75 if pale else .6,'#b8d4f2' if pale else '#9db4e6',(math.radians(64),0,math.radians(-50)))
    m,n,l,b=nm('s'); g=N(n,'ShaderNodeNewGeometry'); d=N(n,'ShaderNodeTexNoise',i_Scale=1.1,i_Detail=6); l.new(g.outputs['Position'],d.inputs['Vector']); c=ramp(n,((.3,'#dccaa8'),(.7,'#f3e8d0')) if pale else ((.3,'#b98f52'),(.7,'#d8b174'))); l.new(d.outputs['Fac'],c.inputs[0]); l.new(c.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.95
    f=N(n,'ShaderNodeTexNoise',i_Scale=130,i_Detail=2); l.new(g.outputs['Position'],f.inputs['Vector']); bu=N(n,'ShaderNodeBump',i_Strength=.6,i_Distance=.015); l.new(f.outputs['Fac'],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    def h(x,y):
        q=y*17+2.6*np.sin(x*.8+.4*y)+1.5*np.sin(x*1.9-y*.7)+.8*np.sin(x*4.1+y*1.3)+.4*np.sin(x*9+y*3); amp=.55+.45*np.sin(x*.55+y*.8); w=(np.sin(q)*.5+.5)**1.5; return .030*w*amp+.14*np.sin(x*.33+.5)*np.cos(y*.3)
    surf(h,-9,9,-9,6.5,1100,1300,m)
    for i in range(26): ball(RR.uniform(-6,6),RR.uniform(-5,5.5),.03,RR.uniform(.03,.085),mat('#f3e2d6' if pale else '#8d7350',bump=.8,scale=9),(1.2,1,.7),sub=2,lump=.3)
def snow():
    go(0,3.0,'#ffe9d0',.75,'#a9c6f2',(math.radians(66),0,math.radians(-46)))
    m,n,l,b=nm('sn'); b.inputs['Base Color'].default_value=rgb('#f3f6fb'); b.inputs['Roughness'].default_value=.7; b.inputs['Subsurface Weight'].default_value=.25; b.inputs['Subsurface Radius'].default_value=(.06,.09,.14)
    g=N(n,'ShaderNodeNewGeometry'); f=N(n,'ShaderNodeTexNoise',i_Scale=34,i_Detail=8); l.new(g.outputs['Position'],f.inputs['Vector']); bu=N(n,'ShaderNodeBump',i_Strength=.4,i_Distance=.03); l.new(f.outputs['Fac'],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    h=lambda x,y:.20*np.sin(x*.5+.9)*np.cos(y*.45)+.09*np.sin(x*1.3+y*.8)+.035*np.sin(x*3.1-y*2.3)+.02*np.sin(x*6+y*5)
    surf(h,-9,9,-9,4.2,500,500,m)
    for sx,sy,r in((-4.6,1.4,.5),(4.6,2.3,.6)): ball(sx,sy,float(h(sx,sy))-.02,r,mat('#70737c',bump=1,scale=5,rough=.9),(1.3,1,.6),lump=.35,sub=5); ball(sx,sy+.03,float(h(sx,sy))+r*.24,r*.93,m,(1.28,1,.42),lump=.2,sub=5)
def wood():
    go(0,2.8,'#ffe9cc',.75,'#bcd2ee',(math.radians(58),0,math.radians(-40)))
    for i in range(-14,15):
        c=str(RR.choice(['#8f6a47','#9c7650','#83603f','#a57f58'])); m,n,l,b=nm('w%d'%i); g=N(n,'ShaderNodeNewGeometry'); mp=N(n,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(9,.7,1); mp.inputs['Location'].default_value=(i*7.3,i*3.1,0); l.new(g.outputs['Position'],mp.inputs['Vector']); d=N(n,'ShaderNodeTexNoise',i_Scale=2.2,i_Detail=10); l.new(mp.outputs[0],d.inputs['Vector'])
        e=rgb(c); r=ramp(n,((.32,c),(.62,c))); r.color_ramp.elements[0].color=(e[0]*.5,e[1]*.47,e[2]*.45,1); l.new(d.outputs['Fac'],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.62; bu=N(n,'ShaderNodeBump',i_Strength=.35,i_Distance=.02); l.new(d.outputs['Fac'],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
        o=box(i*.66,-2.4,-.2+RR.uniform(-.008,.008),.635,13.4,.2,m,.03)
        for y in(-4.6,-.4,3.4):
            for q in(-.17,.17): cyl(i*.66+q,y,-.012,.026,.02,mat('#4d4a48',rough=.35,bump=0),bev=0,v=14)
    box(0,-2.4,-.5,20,13.4,.25,mat('#1c130c',bump=0),0.01)
    box(0,4.25,-.35,20,.28,.5,mat('#7b5a3b',bump=.6,scale=6),.05)
def grass(kind):
    if kind=='alp': go(0,3.6,'#fff0d2',.75,'#bcd6f7')
    else: go(0,2.6,'#fff6e4',.95,'#d3e2ec')
    hz=lambda x,y:.22*np.sin(x*.45+.6)*np.cos(y*.35)+.10*np.sin(x*1.1+y*.9)
    surf(lambda x,y:hz(x,y)-.02,-9,9,-9,4.2,80,80,mat('#3a4a1e',bump=.8,scale=6))
    k=230000; x=RR.uniform(-7,7,k); y=-8.5+12.6*RR.random(k)**1.0; z=hz(x,y)
    clump=.5+.5*np.sin(x*2.3+1.3*np.sin(y*1.9))*np.cos(y*2.1+np.sin(x*1.7)); H=(.13+.22*RR.random(k))*(.55+.75*clump); W=.011+.009*RR.random(k); a=RR.uniform(0,6.283,k); lean=RR.uniform(.1,.75,k)*H; la=RR.normal(.5,.9,k)
    dx,dy=np.cos(a)*W,np.sin(a)*W; lx,ly=np.cos(la)*lean,np.sin(la)*lean
    P=np.stack([np.stack([x-dx,y-dy,z],1),np.stack([x+dx,y+dy,z],1),np.stack([x+dx*.75+lx*.35,y+dy*.75+ly*.35,z+H*.6],1),np.stack([x-dx*.75+lx*.35,y-dy*.75+ly*.35,z+H*.6],1),np.stack([x+lx,y+ly,z+H],1)],1)
    grp=RR.integers(0,5,k); cols=(['#5d8a2a','#6f9c33','#87ad42','#4b7626','#b7b65a'] if kind=='alp' else ['#55822f','#6a9a3a','#7fae48','#456f2a','#9aa858'])
    for q in range(5):
        p=P[grp==q]; m_=len(p); base=np.arange(m_)[:,None]*5; quad=(base+np.array([[0,1,2,3]])); tri=(base+np.array([[3,2,4]])); me=bpy.data.meshes.new('gr')
        co=p.reshape(-1,3); me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); lv=np.concatenate([quad.ravel(),tri.ravel()]); me.loops.add(len(lv)); me.loops.foreach_set('vertex_index',lv); me.polygons.add(2*m_); me.polygons.foreach_set('loop_start',np.concatenate([np.arange(m_)*4,m_*4+np.arange(m_)*3])); me.update(calc_edges=True); me.validate()
        mt=mat(cols[q],rough=.5,bump=0).copy(); bb=mt.node_tree.nodes.get('Principled BSDF'); bb.inputs['Subsurface Weight'].default_value=0; me.materials.append(mt); o=bpy.data.objects.new('gr',me); clay.S.collection.objects.link(o)
    fc=['#fdfdf6','#f3cf3a','#f3cf3a','#b48be0'] if kind=='alp' else ['#fdfdf6','#f0c64a']
    for i in range(130 if kind=='alp' else 45):
        fx,fy=RR.uniform(-5.5,5.5),RR.uniform(-6,3.8); 
        if abs(fx)<2.4 and -5<fy<1.6: continue
        fz=float(hz(fx,fy))+.36; c=mat(str(RR.choice(fc)),bump=0,rough=.7)
        for u in range(6): ball(fx+math.cos(u*1.047)*.05,fy-.01+math.sin(u*1.047)*.03,fz+math.sin(u*1.047)*.035,.032,c,(1,.5,.8),sub=1)
        ball(fx,fy-.035,fz+.004,.024,mat('#d99a1c',bump=0),sub=1)
    for sx,sy,r in((-4.4,1.2,.5),(4.7,2.2,.6),(3.9,-3.6,.32),(-3.7,-3.4,.28)): ball(sx,sy,float(hz(sx,sy))+.05,r,mat('#8b8a84',bump=1,scale=5,rough=.9),(1.35,1,.62),lump=.35,sub=5)
# ---- 盆栽、紀念品（跟角色同一種光） ----
def prop(w,h,z,span,el=11,n=64):
    reset(w,h,n); d=30; cam((0,-d*math.cos(math.radians(el)),z+d*math.sin(math.radians(el))),el,d*w/span,h); light(2.7,'#fff0d4',SUN,.62,'#cfe0f2')
def lathe(P,m,seg=96):
    v=[];f=[]; n=len(P)
    for r,z in P:
        for j in range(seg): a=j/seg*2*math.pi; v.append((math.cos(a)*r,math.sin(a)*r,z))
    for i in range(n-1):
        for j in range(seg): f.append((i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j))
    me=bpy.data.meshes.new('la'); me.from_pydata(v,[],f); o=bpy.data.objects.new('la',me); clay.S.collection.objects.link(o); fin(o,m); s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=2; return o
def pot():
    prop(460,560,1.15,3.4,16); m=mat('#eadfc8',rough=.28,bump=.10,scale=5)
    lathe([(0,0),(.55,0),(.78,.06),(1.0,.35),(1.08,.68),(1.0,.98),(.90,1.10),(.93,1.16),(1.02,1.22),(1.02,1.33),(.94,1.37),(.85,1.33),(.82,1.2),(.82,1.0)],m)
    s=surf(lambda x,y:1.17+.05*np.exp(-(x*x+y*y)*3)+0*x,-.86,.86,-.86,.86,60,60,mat('#4a3323',bump=1.,scale=14,rough=1)); md=s.modifiers.new('i','BOOLEAN'); c=cyl(0,0,.5,.84,1.5,mat('#4a3323')); md.object=c; md.operation='INTERSECT'; c.hide_render=True
    for i in range(130):
        a=RR.uniform(0,6.28); q=.78*math.sqrt(RR.random()); ball(math.cos(a)*q,math.sin(a)*q,1.19+.03*RR.random(),RR.uniform(.025,.07),mat(str(RR.choice(['#4a3323','#5d4230','#3a281c'])),bump=.6,scale=20,rough=1),sub=2,lump=.3)
def plant():
    import tea; from tea import leaf,soft
    prop(460,560,1.15,3.4,16); lv=[soft('#4f962b',.4),soft('#62a834',.4)]; ve=soft('#b9e06a')
    tube([(0,0,1.12),(.02,0,1.45),(-.01,0,1.9),(0,0,2.1)],.065,soft('#7fb03a'))
    for z,L,W_,az,up,c in((1.55,.78,.23,.25,.05,0),(1.6,.78,.23,2.9,.05,0),(2.02,1.15,.36,.12,-.42,1),(2.02,1.15,.36,3.02,-.42,1),(2.05,.62,.17,1.4,-.9,1)):
        e=bpy.data.objects.new('e',None); clay.S.collection.objects.link(e); e.location=(0,0,z); e.rotation_euler=(0,up,az); x=leaf(L,W_,lv[c],ve); x.parent=e
def sv(k):
    prop(400,400,.62,2.3,14); wood=mat('#a9713f',bump=.5,scale=6,rough=.55)
    if k=='eg':
        s=['#d9b475','#cfa765','#c79d5a']; box(0,0,-.12,1.9,1.5,.14,wood,.05)
        for i in range(9):
            w=1.42*(1-i/9.2); box(0,0,.02+i*.135,w,w,.138,mat(s[i%3],bump=.9,scale=9,rough=.95),.018,.5)
        o=ball(-.72,-.52,.12,.1,mat('#5f9a4a',bump=.4),(1,1,1.4)); 
    if k=='pe':
        w=mat('#f3eadb',bump=1.,scale=16,rough=1); t=mat('#e6d3b8',bump=.5,scale=12,rough=1); dk=mat('#2a1a10',rough=.15,bump=0)
        ball(.12,0,.55,.42,w,(1.25,.85,.85),lump=.12)
        for x in(-.2,.42):
            for y in(-.18,.18): cyl(x,y,-.02,.085,.4,t,.1,.03)
        ball(-.33,-.05,.85,.2,w,(.9,.9,1.7),lump=.1); ball(-.42,-.1,1.24,.2,w,(1,1,.95),lump=.1); ball(-.56,-.22,1.18,.105,t,(1.05,1.1,.8))
        for d in(-1,1): ball(-.36+d*.12,-.02-d*.02,1.47,.055,w,(.8,.7,2)); 
        ball(-.53,-.24,1.29,.026,dk,sub=2); ball(-.36,-.29,1.29,.028,dk,sub=2); ball(.62,0,.72,.1,w,lump=.1)
        for i,c in enumerate(('#d8342c','#f0b429','#2a8f8a','#e0559a','#d8342c')): box(.12+(i-2)*.13,0,.52,.125,.80,.42,mat(c,bump=.7,scale=22,rough=1),.06)
    if k=='ch':
        br=mat('#c8922e',rough=.22,bump=.08,scale=6); 
        for q in br.node_tree.nodes:
            if q.type=='BSDF_PRINCIPLED': q.inputs['Metallic'].default_value=.85
        lathe([(.02,1.02),(.24,1.0),(.34,.9),(.42,.6),(.52,.25),(.62,.1),(.64,.04),(.58,.03),(.5,.2)],br); ball(0,-.1,.04,.12,br); 
        tube([(-.2,0,1.0),(-.17,0,1.2),(.17,0,1.2),(.2,0,1.0)],.045,br); box(0,0,1.12,.62,.2,.22,mat('#a3231f',bump=.5,scale=14,rough=.9),.05); box(0,-.11,1.17,.05,.03,.13,mat('#ffffff',bump=0),.01); box(0,-.11,1.21,.13,.03,.05,mat('#ffffff',bump=0),.01)
        for u in range(5): a=u*1.2566; ball(math.sin(a)*.09,-.47,.47+math.cos(a)*.09,.055,mat('#fdfdf6',bump=0),(1,.4,1),sub=2)
        ball(0,-.5,.47,.05,mat('#f0c030',bump=0),sub=2)
J=dict(g_sn=snow,g_be=lambda:sand(True),g_wd=wood,g_gr=terrace,g_jp=stone,g_eg=sand,g_ch=lambda:grass('alp'),g_pe=lambda:grass('pe'),pot=pot,plant=plant,sv_eg=lambda:sv('eg'),sv_pe=lambda:sv('pe'),sv_ch=lambda:sv('ch'))
if __name__=='__main__':
    for k in (sys.argv[1:] or J):
        J[k](); 
        if 'SMP' in os.environ: clay.S.cycles.samples=int(os.environ['SMP'])
        shoot(k); print('DONE',k,flush=True)
