import bpy,sys,math,random
from mathutils import Vector
name=sys.argv[1]; random.seed(name)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=36; S.cycles.use_denoising=True
S.render.threads_mode='FIXED'; S.render.threads=2; S.cycles.max_bounces=6
S.render.resolution_x=S.render.resolution_y=560
S.render.image_settings.file_format='JPEG'; S.render.image_settings.quality=84
S.view_settings.view_transform='AgX'; S.view_settings.exposure=.25
def mat(c,rough=.4,metal=0,trans=0,noise=0,scale=20,bump=0,c2=None,sss=0):
    m=bpy.data.materials.new('m');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=next(x for x in n if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Transmission Weight'].default_value=trans
    if bump or c2:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=6
        co=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');l.new(co.outputs['Object'],mp.inputs[0]);l.new(mp.outputs[0],t.inputs['Vector'])
        if c2:
            mp.inputs['Scale'].default_value=(1,noise or 1,1)
            r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(*c,1);r.color_ramp.elements[1].color=(*c2,1);r.color_ramp.elements[0].position=.35;r.color_ramp.elements[1].position=.65;l.new(t.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color'])
        if bump:
            bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.02;l.new(t.outputs[0],bp.inputs['Height']);l.new(bp.outputs[0],b.inputs['Normal'])
    return m
def add(o,m,bev=0,sub=0):
    o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=5
    if sub: o.modifiers.new('s','SUBSURF').render_levels=sub
    for p in o.data.polygons:p.use_smooth=True
    return o
def cyl(r,h,loc,m,rot=(0,0,0),bev=.02,v=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=loc,rotation=rot,vertices=v);return add(bpy.context.object,m,bev)
def box(sz,loc,m,rot=(0,0,0),bev=.05):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.scale=sz;bpy.ops.object.transform_apply(location=False,rotation=False);return add(o,m,bev)
def mesh(v,f,m,sub=0,bev=0,loc=(0,0,0),rot=(0,0,0)):
    d=bpy.data.meshes.new('x');d.from_pydata(v,[],f);d.update();o=bpy.data.objects.new('x',d);S.collection.objects.link(o);o.location=loc;o.rotation_euler=rot;return add(o,m,bev,sub)
def lathe(pr,m,loc=(0,0,0),rot=(0,0,0),sx=1,n=80):
    v=[];f=[]
    for r,z in pr:
        for i in range(n):a=2*math.pi*i/n;v.append((r*math.cos(a)*sx,r*math.sin(a),z))
    for j in range(len(pr)-1):
        for i in range(n):f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    f+= [tuple(range(n))[::-1],tuple(range((len(pr)-1)*n,len(pr)*n))]
    return mesh(v,f,m,loc=loc,rot=rot)
def label(r,h,loc,m,sx=1,a0=-2.2,a1=-.75):
    v=[];n=30
    for z in(-h/2,h/2):
        for i in range(n+1):a=a0+(a1-a0)*i/n;v.append((r*math.cos(a)*sx,r*math.sin(a),z))
    return mesh(v,[(i,i+1,n+2+i,n+1+i) for i in range(n)],m,loc=loc)
white=mat((.85,.84,.8),.35)
def wood(a=(.42,.24,.12),b=(.6,.38,.2)):return mat(a,.45,c2=b,noise=9,scale=2.2,bump=.15)
floor,wall=wood(),mat((.75,.7,.62),.9,bump=.3,scale=30)
look=(0,0,1.05);dist=6.2
if name=='tp':
    p=mat((.9,.89,.86),.95,bump=.6,scale=60);core=mat((.45,.3,.18),.9)
    def roll(loc,rot=(0,0,0)):
        lathe([(.24,0),(.6,.0),(.63,.04),(.63,1.0),(.6,1.04),(.24,1.04),(.24,.02),(.235,0)],p,loc,rot);lathe([(.245,-.004),(.2,-.004),(.2,1.045),(.245,1.045)],core,loc,rot)
    roll((-.66,.1,0));roll((.64,.15,0));roll((.0,.12,1.05));roll((.3,-1.15,.62),(0,math.radians(90),math.radians(28)))
    wall=mat((.45,.55,.52),.9,bump=.3,scale=30);look=(0,0,1);dist=6.4
if name=='shampoo':
    g=mat((.20,.36,.30),.22);k=mat((.04,.04,.04),.3);w=mat((.88,.86,.78),.6)
    lathe([(.5,0),(.56,.04),(.57,.1),(.57,1.55),(.54,1.68),(.4,1.8),(.2,1.86),(.2,1.95)],g)
    label(.575,.85,(0,0,.85),w);label(.578,.05,(0,0,1.06),k,a0=-1.9,a1=-1.2);label(.578,.03,(0,0,.92),k,a0=-1.75,a1=-1.3)
    cyl(.23,.2,(0,0,2.0),k);cyl(.07,.3,(0,0,2.2),k,bev=0);cyl(.17,.12,(0,0,2.36),k);box((.6,.16,.1),(-.3,-.12,2.37),k,(0,.12,.35),.04)
    floor=mat((.72,.72,.7),.25,c2=(.5,.52,.52),scale=1.4);wall=mat((.78,.62,.55),.9,bump=.2);look=(0,0,1.2)
if name=='detergent':
    b=mat((.10,.25,.62),.28);c=mat((.9,.45,.08),.35);w=mat((.9,.9,.88),.5)
    v=[(-.75,-.36,0),(.75,-.36,0),(.75,.36,0),(-.75,.36,0),(-.78,-.38,1.3),(.78,-.38,1.3),(.78,.38,1.3),(-.78,.38,1.3),(-.6,-.26,1.9),(.1,-.26,1.95),(.1,.26,1.95),(-.6,.26,1.9)]
    mesh(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11)],b,bev=.14)
    bpy.ops.mesh.primitive_torus_add(major_radius=.36,minor_radius=.1,location=(.38,0,1.62),rotation=(math.radians(90),0,0));add(bpy.context.object,b)
    cyl(.27,.4,(-.27,0,2.08),c,v=24);box((1.0,.02,.72),(-.08,-.375,.7),w,bev=.008);cyl(.2,.02,(-.3,-.39,.76),c,(math.radians(90),0,0),0);box((.42,.02,.07),(.2,-.39,.86),b,bev=0);box((.3,.02,.05),(.14,-.39,.68),b,bev=0)
    floor=mat((.8,.78,.74),.5,c2=(.68,.67,.64),scale=2);wall=mat((.82,.76,.55),.9,bump=.2);look=(0,0,1.15)
if name=='coffee':
    k=mat((.30,.19,.11),.75,bump=.5,scale=6);w=mat((.86,.82,.72),.7);d=mat((.07,.03,.015),.35);t=mat((.05,.05,.05),.5)
    v=[(-.62,-.36,0),(.62,-.36,0),(.62,.36,0),(-.62,.36,0),(-.66,-.4,1.1),(.66,-.4,1.1),(.66,.4,1.1),(-.66,.4,1.1),(-.66,-.05,1.85),(.66,-.05,1.85),(.66,.05,1.85),(-.66,.05,1.85),(-.66,-.04,2.05),(.66,-.04,2.05),(.66,.04,2.05),(-.66,.04,2.05)]
    f=[(3,2,1,0),(12,13,14,15)]
    for a in(0,4,8):f+=[(a,a+1,a+5,a+4),(a+1,a+2,a+6,a+5),(a+2,a+3,a+7,a+6),(a+3,a,a+4,a+7)]
    mesh(v,f,k,bev=.05);box((.8,.02,.62),(0,-.405,.68),w,bev=.004);cyl(.13,.02,(0,-.42,.8),d,(math.radians(90),0,0),0);box((.44,.02,.05),(0,-.42,.55),t,bev=0);box((1.36,.13,.09),(0,0,1.93),t)
    for i in range(38):
        a=random.uniform(-3,.2);r=random.uniform(.75,1.5);bpy.ops.mesh.primitive_uv_sphere_add(radius=.1,location=(r*math.cos(a)*1.05,r*math.sin(a)*.8-.1,.06),rotation=(random.uniform(-.3,.3),random.uniform(-.3,.3),random.random()*6));o=bpy.context.object;o.scale=(1,.7,.55);add(o,d)
    wall=mat((.33,.42,.38),.9,bump=.2);look=(0,0,.95)
if name=='milk':
    w=mat((.9,.9,.88),.4);b=mat((.12,.42,.66),.45);r=mat((.75,.12,.1),.4)
    s=.5;v=[(-s,-s,0),(s,-s,0),(s,s,0),(-s,s,0),(-s,-s,1.6),(s,-s,1.6),(s,s,1.6),(-s,s,1.6),(-s,0,2.05),(s,0,2.05)]
    mesh(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(6,7,8,9),(5,6,9),(7,4,8)],w,bev=.02,rot=(0,0,.45))
    e=bpy.data.objects.new('e',None);S.collection.objects.link(e);e.rotation_euler=(0,0,.45)
    for o in(box((1,.05,.22),(0,0,2.13),w,bev=.01),box((1.01,1.01,.55),(0,0,.3),b,bev=.01),cyl(.17,.02,(-.18,-.51,1.15),r,(math.radians(90),0,0),0),box((.36,.015,.07),(.2,-.505,1.2),b,bev=0),box((.26,.015,.05),(.15,-.505,1.05),b,bev=0),cyl(.14,.16,(0,-.28,1.86),r,(math.radians(48),0,0))):o.parent=e
    wall=mat((.62,.72,.78),.9,bump=.2);look=(0,0,1.05)
if name=='toothpaste':
    w=mat((.88,.9,.9),.3);g=mat((.12,.55,.45),.35);n=24;v=[];f=[]
    P=[(-1.15,.42,.02),(-.95,.42,.05),(-.2,.38,.2),(.55,.3,.29),(.85,.28,.28),(.98,.14,.14)]
    for x,a,b in P:
        for i in range(n):t=2*math.pi*i/n;v.append((x,a*math.cos(t),b*math.sin(t)))
    for j in range(len(P)-1):
        for i in range(n):f.append((j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n))
    f+=[tuple(range(n)),tuple(range((len(P)-1)*n,len(P)*n))[::-1]]
    e=bpy.data.objects.new('e',None);S.collection.objects.link(e);e.rotation_euler=(0,.06,.35);e.location=(0,0,.32)
    o=mesh(v,f,w,sub=2);o.parent=e
    o=cyl(.17,.3,(1.12,0,0),g,(0,math.radians(90),0),v=20);o.parent=e
    cup=mat((.78,.5,.42),.35);lathe([(.4,0),(.46,.05),(.48,1.15),(.43,1.15),(.41,.1)],cup,(.25,1.0,0))
    for x,c in((.1,g),(.42,w)):cyl(.045,1.9,(x+.02,1.0,1.02),c,(.1,.28 if x>.3 else -.18,0),bev=.01);box((.13,.1,.34),(x+(.27 if x>.3 else -.17),.93,1.95),w,(.1,.28 if x>.3 else -.18,0),.02)
    floor=mat((.72,.72,.7),.25,c2=(.55,.56,.56),scale=1.4);wall=mat((.55,.68,.62),.9,bump=.2);look=(0,.2,.85);dist=5.9
if name=='can':
    m=mat((.8,.8,.8),.25,1);r=mat((.75,.28,.14),.5);w=mat((.9,.86,.75),.5)
    def can(x,y,z,c):
        lathe([(.58,0),(.62,.03),(.6,.07),(.6,.55),(.62,.59),(.6,.62),(.56,.6),(.55,.57)],m,(x,y,z));lathe([(.607,.09),(.607,.53)],c,(x,y,z));label(.612,.3,(x,y,z+.31),w,a0=-2.0,a1=-1.1)
        bpy.ops.mesh.primitive_torus_add(major_radius=.13,minor_radius=.025,location=(x,y-.2,z+.6));add(bpy.context.object,m)
    can(-.66,0,0,r);can(.62,.1,0,mat((.12,.36,.4),.5));can(-.05,.06,.63,mat((.82,.6,.16),.5))
    wall=mat((.8,.72,.66),.9,bump=.2);look=(0,0,.75);dist=5.6
if name=='battery':
    k=mat((.03,.03,.035),.3);c=mat((.75,.42,.12),.25,1);m=mat((.8,.8,.8),.2,1)
    def bat(e_loc,rot):
        e=bpy.data.objects.new('e',None);S.collection.objects.link(e);e.location=e_loc;e.rotation_euler=rot
        for o in(cyl(.24,1.1,(0,0,.55),k),cyl(.242,.42,(0,0,1.28),c),cyl(.09,.1,(0,0,1.53),m)):o.parent=e
    for x in(-.8,-.27,.26,.79):bat((x,.25,0),(0,0,0))
    bat((-.6,-.7,.25),(0,math.radians(90),.25))
    floor=mat((.72,.62,.5),.7,bump=.2,scale=50);wall=mat((.72,.7,.72),.9,bump=.2);look=(0,0,.72);dist=5.4
bpy.ops.mesh.primitive_plane_add(size=30);add(bpy.context.object,floor)
bpy.ops.mesh.primitive_plane_add(size=30,location=(0,2.6,0),rotation=(math.radians(90),0,0));add(bpy.context.object,wall)
def light(loc,sz,p,c):
    d=bpy.data.lights.new('l','AREA');d.size=sz;d.energy=p;d.color=c;o=bpy.data.objects.new('l',d);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,.8))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light((-4,-2.5,4.6),1.6,520,(1,.93,.82));light((4,-4,3),4,90,(.82,.9,1))
S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;S.world.node_tree.nodes['Background'].inputs[0].default_value=(.8,.85,.95,1);S.world.node_tree.nodes['Background'].inputs[1].default_value=.28
cd=bpy.data.cameras.new('c');cd.lens=50;cam=bpy.data.objects.new('c',cd);S.collection.objects.link(cam);cam.location=(.5,-dist,look[2]+1.25);L=Vector(look);cam.rotation_euler=(L-cam.location).to_track_quat('-Z','Y').to_euler();cd.dof.use_dof=True;cd.dof.focus_distance=(L-cam.location).length-.4;cd.dof.aperture_fstop=1.4;S.camera=cam
S.render.filepath=f'ren/{name}.jpg';bpy.ops.render.render(write_still=True)
