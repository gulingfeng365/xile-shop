"""Check baked world-space geometry against M45 street anchors and lamp profiles."""
import json
from pathlib import Path
import struct
import sys

import numpy as np

from layout import BENCHES, PLANTERS, TREES, landmark


def triangles(path):
    raw = path.read_bytes()
    magic, version, total, length, kind = struct.unpack_from('<4sIII4s', raw)
    assert (magic, version, total, kind) == (b'glTF', 2, len(raw), b'JSON')
    doc = json.loads(raw[20:20+length])
    binary = memoryview(raw)[28+length:]
    assert len(doc['images']) == 2 and all('bufferView' in image for image in doc['images'])
    assert len(doc['nodes']) == len(doc['materials']) == 7
    assert doc['scenes'][doc['scene']]['nodes'] == list(range(7))
    assert 'uri' not in doc['buffers'][0] and len(doc['buffers']) == 1
    assert all(set(node) == {'name', 'mesh'} for node in doc['nodes'])

    def attribute(index, dtype, width):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        return np.frombuffer(binary, dtype=dtype, offset=v['byteOffset'],
                             count=a['count']*width).reshape(-1, width)

    for mesh in doc['meshes']:
        primitive, = mesh['primitives']
        p = attribute(primitive['attributes']['POSITION'], '<f4', 3).astype(float)
        p[:, 2] *= -1  # Three Z to gameplay street Z
        faces = attribute(primitive['indices'], '<u2', 1).reshape(-1, 3)
        labels = np.array([landmark(*q) for q in p])
        assert (labels[faces] == labels[faces[:, :1]]).all()
        yield labels[faces[:, 0]], p[faces]


def distance(tris, x, z):
    """Minimum horizontal distance to each filled triangle, including vertical faces."""
    a = tris[:, :, [0, 2]] - [x, z]
    d = np.roll(a, -1, axis=1) - a
    cross = a[:, :, 0]*d[:, :, 1] - a[:, :, 1]*d[:, :, 0]
    inside = np.all(cross > 0, axis=1) | np.all(cross < 0, axis=1)
    t = np.clip(-(a*d).sum(2) / np.maximum((d*d).sum(2), 1e-15), 0., 1.)
    return np.where(inside, 0, np.linalg.norm(a+t[:, :, None]*d, axis=2).min(1))


def check(path):
    groups, faces = zip(*triangles(path))
    labels, tris = np.concatenate(groups), np.concatenate(faces)
    assert len(np.unique(labels)) == 11 and np.isfinite(tris).all()
    for i, (x, z) in enumerate(BENCHES, 1):
        p = tris[labels == f'Bench_{i:02d}'].reshape(-1, 3)
        extent = np.abs(p - [x, 0, z]).max(axis=0)
        assert extent[0] < .96 and extent[2] < .49  # walk.js bench exclusion
        assert .031 <= p[:, 1].min() <= .036
        print('Bench', i, 'half width, height, half depth', extent.round(4))
    for i, (x, z) in enumerate(PLANTERS, 1):
        p = tris[labels == f'Planter_{i:02d}'].reshape(-1, 3)
        r = np.linalg.norm(p[:, [0, 2]] - [x, z], axis=1)
        assert r.max() < .39 and .053 <= p[:, 1].min() < .059
        print('Planter', i, 'max radius', round(r.max(), 4))
    for i, (x, z, _) in enumerate(TREES, 1):
        tr = tris[labels == f'Grille_{i:02d}']
        hole = distance(tr, x, z).min()
        outside = np.linalg.norm(tr[:, :, [0, 2]] - [x, z], axis=2).max()
        assert hole >= .19 and outside < .31001
        print('Grille', i, 'inner and outer radii', round(hole, 5), round(outside, 5))
    # Conservative envelope. Use the widest possible lantern radius over
    # each triangle's vertical range. Tops of all props stay under the lens.
    h = tris[:, :, 1]
    assert h.max() < 2.405
    radius = np.array([.154, .145, .122, .114, .112, .094, .074])[
        np.searchsorted([.08, .081, .16, .26, .292, .346], h.min(axis=1))]
    gaps = {}
    for v in [-2.65, 3.02, 8.62, 13.3, 19.7, 24]:
        for x, z in [(-3.8, v), (3.81, v+1)]:
            gaps[x, z] = (distance(tris, x, z)-radius).min()
    print('Min lantern clearance (m)', round(min(gaps.values()), 5), 'at', min(gaps, key=gaps.get))
    assert min(gaps.values()) > .005
    print(len(tris), 'triangles, 7 batches, 2 embedded PNGs, 11 sites')


if __name__ == '__main__':
    check(Path(sys.argv[1]))
