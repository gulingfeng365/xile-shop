"""Reopen an editable, packed Blender copy of the exact baked canopy."""
import sys
from pathlib import Path
import bpy
src,out=[str(Path(p).resolve()) for p in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=out,compress=True)
bpy.ops.wm.open_mainfile(filepath=out)
assert len(bpy.context.scene.objects)==2
assert all(img.packed_file for img in bpy.data.images if img.type=='IMAGE')
for obj in bpy.context.scene.objects:
    print(obj.name,len(obj.data.polygons))
