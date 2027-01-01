"""Check triangle clearance against player-visible obstacles in world space."""
import numpy as np
import json
from pathlib import Path

here=Path(__file__).resolve().parent
lamps=json.loads((here/'lamps.json').read_text())


def overlaps(triangles,centre,half):
    lo,hi=centre-half,centre+half
    candidates=((triangles.max(1)>=lo)&(triangles.min(1)<=hi)).all(1)
    tri=triangles[candidates]-centre
    if not len(tri):return 0
    # Separating axis theorem for triangle vs axis-aligned box.
    edges=np.roll(tri,-1,axis=1)-tri
    normals=np.cross(edges[:,0],edges[:,1])[:,None,:]
    axes=np.concatenate([normals]+[np.cross(edges,d) for d in np.eye(3)],axis=1)
    dots=tri@axes.swapaxes(1,2)
    extent=abs(axes)@half
    return int(((dots.min(1)<=extent)&(dots.max(1)>=-extent)).all(1).sum())


def check(mesh,buildings):
    pts=np.array(mesh.positions,dtype='<f4')
    tri=pts[np.array(mesh.triangles)].astype(float)
    area=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)*.5
    assert area.min()>1.e-9
    conflicts=[]
    def test(label,x,y,z,w,h,d):
        n=overlaps(tri,np.array([x,y,-z]),np.array([w,h,d])*.5)
        if n:conflicts.append((label,x,z,n))
    for x,z,w,d,h in buildings:test('building',x,h/2,z,w,h,d)
    for x,z in lamps:test('lamp',x,1.54,z,.46,3.08,.46)
    for x in (-2.13,2.13):test('direction',x,3.52,10.32,2.54,.69,.20)
    assert not conflicts,(mesh.name,conflicts)
