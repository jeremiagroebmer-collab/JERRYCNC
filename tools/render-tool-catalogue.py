"""Generate the original Rohling product views from stylised, non-dimensional models.

Run: blender -b -t 6 --python tools/render-tool-catalogue.py
      magick /tmp/rohling-tool-catalogue.png -strip -quality 87 assets/tool-catalogue-v1.webp
Render order and sprite dimensions must match werkzeugbild.js.
"""
import bpy
from math import sin, cos, pi, sqrt, ceil
from mathutils import Vector

KEYS = ['endmill','ball','lolli','radius','drill','tap','formtap','threadmill','reamer','countersink',
        'erchuck','collet','shrink','hydro','borechuck','arbor','reducer','weldon','extension','insert',
        'insertholder','turn','turnholder','customcut','customholder','accessory','adapter','generic',
        'caliper','micrometer','indicator','gauge','handtool','generaltool']
CW, CH, COLS = 192, 224, 7
ROWS=ceil(len(KEYS)/COLS)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
objects = []

def material(name, color, roughness, metallic=.9):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    for key, v in [('Base Color',(*color,1)),('Roughness',roughness),('Metallic',metallic)]:
        b.inputs[key].default_value = v
    return m

steel = material('Satin steel',(.57,.63,.64),.25)
titan = material('Micrograin carbide',(.37,.47,.45),.23)
coated = material('Bronze carbide coating',(.55,.45,.28),.24)
dark = material('Black oxide steel',(.16,.23,.23),.28)
edge = material('Polished edge',(.74,.79,.80),.20)
gold = material('Warm coating',(.65,.44,.17),.25)
screw = material('Recess',(.065,.083,.086),.32)

def mesh(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    if smooth:
        for f in me.polygons:
            f.use_smooth = True
    objects.append(ob)
    return ob

def lathe(profile, mat=steel, shape=None, segs=92, at=(0,0,0), smooth=True):
    """Profile goes from lower face to upper face; close it around a bore if present."""
    rings = []
    for (z,r), (z2,r2) in zip(profile,profile[1:]):
        n = max(1,ceil(abs(z2-z)*1.3)) if shape else 1
        rings.extend((z+(z2-z)*i/n,r+(r2-r)*i/n) for i in range(n))
    rings.append(profile[-1])
    vs = []
    for z,r in rings:
        for j in range(segs):
            theta = 2*pi*j/segs
            rad = max(.001,shape(z,theta,r) if shape else r)
            vs.append((at[0]+rad*cos(theta),at[1]+rad*sin(theta),at[2]+z))
    fs = []
    for i in range(len(rings)-1):
        for j in range(segs):
            k = (j+1)%segs
            fs.append((i*segs+j,i*segs+k,(i+1)*segs+k,(i+1)*segs+j))
    ob = mesh('Turned profile', vs, fs, mat, smooth)
    if smooth:
        for i in range(len(rings)-1):
            if rings[i][0] == rings[i+1][0]:
                for f in ob.data.polygons[i*segs:(i+1)*segs]:
                    f.use_smooth=False
    return ob

def roundbar(points, mat=steel, **kw):
    return lathe([(points[0][0],0),*points,(points[-1][0],0)],mat,**kw)

def tube(points, bore, depth, mat=steel, **kw):
    z0=points[0][0]
    return lathe([(z0+depth,0),(z0+depth,bore),(z0,bore),*points,(points[-1][0],0)],mat,**kw)

def ring(z, r, h=2, mat=edge):
    return roundbar([(z,r-.7),(z+.38,r),(z+h-.38,r),(z+h,r-.7)],mat)

def bolt(z,x=0,y=-15,r=3):
    bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=r,depth=1.6,location=(x,y,z),rotation=(pi/2,0,0))
    ob=bpy.context.object; objects.append(ob); ob.data.materials.append(edge)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=r*.57,depth=.34,location=(x,y-.85,z),rotation=(pi/2,0,pi/6))
    ob=bpy.context.object; objects.append(ob); ob.data.materials.append(screw)

def cube(loc, scale, mat, width=1.25):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob=bpy.context.object
    ob.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=ob.modifiers.new('Machined edges','BEVEL'); b.width=width; b.segments=3
    wn=ob.modifiers.new('Face normals','WEIGHTED_NORMAL'); wn.keep_sharp=True
    ob.data.materials.append(mat);objects.append(ob)
    return ob

def chip(z=0,x=0,y=0,size=14):
    outer = [(0,-.8),(1,0),(0,.8),(-1,0)]
    vs=[]
    for scale,yy in [(0.92,y+2),(1,y+1),(1,y-2),(.85,y-3)]:
        vs.extend((x+a*size*scale, yy, z+b*size*scale) for a,b in outer)
    mesh('Insert edge',vs,[(4*j+k,4*j+(k+1)%4,4*(j+1)+(k+1)%4,4*(j+1)+k) for j in range(3) for k in range(4)],gold)
    # Front and rear annular face with the centre hole actually open.
    for yy,outer_s,flip in [(y-3,.85,False),(y+2,.92,True)]:
        v=[]; n=60
        for j in range(n):
            angle=2*pi*j/n
            xx,zz=cos(angle),sin(angle)
            radius=outer_s*size/(abs(xx)+abs(zz)/.8)
            v.append((x+xx*radius,yy,z+zz*radius))
        v.extend((x+cos(2*pi*j/n)*size*.26,yy,z+sin(2*pi*j/n)*size*.26) for j in range(n))
        fs=[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]
        mesh('Insert face',v,[f[::-1] for f in fs] if flip else fs,gold)

def flutes(n,start,end,turns,cut=.30):
    def f(z,a,r):
        phase = ((a/(2*pi)-turns*(z-start)/(end-start))*n)%1
        # A broad shallow land followed by the steep flute wall.
        valley = sin(pi*min(1,max(0,(phase-.08)/.65)))**1.25
        ramp = min(1,max(0,(end-z)/5))
        return r*(1-cut*valley*ramp)
    return f

def thread(z,a,r):
    u=((z+1.5*a/(2*pi))/4.3)%1
    ridge=min(1.,abs(u-.5)*3.1)
    return r*(.80+.20*ridge)

def cutting(key):
    r,L,cut = 10.1,100,46
    head=titan
    if key=='ball':
        p=[(r*(1-cos(pi*i/28)),r*sin(pi*i/28)) for i in range(15)]+[(cut-5,r),(cut,r*.88)]
    elif key=='lolli':
        p=[(10*(1-cos(pi*i/28)),10*sin(pi*i/28)) for i in range(25)]
        p.extend([(21,4.0),(52,4.0),(58,7.2)])
        cut=58
    elif key=='radius':
        r=11.2;cut=42; head=coated
        p=[(3.4*(1-cos(pi*i/24)),r-3.4+3.4*sin(pi*i/24)) for i in range(13)]+[(cut-4,r),(cut,r*.84)]
    elif key=='drill':
        r,cut,L=8,64,100
        p=[(0,.1),(5,r),(cut-4,r),(cut,r*.96)]
    elif key=='countersink':
        r,cut,L=17,35,86
        p=[(0,2),(15,r),(19,r),(25,10),(33,7),(cut,7)]
    elif key in ('tap','formtap','threadmill'):
        r=9; cut={'tap':39,'formtap':38,'threadmill':28}[key]
        p=[(0,r*.56),(8,r),(cut-4,r),(cut,r*.61)]
        head=gold if key=='formtap' else titan
        def twist(z,a,r):
            base=thread(z,a,r)
            if key=='formtap':return base*(1-.09*(1-cos(a*5))/2)
            return flutes(3,0,cut,.24 if key=='tap' else .01,.36)(z,a,base)
        roundbar(p,head,shape=twist)
        stem= max(5.5,r*.61)
        roundbar([(cut-.15,stem),(cut+7,stem),(cut+10,7.1),(L-5,7.1),(L,6.2)],steel)
        if key!='threadmill':cube((0,0,L-1),(10,10,12),steel,.8)
        return
    elif key=='reamer':
        r,cut,L=8.5,35,105
        p=[(0,6),(6,r),(cut-2,r),(cut,8.0)]
    elif key=='customcut':
        r,cut,L=14,36,90
        p=[(0,9),(3,12),(12,12),(15,r),(25,r),(cut,8.3)]
    else:
        p=[(0,r-.45),(.45,r),(cut-4,r),(cut,r*.92)]
    n={'lolli':3,'radius':3,'drill':2,'reamer':6,'countersink':3}.get(key,4)
    turns={'lolli':.14,'drill':.77,'reamer':.06,'countersink':.15}.get(key,.64)
    fl=flutes(n,0,21 if key=='lolli' else cut,turns,.38 if key in ['drill','endmill','countersink'] else .30)
    roundbar(p,head,shape=fl)
    stem=p[-1][1]
    roundbar([(cut-.10,stem),(cut+3,stem),(cut+14,8.2),(L-2,8.2),(L,7.3)],steel)

def holder(key):
    parts={
        'erchuck':[(0,16),(3,17),(34,17),(46,15),(60,14),(70,21)],
        'shrink':[(0,9),(3,9),(40,12),(67,19),(70,21)],
        'hydro':[(0,11),(3,12),(39,15),(58,22),(70,22)],
        'borechuck':[(0,8),(9,14),(20,22),(47,22),(55,16),(70,16)],
        'arbor':[(0,8),(4,9),(28,9),(30,17),(33,17),(37,15),(70,19)],
        'weldon':[(0,12),(3,14),(41,14),(50,19),(70,21)],
        'customholder':[(0,12),(4,14),(23,19),(46,19),(57,13),(70,19)],
    }
    if key=='erchuck':
        body=parts[key]
        tube(body,7.5,9)
        tube([(0,15),(2,22),(6,24),(24,24),(28,21),(31,17)],10,8,edge,
            shape=lambda z,a,r:r*(1-.105*sig(a*6)*min(1,z/5,max(0,(31-z)/5))))
        ring(28,20.5,2.1,dark)
    elif key=='borechuck':
        tube(parts[key],5.8,14)
        tube([(14,15),(19,23.5),(43,23.5),(47,19)],7,14,dark,
            shape=lambda z,a,r:r*(1-.058*sig(a*44)*min(1,max(0,(z-16)/8),max(0,(47-z)/8))))
        ring(20,23,2,edge);ring(41,23,2,edge)
    else:
        tube(parts[key],5.5 if key=='shrink' else 7,15)
    for z,r in [(70,22),(75,25),(79,25)]:
        ring(z,r,4 if z!=75 else 5,edge if z!=75 else dark)
    roundbar([(81,19),(84,18),(105,14),(108,12)],steel)
    if key in ('weldon','customholder'):bolt(30,0,-15 if key!='customholder' else -19,4.2 if key=='weldon' else 3.1)
    if key=='hydro':
        bolt(52,0,-19.2,2.6);ring(5,12.4,1.8,dark);ring(61,22.2,3,dark)
    if key=='arbor':ring(5,12,4,dark);ring(33,16.9)
    if key=='shrink':ring(5,9.3,1.4)
def sig(v):return (1+cos(v))/2

def compact(key):
    if key=='insert':chip();return
    if key=='accessory':
        roundbar([(0,6),(3,6),(21,6),(24,10),(30,10),(31,8)],dark,shape=lambda z,a,r:thread(z,a,r) if z<21 else r)
        tube([(25,10),(30,10),(32,8)],3.8,2,steel,segs=72);return
    if key=='insertholder':
        tube([(0,25),(5,30),(25,31),(30,26),(31,24)],8,17,dark)
        ring(26,30,3,steel);ring(6,29,2.1,steel)
        for a in range(5):
            phi=2*pi*a/5
            ob=cube((25*cos(phi),25*sin(phi),5),(12,6,9),gold,.7);ob.rotation_euler.z=phi+pi/2
        return
    if key in ('turn','turnholder'):
        cube((0,0,56),(17,18,66),steel,1.1)
        if key=='turn':
            ob=cube((4,-.4,17),(17,17,20),steel,1.1);ob.rotation_euler.y=.28
            cube((10,-4,8),(11,11,7),gold,.8)
        else:
            ob=cube((5,-.4,19),(25,19,21),dark,1.2);ob.rotation_euler.y=.44
            chip(10,9,-11,11);bolt(10,9,-14,2)
        return
    if key=='collet':
        tube([(0,12),(3,15),(10,15),(13,12.7),(19,13.2),(45,10),(48,9)],5.4,45,steel,
             shape=lambda z,a,r:r*(1-.29*(max(0,cos(a*8+z*.035))**24)*min(1,max(0,(46-z)/6),max(0,z/2))))
        return
    if key=='reducer':
        tube([(0,16),(4,17),(10,17),(13,13),(63,13),(66,11)],6.6,62,dark,
             shape=lambda z,a,r:r*(1-.30*max(0,cos(a*2+1.6))**65) if z<61 else r)
        ring(4,17.2,2,steel);return
    if key=='extension':
        tube([(0,14),(4,17),(32,17),(36,13),(45,10),(92,10),(96,9)],7,27,steel)
        ring(6,17,2,dark);bolt(23,0,-17.1,2.7);return
    if key=='adapter':
        tube([(0,23),(5,26),(19,26),(23,23),(33,22),(38,19)],10,20,dark)
        ring(7,26.8,3,steel);ring(19,26.3,2,steel)
        roundbar([(36,18),(40,18),(58,13),(60,12)],steel)
        return
    if key=='caliper':
        cube((0,0,47),(8,5,85),steel,.7)
        cube((10,0,82),(22,5,7),steel,.8)
        cube((19,0,72),(5,5,19),steel,.7)
        cube((8,0,52),(22,9,13),dark,1.5)
        cube((19,0,62),(4,6,10),steel,.7)
        cube((10,-4.8,53),(11,1.4,6),edge,.6)
        for z in range(14,79,6):cube((-1,-2.62,z),(3,.24,.31),dark,.07)
        return
    if key=='micrometer':
        # The C frame is open on the right, with two opposing anvils.
        vs=[]
        for i in range(51):
            a=(42+276*i/50)*pi/180
            vs.extend((cos(a)*r, y, 34+sin(a)*r) for r,y in [(26,-4),(26,4),(18,4),(18,-4)])
        fs=[(4*i+j,4*i+(j+1)%4,4*(i+1)+(j+1)%4,4*(i+1)+j) for i in range(50) for j in range(4)]
        fs.extend([(0,3,2,1),(200,201,202,203)])
        ob=mesh('Micrometer frame',vs,fs,dark,True)
        b=ob.modifiers.new('Machined edges','BEVEL');b.width=1;b.segments=2
        cube((18,0,23),(8,8,7),steel,1);cube((18,0,45),(8,8,8),steel,1)
        roundbar([(46,3),(50,3),(51,6),(71,6),(73,4)],steel,at=(18,0,0))
        ring_ob=roundbar([(64,5.9),(65,7),(71,7),(72,6)],edge,at=(18,0,0),shape=lambda z,a,r:r*(1-.055*sig(a*30)))
        return
    if key=='indicator':
        ivory=material('Chamfered dial face',(.76,.80,.76),.42,0.07)
        for r,d,yy,mat in [(22,9,0,dark),(21,3,-4.5,edge),(18.3,1,-6.2,ivory)]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=72,radius=r,depth=d,location=(0,yy,55),rotation=(pi/2,0,0))
            ob=bpy.context.object;objects.append(ob);ob.data.materials.append(mat)
        for i in range(24):
            a=2*pi*i/24
            line=cube((16*sin(a),-6.75,55+16*cos(a)),(.75,.3,3 if i%4==0 else 1.65),dark,.12)
            line.rotation_euler.y=a
        needle=cube((-4,-7.2,60),(.80,.35,15),screw,.13);needle.rotation_euler.y=-.7
        roundbar([(0,2.1),(2,2.9),(19,2.9),(21,5),(37,5)],steel)
        return
    if key=='gauge':
        lathe([(16,8.7),(0,8.7),(0,16),(2,18),(14,18),(16,16),(16,8.7)],steel)
        ring(3,18.3,2,dark)
        return
    if key=='handtool':
        roundbar([(9,3.8),(10,4.6),(72,4.6),(74,3.8)],dark,segs=6)
        cube((11,0,70),(33,8,8),dark,2)
        return
    if key=='generaltool':
        cube((0,0,44),(15,12,65),dark,2)
        roundbar([(0,4),(3,4),(21,4)],steel)
        ring(60,8.2,3,edge);bolt(48,0,-6,3)
        return
    cube((0,0,20),(37,28,40),dark,3)
    bolt(25,0,-14,4)

eye = Vector((.24,-1,.27)).normalized()
right = Vector((0,0,1)).cross(eye).normalized()
up = eye.cross(right).normalized()
scale = COLS * CW / 100
for idx, key in enumerate(KEYS):
    start = len(objects)
    if key in KEYS[:10] or key=='customcut':cutting(key)
    elif key in ('erchuck','shrink','hydro','borechuck','arbor','weldon','customholder'):holder(key)
    else:compact(key)
    keep=objects[start:]
    bpy.context.view_layer.update()
    points=[ob.matrix_world@Vector(p) for ob in keep for p in ob.bound_box]
    xx=[p.dot(right) for p in points];yy=[p.dot(up) for p in points]
    narrow=key not in ('insert','insertholder','adapter','generic','collet','indicator','gauge')
    ratio=min(CW*(.72 if narrow else .69)/max(1,max(xx)-min(xx)), CH*(.82 if narrow else .66)/max(1,max(yy)-min(yy)))/scale
    x=(idx%COLS+.5)*CW/scale-50
    y=((ROWS-1)/2-idx//COLS)*CH/scale
    mid=right*(max(xx)+min(xx))/2+up*(max(yy)+min(yy))/2
    for ob in keep:
        ob.location = (ob.location - mid)*ratio + right*x+up*y
        ob.scale *= ratio

bpy.ops.object.camera_add(location=eye*200)
camera=bpy.context.object
camera.rotation_euler=(-eye).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO';camera.data.ortho_scale=100;camera.data.clip_end=350
scene.camera=camera
scene.render.resolution_x=CW*COLS;scene.render.resolution_y=CH*ROWS;scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.render.filepath='/tmp/rohling-tool-catalogue.png'

scene.render.engine='BLENDER_WORKBENCH'
s=scene.display.shading
s.light='MATCAP';s.studio_light='metal_shiny.exr'
s.show_cavity=True;s.cavity_type='BOTH';s.show_object_outline=False
bpy.ops.render.render(write_still=True)
