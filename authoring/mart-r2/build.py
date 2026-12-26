"""Rebuild the five gondola displays in the M45 store. Preserves its scene graph."""
from pathlib import Path
from hashlib import sha256
from collections import defaultdict
import sys, io, json, math, struct
import numpy as np
from printwork import atlas
from stock import Batch
from shelving import bake

BASE='f01aafc59c04862f7b323cbb549bce019eb09ea9cd88b7b637484ff603ca7a32'
src,dest=map(Path,sys.argv[1:3])
raw=src.read_bytes()
assert sha256(raw).hexdigest()==BASE and src.resolve()!=dest.resolve()
n=struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:20+n])
views=g['bufferViews']
bins=[raw[28+n+v.get('byteOffset',0):28+n+v.get('byteOffset',0)+v['byteLength']] for v in views]
acc=g['accessors']
prims=[m['primitives'][0] for m in g['meshes']]


def read(i):
    a=acc[i]
    return np.frombuffer(bins[a['bufferView']],{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]).reshape(a['count'],-1)


def write(i,a):
    a=np.ascontiguousarray(a)
    if i is None:
        i=len(acc)
        acc.append(dict(bufferView=len(bins),componentType=5121,type='VEC4',normalized=True))
        views.append(dict(buffer=0,target=34962))
        bins.append(b'')
    item=acc[i]
    item['count']=len(a)
    if 'min' in item:
        item.update(min=a.min(0).tolist(),max=a.max(0).tolist())
    bins[item['bufferView']]=a.tobytes()
    return i


def replace(i,xyz,nrm,uv,tri,occlusion):
    p=prims[i]
    assert len(xyz)<65536 and tri.max()<len(xyz) and np.isfinite(xyz).all()
    for key,data in zip(('POSITION','NORMAL','TEXCOORD_0'),(xyz,nrm,uv)):
        write(p['attributes'][key],np.array(data,dtype='<f4'))
    write(p['indices'],np.array(tri,dtype=read(p['indices']).dtype).reshape(-1,1))
    colors=np.full((len(xyz),4),255,np.uint8)
    colors[:,:3]=(np.clip(occlusion,0,1)*255).astype(np.uint8)[:,None]
    p['attributes']['COLOR_0']=write(None,colors)


def strip(i,keep):
    p=prims[i]
    tri=read(p['indices']).reshape(-1,3)
    hits=keep[tri]
    assert (hits.all(1)==hits.any(1)).all()
    out=np.cumsum(keep)-1
    write(p['indices'],out[tri[hits.all(1)]].reshape(-1,1).astype(tri.dtype))
    for k in p['attributes'].values():
        write(k,read(k)[keep])


def positions(i):
    return read(prims[i]['attributes']['POSITION'])


# R1 uses isolated boxes with 24 split corners for milk, tea, juice and oats.
# Reuse only its centres. The 1 mm gap below the old boxes is removed.
slots=defaultdict(list)
for sku,node in enumerate([3,14,15,16]):
    for box in positions(node).reshape(-1,24,3):
        a,b=box.min(0),box.max(0)
        if a[1]<.3:continue
        x,_,z=(a+b)/2
        slots[sku].append((float(x),round(float(a[1])-.001,3),float(z)))
assert list(map(len,slots.values()))==[39,39,42,42]
strip(3,positions(3)[:,1]<.3)
enamel=positions(8)
cap_mask=np.zeros(len(enamel),bool)
for x,y,z in slots[2]:
    hit=(abs(enamel[:,0]-x)<.04)&(abs(enamel[:,2]-z)<.04)&(abs(enamel[:,1]-y-.235)<.055)
    assert hit.sum()==24
    cap_mask|=hit
strip(8,~cap_mask)
png=io.BytesIO()
atlas().save(png,'PNG',optimize=True)
bins[g['images'][5]['bufferView']]=png.getvalue()
packs=[]
fronts=[]
# Juice and oats were identical cubes in M45 and shared a single index buffer.
# Split their accessors before the two new meshes acquire different topology.
old=prims[16]['indices']
assert old==prims[15]['indices']
prims[16]['indices']=len(acc)
acc.append(dict(acc[old],bufferView=len(bins)))
vi=acc[old]['bufferView']
views.append(views[vi].copy())
bins.append(bins[vi])
for sku,make in enumerate([Batch.carton,Batch.tin,Batch.juice,Batch.pouch]):
    node=13+sku
    material=g['materials'][node]
    material['pbrMetallicRoughness']=dict(baseColorTexture=dict(index=8),metallicFactor=[0,.32,.035,0][sku],
                                         roughnessFactor=[.54,.29,.23,.57][sku])
    material.update(emissiveFactor=[.095]*3,emissiveTexture=dict(index=7))
    part=Batch(sku)
    make(part)
    xyz=np.array(part.pos)
    tri=np.array(part.faces)
    faces=xyz[tri]
    normal=np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0])
    length=np.linalg.norm(normal,axis=1,keepdims=True)
    assert length.min()>1e-11
    normal/=length
    norm=np.zeros_like(xyz)
    for j in range(3):np.add.at(norm,tri[:,j],normal)
    if sku:
        seam=defaultdict(list)
        for j,point in enumerate(xyz):
            if abs(point[0])<1e-8 and point[2]<0:
                seam[tuple(point.round(6))].append(j)
        for ids in seam.values():
            if len(ids)==2:norm[ids]=norm[ids].sum(0)
    norm/=np.linalg.norm(norm,axis=1,keepdims=True)
    assert np.isfinite(norm).all()
    batch=Batch(sku)
    vectors=[]
    for k,(x,y,z) in enumerate(slots[sku]):
        # The east and west gondolas both face +X. The entrance units face +Z.
        side=z<1.68
        orientation=math.pi/2 if side else 0.
        yaw=orientation+.055*math.sin(2.2*k+sku)
        c,s=math.cos(yaw),math.sin(yaw)
        rot=np.array([[c,0,-s],[0,1,0],[s,0,c]])
        t=np.array([x,y,z])
        # The end uprights project into the old outer slots. Re-centre the run
        # around the same shelf axis while leaving the original shelf untouched.
        if side:
            middle=-.180 if x<0 else (.929 if z>0 else -1.108)
            t[2]=middle+(z-middle)*.958
        else:
            middle=math.copysign(1.818,x)
            t[0]=middle+(x-middle)*.969
        t[0 if side else 2]+=.012+.006*math.sin(k*5.4)
        points=xyz@rot+t
        a,b=points.min(0),points.max(0)
        packs.append((a,b))
        vectors.extend(norm@rot)
        batch.faces.extend(tri+len(batch.pos))
        batch.pos.extend(points)
        batch.uv.extend(part.uv)
        batch.colors.extend(np.array(part.colors)*(.98+.02*math.cos(7.1*k)))
        wall=(2.683 if x>0 else -2.359) if side else 1.986
        x,_,z=t
        fronts.append((wall,x,y,z,sku))
        # One plastic channel card per product run. Quantities are printed without prices.
        if any(wall==w and y==y0 and sku==s0 and abs((z-z0) if side else (x-x0))<.205 for w,x0,y0,z0,s0 in fronts[:-1]):
            continue
        rows=[]
        for dy,v in [(-.030,1017),(-.004,906)]:
            row=[]
            for dx,u in [(-.052,12),(.052,500)]:
                pos=(wall+.0008,y+dy,z-dx) if side else (x+dx,y+dy,wall+.0008)
                row.append(batch.vertex(pos,(u,v)))
                vectors.append((1,0,0) if side else (0,0,1))
            rows.append(row)
        batch.patch(rows)
    replace(node,np.array(batch.pos),vectors,batch.uv,np.array(batch.faces),np.array(batch.colors))

assert len({p['indices'] for p in prims[13:17]})==4
for node in range(13,17):
    ix=read(prims[node]['indices'])
    assert np.array_equal(np.unique(ix),np.arange(len(positions(node))))

# Check each finished product in store space, independent of the shelf recipes.
gap=lambda a,b,c,d:float(np.max(np.maximum(a-d,c-b)))
def components(i):
    # Only the untapered boxes here have four split vertices per side.
    mesh=positions(i)
    tr=read(prims[i]['indices']).reshape(-1,3)
    parent={tuple(p):tuple(p) for p in mesh}
    def root(v):
        while v!=parent[v]:v=parent[v]
        return v
    for f in tr:
        a,b,c=(root(tuple(p)) for p in mesh[f])
        parent[b]=parent[c]=a
    parts=defaultdict(list)
    for v in parent:parts[root(v)].append(v)
    return [(np.min(q,0),np.max(q,0)) for q in parts.values()]

wood=components(6)
shelves=[(a,b) for a,b in wood if abs(b[1]-a[1]-.034)<1.e-5]
assert len(shelves)==18
frames=components(4)
glazing=components(11)
results=defaultdict(list)
for j,(a,b) in enumerate(packs):
    supports=[(c,d) for c,d in shelves if np.all(c[[0,2]]<=a[[0,2]]) and np.all(d[[0,2]]>=b[[0,2]]) and abs(a[1]-d[1])<.0001]
    assert len(supports)==1,(a,b,supports)
    results['contact'].append(abs(float(a[1]-supports[0][1][1])))
    for title,targets in [('stock',packs[:j]),('frames',frames),('glazing',glazing),('shelving',wood)]:
        for c,d in targets:
            if title=='shelving' and c is supports[0][0]:continue
            results[title].append(gap(a,b,c,d))
report={'items':list(map(len,slots.values())),'shelves':len(shelves),'max_support_error_mm':round(max(results['contact'])*1000,6),
        'min_clearance_mm':{k:round(min(v)*1000,4) for k,v in results.items() if k!='contact'}}
print(report)
assert min(report['min_clearance_mm'].values())>0
bake(g,bins,prims[6],wood,positions(6),read(prims[6]['attributes']['NORMAL']),packs,fronts)
out=bytearray()
for view,blob in zip(views,bins,strict=True):
    view.update(byteOffset=len(out),byteLength=len(blob))
    out.extend(blob)
    out.extend(bytes(-len(out)%4))
g['buffers'][0]['byteLength']=len(out)
meta=json.dumps(g,separators=(',',':')).encode()
meta+=b' '*(-len(meta)%4)
dest.write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(meta)+len(out)+28,len(meta),b'JSON')+meta+struct.pack('<I4s',len(out),b'BIN\0')+out)
print(dest,dest.stat().st_size,sha256(dest.read_bytes()).hexdigest())
