"""Blender batch bake of short-range occlusion for the collar and facial planes."""
import json
from pathlib import Path
import sys

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).parent))
from sculpt import sculpt,sculpt_normals


def bake(path):
    raw = path.read_bytes()
    size = int.from_bytes(raw[12:16],'little')
    document = json.loads(raw[20:20+size])
    def data(i):
        a = document['accessors'][i]
        v = document['bufferViews'][a['bufferView']]
        dtype = {5123:'<u2',5126:'<f4'}[a['componentType']]
        start = 28+size+v.get('byteOffset',0)+a.get('byteOffset',0)
        return np.frombuffer(raw,dtype=dtype,offset=start,count=3*a['count'] if a['type']=='VEC3'
                             else a['count']).reshape(-1,3)
    vertices,faces,normals = [],[],[]
    # Don't bake the alpha cards for eyebrows, eyelashes or the outer eye shell.
    for i in (0,1,3):
        primitive = document['meshes'][0]['primitives'][i]
        p = data(primitive['attributes']['POSITION'])
        n = data(primitive['attributes']['NORMAL'])
        faces.extend((data(primitive['indices']).astype(int)+len(vertices)).tolist())
        vertices.extend(sculpt(p,i).tolist())
        normals.append(sculpt_normals(p,n,i))
    bvh = BVHTree.FromPolygons(vertices,faces,all_triangles=True)
    # Deterministic cosine-weighted hemisphere with a short falloff in metres.
    step = np.arange(64)+.5
    angle = step*np.pi*(3-np.sqrt(5))
    r = np.sqrt(step/len(step))
    rays = np.stack([r*np.cos(angle),r*np.sin(angle),np.sqrt(1-r*r)],axis=1)
    values = {}
    offset = 0
    for key,section,limit in zip(['skin','cloth'],normals,[.048,.072]):
        shade = np.zeros(len(section))
        for j,n in enumerate(section):
            vertex = Vector(vertices[offset+j])
            if vertex.y < (1.45 if key=='skin' else .88):
                continue
            axis = Vector(n)
            tangent = axis.orthogonal().normalized()
            bitangent = axis.cross(tangent)
            start = vertex+axis*.00028
            samples = 0.
            for direction in rays@np.array([tangent,bitangent,axis]):
                _,_,index,distance = bvh.ray_cast(start,Vector(direction),limit)
                if index is not None:
                    samples += (1-distance/limit)**1.3
            shade[j] = samples/len(rays)
        values[key] = shade
        offset += len(section)
    return values


if __name__=='__main__':
    base,target = map(Path,sys.argv[sys.argv.index('--')+1:])
    np.savez(target,**bake(base))
