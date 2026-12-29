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
    tracks, shafts, tubes, wells = [], [], [], []
    crossings = {f['origin'] for f in read(WORLD / 'rural-links.json') if f['mode'] == '渡轮'}
    undersea = 0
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
        for tube in data.get('passages', []):
            path = geo.LineString(np.array(tube['path'][1:3]) / KM).buffer(.0015)
            check(geo.contains_properly(district, path) and tube['depthM'] == 6,
                  'invalid pedestrian bore ' + tube['id'])
            tubes.append((tube['id'], path))
            for portal in tube['ends']:
                x, y, w, h = np.array(portal['rect']) / KM
                wells.append((tube['id'], geo.box(x, y, x + w, y + h)))
        for line in data.get('metro', {}).get('lines', []):
            alignments = [geo.LineString(np.array(line[k]) / KM)
                          for k in ('track', 'returnTrack') if line[k] is not None]
            reserve = geo.union_all(alignments).buffer(.004)
            depth = line['stations'][0]['depthM']
            check(all(g.is_simple for g in alignments), 'self-intersecting track ' + line['id'])
            if line.get('undersea'):
                row = next(q for q in data['metro']['regional'] if q['line'] == line['id'])
                check(row['settlement'] in crossings and depth >= 54, 'missing island survey')
                check(all(g.disjoint(reserve) for k, g in boundaries.items() if k != code),
                      'undersea connection crosses another district')
                undersea += 1
            else:
                check(geo.contains_properly(district, reserve), 'track crosses a district seam ' + line['id'])
            check(depth in range(18, 103, 12) and all(s['depthM'] == depth for s in line['stations']),
                  'inconsistent platform depth')
            tracks.append((depth, reserve, line['id']))
            for station in line['stations']:
                for entry in [station, *station.get('exits', [])]:
                    corridor = geo.LineString(np.array(entry['access']) / KM).buffer(.0015)
                    check(geo.contains_properly(district, corridor), 'access outside district')
                    if entry.get('rect'):
                        x, y, w, h = np.array(entry['rect']) / KM
                        wells.append((line['id'], geo.box(x, y, x + w, y + h)))
                    else:
                        wells.append((line['id'], geo.Point(np.array(entry['shaft']) / KM).buffer(.002)))
                    if line['id'].startswith('xlr-'):
                        shafts.append((depth, geo.box(x, y, x + w, y + h), line['id']))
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
    check(undersea == s.get('underseaLines', 0), 'island crossing total')
    index = geo.STRtree([g for _, g, _ in tracks])
    for d, g, name in tracks:
        for i in index.query(g, predicate='intersects'):
            z, _, other = tracks[i]
            check(name == other or abs(d - z) >= 12, 'track conflict ' + name + ' / ' + other)
    for d, g, name in shafts:
        for i in index.query(g, predicate='intersects'):
            z, _, other = tracks[i]
            check(name == other or z > d, 'shaft conflict ' + name + ' / ' + other)
    check(len(tubes) == s.get('passages', 0), 'missing pedestrian connections')
    tubes_index = geo.STRtree([g for _, g in tubes])
    for k, (name, g) in enumerate(tubes):
        check(list(tubes_index.query(g, predicate='intersects')) == [k], 'intersecting passage ' + name)
    for name, g in wells:
        for k in tubes_index.query(g, predicate='intersects'):
            check(tubes[k][0] == name, 'shaft crosses independent passage ' + name)
    return dict(revision=pin['revision'], districts=len(seen), settlements=len(allocated), blocks=nblocks,
                protectedMetroAlignments=len(tracks), checkedRegionalShafts=len(shafts),
                underseaAlignments=undersea, protectedPassages=len(tubes),
                buildings=buildings, hectares=round(hectares, 6), extensionBlocks=extension_blocks,
                extensionBuildings=extension_buildings, extensionHectares=round(extension_hectares, 6),
                farthestExtensionKm=round(farthest, 4))


if __name__ == '__main__':
    print(json.dumps(audit(Path(sys.argv[1])), indent=2))
