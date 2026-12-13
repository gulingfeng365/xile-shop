"""Import the runtime mesh into a packed, editable Blender 4.3 file."""
from collections import defaultdict
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from layout import landmark

source, dst = (Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scn = bpy.context.scene
scn.unit_settings.system = 'METRIC'
groups = set()
for obj in scn.objects:
    if obj.type != 'MESH':
        continue
    ids = defaultdict(list)
    for vertex in obj.data.vertices:
        x, z, height = obj.matrix_world @ vertex.co
        ids[landmark(x, height, z)].append(vertex.index)
    for name, indices in ids.items():
        obj.vertex_groups.new(name=name).add(indices, 1., 'REPLACE')
        groups.add(name)
assert len(groups) == 11 and len(bpy.data.meshes) == 7
bpy.ops.file.pack_all()
assert sum(bool(i.packed_file) for i in bpy.data.images) == 2
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.region_3d.view_distance = 1.98
            view.region_3d.view_location = (-3.57, 9.80, .49)
            view.shading.color_type = 'VERTEX'
            view.overlay.show_floor = False
            view.overlay.show_axis_x = False
            view.overlay.show_axis_y = False
bpy.ops.wm.save_as_mainfile(filepath=str(dst), compress=True)
bpy.ops.wm.open_mainfile(filepath=str(dst))
assert sum(bool(i.packed_file) for i in bpy.data.images) == 2
print('Mesh objects:', len(bpy.data.meshes), 'Landmarks:', sorted(groups))
