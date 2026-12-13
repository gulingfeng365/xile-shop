"""Open the delivered GLB in Blender, inspect armature and both named clips, save editable .blend if requested."""
import sys,bpy,json,math,hashlib,os
from pathlib import Path
here=Path(__file__).resolve().parent
path=here.parent/'ginkgo-walker.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=48
bpy.ops.import_scene.gltf(filepath=str(path),bone_heuristic='BLENDER',merge_vertices=True,import_pack_images=True)
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
print(arm.name,'joints',len(arm.pose.bones))
print('actions',[(a.name,list(a.frame_range)) for a in bpy.data.actions])
print('meshes',[(o.name,len(o.data.vertices),len(o.data.polygons)) for o in bpy.context.scene.objects if o.type=='MESH'])
print('textures',[(i.name,tuple(i.size)) for i in bpy.data.images])
assert all(n in arm.pose.bones for n in ('Hips','Chest','LeftFoot','RightFoot','LeftForeArm','Head'))
assert all(any(a.name.startswith(n) for a in bpy.data.actions) for n in ('Walk','Idle'))
for a in arm.animation_data.nla_tracks:a.mute=True
arm.animation_data.action=next(a for a in bpy.data.actions if a.name.startswith('Walk'))
bpy.context.scene.frame_start=0
bpy.context.scene.frame_end=48
fstate={}
for t in range(49):
    bpy.context.scene.frame_set(t)
    d=bpy.context.evaluated_depsgraph_get()
    low=100;high=0
    for o in bpy.context.scene.objects:
        if o.type!='MESH' or o.name!='WalkerSkin':continue
        m=o.evaluated_get(d);me=m.to_mesh()
        for v in me.vertices:
            z=(m.matrix_world@v.co).z
            low=min(low,z);high=max(high,z)
        m.to_mesh_clear()
    fstate[t]=[round(low,6),round(high,6)]
assert max(abs(z[0]) for z in fstate.values())<.001,fstate
report={'blender':bpy.app.version_string,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'joints':len(arm.pose.bones),'actions':[a.name for a in bpy.data.actions],'walk_at_48hz_low_high_m':fstate}
(here/'blender-check.json').write_text(json.dumps(report,indent=2))
bpy.context.scene.frame_set(7)
if '--save-source' in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(here.parent/'ginkgo-walker.blend'),compress=True)
