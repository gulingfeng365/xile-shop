"""Test cross-pack surface intersections on the actual four static GLBs."""
import bpy
from mathutils.bvhtree import BVHTree
from pathlib import Path
from itertools import combinations
import json

root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(asset):
    old=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(root / 'site/three-walk/assets'/('xile-'+asset+'.glb')))
    bpy.context.view_layer.update()
    points,faces=[],[]
    for obj in set(bpy.data.objects)-old:
        if obj.type!='MESH':continue
        offset=len(points)
        for v in obj.data.vertices:
            p=obj.matrix_world @ v.co
            if asset=='mart':p.x-=7.7;p.y+=7.2  # Y-up GLB to Blender Z-up
            points.append(p)
        obj.data.calc_loop_triangles()
        faces.extend([offset+i for i in f.vertices] for f in obj.data.loop_triangles)
    return BVHTree.FromPolygons(points,faces,all_triangles=True)
models={k:load(k) for k in ['mart','facades','props','canopy']}
report={a+' / '+b:len(models[a].overlap(models[b])) for a,b in combinations(models,2)}
print('Cross-pack contacts',report)
assert not any(report.values())
Path(__file__).with_name('overlap.json').write_text(json.dumps(report,indent=2)+'\n')
