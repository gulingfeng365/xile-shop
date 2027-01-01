"""Check the emitted GLB contract against the source GLB before replacement."""
from pathlib import Path
import json
import struct
import sys

import numpy as np


def read(path):
    content = Path(path).read_bytes()
    magic, version, length, n, tag = struct.unpack_from('<4sIII4s', content)
    assert (magic, version, length, tag) == (b'glTF', 2, len(content), b'JSON')
    doc = json.loads(content[20:20+n])
    body = content[28+n:]
    assert doc['buffers'] == [{'byteLength': len(body)}]
    assert len(doc['images']) == 2
    for img in doc['images']:
        assert 'uri' not in img and img['mimeType'] == 'image/png'
        k = doc['bufferViews'][img['bufferView']]['byteOffset']
        assert body[k:k+8] == b'\x89PNG\r\n\x1a\n'

    def array(index):
        attr = doc['accessors'][index]
        view = doc['bufferViews'][attr['bufferView']]
        shape = {'SCALAR': 1, 'VEC3': 3, 'VEC2': 2}[attr['type']]
        dtype = {5126: '<f4', 5123: '<u2'}[attr['componentType']]
        data = np.frombuffer(body, dtype, attr['count'] * shape, view['byteOffset']).reshape(-1, shape)
        assert np.isfinite(data).all()
        return data

    vertices, triangles = [], []
    for mesh in doc['meshes']:
        primitive, = mesh['primitives']
        attr = primitive['attributes']
        v = array(attr['POSITION'])
        normal = array(attr['NORMAL'])
        assert v.shape == normal.shape and np.allclose(np.linalg.norm(normal, axis=1), 1, atol=.00001)
        if 'TEXCOORD_0' in attr:
            assert len(array(attr['TEXCOORD_0'])) == len(v)
        f = array(primitive['indices']).reshape(-1, 3)
        assert f.max() < len(v)
        vertices.append(v)
        triangles.append(len(f))

    # Axle transforms are translations. Only the two right wheels are flipped.
    points = []
    for root in doc['scenes'][doc['scene']]['nodes']:
        node = doc['nodes'][root]
        if 'mesh' in node:
            assert not any(tag in node for tag in ('translation', 'rotation', 'scale', 'matrix'))
            points.append(vertices[node['mesh']])
        else:
            assert node['name'].startswith('Axle_') and len(node['children']) == 6
            for idx in node['children']:
                wheel = doc['nodes'][idx]
                scale = [-1, 1, -1] if 'rotation' in wheel else [1, 1, 1]
                points.append(np.asarray(node['translation']) + scale * vertices[wheel['mesh']])
    cloud = np.vstack(points)
    print(path, 'bytes', len(content), 'unique triangles', sum(triangles),
          'instanced triangles', sum(triangles[:11])+4*sum(triangles[11:]),
          'extent [m]', np.ptp(cloud, axis=0))
    return doc, vertices, np.stack([cloud.min(axis=0), cloud.max(axis=0)])


base, old, old_bounds = read(sys.argv[1])
new, current, bounds = read(sys.argv[2])
for key in ('nodes', 'scenes', 'scene', 'meshes', 'textures', 'extensionsUsed'):
    assert base[key] == new[key], key
assert len(new['nodes']) == 39 and len(current) == 17
assert [a['name'] for a in base['materials']] == [a['name'] for a in new['materials']]
assert np.array_equal(old_bounds, bounds)
assert np.array_equal(old[13].reshape(-1, 64, 3), current[13].reshape(-1, 65, 3)[:, :64])
print('OK: same nodes, transforms, slots, wheel profile, 2 embedded PNGs and bounds')
