"""Build a packed Blender scene from the exact shipped geometry."""
from pathlib import Path
import sys

import bpy

src, out = [str(Path(arg).resolve()) for arg in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
pivots = [bpy.data.objects['Axle_' + key] for key in ('FL', 'FR', 'RL', 'RR')]
assert all(len(obj.children) == 6 for obj in pivots)
assert len(bpy.data.meshes) == 17
bpy.ops.file.pack_all()
assert sum(bool(image.packed_file) for image in bpy.data.images) == 2
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
