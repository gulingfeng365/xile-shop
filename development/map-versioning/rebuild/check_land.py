"""Independent GEOS replay of *every* block in a sealed candidate (Shapely 2)."""
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as geo
from shapely.geometry import shape

WORLD = Path(__file__).resolve().parents[3] / 'design/world'
# XL-KM-SE-1, street nodes of the R896 network, including the short Ginkgo row.
METRE = 24
KM = 24000
CORE_J = 11593


def check(test, message):
    if not test:
        raise ValueError(message)


def read(path, expected=None):
    buf = path.read_bytes()
    if expected is not None:
        check(hashlib.sha256(buf).hexdigest() == expected, f'digest mismatch in {path.name}')
    return json.loads(buf)


def north(j):
    return j * 720 + (440 if j < CORE_J else 280)


def extension_parts():
    by_district = defaultdict(list)
    for code, u, v, allocation in read(WORLD / 'land-cells.json'):
        if 'construction' in allocation:
            left, right = u, u + 4
            if 'splitX' in allocation:
                if next(iter(allocation)) == 'construction':
                    right = allocation['splitX']
                else:
                    left = allocation['splitX']
            by_district[code].append(geo.box(left, v, right, v + 4))
    return by_district


def audit(root):
    pin = read(root / 'pin.json')
    manifest = read(root / 'manifest.json', pin['manifestDigest'])
    check(pin['revision'] == manifest['revision'] and pin['frame'] == 'XL-KM-SE-1'
          and pin['unitsPerMetre'] == METRE, 'invalid frame or revision')
    regions = {d['id']: d for d in read(WORLD / 'regions.json') if d['tier'] == 'district'}
    boundaries = {f['id']: shape(f['geometry'])
                  for f in read(WORLD / 'administrative-boundaries.geojson')['features'] if f['id'] in regions}
    places = {s['id']: s for s in read(WORLD / 'settlements.json')}
    polygons = {f['id']: shape(f['geometry']) for f in read(WORLD / 'settlement-footprints.geojson')['features']}
    check(len(regions) == len(manifest['districts']) == 296 and len(places) == len(polygons) == 18138,
          'missing national geography')
    extra = extension_parts()
    hydro = read(WORLD / 'hydrology.json')
    wet = [geo.LineString([xy[:2] for xy in river['path']]).buffer(0.01) for river in hydro['rivers']]
    for _, x, y, a, b, *_ in hydro['lakes']:
        theta = np.linspace(0, np.pi * 2, 1025)
        wet.append(geo.Polygon(np.column_stack([x + a * np.cos(theta), y + b * np.sin(theta)])))
    water = geo.union_all(wet)
    geo.prepare(water)
    seen, allocated = set(), set()
    tracks = []
    nblocks = buildings = extension_blocks = extension_buildings = 0
    hectares = extension_hectares = farthest = 0.
    for ref in manifest['districts']:
        code = ref['id']
        check(code in regions and code not in seen, 'unknown or duplicate district')
        seen.add(code)
        data = read(root / 'districts' / (code + '.json'), ref['digest'])
        check(data['district'] == code and data['city'] == regions[code]['cityId']
              and data['state'] == regions[code]['stateId'], 'wrong district hierarchy')
        owners, assigned, coordinates, ext, home = [], [], [], [], []
        used = set()
        for place in data['places']:
            pid = place['id']
            check(pid not in allocated and places[pid]['districtId'] == code, 'duplicate or misbound settlement')
            allocated.add(pid)
            owners.append(polygons[pid])
            for row in place['blocks']:
                i, j, w, h, _, a, b, _, *extra_flag = row
                for y in range(j, j + h):
                    for x in range(i, i + w):
                        key = y * 20829 + x
                        check(key not in used, 'overlapping street blocks in ' + code)
                        used.add(key)
                coordinates.append((i * 840 + 420, north(j), (i + w) * 840 + 420, north(j + h)))
                assigned.append(len(owners) - 1)
                buildings += len(a) + len(b)
                ext.append(bool(extra_flag and extra_flag[0] == 1))
                if ext[-1]:
                    extension_buildings += len(a) + len(b)
                    home.append(places[pid]['center'])
        bounds = np.array(coordinates, dtype=float)
        rectangles = geo.box(*(bounds.T / KM))
        tiles = geo.box(*((bounds + [-420, -440, 420, 440]).T / KM))
        nblocks += len(rectangles)
        district = boundaries[code]
        geo.prepare(district)
        check(geo.contains_properly(district, tiles).all(), 'district seam encroachment ' + code)
        for line in data.get('metro', {}).get('lines', []):
            alignments = [geo.LineString(np.array(line[k]) / KM) for k in ('track', 'returnTrack')]
            reserve = geo.union_all(alignments).buffer(.004)
            check(all(g.is_simple for g in alignments) and geo.contains_properly(district, reserve),
                  'station alignment or district seam ' + code)
            depth = line['stations'][0]['depthM']
            check(depth in (18, 30, 42) and all(s['depthM'] == depth for s in line['stations']),
                  'inconsistent platform depth')
            check(not any(abs(depth - d) < 12 and reserve.intersects(g) for d, g in tracks),
                  'intersecting track reservations at the same depth')
            tracks.append((depth, reserve))
            for station in line['stations']:
                for entry in [station, *station.get('exits', [])]:
                    corridor = geo.LineString(np.array(entry['access']) / KM).buffer(.0015)
                    check(geo.contains_properly(district, corridor), 'access outside district')
        check(geo.disjoint(water, rectangles).all(), 'water encroachment ' + code)
        expansion = np.array(ext)
        ordinary = ~expansion
        owners = np.array(owners)
        geo.prepare(owners)
        check(geo.contains_properly(owners[np.array(assigned)[ordinary]], rectangles[ordinary]).all(),
              'wrong settlement or crossing an enclave ' + code)
        hectares += geo.area(rectangles).sum() * 100
        if expansion.any():
            reserve = geo.union_all(extra[code]).difference(geo.union_all(owners))
            parcels = rectangles[expansion]
            geo.prepare(reserve)
            check(geo.contains_properly(reserve, parcels).all(), 'land use conflict ' + code)
            km2 = geo.area(parcels).sum()
            check(km2 <= regions[code]['constructionKm2']['expansion'] + 1e-8, 'reserve overdrawn ' + code)
            extension_hectares += km2 * 100
            extension_blocks += len(parcels)
            farthest = max(farthest, geo.distance(geo.points(home), geo.centroid(parcels)).max())
    s = manifest['summary']['streets']
    check(allocated == set(places) and s['blocks'] == nblocks and s['buildings'] == buildings and
          s['extraBlocks'] == extension_blocks and s['extraBuildings'] == extension_buildings and
          abs(s['landM2'] - hectares * 10000) < .1 and
          abs(s['extraAreaM2'] - extension_hectares * 10000) < .1, 'unreconciled totals')
    check(len(tracks) == s.get('metroLines', 0), 'missing rail alignments')
    return dict(revision=pin['revision'], districts=len(seen), settlements=len(allocated), blocks=nblocks,
                protectedMetroAlignments=len(tracks),
                buildings=buildings, hectares=round(hectares, 6), extensionBlocks=extension_blocks,
                extensionBuildings=extension_buildings, extensionHectares=round(extension_hectares, 6),
                farthestExtensionKm=round(farthest, 4))


if __name__ == '__main__':
    print(json.dumps(audit(Path(sys.argv[1])), indent=2))
