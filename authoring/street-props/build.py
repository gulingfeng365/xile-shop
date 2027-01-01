"""Silver Ginkgo street details for M45. Author directly in Three.js world metres.

Every surface is additive. Existing benches, planting blocks, trunks and lighting
stay in place. Position is (x,height,-street_z). All node transforms are identity.
"""
import argparse
from functools import lru_cache
import io
import json
from math import cos, pi, sin, tau
from pathlib import Path
import random
import struct

import numpy as np
from PIL import Image

from layout import BENCHES, PLANTERS, TREES

# One batch per finish. Values are metalness, roughness, embedded image name.
FINISHES = {
    'Ash': (0, .46, 'grain'),
    'Enamel': (.38, .38, None),
    'Brass': (.74, .32, None),
    'Ceramic': (.02, .66, 'clay'),
    'Leaves': (0, .71, None),
    'Blossom': (0, .56, None),
    'Iron': (.49, .62, None),
}
PINE = '274e48'
INK = '162e2e'
BRASS = 'd5a258'
PALE = 'f2ce81'
ORIGIN = np.zeros(3)
BUCKETS = {}
RNG = random.Random(92327)


@lru_cache(maxsize=None)
def rgb(value):
    source = np.array(list(bytes.fromhex(value))) / 255.
    return np.where(source > .04045, ((source+.055)/1.055)**2.4, source/12.92)


def unit(a):
    return a / np.maximum(1e-10, np.linalg.norm(a, axis=-1, keepdims=True))


class Batch:
    def __init__(self):
        self.count = 0
        self.parts = []
        self.tris = []

    def put(self, points, normal, color, uv, faces):
        self.parts.append(np.column_stack((points+ORIGIN, normal, color, uv)))
        self.tris.append(faces + self.count)
        self.count += len(points)


def surface(mat, color, rows, uv=None, light=1., *, outward=None, wrap=False):
    points = np.array(rows, float)
    h, w, _ = points.shape
    # Average around curved profiles. Straight edges use separate surfaces.
    du = np.gradient(points, axis=1)
    if wrap:
        du[:, 0] = du[:, -1] = (points[:, 1] - points[:, -2]) * .5
    n = unit(np.cross(du, np.gradient(points, axis=0)))
    a = np.arange(h*w).reshape(h, w)[:-1, :-1].ravel()
    f = np.vstack((np.c_[a, a+1, a+w+1], np.c_[a, a+w+1, a+w]))
    if outward is not None and n.sum((0, 1)) @ outward < 0:
        f, n = f[:, ::-1], -n
    p = points.reshape(-1, 3)
    if uv is None:
        uv = np.c_[p[:, 0]+.4*p[:, 2], p[:, 1]-.2*p[:, 2]]
    c = np.broadcast_to(rgb(color), p.shape) * np.asarray(light).reshape(-1, 1)
    BUCKETS[mat].put(p, n.reshape(-1, 3), c, np.array(uv).reshape(-1, 2), f)


def plate(mat, color, coords, normal, light=1, offset=0):
    p = np.asarray(coords)
    n = unit(np.asarray(normal))
    if np.cross(p[1]-p[0], p[2]-p[0]) @ n < 0:
        p = p[::-1]
    f = np.array([(0, i, i+1) for i in range(1, len(p)-1)])
    uv = np.c_[.73*p[:, 0] + .23*p[:, 2], 1.45*(p[:, 2]+p[:, 1])+offset]
    c = np.broadcast_to(rgb(color)*light, p.shape)
    BUCKETS[mat].put(p, np.broadcast_to(n, p.shape), c, uv, f)


def box(mat, color, center, dims, bevel=0, light=1):
    """Chamfer all 12 edges of a cast fitting or a planed wood slat."""
    p = np.asarray(center)
    ext = np.asarray(dims)*.5
    small = ext-bevel
    assert small.min() > 0
    axes = np.eye(3)
    offset = RNG.random() if mat == 'Ash' else 0
    for k in range(3):
        a, b, c = axes[k], axes[(k+1)%3], axes[(k+2)%3]
        for s in (-1, 1):
            q = p + ext*a*s
            plate(mat, color, [q+(b*i+c*j)*small for i, j in
                               [(-1, -1), (1, -1), (1, 1), (-1, 1)]],
                  s*a, light, offset)
            if bevel:
                for t in (-1, 1):
                    r = p+(s*a+t*b)*small
                    plate(mat, color, [r+sign*c*small+edge*bevel
                                       for sign, edge in [(-1, s*a), (1, s*a), (1, t*b), (-1, t*b)]],
                          s*a+t*b, light, offset)
    if bevel:
        for signs in np.array(list(np.ndindex(2, 2, 2)))*2-1:
            plate(mat, color, p+signs*small+axes*signs*bevel, signs, light, offset)


def turned(mat, color, x, z, profile, sides=24, light=1, power=1.):
    """A turned profile, optionally flattened into a rounded square."""
    a = np.linspace(0, -tau, sides+1)
    def shape(t):
        return np.sign(t)*np.abs(t)**power
    u, v = shape(np.cos(a)), shape(np.sin(a))
    rows = [np.c_[x+u*r, np.full_like(a, y), z+v*r] for y, r in profile]
    uv = [np.c_[a/tau, np.full_like(a, y*1.9)] for y, _ in profile]
    surface(mat, color, rows, uv, light, wrap=True)


def pipe(mat, color, points, radii, sides=10, light=1):
    p = np.array(points, float)
    tangent = unit(np.gradient(p, axis=0))
    normal = np.eye(3)[np.argmin(abs(tangent[0]))]
    rings = []
    angle = np.linspace(0, tau, sides+1)[:, None]
    for center, axis, radius in zip(p, tangent, np.broadcast_to(radii, (len(p),))):
        normal = unit(normal - axis*(normal@axis))
        other = np.cross(axis, normal)
        rings.append(center + radius*(normal*np.cos(angle)+other*np.sin(angle)))
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1)
    uv = np.stack(np.meshgrid(np.linspace(0, 1, sides+1), np.r_[0, seg.cumsum()]*.88), axis=2)
    surface(mat, color, rings, uv, light, wrap=True)


def rivet(x, y, z, radius, side=1, axis=2):
    base = np.array([x, y, z])
    d = np.eye(3)[axis]*side
    pipe('Brass', BRASS, [base, base+.002*d, base+.004*d], [radius, .92*radius, .28*radius], 8)
    a, b = np.eye(3)[(axis+1)%3], np.eye(3)[(axis+2)%3]
    angle = np.arange(8)*tau/8
    plate('Brass', PALE, [base+.004*d+radius*.28*(cos(t)*a+sin(t)*b) for t in angle], d)


def fan(x, y, z, size, side):
    """Small cast ginkgo leaf fitted into a dark brass-edged inset."""
    for direction in (-1, 1):
        mid = np.array([x, y, z])
        for j in range(6):
            coords = [mid]
            for i in (j, j+1):
                t = (i/6)*1.23
                r = size*(.92+.08*sin(i*1.89)-(.20 if i == 0 else 0))
                coords.append(mid + [direction*r*sin(t), r*cos(t), 0])
            plate('Brass', PALE if j % 2 else BRASS, coords, (0, 0, side))
    box('Brass', BRASS, (x, y-size*.14, z), (.003, size*.33, .001))


def bench(x, street_z):
    ORIGIN[:] = (x, 0, -street_z)
    # The original seat is 1.28 x .37 m, with a rail down its centre.
    # Keep both faces usable and cover the narrow old seat and leg boxes.
    box('Enamel', INK, (0, .426, 0), (1.314, .143, .391), .006)
    box('Enamel', INK, (0, .637, 0), (1.307, .304, .079), .006)
    box('Ash', 'dea26c', (0, .805, 0), (1.343, .049, .126), .011)
    for side in (-1, 1):
        for y, color in ((.57, 'b87343'), (.652, 'ca8857'), (.734, 'd69559')):
            box('Ash', color, (0, y, side*.051), (1.309, .077, .029), .005)
            for u in (-.538, .538):
                rivet(u, y, side*.0655, .007, side)
        for z, color in ((.102, 'd08d50'), (.203, 'd89a60')):
            box('Ash', color, (0, .507, side*z), (1.336, .049, .095), .007)
            for u in (-.472, .472):
                rivet(u, .5315, side*z, .005, axis=1)
        box('Ash', 'ab633c', (0, .432, side*.205), (1.318, .096, .034), .006)
        box('Enamel', PINE, (0, .373, side*.201), (1.295, .029, .041), .005)
        box('Brass', BRASS, (0, .369, side*.223), (1.252, .004, .003))
        for u in (-.54, .54):
            rivet(u, .43, side*.222, .009, side)
        box('Enamel', PINE, (0, .733, side*.070), (.144, .069, .014), .005)
        fan(0, .718, side*.078, .041, side)
        for u in (-.056, .056):
            rivet(u, .734, side*.077, .004, side)

    for sign in (-1, 1):
        x = sign*.46
        box('Enamel', PINE, (x, .208, 0), (.114, .324, .242), .011)
        box('Enamel', INK, (x, .055, 0), (.177, .046, .346), .009)
        box('Enamel', PINE, (x, .089, 0), (.138, .037, .278), .006)
        box('Brass', BRASS, (x, .108, 0), (.121, .009, .254), .002)
        box('Enamel', PINE, (x, .339, 0), (.158, .056, .449), .008)
        for side in (-1, 1):
            rivet(x, .078, side*.151, .010, axis=1)
            box('Enamel', INK, (x, .210, side*.124), (.059, .154, .008), .003)
            pipe('Enamel', PINE, [(x, y, side*z) for y, z in
                                 [(.241, .106), (.283, .135), (.313, .164), (.33, .211)]], .018)
        # Enamel end caps cover the old dark end faces.
        box('Enamel', PINE, (sign*.658, .419, 0), (.017, .123, .385), .006)
        box('Brass', BRASS, (sign*.667, .372, 0), (.003, .004, .337))
        for side in (-1, 1):
            rivet(sign*.6665, .417, side*.141, .010, sign, axis=0)
        # Upright frame and twin curved armrests.
        x = sign*.618
        box('Enamel', PINE, (x, .635, 0), (.055, .318, .147), .008)
        for side in (-1, 1):
            rivet(x, .741, side*.0735, .008, side)
            rivet(x, .571, side*.0735, .008, side)
            points = [(x, y, z*side) for y, z in [
                (.52, .207), (.595, .207), (.622, .203), (.645, .19),
                (.660, .171), (.669, .142), (.672, .104), (.674, .058)]]
            pipe('Enamel', PINE, points, [.018, .018, .018, .019, .019, .020, .021, .021], 12)
            turned('Brass', BRASS, x, side*.207, [(.528, .027), (.536, .027), (.549, .019)], 12)


def grille(x, street_z, height):
    """Flush cast tree guard around the *existing* trunk. No new trunk geometry."""
    ORIGIN[:] = (x, 0, -street_z)
    # The kerb changes elevation by 28 mm along the outer strip. Extend the
    # outside wall below the lower ground plane. No raised edge on the road.
    turned('Iron', '253939', 0, 0, [(.002, .309), (.046, .309), (.053, .303),
                                      (.053, .192), (.050, .191), (.002, .191)], 48)
    turned('Iron', '526866', 0, 0, [(.047, .310), (.059, .309), (.064, .301),
                                      (.064, .280), (.058, .277), (.052, .277)], 48)
    turned('Iron', '465753', 0, 0, [(.051, .206), (.061, .205),
                                      (.065, .202), (.065, .192), (.059, .191)], 48)
    turned('Brass', 'a5844d', 0, 0, [(.0645, .297), (.065, .294)], 48)
    for j in range(32):
        a = tau*j/32
        u = np.linspace(a-.053, a+.053, 3)
        rows = [np.c_[r*np.cos(u+shift), np.full(3, y), r*np.sin(u+shift)]
                for r, y, shift in [(.203, .058, 0), (.219, .063, .021),
                                    (.252, .063, .032), (.279, .06, .038)]]
        surface('Iron', '5c6764', rows, outward=(0, 1, 0))
        for edge in (0, -1):
            surface('Iron', '35403e', [[row[edge], row[edge]*[1, 0, 1]+[0, .052, 0]] for row in rows])
        if j % 4 == 0:
            rivet(.287*cos(a), .064, .287*sin(a), .006, axis=1)


def leaf(base, theta, length, rise, width, shade, arch=.033):
    direct = np.array([cos(theta), 0., sin(theta)])
    across = np.array([-sin(theta), 0., cos(theta)])
    rows = []
    for t in (0, .29, .61, .91, 1):
        mid = base+direct*t*length+[0, t*rise+arch*sin(t*pi), 0]
        spread = width*(.07+.93*sin(t*pi)**.86)
        rows.append([mid + across*sign*spread - [0, abs(sign)*spread*.38, 0]
                     for sign in (-1, 0, 1)])
    tone = np.array([[.52, .78, .54], [.77, 1.06, .73], [.93, 1.3, .81],
                     [.86, 1.14, .90], [.93, 1., .85]])
    surface('Leaves', shade, rows, light=tone, outward=(0, 1, 0))


def bloom(mid, direction, radius, petals, tint):
    """Slightly cupped blossoms with six to eight folded, overlapping petals."""
    up = unit(np.array([.74*cos(direction), 1., .74*sin(direction)]))
    x = unit(np.cross(up, [0., 0., 1.]))
    z = np.cross(up, x)
    for i in range(petals):
        a = tau*i/petals
        along = x*cos(a)+z*sin(a)
        across = z*cos(a)-x*sin(a)
        rows = []
        for r, w, h in [(.12, .07, 0), (.63, .305, .03), (.94, .224, .19), (1., .07, .23)]:
            rows.append([mid+radius*(r*along+w*t*across+(h+.23*abs(t)*w)*up)
                         for t in (-1, 0, 1)])
        surface('Blossom', tint, rows, light=np.repeat([.6, .86, 1, .91], 3), outward=up)
    pipe('Blossom', 'd58d20', [mid, mid+up*.005, mid+up*.009],
         [radius*.31, radius*.27, radius*.03], 8)


def planter(x, street_z):
    ORIGIN[:] = (x, 0, -street_z)
    # The original filled .34 m square must stay covered. Power < 1 rounds the
    # corners while leaving room for the cuboid. No part rests on the shade map.
    turned('Enamel', INK, 0, 0, [(.054, .188), (.073, .197), (.11, .197), (.122, .189)],
           32, power=.20)
    turned('Ceramic', 'c5774f', 0, 0, [(.10, .191), (.118, .193), (.14, .197),
        (.421, .215), (.475, .216), (.511, .221), (.548, .223), (.563, .216),
        (.563, .190), (.544, .187)], 48, power=.21)
    turned('Enamel', PINE, 0, 0, [(.435, .216), (.445, .221), (.482, .222),
        (.490, .219)], 32, power=.20)
    for y, r in [(.122, .198), (.439, .220), (.486, .221)]:
        turned('Brass', BRASS, 0, 0, [(y-.004, r), (y, r+.002), (y+.004, r)], 32, power=.20)
    # Tile relief with shaded grooves. Echo the enamel and leaf on the bench.
    for side in (-1, 1):
        for axis in (0, 2):
            for i in range(-4, 5):
                p = np.array([.037*i, .14, side*.186])
                q = np.array([.038*i, .436, side*.20])
                if axis == 0:
                    p, q = p[::-1], q[::-1]
                u = np.eye(3)[axis]*side
                pipe('Ceramic', 'dd875d', [p, p+u*.011+[0, .009, 0],
                       q+u*.013-[0, .009, 0], q], [.004, .005, .008, .005], 6)
        box('Enamel', PINE, (0, .461, side*.224), (.109, .082, .017), .007)
        fan(0, .443, side*.234, .047, side)
        for i in (-1, 1):
            rivet(.042*i, .461, side*.2325, .004, side)
    box('Ceramic', '664634', (0, .549, 0), (.38, .022, .38), .009)
    # A few small stones and flecks visible between the stems.
    for i in range(17):
        a = i*2.4
        r = .155+.016*sin(i*1.25)
        d = .011+.005*cos(i)
        turned('Ceramic', ('c39571', '9e7954', 'd2b189')[i%3], r*cos(a), r*sin(a),
               [(.558, d), (.56+.29*d, d*.88), (.56+.46*d, d*.12)], 6)
    # The first 10 cm join the old floating crown to the soil.
    pipe('Leaves', '46543a', [(0, .555, 0), (.008, .64, -.006), (.02, .742, .025)],
         [.023, .018, .009], 10)
    for i in range(25):
        a = tau*(i+.13*RNG.random())/25
        r = RNG.uniform(.074, .138)
        origin = np.array([cos(a)*r, .558, sin(a)*r])
        tint = RNG.choice(['658641', '3b6e47', '889748', '60964e', '507841'])
        # Lift each low leaf before its tip passes over the 56.3 cm lip.
        tip = .062 if i % 3 else .029
        leaf(origin, a, RNG.uniform(.113, .155), tip, .037, tint, .072)
        leaf(origin, a+.48, .118, .090, .026, '638247', .046)
    for i in range(16):
        a = (i+RNG.random()*.42)*tau/16
        r = RNG.uniform(.167, .227)
        h = RNG.uniform(.71, .89) + (.103 if i % 4 == 0 else 0)
        end = np.array([cos(a)*r, h, sin(a)*r])
        base = end*[.6, 0, .6]+[0, .556, 0]
        knee = (end+base)*.5+[.01, .031, -.008]
        pipe('Leaves', '5a7936', [base, knee, end], [.0048, .0039, .0028], 5)
        leaf(knee, a-.61, .089, .052, .022, '779643')
        leaf(knee, a+.71, .068, .019, .022, '507844')
        bloom(end, a, RNG.uniform(.031, .048), RNG.randint(6, 8),
              RNG.choice(['ffce57', 'ffab29', 'fff0c0', 'ffe185', 'fff3d2']))


def texture(name):
    gen = np.random.default_rng(4463)
    y, x = np.mgrid[:256, :512]
    u, v = x/512, y/256
    if name == 'grain':
        # Low-frequency wandering rings and fine alternating early/late wood.
        ring = v*51 + .55*np.sin(tau*(u+.23*np.sin(v*8*pi))) + .26*np.sin(tau*(u*3+v*4))
        fine = v*105 + .52*np.sin(tau*(u*2+v*3))
        grey = (205 + 19*np.sin(tau*ring) + 10*np.sin(tau*fine)
                + 7*np.cos(tau*(v*9+u)) + gen.normal(0, 5, (256, 512)))
    else:
        grey = 215 + 4*np.cos(tau*(v*35+u)) + gen.normal(0, 9, (256, 512))
        grey[gen.random(grey.shape) < .035] -= 29
    out = io.BytesIO()
    Image.fromarray(grey.clip(0, 255).astype('uint8')).save(out, format='PNG', optimize=True)
    return out.getvalue()


def export(path):
    binary = bytearray()
    nodes, meshes, mats, accessors, views, images, textures = [], [], [], [], [], [], []

    def view(blob, target=None):
        item = dict(buffer=0, byteOffset=len(binary), byteLength=len(blob))
        if target:
            item['target'] = target
        binary.extend(blob)
        binary.extend(bytes(-len(binary) % 4))
        views.append(item)
        return len(views)-1

    def attr(array, kind):
        count = len(array)
        if kind == 'faces':
            assert array.max() < 65535
            array = array.astype('<u2')
            a = dict(type='SCALAR', componentType=5123, count=count)
        elif kind == 'COLOR_0':
            array = np.clip(np.rint(array*65535), 0, 65535).astype('<u2')
            array = np.c_[array, np.full(count, 65535, dtype='<u2')]
            a = dict(type='VEC4', componentType=5123, normalized=True, count=count)
        else:
            array = array.astype('<f4')
            a = dict(type='VEC'+str(array.shape[1]), componentType=5126, count=count)
            if kind == 'POSITION':
                a.update(min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist())
            if kind == 'NORMAL':
                assert np.allclose(np.linalg.norm(array, axis=1), 1, atol=1.e-5)
        assert np.isfinite(array).all()
        a['bufferView'] = view(array.tobytes(), 34963 if kind == 'faces' else 34962)
        accessors.append(a)
        return len(accessors)-1

    for name, batch in BUCKETS.items():
        points = np.vstack(batch.parts)
        f = np.vstack(batch.tris).ravel()
        metallic, rough, image = FINISHES[name]
        material = dict(metallicFactor=metallic, roughnessFactor=rough)
        a = {k: attr(points[:, sl], k) for k, sl in [
            ('POSITION', slice(0, 3)), ('NORMAL', slice(3, 6)), ('COLOR_0', slice(6, 9))]}
        if image:
            a['TEXCOORD_0'] = attr(points[:, 9:11], 'TEXCOORD_0')
            material['baseColorTexture'] = dict(index=len(textures))
            textures.append(dict(source=len(images)))
            images.append(dict(name=image, mimeType='image/png', bufferView=view(texture(image))))
        primitive = dict(attributes=a, indices=attr(f, 'faces'), material=len(mats))
        mats.append(dict(name=name, doubleSided=True, pbrMetallicRoughness=material))
        label = 'Yinxing_'+name
        nodes.append(dict(name=label, mesh=len(meshes)))
        meshes.append(dict(name=label, primitives=[primitive]))
        print(name, len(points), 'vertices', len(f)//3, 'triangles')
    doc = dict(asset=dict(version='2.0', generator='Yinxing street furniture'),
               scene=0, scenes=[dict(name='YinxingProps', nodes=list(range(len(nodes))))],
               nodes=nodes, meshes=meshes, materials=mats, textures=textures, images=images,
               accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(binary))])
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' '*(-len(meta) % 4)
    header = struct.pack('<4sIII4s', b'glTF', 2, len(meta)+len(binary)+28, len(meta), b'JSON')
    path.write_bytes(header + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary)
    print(path, path.stat().st_size, 'bytes')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    BUCKETS.update({m: Batch() for m in FINISHES})
    for point in BENCHES:
        bench(*point)
    for point in PLANTERS:
        planter(*point)
    for tree in TREES:
        grille(*tree)
    export(args.output)


if __name__ == '__main__':
    main()
