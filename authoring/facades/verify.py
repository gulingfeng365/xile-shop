"""Run with Blender from the repository root. Check site anchors and final GLB."""
from itertools import combinations
from pathlib import Path
import hashlib
import json
import subprocess
import sys

import bpy
import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from build import Building, SITES

site=here.parents[1]/'site'/'three-walk'
data=subprocess.check_output(['node','--input-type=module','--eval',"""
    import {places,mesh} from './geometry.js';
    const names = {'POST OFFICE':'Post','TELECOM':'Telecom','CIVIC CENTRE':'Civic','LITERARY ARCHIVE':'Archive'};
    const result={};
    for(const p of places){
      if(!names[p.tag])continue;
      const windows=mesh.flatMap(f=>f.panels?.bays||[]).filter(w=>w.b===p).map(w=>{
        const q=w.point(w.u,0,0);
        return {center:[q.x,q.z,0],width:w.w,low:w.low,high:w.high,role:w.role}
      });
      result[names[p.tag]]={dimensions:[p.x,p.z,p.w,p.d,p.h],windows};
    }
    console.log(JSON.stringify({anchors:result,volumes:places.map(p=>[p.x,p.z,p.w,p.d,p.h])}));
"""],cwd=site)
city=json.loads(data)
asset=site/'assets'/'xile-facades.glb'
raw=asset.read_bytes()
assert raw[:4]==b'glTF' and int.from_bytes(raw[8:12],'little')==len(raw)
n=int.from_bytes(raw[12:16],'little')
doc=json.loads(raw[20:20+n])
blob=raw[28+n:]
assert all('uri' not in v for v in doc['images']+doc['buffers'])
assert len(doc['images'])==1 and len(doc['meshes'])==4
assert all(not {'translation','rotation','scale','matrix'}.intersection(item) for item in doc['nodes'])


def array(i):
    a=doc['accessors'][i]
    v=doc['bufferViews'][a['bufferView']]
    dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
    size={'SCALAR':1,'VEC3':3}[a['type']]
    return np.frombuffer(blob,dtype=dtype,count=a['count']*size,
                         offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],size)


report={'glb_sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'buildings':{}}
for spec in SITES:
    b=Building(spec)
    b.decorate()
    surveyed=city['anchors'][b.name]
    assert np.allclose(surveyed['dimensions'],spec[1:6])
    assert len(surveyed['windows'])==len(b.openings)==5
    for window in b.openings:
        match,=[w for w in surveyed['windows'] if np.allclose(w['center'],window['center'])]
        assert window['role']==match['role']
        assert window['low']==match['low'] and window['high']==match['high']
        # One opening is shortened at its east edge to clear the Help Desk.
        if not (b.name=='Civic' and window['role']=='window' and window['center'][0]>b.x):
            assert abs(window['width']-match['width'])<1e-6
    # Rectangular joinery and masonry must only meet at edges and faces.
    for a,c in combinations(b.dimensions,2):
        if a[0]!=c[0]:
            continue
        overlap=min(min(a[i+1],c[i+1])-max(a[i],c[i]) for i in [1,3,5])
        assert overlap<1e-6,(b.name,a,c)
    node,=[item for item in doc['nodes'] if item['name'].startswith(b.name)]
    tris=[]
    for p in doc['meshes'][node['mesh']]['primitives']:
        pos=array(p['attributes']['POSITION'])
        tri=pos[array(p['indices']).reshape(-1,3)]
        assert np.isfinite(pos).all()
        assert np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1).min()>1e-11
        tris.append(tri)
    triangles=np.concatenate(tris)
    # Check the exported mesh against the locator coordinates after axis conversion.
    cloud=triangles.reshape(-1,3)
    sign=1 if b.x>0 else -1
    depths=np.maximum(cloud[:,2]+b.front,sign*(b.x-cloud[:,0])-b.width/2)
    assert depths.min()>.0489
    return_depth=sign*(b.x-cloud[:,0])-b.width/2
    returns=return_depth[return_depth>.04]
    assert abs(returns.min()-.049)<1e-6
    assert abs(returns.max()-(.08475 if b.name=='Civic' else .192))<1e-6
    if b.name=='Civic':
        # This is a conservative clearance to the proposed 151 mm trunk radius,
        # measured from the exported mesh, not a claim about the tree geometry.
        min_x=float(cloud[return_depth>.04,0].min())
        assert min_x>4.30+.151
        report['civicClearance']=dict(minWorldX=round(min_x,6),
            glassWorldX=round(b.x-b.width/2-float(returns.min()),6),treeCenterX=4.30,
            assumedRadiusMm=151,clearanceLowerBoundMm=round((min_x-4.30-.151)*1000,3))

    lo,hi=triangles.min(axis=1),triangles.max(axis=1)
    for x,z,w,d,h in city['volumes']:
        if x==b.x and z==b.z:continue
        extent=np.minimum(hi,[x+w/2,h,-z+d/2])-np.maximum(lo,[x-w/2,0,-z-d/2])
        assert not np.any((extent>1e-6).all(axis=1)),(b.name,x,z)
    report['buildings'][b.name]=dict(openings=len(b.openings),boxes=len(b.dimensions),
                                     triangles=len(triangles),minDepthMm=round(float(depths.min())*1000,3),
                                     returnDepthMm=[round(float(depth)*1000,3) for depth in [returns.min(),returns.max()]])
bpy.ops.wm.open_mainfile(filepath=str(here/'facades.blend'))
assert len(bpy.context.scene.objects)==4
assert all(i.packed_file for i in bpy.data.images if i.type=='IMAGE')
report.update(rootTransforms='identity',overlappingBoxes=0,neighboringBuildingOverlaps=0,
              baseCanvasOffsetMm=47)
(here/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print(report)
