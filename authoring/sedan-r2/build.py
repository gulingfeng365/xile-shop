"""Rebuild the Silver Ginkgo saloon from the named PR base GLB, in glTF metres.

Use the original mesh slots, wheel instances and material slots. Meshes 0–10 are
the shell. Meshes 11–16 are a single wheel, instanced at each of the four hubs.
"""
import argparse
import hashlib
from io import BytesIO
import json
from math import cos, sin, tau
from pathlib import Path
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = '39c08b0d318b72e67e858a2c2e753718fb8e1f790bfc8bb7a8724492b494c433'


def normals(v, f):
    a, b, c = v[f].transpose(1, 0, 2)
    n = np.cross(b - a, c - a)
    out = np.zeros_like(v)
    for column in f.T:
        np.add.at(out, column, n)
    return out / np.maximum(1e-12, np.linalg.norm(out, axis=1, keepdims=True))


class Model:
    def __init__(self, source):
        raw = source.read_bytes()
        if hashlib.sha256(raw).hexdigest() != BASE:
            raise ValueError('Requires the original xile-sedan.glb from c10e0da')
        n = struct.unpack_from('<I', raw, 12)[0]
        self.doc = json.loads(raw[20:20+n])
        data = raw[28+n:]
        self.buffers = [data[v['byteOffset']:v['byteOffset']+v['byteLength']]
                        for v in self.doc['bufferViews']]
        self.meshes = []
        self.extra = [[] for _ in self.doc['meshes']]
        for mesh in self.doc['meshes']:
            p, = mesh['primitives']
            self.meshes.append({name: self.read(index)
                                for name, index in dict(p['attributes'], faces=p['indices']).items()})

    def read(self, i):
        a = self.doc['accessors'][i]
        return np.frombuffer(self.buffers[a['bufferView']],
                             '<H' if a['componentType'] == 5123 else '<f').reshape(
                                 -1, 2 if a['type'] == 'VEC2' else 3).copy()

    def texture(self, i, im):
        out = BytesIO()
        im.save(out, format='PNG', optimize=True)
        self.buffers[self.doc['images'][i]['bufferView']] = out.getvalue()

    def surface(self, slot, rows, wrap=False, outward=(1, 0, 0)):
        grid = np.asarray(rows, dtype=np.float64)
        height, width, _ = grid.shape
        ids = np.arange(height * width).reshape(height, width)
        if wrap:
            ids = np.column_stack((ids, ids[:, 0]))
        a, b = ids[:-1, :-1].ravel(), ids[:-1, 1:].ravel()
        f = np.concatenate([np.stack([a, b, b+width], 1), np.stack([a, b+width, a+width], 1)])
        v = grid.reshape(-1, 3)
        n = normals(v, f)
        if (n @ outward).sum() < 0:
            f, n = f[:, ::-1], -n
        self.extra[slot].append((v, n, f))

    def save(self, dest):
        for i, mesh in enumerate(self.meshes):
            if self.extra[i]:
                old = [(mesh['POSITION'], mesh['NORMAL'], mesh['faces'])]
                v, n, f = zip(*(old + self.extra[i]))
                mesh['POSITION'], mesh['NORMAL'] = np.vstack(v), np.vstack(n)
                offsets = np.cumsum([0] + list(map(len, v[:-1])))
                mesh['faces'] = np.vstack([group + off for group, off in zip(f, offsets)])
            p = self.doc['meshes'][i]['primitives'][0]
            for key, idx in dict(p['attributes'], faces=p['indices']).items():
                a = self.doc['accessors'][idx]
                array = mesh[key]
                if key == 'faces':
                    assert 0 <= array.min() and array.max() < len(mesh['POSITION']) < 65535
                    array = array.ravel().astype('<u2')
                else:
                    array = array.astype('<f4')
                    assert len(array) == len(mesh['POSITION']) and np.isfinite(array).all()
                    if key == 'NORMAL':
                        assert np.allclose(np.linalg.norm(array, axis=1), 1, atol=1.e-5)
                if 'min' in a:
                    a['min'] = np.min(array, axis=0).tolist()
                    a['max'] = np.max(array, axis=0).tolist()
                a['count'] = len(array)
                self.buffers[a['bufferView']] = array.tobytes()
        data = bytearray()
        for view, blob in zip(self.doc['bufferViews'], self.buffers):
            view.update(byteOffset=len(data), byteLength=len(blob))
            data += blob
            data += bytes(-len(data) % 4)
        self.doc['buffers'][0]['byteLength'] = len(data)
        meta = json.dumps(self.doc, separators=(',', ':')).encode()
        meta += b' ' * (-len(meta) % 4)
        dest.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(data),
                                     len(meta), b'JSON') + meta
                         + struct.pack('<I4s', len(data), b'BIN\0') + data)


def glass(car):
    """Three UV islands. Bake restrained cabin silhouettes into the sealed shell."""
    m = car.meshes[4]
    # Factory tessellation: three 25x10 windows on each side, two 37x21 screens.
    uv = m['TEXCOORD_0']
    xyz = m['POSITION']
    uv[:1500, 0] = (xyz[:1500, 0] + 1.5) / 2.5
    uv[:1500, 1] = (1.40 - xyz[:1500, 1]) / .55 / 3
    for k, start in enumerate((1500, 2277)):
        u, v = np.meshgrid(np.linspace(.018, .982, 37), np.linspace(.03, .97, 21))
        uv[start:start+777] = np.stack((u, (v + 1 + k) / 3), 2).reshape(-1, 2)

    atlas = Image.new('RGB', (1024, 768))
    for pane in range(3):
        y, x = np.mgrid[:256, :1024] / np.array([255, 1023])[:, None, None]
        # Cool sky at the crown, warmer street bounce near the belt line.
        value = (102 + 44 * (1 - y) + 56 * np.exp(-((y - .28 - .09*x) / .21) ** 2)
                 + 10 * np.exp(-((y - .64 + .14*x) / .026) ** 2))
        if pane == 0:
            value += 15 * np.exp(-((x + y*.08 - .52) / .24) ** 2)
        else:
            value += 16 * np.cos(3.2 * (x - .5))
            value -= 58 * np.exp(-((y - .04) / .11) ** 2)
            value -= 45 * np.clip((y - .82) * 9, 0, 1)
        silhouette = Image.new('L', (1024, 256))
        d = ImageDraw.Draw(silhouette)
        if pane == 0:
            for cx, top in ((209, 89), (589, 64)):
                d.polygon([(cx-20, 210), (cx-11, top+57), (cx+30, top+57), (cx+60, 210)], 178)
                d.rounded_rectangle((cx-25, top, cx+20, top+53), 11, 175)
                d.line((cx+1, top+48, cx+3, top+69), 140, 6)
            d.line((805, 190, 836, 143, 826, 139), 140, 7)
        else:
            for cx in (274, 750):
                d.rounded_rectangle((cx-135, 148, cx+135, 270), 49, 206)
                d.rounded_rectangle((cx-77, 82, cx+77, 143), 19, 198)
                for delta in (-35, 35):
                    d.line((cx+delta, 140, cx+delta, 154), 190, 6)
            if pane == 1:
                d.arc((168, 139, 409, 267), 185, 348, 240, width=14)
                d.rounded_rectangle((428, 49, 596, 73), 8, 250)
                d.line((512, 12, 512, 54), 230, 15)
        value *= 1 - .29 * np.asarray(silhouette.filter(ImageFilter.GaussianBlur(4.4))) / 255
        if pane:
            edge = np.minimum.reduce((x-.018, .982-x, (y-.03)/2, (.97-y)/2))
            value *= 1 - .53 * np.clip((.014-edge)*180, 0, 1)
        value += 13 * np.exp(-((y - .33 - .09*x) / .015) ** 2)
        rgb = np.stack((value*.83 + 9*y, value*.95 + 3, value*1.03), axis=2)
        image = Image.fromarray(np.clip(rgb, 0, 255).astype('uint8'))
        if pane:
            d = ImageDraw.Draw(image, 'RGBA')
            for j in range(3):
                for xx in range(36 + j % 2 * 3, 989, 6):
                    d.ellipse((xx, 16 + 3*j, xx+2, 18 + 3*j), fill=(6, 9, 16, 188 - j*40))
            if pane == 2:
                for yy in range(49, 237, 17):
                    d.line((40, yy, 984, yy), (91, 61, 43, 94))
        atlas.paste(image, (0, 256*pane))
    car.texture(0, atlas)
    car.doc['materials'][4]['pbrMetallicRoughness'].update(
        baseColorFactor=[.139, .227, .302, 1], metallicFactor=.24, roughnessFactor=.14)


# Own line lettering on the rotating sidewall, no font or brand assets.
GLYPHS = {
    'X': ['008C', '800C'], 'L': ['000C8C'], 'T': ['0080', '404C'],
    'O': ['2060818B6C2C0B0120'], 'U': ['000A2C6C8A80'],
    'R': ['0C00206082644606', '468C'], 'I': ['0080', '404C', '0C8C'],
    'N': ['0C008C80'], 'G': ['826020010B2C6C8B8747'],
    '2': ['0220608284570B0C8C'], '5': ['80000666888A6C2C0A'],
    '0': ['2060818B6C2C0B0120', '0B81'], '/': ['800C'],
    '1': ['02404C', '0C8C'], '8': ['206081856626050120', '26070B2C6C8B876626'],
}


def rubber(car):
    mesh = car.meshes[13]
    # Remap by distance along the tyre section. Split the UV wrap explicitly to
    # avoid smearing the entire texture across the final angular subdivision.
    heights = [9, 25, 69, 107, 133, 167, 189, 199, 208, 235, 242, 249, 276, 285,
               295, 317, 352, 385, 468, 472, 477, 86, 84, 82, 80, 82, 84, 86]
    for key in ('POSITION', 'NORMAL'):
        rings = mesh[key].reshape(28, 64, 3)
        mesh[key] = np.concatenate((rings, rings[:, :1]), axis=1).reshape(-1, 3)
    faces = mesh['faces'].astype(int)
    wrapped = (faces % 64).max(axis=1) == 63
    mesh['faces'] = faces + faces//64 + 64 * ((faces % 64 == 0) & wrapped[:, None])
    mesh['TEXCOORD_0'] = np.stack(
        np.meshgrid(np.linspace(0, 1, 65), np.asarray(heights)/512), axis=-1).reshape(-1, 2)

    im = Image.new('L', (2048, 512), 169)
    d = ImageDraw.Draw(im)
    for y0, y1, color in [(23, 26, 86), (27, 29, 196), (76, 78, 120), (79, 81, 198),
                          (87, 89, 94), (94, 95, 191), (99, 101, 145), (104, 106, 110),
                          (131, 350, 194), (190, 208, 97), (236, 248, 86), (276, 295, 90)]:
        d.rectangle((0, y0, 2047, y1), color)
    for start in range(-32, 2080, 32):
        d.line((start, 104, start-5, 118, start-15, 121, start-18, 154, start-26, 190), 90, 5)
        d.line((start+8, 108, start+2, 118, start-4, 145, start-11, 148, start-16, 174), 117, 2)
        d.line((start, 97, start+19, 97), 209, 2)
        d.line((start, 380, start-10, 353, start-17, 349, start-25, 296), 83, 6)
        for y, step in [(208, 25), (276, -27)]:
            d.line((start, y, start+10, y+step*.28, start+14, y+step*.9), 100, 4)
            d.line((start+15, y, start+25, y+step*.28, start+29, y+step*.82), 136, 2)
    for x in range(0, 2048, 256):
        d.polygon([(x+2, 88), (x+10, 102), (x+18, 88)], fill=221)
    for label, center, direction, scale in [('XL TOURING', 512, 1, 2.25), ('225/50 R18', 1536, -1, 1.84)]:
        for i, char in enumerate(label):
            x = center + direction * ((i - (len(label)-1)*.5)*13 - 4)*scale
            for path in GLYPHS.get(char, []):
                coords = [(x + direction*scale*int(j, 16), 51 + direction*scale*(6-int(k, 16)))
                          for j, k in zip(path[::2], path[1::2])]
                d.line([(u, v-2) for u, v in coords], 93, 5)
                d.line(coords, 222, 3)
    car.texture(1, im.filter(ImageFilter.GaussianBlur(.48)))
    car.doc['materials'][11]['pbrMetallicRoughness'].update(
        baseColorFactor=[.042, .044, .050, 1], roughnessFactor=.76)


def wheels(car):
    wheel = car.meshes[14]
    # Broaden the roots of the paired swept spokes and give the face a flatter
    # machined facet. The five bolts, bead seat and rim envelope stay put.
    for first in range(712, 1450, 168):
        for offset in (0, 64):
            start = first + offset
            section = wheel['POSITION'][start:start+64].reshape(8, 8, 3)
            center = section.mean(axis=1, keepdims=True)
            section[:, :, :2] = center[:, :, :2] + (section[:, :, :2] - center[:, :, :2]) * np.linspace(
                1.36, 1.48, 8)[:, None, None]
            section[:, [1, 7], 2] = section[:, [0], 2] + .001
            faces = wheel['faces']
            local = faces[((faces >= start) & (faces < start+64)).all(axis=1)]
            wheel['NORMAL'][start:start+64] = normals(section.reshape(-1, 3), local - start)

    def hoop(slot, profile, center=(0, 0), sides=64):
        car.surface(slot, [[(center[0] + r*cos(a), center[1] + r*sin(a), -depth)
                            for a in np.arange(sides)*tau/sides] for r, depth in profile],
                    wrap=True, outward=(0, 0, -1))

    hoop(11, [(.203, .095), (.207, .103), (.218, .105), (.223, .110)])
    hoop(14, [(.208, .103), (.209, .106), (.2115, .106), (.2125, .103)])
    hoop(11, [(.022, .1145), (.027, .116), (.034, .116), (.035, .115)], sides=32)
    hoop(14, [(.057, .113), (.059, .115), (.060, .115), (.062, .1125)], sides=32)
    for a in np.arange(5)*tau/5:
        hoop(16, [(.006, .116), (.009, .116), (.010, .114)], (.046*cos(a), .046*sin(a)), 12)
    hoop(11, [(.003, .108), (.005, .112), (.006, .112), (.007, .095)], (0, -.211), 12)
    # Five stylised veins in the original unbranded centre cap.
    for a in np.linspace(-.95, .95, 5):
        car.surface(14, [[(t*.019*sin(a) + w, t*.022*cos(a) - .008, -.116)
                          for w in (-.0014, .0014)] for t in (0, 1)], outward=(0, 0, -1))

    # Cover the bright strip of inside bodywork at the lower jamb of each arch.
    # Lower trim follows a swept cross-section on the existing satin shell.
    jambs = car.meshes[2]['POSITION'][:120].reshape(4, 5, 6, 3).mean(axis=2)
    for index, jamb in enumerate(jambs):
        for side in (-1, 1):
            inward = 1 if index % 2 == 0 else -1
            rows = []
            for x, y, z in jamb:
                rows.append([(x, y, side*z), (x+inward*.003, y, side*(z-.034)),
                             (x+inward*.004, y, side*.550)])
            car.surface(1, rows, outward=(inward, 0, 0))

            car.surface(1, [[(x, y, side*z), (x+inward*.038, y, side*(z-.016))]
                            for x, y, z in jamb], outward=(0, 0, side))


def lamps(car):
    emitters = car.meshes[6]['POSITION']
    # Centre the three lens bowls on the original LED centres. Tilt each cup
    # with the local bumper crown, preserving the existing continuous DRL.
    for sign, first in ((1, 202), (-1, 500)):
        for k in range(3):
            start = first + 42*k
            pad = emitters[start:start+42]
            x, y, z = pad.mean(axis=0).astype(float)
            slope = -.288 - .055*k
            y += .002
            pad[:, 1] = y + (pad[:, 1]-y)*.47
            pad[:, 2] = z + (pad[:, 2]-z)*.49
            pad[:, 0] = x + slope*sign*(pad[:, 2]-z) + .0075
            for slot, profile in [
                    (2, [(.010, .003), (.021, .007), (.031, .005), (.033, -.003)]),
                    (3, [(.010, .005), (.014, .009), (.019, .0095), (.020, .005)]),
                    (5, [(.020, .005), (.021, .009), (.0275, .009), (.029, .004)]),
                    (3, [(.027, .009), (.0278, .010), (.029, .009), (.030, .005)])]:
                rows = []
                for r, depth in profile:
                    row = []
                    for a in np.arange(24)*tau/24:
                        dz, dy = r*cos(a), r*.84*sin(a)
                        row.append((x + depth + slope*dz, y + dy + .19*dz, z + sign*dz))
                    rows.append(row)
                car.surface(slot, rows, wrap=True)
    # Raster-free prism serrations. The narrow rear light bar and brake light
    # material remain distinct from the unlit reverse lenses.
    for sign in (-1, 1):
        for z in np.arange(.305, .439, .016):
            car.surface(3, [[(-2.304 + .20*u*u + depth, .726 + h, sign*u)
                             for u in (z, z+.013)]
                            for h, depth in [(-.010, .004), (-.008, 0), (.006, -.002), (.008, .001)]],
                        outward=(-1, 0, 0))
        for z in np.arange(.47, .638, .023):
            car.surface(7, [[(-2.306 + .182*u*u - .18*h, .738 + h, sign*(u+h*.39))
                             for u in (z, z+.010)] for h in (-.006, .009)], outward=(-1, 0, 0))

    # Bend the grille elements against the actual fascia rather than laying
    # flat bars across the nose. The side blades follow the outer air inlets.
    for end, curvature in [(1, .244), (-1, .174)]:
        for y, span in [(.295, .471), (.331, .460), (.367, .443)]:
            car.surface(5, [[(end*(2.326 - curvature*z*z + dx), y+dy, z)
                             for z in np.linspace(-span, span, 33)]
                            for dy, dx in [(-.004, -.003), (-.001, .001), (.002, .001), (.004, -.004)]],
                        outward=(end, 0, 0))
        for z in np.arange(-.43, .44, .043):
            car.surface(2, [[(end*(2.322 - curvature*u*u), h, u)
                             for u in (z-.003, z+.003)] for h in (.262, .38)],
                        outward=(end, 0, 0))
    for sign in (-1, 1):
        for height in [.285, .325, .365]:
            car.surface(5, [[(2.328 - .265*(z*z) + dx, height+dy, z*sign)
                             for z in (.609, .643, .674)]
                            for dx, dy in [(-.006, -.005), (0, -.001), (0, .003), (-.005, .005)]])
        car.surface(3, [[(2.333 - .264*z*z, h, sign*z) for z in (.606, .610)]
                        for h in (.27, .387)])
    # Carry each original lower valance section around the bumper corner.
    # Reuse the six end vertices to avoid a raised edge at the join, then
    # taper into the side of the painted body.
    for end, first in ((-1, 7899), (1, 9543)):
        for side in (-1, 1):
            start = first + (276 if side == -1 else 0)
            section = car.meshes[2]['POSITION'][start:start+6]
            local = section - section.mean(axis=0)
            rows = [section]
            for turn, (x, y, z, radius) in enumerate([
                    (2.171, .214, .689, .96), (2.154, .214, .714, .88),
                    (2.124, .213, .738, .78), (2.085, .211, .768, .62),
                    (2.042, .208, .791, .48), (1.992, .206, .808, .27),
                    (1.966, .205, .808, .12)]):
                angle = (turn+1) * end * side * .175
                c, s = cos(angle), sin(angle)
                rotate = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
                if end < 0:
                    x += .035 - .004*turn
                rows.append((local @ rotate) * radius + [end*x, y, side*z])
            car.surface(2, rows, wrap=True, outward=(end, 0, side))
    car.doc['materials'][6]['extensions']['KHR_materials_emissive_strength']['emissiveStrength'] = 1.13


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    car = Model(args.base)
    glass(car)
    rubber(car)
    wheels(car)
    lamps(car)
    car.save(args.out)


if __name__ == '__main__':
    main()
