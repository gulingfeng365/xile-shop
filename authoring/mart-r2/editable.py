"""Pack the delivered meshes for further editing and verify the saved scene."""
import bpy
from pathlib import Path
import sys

src, out = [str(Path(s).resolve()) for s in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
stock = bpy.data.collections.new("04 • Packaged goods")
bpy.context.scene.collection.children.link(stock)
for key, label in [('goods','牛乳'), ('green','花茶'), ('amber','蜜橘汁'), ('brick','燕麦')]:
    obj = bpy.data.objects['Mart.'+key]
    for col in list(obj.users_collection):
        col.objects.unlink(obj)
    stock.objects.link(obj)
    obj['product'] = label
    obj['units'] = 39 if key in ['goods','green'] else 42
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=out,compress=True)
bpy.ops.wm.open_mainfile(filepath=out)
assert sum(o.type=='MESH' for o in bpy.context.scene.objects)==21
assert len(bpy.data.objects['Mart.oak'].data.uv_layers)==2
images = [i for i in bpy.data.images if i.type=='IMAGE']
assert len(images)>=9 and all(i.packed_file for i in images)
print('Reopened:',len(bpy.context.scene.objects),'objects,',len(images),'packed images')
