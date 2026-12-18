"""Write a Y-up GLB with two batches and embedded PNGs."""
import json,struct
import numpy as np
import foliage

class Mesh:
    def __init__(self,name):
        self.name=name
        self.positions=[]
        self.normal=[]
        self.uv=[]
        self.colors=[]
        self.triangles=[]
    def vertex(self,position,normal,uv,color):
        self.positions.append(position)
        self.normal.append(normal)
        self.uv.append(uv)
        self.colors.append(color)
        return len(self.positions)-1
    def quad(self,a,b,c,d):
        self.triangles.extend([(a,b,c),(a,c,d)])


def save(path,meshes,locations):
    buf=bytearray()
    g=dict(asset=dict(version='2.0',generator='Xile • Ginkgo'),scene=0,scenes=[dict(nodes=[0,1],extras=dict(replacedCrowns=locations))],
           nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[])
    def view(data,**extra):
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data),**extra))
        buf.extend(data)
        buf.extend(bytes(-len(buf)%4))
        return len(g['bufferViews'])-1
    def data(values,kind,attribute):
        index=kind=='SCALAR'
        a=np.array(values,dtype='<u2' if index else '<f4')
        assert np.isfinite(a).all()
        row=dict(bufferView=view(a.tobytes(),target=34963 if index else 34962),
                 type=kind,count=len(a),componentType=5123 if index else 5126)
        if attribute=='POSITION':row.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        g['accessors'].append(row)
        return len(g['accessors'])-1
    for i,m in enumerate(meshes):
        assert len(m.positions)<=65535
        idx=np.asarray(m.triangles).ravel()
        assert np.array_equal(np.unique(idx),np.arange(len(m.positions)))
        assert np.allclose(np.linalg.norm(m.normal,axis=1),1)
        assert np.min(m.colors)>=0 and np.max(m.colors)<=1
        att=dict(POSITION=data(m.positions,'VEC3','POSITION'),NORMAL=data(m.normal,'VEC3','NORMAL'),
                 TEXCOORD_0=data(m.uv,'VEC2','UV'),COLOR_0=data(m.colors,'VEC3','COLOR'))
        prim=dict(attributes=att,indices=data(idx,'SCALAR','INDEX'),material=i)
        g['meshes'].append(dict(name=m.name,primitives=[prim]))
        g['nodes'].append(dict(name=m.name,mesh=i))
        g['images'].append(dict(name=m.name,bufferView=view((foliage.branchlets if i else foliage.bark)()),mimeType='image/png'))
        g['textures'].append(dict(source=i))
        mat=dict(name=m.name,pbrMetallicRoughness=dict(baseColorTexture=dict(index=i),metallicFactor=0,roughnessFactor=.92))
        if i:mat.update(alphaMode='MASK',alphaCutoff=.43,doubleSided=True)
        g['materials'].append(mat)
        print(m.name,len(m.positions),'vertices',len(m.triangles),'triangles')
    g['buffers']=[dict(byteLength=len(buf))]
    meta=json.dumps(g,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(buf),len(meta),b'JSON')+
                     meta+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
