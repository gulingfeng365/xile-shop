import bpy
from mathutils.bvhtree import BVHTree
objects=list(bpy.context.scene.objects)
def tree(o):
 return BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons])
hands=[tree(o) for o in objects if o.name.startswith('Warm skin')]
for o in objects:
 if not o.name.startswith('Nail'):continue
 # Each nail must meet a skin surface, including the little finger.
 seen=set()
 for v in o.data.vertices:
  if v.index in seen:continue
  links={}
  for a,b in (e.vertices[:] for e in o.data.edges):
   links.setdefault(a,[]).append(b);links.setdefault(b,[]).append(a)
  stack=[v.index];part=set()
  while stack:
   i=stack.pop()
   if i in part:continue
   part.add(i);stack.extend(links[i])
  seen.update(part)
  d=[min((h.find_nearest(o.matrix_world@o.data.vertices[i].co) for h in hands),key=lambda t:t[3]) for i in part]
  signed=[(o.matrix_world@o.data.vertices[i].co-q).dot(n)*1000 for i,(q,n,_,_) in zip(part,d)]
  assert min(signed)<0<max(signed), "detached or buried nail"
  print('Nail range mm',round(min(signed),2),round(max(signed),2))
