"""Blender 4.3. Run with blender -b --factory-startup -P make_maps.py
Each scene contains a full road and linked building / terrain meshes.
Game export uses linked mesh data and the placed instance transforms.
"""
import bpy,json,random,math
from math import sin,cos,pi
from pathlib import Path
out=Path(__file__).resolve().parent/'maps';out.mkdir(exist_ok=True)
maps=[('Neon District',550,67,4,19),('Glacier Ridge',446,53,6,16),('Monsoon Valley',615,84,3,17)]
def mesh(name,verts,faces,colors):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    for c in dict.fromkeys(colors):
        if c not in mats:
            mat=bpy.data.materials.new('Surface '+c)
            mat.diffuse_color=tuple((x/255)**2.2 for x in bytes.fromhex(c))+(1,)
            mats[c]=mat
        data.materials.append(mats[c])
    keys=list(dict.fromkeys(colors))
    for p,c in zip(data.polygons,colors):p.material_index=keys.index(c)
    data.update();return data
def add(name,x,y,z,ang=0,scale=(1,1,1)):
    ob=bpy.data.objects.new(name,lib[name]);sc.collection.objects.link(ob)
    ob.location=(x,y,z);ob.rotation_euler[2]=ang;ob.scale=scale
def poly(pts,c):
    base=len(v);v.extend(pts);f.append(list(range(base,base+len(pts))));cols.append(c)
def block(x,y,z,w,d,h,c,tilt=0):
    pts=[(x+i*w*.5,y+j*d*.5*cos(tilt)-k*h*.5*sin(tilt),z+j*d*.5*sin(tilt)+k*h*.5*cos(tilt)) for k in [-1,1] for j in [-1,1] for i in [-1,1]]
    for face in [(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6),(4,5,7,6),(2,3,1,0)]:poly([pts[i] for i in face],c)
def cone(z,r,h,c,n=7,top=0.02):
    for j in range(n):
        a=j*2*pi/n;b=(j+1)*2*pi/n
        poly([(d*cos(t),d*sin(t),u) for t,d,u in [(a,r,z),(b,r,z),(b,top,z+h),(a,top,z+h)]],c)
def store(name):
    lib[name]=mesh(name,v,f,cols);v.clear();f.clear();cols.clear()
def height(a):return 11*sin(3*a)+4*sin(5*a) if idx==1 else 0
def route(a,d=0):
    r=R+A*cos(N*a)+d
    return (r*cos(a),-r*sin(a))
def roadside(name,a,d,z=0,scale=(1,1,1),angle=0):
    add(name,*route(a,d),z+height(a),-a+angle,scale)
for idx,(title,R,A,N,W) in enumerate(maps):
    random.seed(378+idx);rng=random.uniform
    sc=bpy.data.scenes.new(title);bpy.context.window.scene=sc
    v=[];f=[];cols=[];mats={};lib={}
    edges=1024
    for i in range(edges):
        a=i*2*pi/edges;b=(i+1)*2*pi/edges
        poly([(*route(t,d),height(t)) for t,d in [(a,-W),(b,-W),(b,W),(a,W)]],'343846')
    store('Track');add('Track',0,0,0)
    if idx==0:
        for j in range(6):
            base=['17223c','212138','35416a','233250','132435','33274a'][j]
            neon=['00dbff','ff2776','ffaf35','69aaff','00ffac','cc63ff'][j]
            block(0,0,20,16,18,40,base);block(0,0,41,12,14,2,'293653')
            block(0,0,42.2,12.1,14.1,.45,neon)
            for s in [-1,1]:
                for y in [-8.5,8.5]:block(s*8,y,20,.24,.54,40,neon)
                for k in range(10):
                    z=6+k*3.3
                    for d in [-1,0,1]:
                        x=d*5.45;c=random.choice(['5875a6','223450','93b9e4','ffd288','425575'])
                        poly([(s*8.05,x+t,z+u) for t,u in [(-2.15,0),(2.15,0),(2.15,1.42),(-2.15,1.42)]],c)
                        poly([(x*.89+t,s*9.05,z+u) for t,u in [(-1.9,0),(1.9,0),(1.9,1.42),(-1.9,1.42)]],c)
            block(0,0,2.3,16.6,18.4,3.8,'284060');block(0,0,4.3,17,19,.48,neon)
            if j%2:block(0,0,45,.49,.49,6,neon)
            store('Tower'+str(j))
        block(0,0,9,2,4,18,'2c374d');store('BridgePost')
        block(0,0,9,2,6,1,'445977');block(0,0,9.7,2,5,1,'44ceff');store('Skywalk')
        for i in range(140):
            a=2*pi*i/140
            for s in [-1,1]:
                if i%7:roadside('Tower'+str(random.randrange(6)),a,s*(W+19),0,(1,.93,rng(.4,1.77)))
                roadside('Tower'+str(random.randrange(6)),a+.013,s*(W+rng(53,65)),0,(1.7,1.25,rng(.77,2.72)))
            if i%14==0:
                for s in [-1,1]:roadside('BridgePost',a,s*(W+3))
                roadside('Skywalk',a,0,0,(W+5,1,1))
        for i in range(170):
            a=rng(0,2*pi);r=rng(40,310);add('Tower'+str(i%6),r*cos(a),r*sin(a),0,a,(1.7,1.7,rng(1,3)))
    else:
        snow=idx==1
        for j in range(4):
            n=13;rr=[]
            for k in range(n):
                t=2*pi*k/n;rad=rng(.75,1);dx=rng(.3,.65)
                rr.append([(cos(t)*rad,sin(t)*rad,-.03),(cos(t)*.55+.1,sin(t)*.55,dx),(cos(t)*.25+.17,sin(t)*.25,dx+.25),(.23,.1,1)])
            for k in range(n):
                p,q=rr[k],rr[(k+1)%n]
                for h in range(3):
                    c=(['516379','92a6ba','ecf7ff'] if snow else ['45593b','5b743c','70824b'])[h]
                    poly([p[h],q[h],q[h+1]]+([p[h+1]] if h<2 else []),c)
            store('Peak'+str(j))
        block(0,0,1.7,.44,.44,3.4,'513421')
        for k in range(3):
            cone(1.3+1.64*k,2.15-.37*k,3.65,'153b35' if snow else '2d602e')
            if snow:cone(1.95+1.64*k,1.95-.32*k,3.33,'f4faff')
        store('Tree')
        block(0,0,2.5,8,12,5,'734637' if snow else 'a03220')
        for s in [-1,1]:
            block(0,s*3.27,6.09,9,7.64,.42,'f4ffff' if snow else '263648',-s*.399)
            for t in [-4,0,4]:block(s*4.04,t,2.7,.1,1.96,1.56,'ffbf55')
        block(2,3,7,1,1,3,'5b4b48');store('Lodge')
        for i in range(91):
            a=2*pi*i/91
            for s in [-1,1]:
                r=rng(39,80);h=rng(49,154) if snow else rng(19,58)
                roadside('Peak'+str(i%4),a,s*(W+1.53*r+25+(0 if snow else 85)),-1,(r,r,h))
                if i%4==0:roadside('Lodge',a+.04,s*(W+18))
        for i in range(740 if snow else 330):
            a=rng(0,2*pi);s=random.choice([-1,1]);sz=rng(.66,1.69)
            roadside('Tree',a,s*(W+rng(6,60 if snow else 13)),0,(sz,sz,sz))
        if not snow:
            for j,col in enumerate(['a29745','728b37','448340','aabb4d']):
                block(0,0,.035,52,33,.08,col)
                for k in range(-6,7):block(0,k*2.5,.26,51,.46,.48,'526729' if j%2 else 'c7af4b')
                store('Field'+str(j))
            for i in range(110):
                for s in [-1,1]:
                    for d in [60,115]:roadside('Field'+str(random.randrange(4)),i*2*pi/110,s*(W+d))
            cone(0,1.3,27,'eaece7',9,.69)
            block(0,0,27,4,1.65,1.66,'eeeeef')
            for k in range(3):
                a=k*2*pi/3
                block(-2,7*cos(a),27+7*sin(a),.41,14,1.24,'f8fafa',a)
                block(-2,13*cos(a),27+13*sin(a),.46,1.1,1.31,'ef4a32',a)
            store('Windmill')
            for i in range(28):roadside('Windmill',i*2*pi/28,(-1)**i*(W+38))
    # Compact indexed triangles in Three.js coordinates. Each prototype is stored once.
    export={}
    for name,m in lib.items():
        m.calc_loop_triangles()
        verts=[[round(p.co[0],4),round(p.co[2],4),round(-p.co[1],4)] for p in m.vertices]
        faces=[[*tri.vertices,m.materials[tri.material_index].name.split()[1].split('.')[0]] for tri in m.loop_triangles]
        export[name]=[verts,faces,[]]
    for ob in sc.objects:
        x,y,z=ob.location;a,b,c=ob.scale
        export[ob.name.split('.')[0]][2].append([round(t,5) for t in [x,z,-y,ob.rotation_euler.z,a,c,b]])
    (out/(str(idx+9)+'.json')).write_text(json.dumps(dict(title=title,r0=R,amp=A,n=N,half=W,objects=export),separators=(',',':')))
    print('Created',title,len(sc.objects))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'DriftX_Maps.blend'),compress=True)
