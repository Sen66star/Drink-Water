from clay import *
import clay, numpy as np
from mathutils import Euler, Matrix
G='#8fbf3a'; GD='#6aa52e'; CR='#f7ead0'
def skin():
    m=bpy.data.materials.new('skin'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n.get('Principled BSDF')
    b.inputs['Roughness'].default_value=.6; b.inputs['Subsurface Weight'].default_value=.18; b.inputs['Subsurface Radius'].default_value=(.25,.3,.1); b.inputs['Coat Weight'].default_value=.05; b.inputs['Sheen Weight'].default_value=.5; b.inputs['Sheen Roughness'].default_value=.4
    tc=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'],sp.inputs[0])
    def math_(op,a,c=None):
        q=n.new('ShaderNodeMath'); q.operation=op
        for i,v in enumerate((a,c)):
            if v is None: continue
            if isinstance(v,(int,float)): q.inputs[i].default_value=v
            else: l.new(v,q.inputs[i])
        return q.outputs[0]
    X,Y,Z=sp.outputs
    def ell(cx,cz,rx,rz,soft):   # 1=內 0=外
        a=math_('DIVIDE',math_('SUBTRACT',X,cx),rx); c=math_('DIVIDE',math_('SUBTRACT',Z,cz),rz)
        d=math_('ADD',math_('MULTIPLY',a,a),math_('MULTIPLY',c,c))
        r=n.new('ShaderNodeMapRange'); r.inputs[1].default_value=1-soft; r.inputs[2].default_value=1+soft; r.inputs[3].default_value=1; r.inputs[4].default_value=0; l.new(d,r.inputs[0]); return r.outputs[0]
    face=math_('MAXIMUM',math_('MAXIMUM',ell(-.3,1.72,.55,.55,.05),ell(.3,1.72,.55,.55,.05)),ell(0,1.60,.78,.47,.05)); cream=math_('MULTIPLY',math_('MAXIMUM',face,ell(0,.60,.50,.38,.06)),math_('LESS_THAN',Y,0))
    blush=math_('MULTIPLY',math_('MULTIPLY',math_('MAXIMUM',ell(-.66,1.47,.17,.13,.5),ell(.66,1.47,.17,.13,.5)),math_('LESS_THAN',Y,0)),.75)
    def mix(f,a,c):
        q=n.new('ShaderNodeMix'); q.data_type='RGBA'; l.new(f,q.inputs[0])
        for i,v in((6,a),(7,c)):
            if isinstance(v,str): q.inputs[i].default_value=rgb(v)
            else: l.new(v,q.inputs[i])
        return q.outputs[2]
    l.new(mix(blush,mix(cream,G,CR),'#ff9f8c'),b.inputs['Base Color']); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=26; nz.inputs['Detail'].default_value=5; l.new(tc.outputs['Object'],nz.inputs['Vector']); bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.12; bu.inputs['Distance'].default_value=.05; l.new(nz.outputs['Fac'],bu.inputs['Height']); l.new(bu.outputs['Normal'],b.inputs['Normal'])
    return m
def soft(c,r=.55,sss=.15,coat=.05):
    k=('soft',c,r,sss)
    if k in M: return M[k]
    m=mat(c,rough=r,bump=0).copy(); b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.25,.3,.1); b.inputs['Coat Weight'].default_value=coat; M[k]=m; return m
def empty(p=None,loc=(0,0,0)):
    o=bpy.data.objects.new('e',None); clay.S.collection.objects.link(o); o.location=loc; o.parent=p; return o
def leaf(L,Wd,m,vein,droop=.35,fold=.28):
    nu,nv=36,14; v=[];f=[]
    for i in range(nu+1):
        u=i/nu; w=Wd*(math.sin(math.pi*u**.72)**.85 if 0<u<1 else 0)*(1-.12*u); 
        for j in range(nv+1):
            t=j/nv*2-1; v.append((u*L, t*w, fold*abs(t)*w+ .34*L*math.sin(u*1.75)-droop*L*u*u+.02*math.sin(u*26)*abs(t)*(1-abs(t))*0))
    for i in range(nu):
        for j in range(nv): a=i*(nv+1)+j; f.append((a,a+1,a+nv+2,a+nv+1))
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); o=bpy.data.objects.new('l',me); clay.S.collection.objects.link(o); fin(o,m)
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.055; s.offset=0; b=o.modifiers.new('b','SUBSURF'); b.levels=b.render_levels=1
    t=tube([(u*L,0,.34*L*math.sin(u*1.75)-droop*L*u*u+.034) for u in(.02,.25,.5,.75,.95)],.018,vein); t.parent=o; return o
def bud(m,h=.62,r=.2):
    n=28; v=[];f=[]
    for i in range(n+1):
        u=i/n; q=r*(math.sin(math.pi*min(1,u*1.02)**.62))**.9*(1-.25*u)
        for j in range(32):
            a=j/32*2*math.pi; k=q*(1+.10*math.sin(2*a+u*7)); v.append((math.cos(a)*k+.05*u*u,math.sin(a)*k,u*h))
    for i in range(n):
        for j in range(32): f.append((i*32+j,i*32+(j+1)%32,(i+1)*32+(j+1)%32,(i+1)*32+j))
    me=bpy.data.meshes.new('b'); me.from_pydata(v,[],f); o=bpy.data.objects.new('b',me); clay.S.collection.objects.link(o); return fin(o,m)
class Tea:
    def __init__(s,mouth='smile',legs=1,raised=False):
        s.root=empty(); s.b=empty(s.root)
        for z,r,sc in((1.72,1,(1.05,.92,.77)),(.72,1,(.82,.70,.66))): ball(0,0,z,r,mat(G),sc,sub=5)
        o=bpy.context.object; bpy.ops.object.select_all(action='DESELECT')
        a=[q for q in clay.S.objects if q.type=='MESH']; [q.select_set(True) for q in a]; bpy.context.view_layer.objects.active=a[0]
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.object; o.data.materials.clear(); o.data.materials.append(skin())
        r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.035; r.use_smooth_shade=True; q=o.modifiers.new('q','SMOOTH'); q.factor=.6; q.iterations=22; o.parent=s.b
        def P(o): o.parent=s.b; return o
        dk=mat('#2a1a10',rough=.12,bump=0); wt=mat('#ffffff',emit=.6,bump=0)
        s.eyes=[]
        for d in(-1,1):
            e=empty(s.b,(d*.43,-.80,1.70)); x=ball(0,0,0,1,dk,(.145,.075,.19)); x.parent=e; y=ball(-.045,-.066,.075,.052,wt,(1,.35,1),sub=3); y.parent=e; y=ball(.05,-.066,-.07,.026,wt,(1,.35,1),sub=2); y.parent=e; e.rotation_euler=(0,0,d*.32); s.eyes.append(e)
        if mouth=='smile': P(tube([(-.13,-.90,1.53),(0,-.915,1.475),(.13,-.90,1.53)],.021,dk))
        else: P(ball(0,-.865,1.49,1,mat('#a63a34',rough=.4,bump=0),(.15,.06,.125))); P(ball(0,-.90,1.43,1,mat('#ff8f86',rough=.4,bump=0),(.09,.045,.06)))
        g=soft(G); s.arm=[];s.leg=[]
        for d in(-1,1):
            e=empty(s.b,(d*.74,-.30 if raised else -.06,1.04)); q=1.45 if raised else 1; x=ball(d*.05,0,-.24*q,1,g,(.17,.18,.34*q)); x.parent=e; s.arm.append(e)
            e=empty(s.root,(d*.33,0,.34)); x=ball(0,0,-.12*legs,1,g,(.19,.19,.13+.12*legs)); x.parent=e; x=ball(0,-.07,.0-.27*legs,1,soft(GD),(.21,.30,.13)); x.parent=e; s.leg.append(e)
        s.top=empty(s.b,(0,0,2.42)); lv=soft('#4f9a2a',.38); ve=soft('#b9e06a')
        x=tube([(0,0,-.05),(0,0,.12),(.01,0,.28)],.065,soft('#a5d54f')); x.parent=s.top
        s.lv=[]
        for d in(-1,1):
            e=empty(s.top,(0,0,.16)); e.rotation_euler=(0,0,0 if d>0 else math.pi); x=leaf(1.18,.36,lv,ve); x.parent=e; x.rotation_euler=(.18*d,-.12,0); s.lv.append(e)
        s.bud=bud(soft('#e3ee7a')); s.bud.parent=s.top; s.bud.location=(0,0,.2)
    def pose(s,yaw=0,bob=0,lean=0,roll=0,legs=(0,0),lift=(0,0),arms=(0,0),out=(.25,.25),sq=1,flap=0,tilt=0,blink=1,twist=0):
        s.root.rotation_euler=(0,0,yaw); s.root.location=(0,0,bob); s.b.rotation_euler=(lean,roll,twist); s.b.scale=(1/math.sqrt(sq),1/math.sqrt(sq),sq)
        for i,d in((0,-1),(1,1)):
            s.leg[i].rotation_euler=(legs[i],0,0); s.leg[i].location.z=.34+lift[i]; s.arm[i].rotation_euler=(arms[i],-d*out[i],0)
            s.lv[i].rotation_euler=(0,-flap*d if d>0 else -flap*d,0 if d>0 else math.pi); s.lv[i].rotation_euler=(0,-flap,0 if d>0 else math.pi)
            s.eyes[i].scale=(1,1,blink)
        s.top.rotation_euler=(tilt,roll*.8,0)
def stage(w=400,h=470,n=48,el=11):
    reset(w,h,n); d=30; cam((0,-d*math.cos(math.radians(el)),1.78+d*math.sin(math.radians(el))),el,d*w/3.35,h)
    light(2.7,'#fff0d4',SUN,.62,'#cfe0f2')
N=12
def run(k,yaw,up=False):
    a=2*math.pi*k/N; s=math.sin(a); bob=.26+.26*abs(math.sin(a+.6)); 
    # 腳：前後擺＋後腳抬起；身體在兩腳騰空時最高
    return dict(yaw=yaw,bob=bob,lean=.20,roll=.05*s,legs=(-1.05*s,1.05*s),lift=(.12*max(0,math.cos(a)),.12*max(0,-math.cos(a))),arms=((0,0) if up else (1.25*s-.35,-1.25*s-.35)),out=(2.45+.1*s,2.45-.1*s) if up else (.42,.42),sq=1+.07*math.sin(2*a+.4),flap=.34*math.sin(2*a-1.0),tilt=-.22+.12*math.sin(2*a-.8),twist=.12*s)
A={'idle':(16,'smile',lambda k:dict(sq=1+.022*math.sin(k/16*6.283),flap=.09*math.sin(k/16*6.283-.8),tilt=.03*math.sin(k/16*6.283),arms=(.05*math.sin(k/16*6.283),)*2,blink=.12 if k==13 else 1)),
   'wave':(12,'open',lambda k:dict(yaw=.0,roll=.05*math.sin(k/12*6.283),arms=(0,.0),out=(.3,2.45+.42*math.sin(k/12*12.566)),bob=.06*abs(math.sin(k/12*6.283)),flap=.14*math.sin(k/12*12.566),sq=1+.02*math.sin(k/12*12.566))),
   'out':(N,'open',lambda k:run(k,math.radians(118))),     # 往右後方跑遠
   'side':(N,'open',lambda k:run(k,math.radians(62))),    # 往右跑
   'back':(N,'open',lambda k:run(k,math.radians(-38),True))} # 舉著紀念品跑回來
if __name__=='__main__':
    names=[a for a in sys.argv[1:]] or list(A); only=os.environ.get('ONLY')
    for nm in names:
        nf,mo,fn=A[nm]; stage(); clay.M.clear(); t=Tea(mo,1.75 if nm in('out','side','back') else 1,nm=='back')
        if 'SMP' in os.environ: clay.S.cycles.samples=int(os.environ['SMP'])
        for k in ([int(q) for q in only.split(',')] if only else range(nf)): t.pose(**fn(k)); shoot(f'{nm}_{k:02d}')
        print('DONE',nm,flush=True)
