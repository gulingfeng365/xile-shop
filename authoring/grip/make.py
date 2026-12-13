import bpy as B,math,random,os
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
P=Path(__file__).resolve().parent
out=P.parents[1]/'site/three-walk/assets/grip'
O=B.ops.object
def mat(name,rgb,rough=.55,metal=0):
 m=B.data.materials.new(name);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(*rgb,1)
 bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 return m
def finish(m):
 o=B.context.object;o.name=m.name;o.data.materials.append(m)
 for p in o.data.polygons:p.use_smooth=True
 return o
def ball(m,p,s):
 B.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=p)
 o=finish(m);o.scale=s;return o
def link(m,a,b,r,r2=None):
 a,b=Vector(a),Vector(b);v=b-a
 B.ops.mesh.primitive_cone_add(vertices=32,radius1=r,radius2=r2 or r,depth=v.length,location=(a+b)/2)
 o=finish(m);o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return o
def ring(m,r,z,t):
 B.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=80,minor_segments=10,location=(0,0,z));finish(m)
def wrap(k,r1,r2,z1,z2):
 m=mat('Printed '+k,(1,1,1),.39)
 tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=B.data.images.load(str(P/(k+'.png')))
 m.node_tree.links.new(tex.outputs[0],m.node_tree.nodes.get('Principled BSDF').inputs[0])
 mesh=B.data.meshes.new(k)
 verts=[]
 for i in range(97):
  a=(i/96-.5)*2*pi
  for r,z in [(r1,z1),(r2,z2)]:verts.append((r*sin(a),-r*cos(a),z))
 mesh.from_pydata(verts,[],[(j,j+2,j+3,j+1) for j in range(0,192,2)])
 uv=mesh.uv_layers.new()
 for l in mesh.loops:uv.data[l.index].uv=(l.vertex_index//2/96,l.vertex_index%2)
 ob=B.data.objects.new(k,mesh);B.context.collection.objects.link(ob);mesh.materials.append(m)
 for p in mesh.polygons:p.use_smooth=True
def hand(side,bowl):
 def pt(p):return (p[0]*side,*p[1:])
 def flesh(p,s):return ball(skin,pt(p),s)
 def digit(points,radii):
  assert len(points)==len(radii)
  for i,(p,r) in enumerate(zip(points,radii)):
   flesh(p,(r,r,r))
   if i:link(skin,pt(points[i-1]),pt(p),radii[i-1],r)
 if bowl:
  wrist=(88,-13,-64);end=(173,-109,-149)
  flesh((80,-4,-44),(19,34,28))
  for i in range(4):
   z=-15-13*i
   digit([(85,4,z-10),(80-i*2,27,z),(68-i*3,43,z+5),(54-i*3,54,z+6)],[8,7.7,7,6.1])
  digit([(86,-16,-43),(81,-34,-28),(75,-42,-8),(64,-53,4)],[15,12,10,9])
  nailpos=(65,-60.2,4.5)
 else:
  wrist=(68,-10,-58);end=(157,-96,-145)
  flesh((54,4,-25),(18,34,43));flesh((54,-18,-32),(17,19,29))
  for i in range(4):
   z=13-18.7*i;r=[9,9.3,8.6,7.3][i];a=[-2.65,-2.73,-2.55,-2.35][i]
   pts=[(54,12,z-6)]+[((36.9+r)*cos(t),-(36.9+r)*sin(t),z+dz) for t,dz in [(-.68,0),(-1.28,3),(-1.88,4),(a,3),(a-.54,1),(a-.96,-1)]]
   digit(pts,[r+1,r,r,r*.95,r*.92,r*.88,r*.84])
   tip=a-.96
   finger=ball(rose,((36.9+r*1.68)*cos(tip),-(36.9+r*1.68)*sin(tip),z-.6),(1.8,4.8,4.25))
   finger.rotation_euler.z=-tip
  flesh((51,-17,-12),(15,19,20))
  digit([(57,-22,-35),(49,-31,-21),(39,-33,-6),(34,-35,3),(21,-41,13)],[16,14,11.5,10.5,9])
  flesh((45,-30,-19),(12,11,18))
  nailpos=(22,-48.4,12.7)
 digit([wrist,(wrist[0]+12,wrist[1]-14,wrist[2]-13)],[22,23])
 O.select_all(action='DESELECT')
 for ob in B.context.scene.objects:
  if ob.data.materials[0]==skin and not ob.get('done'):ob.select_set(True);B.context.view_layer.objects.active=ob
 O.join();ob=B.context.object;ob['done']=1;O.transform_apply(location=False,rotation=True,scale=True)
 ob.data.remesh_voxel_size=1.05;O.voxel_remesh()
 for typ,props in [('SMOOTH',dict(factor=.76,iterations=9)),('DECIMATE',dict(ratio=.24))]:
  md=ob.modifiers.new('Finish',typ)
  for prop,v in props.items():setattr(md,prop,v)
  O.modifier_apply(modifier=md.name)
 O.shade_smooth()
 colors=ob.data.color_attributes.new(name="Contact",type="FLOAT_COLOR",domain="POINT")
 for vertex in ob.data.vertices:
  x,y,z=ob.matrix_world @ vertex.co
  radius=58+(z+72)*22/85 if bowl else 37.2
  f=max(0,min(1,((x*x+y*y)**.5-radius)/17))
  value=.46+.54*f
  colors.data[vertex.index].color=(value,value*(.91+.09*f),value*(.87+.13*f),1)
 nail=ball(rose,pt(nailpos),(6.8,2.05,5.4));nail.rotation_euler.y=side*.58
 a,b=Vector(pt(wrist)),Vector(pt(end));u=(b-a).normalized()
 link(cloth,a+u*12,b,27,39);link(cuff,a+u*5,a+u*27,25,28)
 for i in range(7,26,3):link(edge,a+u*i,a+u*(i+1),25.6+(i-5)*.14)
for k in ['tea','noodles','soda','unsweetened-oolong']:
 O.select_all(action='SELECT');O.delete();random.seed(21)
 skin=mat('Warm skin',(.56,.263,.146));rose=mat('Nail',(.68,.35,.26),.38)
 cloth=mat('Twill',(.029,.072,.067));cuff=mat('Rib',(.064,.135,.113));edge=mat('Knit',(.042,.092,.08))
 metal=mat('Alloy',(.58,.63,.65),.32,.48);dark=mat('Recess',(.028,.033,.032))
 hand(1,k=='noodles')
 if k=='noodles':
  hand(-1,True)
  ivory=mat('Ceramic',(.99,.79,.49));soup=mat('Broth',(.51,.18,.032),.25)
  link(ivory,(0,0,-72),(0,0,13),58,80);wrap(k,59.4,79,-68,8);ring(ivory,79,14,2.6)
  link(soup,(0,0,13.05),(0,0,13.4),76)
  wheat=mat('Wheat',(.96,.63,.21));green=mat('Scallion',(.065,.38,.054))
  for i in range(22):
   a=i*2.4;r=10+i*2.5
   cu=B.data.curves.new('Noodle','CURVE');cu.dimensions='3D';cu.bevel_depth=1.55;cu.bevel_resolution=1
   sp=cu.splines.new('POLY');sp.points.add(48)
   for j,p in enumerate(sp.points):
    t=j*pi/24;d=r+4*sin(4*t+a);p.co=(d*cos(t+a),d*sin(t+a),15+1.7*sin(5*t+a),1)
   ob=B.data.objects.new('Strand',cu);B.context.collection.objects.link(ob);cu.materials.append(wheat)
  ball(ivory,(-26,15,17),(28,22,6));ball(mat('Yolk',(1,.37,.015)),(-26,15,22),(14,13,5))
  for i in range(35):
   a=random.random()*6.28;r=random.uniform(24,66);ball(green,(r*cos(a),r*sin(a),18),(3,4,1.6))
 elif k=='unsweetened-oolong':
  amber=mat('Roasted tea',(.192,.059,.009),.18)
  lid=mat('Cap',(.114,.056,.023))
  link(amber,(0,0,-86),(0,0,52),37);wrap(k,37.25,37.25,-65,43)
  link(amber,(0,0,52),(0,0,78),37,17)
  link(amber,(0,0,78),(0,0,88),17)
  link(lid,(0,0,87),(0,0,105),19)
  for z in [-82,-76,-70,46,51]:ring(amber,36.5,z,1.65)
  ring(lid,19,85,1.5)
  for i in range(48):
   x,y=19*cos(i*pi/24),19*sin(i*pi/24)
   link(lid,(x,y,89),(x,y,104),.65)
 else:
  link(metal,(0,0,-69),(0,0,63),37);wrap(k,37.2,37.2,-67,62)
  link(metal,(0,0,63),(0,0,70),37,32);ring(metal,32,71,1.65);ring(metal,29,70,.6)
  ball(dark,(0,-13,70),(11,12,.5));ball(metal,(0,6,71),(9,16,1));ball(dark,(0,12,72),(5,6,.4))
  link(metal,(0,0,-74),(0,0,-69),32,37);ring(metal,32,-74,1)
 for ob in B.context.scene.objects:
  ob.scale*=.001;ob.location*=.001
 # Keep each hand separate and consolidate small details by material.
 for m in list(B.data.materials):
  group=[o for o in B.context.scene.objects if o.type=='MESH' and o.data.materials and o.data.materials[0]==m]
  if len(group)>1 and m!=skin:
   O.select_all(action='DESELECT')
   for obj in group:obj.select_set(True)
   B.context.view_layer.objects.active=group[0];O.join()
 if k in ('noodles','tea'):
  B.ops.file.pack_all()
  B.ops.wm.save_as_mainfile(filepath=str(P/(k+'.blend')),compress=True)
 B.ops.export_scene.gltf(filepath=str(out/(k+'.glb')),export_format='GLB',export_animations=False,export_yup=True,export_vertex_color='ACTIVE')
