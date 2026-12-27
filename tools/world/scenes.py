from clay import *
import clay
W,H=1000,1900
R=random.Random(3)
def world(n=40):
    reset(W,H,n); cam((0,0,6),5.2,2037,H)
# ---------- 聖托里尼 ----------
def san_light(): light(3.6,'#fff1d6',SUN,.75,'#bfe2ff')
def san_far():
    world(); san_light()
    sea=mat('#2f9fd0',rough=.35,bump=.5,scale=1.2)
    grid(lambda x,y:.12*math.sin(x*1.3+y*.5)+.1*math.sin(y*.9-x*.4),-60,60,9,260,160,300,sea)
    for x,y,s,c in((-20,120,1.5,'#9a86a8'),(6,135,1.9,'#a592b4'),(26,115,1.2,'#9a86a8')):
        ball(x,y,-1,6*s,mat(c,scale=.5,bump=.6),(2,1,.95),lump=.35)
        for i in range(13): q=(i-6)/6; box(x+q*6.2*s,y-3.2*s,5.0*s*math.sqrt(max(0,1-(q*.62)**2))-.75*s+R.uniform(-.35,.1)*s,R.uniform(.7,1.0)*s,1.6*s,R.uniform(.7,1.1)*s,mat('#fbf7ef',bump=.1),.2)
    boat(-7,62,1.6)
def boat(x,y,s):
    ball(x,y,.3*s,1*s,mat('#ffffff'),(1.5,.5,.35)); cyl(x,y,.4*s,.05*s,2.6*s,mat('#8a5a3a'))
    me=bpy.data.meshes.new('q'); me.from_pydata([(x+.1*s,y,.8*s),(x+1.3*s,y,.8*s),(x+.1*s,y,2.9*s)],[],[(0,1,2)]); o=bpy.data.objects.new('q',me); clay.S.collection.objects.link(o); fin(o,mat('#ff7a59')); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.12*s
def house(x,y,z,w,d,h,wall,door='#2a78c8',dome=False,rot=0,flat=True):
    box(x,y,z,w,d,h,wall,.16,rot)
    blue=mat('#2a78d0',rough=.4)
    f=y-d/2-.02
    dx=R.choice((-.22,0,.22))*w
    box(x+dx,f,z,w*.24,.12,h*.52,mat(door,rough=.4,bump=.1),.05); cyl(x+dx,f+.06,z+h*.52-.02-.06,w*.12,.12,mat(door,rough=.4,bump=.1),rot=(math.pi/2,0,0),bev=.02)
    box(x+(.3*w if dx<=0 else -.3*w),f,z+h*.52,w*.17,.1,w*.2,mat('#1f5fa8',bump=.1),.04)
    if dome:
        cyl(x,y,z+h-.05,w*.4,h*.2,wall); ball(x,y,z+h*1.12,w*.42,blue,(1,1,.95)); cyl(x,y,z+h*1.12+w*.36,.09,.35,wall,.03); ball(x,y,z+h*1.12+w*.36+.38,.11,wall)
    else: box(x,y,z+h-.05,w*1.05,d*1.05,.16,wall,.07,rot)
def san_mid():
    world(); san_light()
    rock=mat('#c99a78',bump=.8,scale=1.4); wh=mat('#fffaf2',bump=.18); wh2=mat('#ffe9dc',bump=.18); wh3=mat('#fff3c9',bump=.18)
    # 崖：左高右低
    for x,y,z,r,s in((-6.4,27,-1.5,4.2,(1.1,1,1.05)),(-3.6,24,-2.2,3,(1.1,1,1)),(6.6,27,-2,4,(1.1,1,.9)),(3.8,23.5,-3,2.9,(1.1,1,1)),(-5,19,-4.6,3.4,(1.2,1,1)),(5.4,18.5,-5,3.4,(1.2,1,1))): ball(x,y,z,r,rock,s,lump=.22)
    for a in [(-4.6,17.4,-2.3,1.3,1.2,1.2,wh,False),(4.9,17.2,-2.8,1.3,1.2,1.2,wh2,False),(-3.2,17.2,-3.0,1.1,1.1,1.0,wh3,True),(3.6,17.0,-3.2,1.1,1.1,1.0,wh,False),(-6.6,25.5,2.2,1.9,1.8,2.0,wh,True),(-4.6,24.6,1.0,1.7,1.7,1.7,wh2,False),(-5.9,23.2,.5,1.6,1.5,1.5,wh,False),(-3.0,23.2,.1,1.5,1.5,1.4,wh,True),(-4.4,22,-.6,1.5,1.4,1.4,wh3,False),(-2.6,21.4,-1.2,1.4,1.4,1.2,wh,False),(-5.9,21.0,-.9,1.4,1.4,1.4,wh2,False),(-3.9,20,-2,1.5,1.3,1.3,wh,True),
              (6.0,24.8,.9,1.8,1.6,1.7,wh,False),(4.3,22.6,-.7,1.5,1.5,1.4,wh2,False),(5.8,22,-1,1.5,1.4,1.4,wh,True),(3.1,21.2,-1.9,1.3,1.3,1.2,wh,False),(4.6,20,-2.3,1.5,1.3,1.3,wh3,False)]: a=(a[0]*.86,)+a[1:]; house(*a[:6],a[6],R.choice(('#2a78c8','#2a78c8','#e8705a')),a[7])
    # 風車
    x,y,z=3.3,25,.3; cyl(x,y,z,1.0,2.7,wh,.82); cyl(x,y,z+2.65,1.05,1.0,mat('#b98a5a',bump=.8,scale=9),.08); 
    for i in range(8):
        a=i*math.pi/4+.2; p=(x+math.cos(a)*1.5,y-1.15,z+2.5+math.sin(a)*1.5); tube([(x,y-1.15,z+2.5),p],.05,mat('#8a5a3a'))
        o=box(0,0,0,.42,.05,.85,mat('#fffdf6',bump=.1),.03); o.location=(x+math.cos(a)*1.02-math.sin(a)*.2,y-1.12,z+2.5+math.sin(a)*1.02+math.cos(a)*.2); o.rotation_euler=(0,-a+math.pi/2,0)
    ball(x,y-1.2,z+2.5,.16,mat('#8a5a3a'))
    for x,y,z,r in((-3.6,22.2,.9,.55),(-3.1,22,.6,.45),(-4,22,.5,.4),(5,21.2,.5,.5),(5.4,21,.2,.42),(-5.1,20.2,.2,.5),(3.6,19.6,-1,.5),(-3.9,16.4,-2.3,.45),(4.2,16.2,-2.6,.45),(-2.6,16.6,-2.8,.4),(2.9,16.4,-3,.4)):
        for k in range(9): ball(x+R.uniform(-.4,.4),y+R.uniform(-.3,.2),z+R.uniform(-.35,.35),r*.42,mat(R.choice(('#f0489a','#ff72b4','#e23c88','#5da24a'))),sub=2)
# ---------- 京都 ----------
def kyo_light(): light(3.4,'#ffc58a',SUN,.8,'#ffc9c0')
def kyo_far():
    world(); kyo_light()
    for x,y,r,c,s in((-32,150,30,'#a978a0',(1.5,1,.62)),(30,160,34,'#b483a6',(1.5,1,.62)),(0,175,30,'#c493ac',(1.8,1,.58))): ball(x,y,-8,r,mat(c,scale=.25,bump=.8),s,lump=.18)
    for x,y,r,c in((-26,80,13,'#d9774e'),(-9,90,11,'#e08a52'),(10,86,12,'#d5684a'),(28,80,13,'#dc7d4c')): ball(x,y,-5,r,mat(c,scale=.6,bump=1),(1.5,1,.62),lump=.2)
    for i in range(260):
        x=R.uniform(-30,30); y=R.uniform(40,74); ball(x,y,-3.6+ (y-40)*.13+R.uniform(0,1),R.uniform(1,1.9),mat(R.choice(('#e8663c','#f09a3e','#d94a38','#f3b64a','#7d9a4c')),scale=2,bump=.8),(1,1,.85),sub=3,lump=.2)
def maple(x,y,z,h,s,cols):
    tube([(x,y,z),(x+.1*s,y,z+h*.5),(x-.05*s,y,z+h)],.12*s,mat('#7a4a34'))
    for k in range(15):
        a=R.uniform(0,6.28); q=R.uniform(0,.95)*s; ball(x+math.cos(a)*q,y+math.sin(a)*q*.7,z+h+R.uniform(-.35,.75)*s,R.uniform(.36,.62)*s,mat(R.choice(cols),scale=5,bump=.9),(1,1,.8),sub=3,lump=.25)
def roof(x,y,z,w,m):
    # 四角微翹的屋頂
    n=20
    def f(u,v):
        a=max(abs(u),abs(v)); return z+.42*w*(1-a)**1.25+ (.13*w*(abs(u*v))**1.5)
    v=[];fa=[]
    for j in range(n+1):
        for i in range(n+1):
            u=i/n*2-1; t=j/n*2-1; v.append((x+u*w/2,y+t*w/2,f(u,t)))
    for j in range(n):
        for i in range(n): a=j*(n+1)+i; fa.append((a,a+1,a+n+2,a+n+1))
    me=bpy.data.meshes.new('r'); me.from_pydata(v,[],fa); o=bpy.data.objects.new('r',me); clay.S.collection.objects.link(o); fin(o,m); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.14; q.offset=-1
def torii(x,y,z,s,red,blk):
    for d in(-1,1): cyl(x+d*1.25*s,y,z,.2*s,3.1*s,red,.17*s); cyl(x+d*1.25*s,y,z,.27*s,.35*s,blk)
    box(x,y,z+2.25*s,3.1*s,.24*s,.26*s,red,.06*s); box(x,y,z+2.45*s,.3*s,.2*s,.6*s,blk,.04*s)
    tube([(x-2.05*s,y,z+3.35*s),(x-1*s,y,z+3.12*s),(x,y,z+3.07*s),(x+1*s,y,z+3.12*s),(x+2.05*s,y,z+3.35*s)],.2*s,red)
    tube([(x-2.15*s,y,z+3.62*s),(x-1*s,y,z+3.37*s),(x,y,z+3.32*s),(x+1*s,y,z+3.37*s),(x+2.15*s,y,z+3.62*s)],.14*s,blk)
def kyo_mid():
    world(); kyo_light()
    gr=mat('#8f9c56',scale=1.5,bump=.8); red=mat('#d8402c',rough=.45); blk=mat('#3c3340'); cr=mat('#fff0da',bump=.1); rf=mat('#5a5468',bump=.7,scale=7)
    for x,y,z,r,s in((-6,27,-4,5,(1.2,1,.95)),(6,27,-4.4,5,(1.2,1,.95)),(-5,20,-6.2,4.4,(1.3,1,.95)),(5,20,-6.3,4.4,(1.3,1,.95)),(0,24,-7.6,5,(1.5,1,.95))): ball(x,y,z,r,gr,s,lump=.08)
    # 五重塔
    x,y,z=-3.45,24.5,-.2; w=2.5
    box(x,y,z-.4,2.7,2.7,.55,mat('#b9a99a'),.12)
    for i in range(5):
        b=w*(.62-.055*i); box(x,y,z+.1,b,b,.8,red,.06)
        for d in(-.27,.27): box(x+d*b,y-b/2,z+.25,b*.24,.08,.46,mat('#ffd98a',emit=1.3,bump=0) if i<4 else cr,.03)
        box(x,y,z+.72,b*1.12,b*1.12,.14,cr,.05); roof(x,y,z+.86,w*(1.04-.09*i),rf); z+=1.12
    cyl(x,y,z+.55,.06,1.5,mat('#e0a43c',rough=.3)); 
    for k in range(4): cyl(x,y,z+.85+k*.24,.2-.03*k,.08,mat('#e0a43c',rough=.3),bev=.03)
    torii(3.0,23,-.75,1.05,red,blk)
    for i in range(7): box(3.0-.05*i,22.4-i*.75,-.85-i*.27,1.7,.7,.3,mat('#cdbba9',bump=.6),.1)
    co=('#e8502e','#f28a34','#d93a32','#f6b03c')
    maple(-6.3,23.5,-.4,1.9,1.25,co); maple(-1.5,25.8,-.9,1.6,1.1,co); maple(5.6,24.8,-.6,2.3,1.35,co); maple(1.5,26,-1.4,1.5,1.0,('#f6b03c','#f28a34')); maple(-4.3,19.0,-2.2,1.1,.85,co); maple(4.9,19.2,-2.5,1.3,.9,co); maple(-2.9,17,-3.0,.7,.6,co); maple(3.9,16.8,-3.2,.7,.6,co)
    for x,y,z in((1.75,20.5,-1.85),(4.1,20.7,-1.75)):
        g=mat('#b9aca4',bump=.6); cyl(x,y,z,.3,.25,g); cyl(x,y,z+.2,.12,.7,g); box(x,y,z+.85,.5,.5,.45,mat('#ffcf70',emit=2.5,bump=0),.08); cyl(x,y,z+1.28,.48,.36,g,.06)
# ---------- 冰島 ----------
def ice_light(): light(1.5,'#a8c8ff',SUN,.42,'#5f86d8')
def ice_far():
    world(); ice_light()
    for x,y,r,s in((-26,130,20,1.25),(4,150,24,1.35),(30,125,19,1.2),(-8,110,12,1),(17,105,11,1)):
        n=70
        def f(X,Y,x=x,y=y,r=r,s=s):
            d=math.hypot((X-x),(Y-y))/r; q=math.atan2(Y-y,X-x); return -6+max(0,1-d*(1+.13*math.sin(q*5+x)+.07*math.sin(q*11)))**1.12*r*s*(1+.10*math.sin(X*1.1+Y*.7)*math.cos(Y*.9-X*.5))
        o=grid(f,x-r,x+r,y-r,y+r,n,n,mat('#eaf2ff',bump=.7,scale=.5)); o.data.materials.append(mat('#4b5f92',bump=.9,scale=.5))
        for p in o.data.polygons:
            c=p.center; q=math.atan2(c.y-y,c.x-x); p.material_index=0 if c.z> -6+r*s*(.42+.13*math.sin(q*9)+.06*math.sin(q*17)) else 1
    grid(lambda x,y:.1*math.sin(x*.8+y*.3),-60,60,9,130,100,120,mat('#23457f',rough=.25,bump=.4,scale=.8))
def ice_mid():
    world(); ice_light()
    moss=mat('#4c7a56',scale=1.4,bump=.9); snow=mat('#f0f5ff',bump=.4,scale=2); bas=mat('#4a4c62',bump=.5)
    for x,y,z,r,s in((-6.4,27,-4,5,(1.2,1,1)),(6,27,-4.6,5,(1.2,1,.95)),(-5,20,-6.4,4.4,(1.3,1,.95)),(5,20,-6.4,4.4,(1.3,1,.95)),(0,24,-7.8,5,(1.5,1,.95))): ball(x,y,z,r,moss,s,lump=.1)
    # 玄武岩柱＋瀑布
    for i in range(46):
        x=-6.9+R.random()*5.4; y=25.6-R.random()*2.2; 
        if -4.35<x<-3.15: y=25.8
        h=3.6-abs(x+3.7)*.55+R.uniform(-.35,.35)+(y-24)*.5; o=cyl(x,y,-1.6,.36,h+1.2,bas,v=6,bev=.05); cyl(x,y,h-.45,.38,.2,snow if R.random()<.75 else moss,v=6,bev=.07)
    w=mat('#dff3ff',emit=.35,rough=.3,bump=.8,scale=6)
    for i in range(7): tube([(-4.25+i*.17,24.6,3.2),(-4.25+i*.17,23.9,2.9),(-4.28+i*.18,23.6,1),(-4.32+i*.19,23.5,-1.2)],.13,w)
    for i in range(22): ball(-3.75+R.uniform(-1,1),23.1+R.uniform(-.5,.3),-1.15+R.uniform(0,.35),R.uniform(.18,.4),w,sub=3)
    # 草皮屋
    for x,y,z,s,c in((2.35,23.2,-1.15,1.2,'#d8503e'),(4.4,24.2,-.75,1.35,'#f0c04a'),(3.6,20.4,-2.15,1.0,'#4f8fd0')):
        pts=[(-1,0),(1,0),(1,.9),(0,1.85),(-1,.9)]
        def prism(P,y0,y1,m,b):
            n=len(P); v=[(x+p[0]*s*.8,y0,z+p[1]*s*.8) for p in P]+[(x+p[0]*s*.8,y1,z+p[1]*s*.8) for p in P]
            f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
            me=bpy.data.meshes.new('p'); me.from_pydata(v,[],f); o=bpy.data.objects.new('p',me); clay.S.collection.objects.link(o)
            bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
            return fin(o,m,b,smooth=True)
        prism(pts,y,y+1.7*s,mat(c,bump=.2),.05)
        prism([(-1.25,.75),(0,1.95),(1.25,.75),(1.25,1.1),(0,2.32),(-1.25,1.1)],y-.18,y+1.85*s,mat('#6f9d58',scale=6,bump=1),.08)
        box(x,y-.04,z,.42*s,.1,.72*s,mat('#fff6e6',bump=.1),.04)
        for d in(-.5,.5): box(x+d*s,y-.04,z+.38*s,.3*s,.1,.32*s,mat('#ffd070',emit=5,bump=0),.03)
        lamp(x,y-.9,z+.55*s,45,'#ffb95a')
    # 燈塔
    x,y,z=3.5,27.5,.1
    for i in range(4): cyl(x,y,z+i*.8,.56-.06*i,.82,mat('#e2483a' if i%2 else '#fbf6ee',bump=.15),.5-.06*i,bev=.03)
    cyl(x,y,z+3.2,.46,.14,mat('#3c3f58')); cyl(x,y,z+3.3,.26,.5,mat('#ffe08a',emit=8,bump=0)); cyl(x,y,z+3.8,.4,.42,mat('#e2483a',bump=.1),.04); lamp(x,y-.8,z+3.5,60,'#ffd070')
    for i in range(16): ball(R.uniform(-6.5,6.5),R.uniform(18.5,21),-2.35+R.uniform(-.35,.1),R.uniform(.3,.7),snow,(1.4,1,.45),sub=3,lump=.1)
# ---------- 共用：漂浮小島 ----------
def island(v):
    reset(1000,900,56); cam((0,-20,8.2),21,5200,900,sy=-.09)
    dict(day=san_light,dusk=kyo_light,night=ice_light)[v]()
    if v=='night': lamp(-1.0,-1.6,1.4,40,'#ffcf8a',.5)
    g=mat('#8fce5c',scale=5,bump=.7); g2=mat('#7bbd4e',scale=5,bump=.9); e=mat('#b67a4e',scale=3,bump=1); st=mat('#cfc6bc',bump=.5)
    ball(0,0,-.2,1.62,g,(1,.98,.13),sub=6,lump=.03)
    for i in range(40):
        a=i/40*6.283; ball(math.cos(a)*1.55,math.sin(a)*1.5,-.22+R.uniform(-.03,.03),R.uniform(.15,.23),g2,(1,1,.75),sub=3,lump=.15)
    ball(0,0,-.62,1.46,e,(1,.95,.3),sub=5,lump=.14)
    for i in range(26):
        a=R.uniform(0,6.28); q=R.uniform(.1,1.05); ball(math.cos(a)*q,math.sin(a)*q,-.62-.42*(1.1-q)+R.uniform(-.05,.05),R.uniform(.24,.42),mat(R.choice(('#b67a4e','#a86c44','#c48a5c')),scale=3,bump=1),(1,1,1.05),sub=3,lump=.2)
    for a,q in((2.9,1.36),(3.3,1.4),(.25,1.38),(5.6,1.3),(4.0,1.35)): ball(math.cos(a)*q,math.sin(a)*q,.0,.1,st,(1.2,1,.7),sub=3,lump=.2)
    for i in range(16):
        a=R.choice((R.uniform(-.5,.4),R.uniform(2.7,3.7),R.uniform(4.2,5.2))); q=R.uniform(1.18,1.42); x,y=math.cos(a)*q,math.sin(a)*q; c=mat(R.choice(('#ffffff','#ffd24d','#ff9ac0')),bump=0)
        cyl(x,y,-.05,.012,.16,g2,bev=0,v=8)
        for k in range(5): ball(x+math.cos(k*1.257)*.035,y-.01,.12+math.sin(k*1.257)*.035,.026,c,sub=2)
        ball(x,y-.035,.12,.022,mat('#f0a020',bump=0),sub=2)
    for i in range(70):
        a=R.uniform(0,6.28); q=R.uniform(.95,1.5); x,y=math.cos(a)*q,math.sin(a)*q; tube([(x,y,-.05),(x+R.uniform(-.03,.03),y,.07+R.uniform(0,.05))],.014,g2)
def cloud():
    reset(900,360,40); cam((0,-20,0),0,3600,360); light(3,'#fff4e6',SUN,1.0,'#cfe4ff'); w=mat('#ffffff',bump=.3,scale=3)
    for x,z,r in((-1.6,-.25,.42),(-1.05,-.05,.55),(-.35,.15,.7),(.45,.05,.62),(1.1,-.12,.5),(1.6,-.28,.36),(0,-.3,.6),(-.8,-.32,.5),(.8,-.34,.48)): ball(x,R.uniform(-.2,.2),z,r,w,(1,1,.85),lump=.06)
def leaves():
    # 前景：左下與右下的大葉子
    reset(1000,700,40); cam((0,-20,0),0,4000,700); light(3.2,'#fff1d6',SUN,.8,'#cfe8ff')
    def leaf(x,z,a,l,c,y=0):
        o=ball(x+math.cos(a)*l*.5,y,z+math.sin(a)*l*.5,l*.5,mat(c,scale=3,bump=.5),(1,.12,.34),sub=5); 
        o.rotation_euler=(R.uniform(-.4,.4),-a,0); tube([(x,y-.06,z),(x+math.cos(a)*l*.92,y-.1,z+math.sin(a)*l*.92)],.022,mat('#d6ee9a',bump=0))
    for x,a,l,c in((-2.75,1.35,1.6,'#4f9e46'),(-2.7,.95,1.75,'#69b84f'),(-2.8,.5,1.5,'#3f8a42'),(-2.6,1.7,1.3,'#7cc95a'),(2.75,1.8,1.6,'#4f9e46'),(2.7,2.2,1.75,'#69b84f'),(2.8,2.65,1.5,'#3f8a42'),(2.6,1.45,1.3,'#7cc95a')): leaf(x,-1.75,a,l,c,R.uniform(-.3,.3))
# ---------- 紀念品 ----------
def sv(k):
    reset(360,400,56); cam((0,-20,7.6),20,3300,400,sy=0); light(3.6,'#fff1d6',SUN,.85,'#d8eaff')
    if k=='gr':
        box(0,0,-.75,1.7,1.5,.22,mat('#c99a78',bump=.8),.1); wh=mat('#fffaf2',bump=.18); house(-.1,.05,-.55,1.05,.95,.75,wh,'#2a78c8',True); 
        for k in range(8): ball(.62+R.uniform(-.12,.12),-.45+R.uniform(-.1,.1),-.4+R.uniform(-.05,.25),.1,mat(R.choice(('#f0489a','#ff72b4'))),sub=2)
    if k=='jp':
        box(0,0,-.95,1.9,1.2,.22,mat('#8f9c56',bump=.8),.1); torii(0,0,-.75,.46,mat('#d8402c',rough=.45),mat('#3c3340'))
        for q in(-.7,.8): ball(q,-.35,-.66,.13,mat('#f28a34'),(1,1,.8),sub=3,lump=.3)
    if k=='is':
        b=mat('#2a2c40',bump=.3); w=mat('#fffaf2',bump=.2); o=mat('#ff6f2a',rough=.4); st=mat('#5a5c74',bump=.6); y=mat('#ffcf4a',rough=.4)
        for q,p,h in((-.45,.05,.3),(.45,.05,.26),(0,-.15,.34),(0,.4,.3),(-.75,-.1,.2),(.75,-.1,.18)): cyl(q,p,-1.05,.36,h,st,v=6,bev=.04)
        ball(0,0,-.2,.5,b,(1,.92,1.15)); ball(0,-.15,-.24,.43,w,(.9,.85,1.08)); ball(0,0,.45,.42,b,(1,.95,1))
        for d in(-1,1):
            ball(d*.17,-.13,.44,.29,w,(.82,1,.92)); ball(d*.2,-.4,.53,.05,mat('#1b1b22',rough=.15,bump=0),sub=3); tube([(d*.2,-.415,.6),(d*.2,-.415,.66)],.016,b)
            ball(d*.49,.03,-.2,.3,b,(.28,.7,1.2),rot=(0,d*.22,0)); ball(d*.19,-.3,-.7,.15,o,(1,1.35,.4))
        # 海鸚的大嘴：上下高、左右扁，三段顏色
        ball(0,-.40,.40,.20,mat('#5b6b8e',bump=0),(.5,.8,1.15)); ball(0,-.50,.39,.185,y,(.46,.8,1.05)); ball(0,-.60,.37,.17,o,(.45,1.0,.95))
J={'gr_far':san_far,'gr_mid':san_mid,'jp_far':kyo_far,'jp_mid':kyo_mid,'is_far':ice_far,'is_mid':ice_mid,'isl_day':lambda:island('day'),'isl_dusk':lambda:island('dusk'),'isl_night':lambda:island('night'),'cloud':cloud,'leaves':leaves,'sv_gr':lambda:sv('gr'),'sv_jp':lambda:sv('jp'),'sv_is':lambda:sv('is')}
import time
for n in (sys.argv[1:] or J):
    t=time.time(); R.seed(7); J[n](); 
    if 'SMP' in os.environ: clay.S.cycles.samples=int(os.environ['SMP'])
    shoot(n); print('DONE',n,round(time.time()-t,1),flush=True)
