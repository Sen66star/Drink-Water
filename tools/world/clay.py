import bpy, math, random, sys, os
from mathutils import Vector
S=bpy.context.scene
def reset(w,h,samples):
    global S
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
    S.render.engine='CYCLES'; S.cycles.samples=samples; S.cycles.use_denoising=True
    S.cycles.max_bounces=5; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.04
    S.render.film_transparent=True; S.render.resolution_x=w; S.render.resolution_y=h; S.render.resolution_percentage=int(os.environ.get('PCT','100'))
    S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
    S.view_settings.view_transform='Standard'; S.view_settings.look='None'
    M.clear()
M={}
def rgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in c)+(1,)
def mat(c,emit=0,rough=.62,bump=.25,scale=5):
    k=(c,emit,rough,bump,scale)
    if k in M: return M[k]
    m=bpy.data.materials.new(str(k)); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links
    b=n.get('Principled BSDF') or n.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value=rgb(c); b.inputs['Roughness'].default_value=rough
    b.inputs['Specular IOR Level'].default_value=.3
    if emit: b.inputs['Emission Color'].default_value=rgb(c); b.inputs['Emission Strength'].default_value=emit
    if bump:
        t=n.new('ShaderNodeTexCoord'); a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=scale; a.inputs['Detail'].default_value=3
        g=n.new('ShaderNodeNewGeometry'); l.new(g.outputs['Position'],a.inputs['Vector'])
        u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.12
        l.new(a.outputs['Fac'],u.inputs['Height']); l.new(u.outputs['Normal'],b.inputs['Normal'])
        # 手捏黏土的深淺
        x=n.new('ShaderNodeMix'); x.data_type='RGBA'; x.inputs[6].default_value=rgb(c); d=rgb(c); x.inputs[7].default_value=(d[0]*.78,d[1]*.78,d[2]*.8,1)
        a2=n.new('ShaderNodeTexNoise'); a2.inputs['Scale'].default_value=scale*.3; l.new(g.outputs['Position'],a2.inputs['Vector']); l.new(a2.outputs['Fac'],x.inputs[0]); l.new(x.outputs[2],b.inputs['Base Color'])
    M[k]=m; return m
def fin(o,m,bev=0,seg=4,smooth=True):
    o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
    return o
def box(x,y,z,sx,sy,sz,m,r=.12,rot=0):   # z=底
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z+sz/2),rotation=(0,0,rot)); o=bpy.context.object; o.scale=(sx,sy,sz)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,m,min(r,sx*.45,sy*.45,sz*.45))
def cyl(x,y,z,r1,h,m,r2=None,bev=.08,v=40,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r1,radius2=r1 if r2 is None else r2,depth=h,location=(x,y,z+h/2),rotation=rot); return fin(bpy.context.object,m,bev)
def ball(x,y,z,r,m,s=(1,1,1),sub=4,lump=0,seed=0,rot=(0,0,0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=r,location=(x,y,z),rotation=rot); o=bpy.context.object; o.scale=s
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if lump:
        t=bpy.data.textures.new('t','CLOUDS'); t.noise_scale=r*.55
        d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=lump*r; d.mid_level=.5; d.texture_coords='GLOBAL'
    return fin(o,m)
def tube(pts,r,m,cyc=False):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=6; c.use_fill_caps=True
    s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cyc
    for b,p in zip(s.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    o=bpy.data.objects.new('t',c); S.collection.objects.link(o); c.materials.append(m); return o
def grid(fn,x0,x1,y0,y1,nx,ny,m):
    v=[];f=[]
    for j in range(ny+1):
        for i in range(nx+1):
            x=x0+(x1-x0)*i/nx; y=y0+(y1-y0)*j/ny; v.append((x,y,fn(x,y)))
    for j in range(ny):
        for i in range(nx): a=j*(nx+1)+i; f.append((a,a+1,a+nx+2,a+nx+1))
    me=bpy.data.meshes.new('g'); me.from_pydata(v,[],f); o=bpy.data.objects.new('g',me); S.collection.objects.link(o)
    return fin(o,m)
def light(sun,sunC,ang,sky,skyC):
    d=bpy.data.lights.new('s','SUN'); d.energy=sun; d.color=rgb(sunC)[:3]; d.angle=.12; o=bpy.data.objects.new('s',d); o.rotation_euler=ang; S.collection.objects.link(o)
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value=rgb(skyC); b.inputs[1].default_value=sky
def lamp(x,y,z,e,c,r=.2):
    d=bpy.data.lights.new('p','POINT'); d.energy=e; d.color=rgb(c)[:3]; d.shadow_soft_size=r; o=bpy.data.objects.new('p',d); o.location=(x,y,z); S.collection.objects.link(o)
def cam(loc,pitch,fpx,h,sx=0,sy=0):
    c=bpy.data.cameras.new('c'); c.sensor_fit='VERTICAL'; c.sensor_height=24; c.lens=fpx/h*24; c.clip_end=1000; c.shift_x=sx; c.shift_y=sy
    o=bpy.data.objects.new('c',c); o.location=loc; o.rotation_euler=(math.radians(90-pitch),0,0); S.collection.objects.link(o); S.camera=o
SUN=(math.radians(50),0,math.radians(-38))   # 左上前方打光，全部場景同方向
def shoot(name): S.render.filepath=os.path.abspath(f'out/{name}.png'); bpy.ops.render.render(write_still=True)
