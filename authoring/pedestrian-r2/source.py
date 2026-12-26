"""Blender 4.3.2. Make a packed editable source and sample the deformed mesh."""
from pathlib import Path
import json
import sys

import bpy
from mathutils import kdtree
import numpy as np


def rest(path):
    raw = path.read_bytes()
    n = int.from_bytes(raw[12:16], 'little')
    doc = json.loads(raw[20:20+n])
    result = []
    for p in doc['meshes'][0]['primitives']:
        a = doc['accessors'][p['attributes']['POSITION']]
        v = doc['bufferViews'][a['bufferView']]
        xyz = np.frombuffer(raw, '<f4', count=3*a['count'],
                            offset=28+n+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)
        result.append(xyz[:,[0,2,1]]*[1,-1,1])
    return result


def key_shapes(obj, previous, final):
    # Import the delivered asset to get exactly its materials, normals, rig and
    # animation. Resolve Blender's merged UV seams back to rest-space positions.
    obj.shape_key_add(name='PR2 fit')
    groups = ['Face and neck','Jacket','Shoes','Hair sweep','Face and neck',
              'Face and neck','Face and neck']
    edits = {}
    maximum = 0.
    for i,(old,new) in enumerate(zip(previous,final)):
        tree = kdtree.KDTree(len(new))
        for j,co in enumerate(new):
            tree.insert(co,j)
        tree.balance()
        ids = {v for poly in obj.data.polygons if poly.material_index==i for v in poly.vertices}
        for j in ids:
            _,n,d = tree.find(obj.data.vertices[j].co)
            maximum = max(maximum,d)
            if not np.array_equal(old[n],new[n]):
                edits.setdefault(groups[i],{})[j] = old[n],new[n]
    assert maximum<1e-6,maximum
    basis = obj.data.shape_keys.key_blocks[0]
    for points in edits.values():
        for j,(prev,_) in points.items():
            basis.data[j].co = prev
            obj.data.vertices[j].co = prev
    for name,points in edits.items():
        key = obj.shape_key_add(name=name,from_mix=False)
        for j,(_,next_pos) in points.items():
            key.data[j].co = next_pos
        key.value = 1
    print('Key shapes',[(name,len(pts)) for name,pts in edits.items()],'max mapping error',maximum)


def evaluate(obj):
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.data
    xyz = np.empty(len(mesh.vertices)*3,dtype=np.float32)
    mesh.vertices.foreach_get('co',xyz)
    assert np.isfinite(xyz).all()
    return xyz.reshape(-1,3)


def sleeve_regions(obj):
    # Select the jacket in the original bind pose, before either action runs.
    triangles = np.array([p.vertices[:] for p in obj.data.polygons if p.material_index==1])
    xyz = np.array([v.co[:] for v in obj.data.vertices])
    x,_,z = xyz[triangles].mean(axis=1).T
    groups = {}
    for side,sign in [('left',1),('right',-1)]:
        groups[side+' shoulder'] = triangles[(sign*x>.135)&(sign*x<.276)&(z>1.31)]
        groups[side+' elbow'] = triangles[(sign*x>.308)&(sign*x<.422)&(z>1.08)]
    return groups


def sample(obj, rig, action, count):
    rig.animation_data.action = action
    last = int(action.frame_range[1])
    lows, highs = [], []
    regions = sleeve_regions(obj)
    stats = {k:dict(triangles=len(v),minAreaRatio=1.,minNormalDot=1.) for k,v in regions.items()}
    jacket = obj.data.shape_keys.key_blocks['Jacket']
    for frame in range(0,last*count+1):
        bpy.context.scene.frame_set(frame%last if frame<last*count else last)
        jacket.value=0.
        bpy.context.view_layer.update()
        before = evaluate(obj)
        jacket.value=1.
        bpy.context.view_layer.update()
        after = evaluate(obj)
        lows.append(float(after[:,2].min()))
        highs.append(float(after[:,2].max()))
        for key,tri in regions.items():
            def area_vectors(xyz):
                a,b,c = xyz[tri].transpose(1,0,2)
                return np.cross(b-a,c-a)
            av,bv = area_vectors(before),area_vectors(after)
            a,b = np.linalg.norm(av,axis=1),np.linalg.norm(bv,axis=1)
            keep = a>1e-8
            normal_dot = (av[keep]*bv[keep]).sum(axis=1)/(a[keep]*b[keep])
            stats[key]['minAreaRatio']=min(stats[key]['minAreaRatio'],float((b[keep]/a[keep]).min()))
            stats[key]['minNormalDot']=min(stats[key]['minNormalDot'],float(normal_dot.min()))
    assert all(v['triangles'] and v['minAreaRatio']>.1 and v['minNormalDot']>0 for v in stats.values()),stats
    return dict(samples=len(lows),min_z_m=min(lows),max_z_m=max(highs),
                max_abs_bottom_mm=max(abs(x) for x in lows)*1000,sleeve_check=stats)


if __name__=='__main__':
    base,asset,out = map(Path,sys.argv[sys.argv.index('--')+1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 48
    bpy.ops.import_scene.gltf(filepath=str(asset.resolve()),bone_heuristic='BLENDER',
                              merge_vertices=True,import_pack_images=True)
    obj,rig = bpy.data.objects['WalkerSkin'],bpy.data.objects['CivilianRig']
    assert len(rig.pose.bones)==37
    assert len([im for im in bpy.data.images if im.packed_file])==11
    key_shapes(obj,rest(base),rest(asset))
    weights = [sum(g.weight for g in v.groups) for v in obj.data.vertices]
    residual = max(abs(x-1) for x in weights)
    assert residual<1e-5
    for track in rig.animation_data.nla_tracks:
        track.mute=True
    report = dict(blender=bpy.app.version_string,vertices=len(obj.data.vertices),
                  normalized_weight_max_error=residual, joints=len(rig.pose.bones))
    for name,repeats in [('Idle',1),('Walk',2)]:
        action = next(a for a in bpy.data.actions if a.name.startswith(name))
        report[name]=sample(obj,rig,action,repeats)
    scene.frame_start,scene.frame_end=0,48
    scene.frame_set(7)
    print(json.dumps(report,indent=2))
    out.with_suffix('.json').write_text(json.dumps(report,indent=2)+'\n')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.shading.type='SOLID'
            space.shading.color_type='TEXTURE'
            space.region_3d.view_location=(0,0,.96)
            space.region_3d.view_distance=3.25
            space.region_3d.view_rotation=(.697,.697,.12,.12)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve()),compress=True)
