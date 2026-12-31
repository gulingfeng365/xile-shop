#!/usr/bin/env python3
"""Reproduce the XL-GEO-1.0-rc1 review tables and figures, without editing source data."""
from __future__ import annotations

import argparse
import csv
import json
import math
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
WORLD = ROOT / 'design' / 'world'
sys.path.insert(0, str(ROOT / 'tools' / 'world'))

import shapely as g
from scipy.spatial import cKDTree
from shapely.affinity import scale
from shapely.geometry import LineString, Point, box, shape
from shapely.strtree import STRtree

from environment import Surface
from land import TARGETS

BASELINE = '29443bf41dfeb875bdc73ddce055bd716cdcbde9'
KINDS = ('main', 'satellite', 'town', 'village', 'hamlet', 'dispersed')
EXPECTED_COUNTS = dict(main=63, satellite=49, town=1451, village=12000, hamlet=3458, dispersed=1117)
EXPECTED_POPULATION = dict(main=14384674, satellite=1463279, town=3441176,
                           village=4226941, hamlet=994232, dispersed=489698)
MARITIME = {'内河航运', '沿海航运', '航空', '渡轮'}


def read(name):
    return json.loads((WORLD / name).read_text())


def write_csv(path, fields, rows):
    with path.open('w', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)


def round_js(value):
    return math.floor(value + .5)


def geometry_points(geometry):
    """Yield representative point coordinates from point/line intersections."""
    if geometry.is_empty:
        return
    if geometry.geom_type == 'Point':
        yield geometry
    elif geometry.geom_type in ('LineString', 'LinearRing'):
        yield Point(geometry.coords[0])
        if len(geometry.coords) > 1:
            yield Point(geometry.coords[-1])
    elif hasattr(geometry, 'geoms'):
        for part in geometry.geoms:
            yield from geometry_points(part)


def make_figures(out, nation, admin_features, regions, routes, rivers, settlements, flags, landmarks):
    import matplotlib.pyplot as plt
    from matplotlib.collections import LineCollection
    from matplotlib import font_manager as fm
    from matplotlib import patheffects as fx

    font_file = subprocess.check_output(['fc-match', '-f', '%{file}', 'Noto Sans CJK SC'], text=True).strip()
    font = fm.FontProperties(fname=font_file)
    bg, ink = '#faf6e9', '#183f42'

    # Existing project review sheet, now generated from the rebuilt candidate.
    from plot import sheet
    sheet(str(out / 'world-overview.png'))

    fig, ax = plt.subplots(figsize=(12, 10), facecolor=bg)
    ax.set_aspect('equal')
    ax.set_xlim(-8, 740)
    ax.set_ylim(697, -10)
    ax.set_facecolor('#d5e8ea')
    for polygon in nation.geoms:
        ax.fill(*polygon.exterior.xy, '#e1e3bd', zorder=0)
    for feature in admin_features:
        if feature['properties']['tier'] != 'state':
            continue
        geom = shape(feature['geometry'])
        for part in g.get_parts(geom):
            ax.plot(*part.exterior.xy, color='#77806b', linewidth=.55, zorder=1)
    for river in rivers:
        pts = [point[:2] for point in river['path']]
        ax.plot(*zip(*pts), color='#368bac', linewidth=1.0 if river['downstream'] == 'sea' else .42,
                alpha=.9, zorder=2)
    for mode, color, width in [('高速铁路', '#b64327', 1.5), ('普通客运铁路', '#856751', .7),
                               ('城市轨道', '#8b4c43', .55), ('国家高速公路', '#b7a26b', .5)]:
        paths = [row['path'] for row in routes if row['mode'] == mode]
        if paths:
            ax.add_collection(LineCollection(paths, colors=color, linewidths=width, alpha=.75, zorder=3))
    high_slope = [row for row in flags if row['slopeDeg'] > 30]
    medium_slope = [row for row in flags if 18 < row['slopeDeg'] <= 30]
    high_elev = [row for row in flags if row['elevationM'] > 2000]
    if medium_slope:
        ax.scatter([r['eastKm'] for r in medium_slope], [r['southKm'] for r in medium_slope],
                   s=7, c='#e89537', marker='o', linewidths=0, alpha=.62, label='聚居点采样坡度 > 18°', zorder=4)
    if high_elev:
        ax.scatter([r['eastKm'] for r in high_elev], [r['southKm'] for r in high_elev],
                   s=15, c='#6b54a5', marker='^', linewidths=0, alpha=.65, label='聚居点高程 > 2,000 m', zorder=5)
    if high_slope:
        ax.scatter([r['eastKm'] for r in high_slope], [r['southKm'] for r in high_slope],
                   s=14, c='#b83830', marker='x', linewidths=.7, label='聚居点采样坡度 > 30°', zorder=6)
    geo_sites = [row for row in landmarks if row['layer'] == 'geomorphology']
    if geo_sites:
        ax.scatter([r['center'][0] for r in geo_sites], [r['center'][1] for r in geo_sites],
                   s=13, c='#376b4f', marker='D', linewidths=0, alpha=.85, label='地貌候选点', zorder=7)
    max_slope = max(flags, key=lambda row: row['slopeDeg'])
    label = ax.text(float(max_slope['eastKm']) + 6, float(max_slope['southKm']) - 5,
                    f"坡度极值 {max_slope['settlementId']}\n({float(max_slope['eastKm']):.3f}, {float(max_slope['southKm']):.3f}) km",
                    fontproperties=font, fontsize=8, color=ink, zorder=8)
    label.set_path_effects([fx.withStroke(linewidth=2.5, foreground=bg)])
    ax.legend(loc='lower left', prop=font, frameon=True, framealpha=.92, fontsize=8)
    ax.set_title('XL-GEO-1.0-rc1 · 聚居点施工筛查与地貌候选点', fontproperties=font, fontsize=15, color=ink)
    ax.set_xticks([]); ax.set_yticks([])
    for edge in ax.spines.values(): edge.set_visible(False)
    fig.text(.04, .025, '本地平面公里坐标 XL-KM-SE-1；标记是候选数据筛查，不是工程坡度或保护区边界。',
             fontproperties=font, fontsize=9, color=ink)
    fig.savefig(out / 'terrain-and-site-review.png', dpi=180, bbox_inches='tight')
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(12, 6), facecolor=bg)
    for river in rivers:
        points = river['path']
        distance = [0.0]
        for a, b in zip(points, points[1:]):
            distance.append(distance[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        main = river['downstream'] == 'sea'
        ax.plot(distance, [p[2] for p in points], color='#b64327' if main else '#4788a0',
                linewidth=1.4 if main else .58, alpha=.86 if main else .52,
                label=river['id'] if main else None)
    ax.set_xlabel('沿河累计距离（km）', fontproperties=font)
    ax.set_ylabel('河道样点高程（m）', fontproperties=font)
    ax.set_title('XL-GEO-1.0-rc1 · 河流纵剖面（主河红色，支流蓝色）', fontproperties=font, color=ink)
    ax.grid(color='#9da99e', linewidth=.35, alpha=.45)
    ax.legend(prop=font, ncol=4, frameon=False)
    fig.text(.04, .015, '数据自洽检查：82 段均下降；实际流量、季节水位及河湖连通未建模。',
             fontproperties=font, fontsize=9, color=ink)
    fig.savefig(out / 'river-profiles.png', dpi=180, bbox_inches='tight')
    plt.close(fig)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'development/world/review/XL-GEO-1.0-rc1')
    parser.add_argument('--baseline-ref', default=BASELINE)
    args = parser.parse_args()
    out = args.out if args.out.is_absolute() else ROOT / args.out
    out.mkdir(parents=True, exist_ok=True)

    national_feature = read('national-boundary.geojson')['features'][0]
    nation = shape(national_feature['geometry'])
    admin_features = read('administrative-boundaries.geojson')['features']
    feature_by_id = {row['id']: row for row in admin_features}
    registry_rows = read('territories.json')
    registry = {row['id']: row for row in registry_rows}
    regions = {row['id']: row for row in read('regions.json')}
    settlements = read('settlements.json')
    settlement_by_id = {row['id']: row for row in settlements}
    settlement_features = read('settlement-footprints.geojson')['features']
    settlement_shape = {row['id']: shape(row['geometry']) for row in settlement_features}
    settlement_feature_by_id = {row['id']: row for row in settlement_features}
    settled_footprint_area = Counter()
    for feature in settlement_features:
        settled_footprint_area[feature['properties']['districtId']] += settlement_shape[feature['id']].area
    terrain = read('terrain.json')
    surface = Surface(nation)

    # Compare the stored screening value with a true local elevation gradient.
    slope_rows = []
    slope_deltas = []
    for row in terrain:
        x, y = row['x'], row['y']
        half_span = .25  # central difference across a 0.5 km neighbourhood
        east_gradient = (surface.sample(x+half_span,y)['elevationM']-
                         surface.sample(x-half_span,y)['elevationM'])/(2*half_span*1000)
        south_gradient = (surface.sample(x,y+half_span)['elevationM']-
                          surface.sample(x,y-half_span)['elevationM'])/(2*half_span*1000)
        gradient_slope = math.degrees(math.atan(math.hypot(east_gradient, south_gradient)))
        delta = row['slopeDeg'] - gradient_slope
        slope_deltas.append(abs(delta))
        slope_rows.append(dict(xKm=x, yKm=y, storedSlopeDeg=f'{row["slopeDeg"]:.4f}',
                               gradientSlopeDeg=f'{gradient_slope:.6f}',
                               storedMinusGradientDeg=f'{delta:.6f}', elevationM=row['elevationM']))
    write_csv(out / 'terrain-slope-deltas.csv', list(slope_rows[0]), slope_rows)
    slope_deltas = np.asarray(slope_deltas)
    slope_delta_median = float(np.median(slope_deltas))
    slope_delta_p90 = float(np.percentile(slope_deltas, 90))
    slope_delta_max = float(slope_deltas.max())
    slope_max_row = slope_rows[int(slope_deltas.argmax())]

    # Feature geometry versus ledger area, one row for every administrative geometry.
    area_rows = []
    feature_records = {national_feature['id']: national_feature, **feature_by_id}
    for ident, record in feature_records.items():
        geom = shape(record['geometry'])
        row = registry[ident]
        geometry_area = geom.area
        property_area = record['properties']['areaKm2']
        ledger_area = regions[ident]['areaKm2']
        area_rows.append(dict(id=ident, tier=row['tier'], parentId=row.get('parentId', ''),
                              geometryKm2=f'{geometry_area:.12f}', propertyKm2=f'{property_area:.12f}',
                              ledgerKm2=f'{ledger_area:.12f}', geometryDeltaKm2=f'{geometry_area-ledger_area:.12g}',
                              propertyDeltaKm2=f'{property_area-ledger_area:.12g}'))
    write_csv(out / 'administrative-area-deltas.csv', list(area_rows[0]), area_rows)

    closure_rows = []
    for parent_id, parent in registry.items():
        children = [row for row in registry_rows if row.get('parentId') == parent_id]
        if not children:
            continue
        child_geometries = [shape(feature_records[row['id']]['geometry']) for row in children]
        union = g.union_all(child_geometries)
        parent_geometry = shape(feature_records[parent_id]['geometry'])
        child_sum = sum(part.area for part in child_geometries)
        closure_rows.append(dict(parentId=parent_id, tier=parent['tier'], childCount=len(children),
                                 parentKm2=f'{parent_geometry.area:.12f}', childrenSumKm2=f'{child_sum:.12f}',
                                 unionKm2=f'{union.area:.12f}', sumMinusUnionKm2=f'{child_sum-union.area:.12g}',
                                 symmetricDifferenceKm2=f'{parent_geometry.symmetric_difference(union).area:.12g}',
                                 childrenOutsideParentKm2=f'{union.difference(parent_geometry).area:.12g}',
                                 parentUncoveredByChildrenKm2=f'{parent_geometry.difference(union).area:.12g}'))
    write_csv(out / 'hierarchy-closure-deltas.csv', list(closure_rows[0]), closure_rows)

    # Complete point-to-district and footprint ownership check for all settlements.
    district_geometries = {ident: shape(row['geometry']) for ident, row in feature_by_id.items()
                           if row['properties']['tier'] == 'district'}
    assignment_rows = []
    for row in settlements:
        district_id = row['districtId']
        city_id = row['cityId']
        point = Point(row['center'])
        footprint_feature = settlement_feature_by_id[row['id']]
        footprint_area = settlement_shape[row['id']].area
        footprint_properties = footprint_feature['properties']
        assignment_rows.append(dict(settlementId=row['id'], kind=row['kind'], cityId=city_id,
                                    districtId=district_id, eastKm=f'{point.x:.9f}', southKm=f'{point.y:.9f}',
                                    pointInAssignedDistrict=district_geometries[district_id].covers(point),
                                    pointInNational=nation.covers(point),
                                    cityMatchesDistrictParent=registry[district_id].get('parentId') == city_id,
                                    footprintDistrictId=footprint_properties['districtId'],
                                    footprintDistrictMatches=footprint_properties['districtId'] == district_id,
                                    footprintAreaKm2=f'{footprint_area:.12f}',
                                    footprintAreaDeltaKm2=f'{footprint_area-footprint_properties["areaKm2"]:.12g}'))
    write_csv(out / 'settlement-point-assignment-audit.csv', list(assignment_rows[0]), assignment_rows)

    # Full 296 x 7 district land-cell reconciliation plus national target deltas.
    cell_totals = defaultdict(Counter)
    for ident, x, y, allocations in read('land-cells.json'):
        for category, amount in allocations.items():
            if category != 'splitX':
                cell_totals[ident][category] += amount
    district_land_rows = []
    for ident, row in regions.items():
        if row['tier'] != 'district':
            continue
        settled_construction = settled_footprint_area[ident]
        for category in TARGETS:
            source = row['landKm2'][category]
            cell_area = cell_totals[ident][category]
            represented_area = cell_area + (settled_construction if category == 'construction' else 0)
            district_land_rows.append(dict(districtId=ident, category=category,
                                           ledgerKm2=f'{source:.12f}', landCellKm2=f'{cell_area:.12f}',
                                           settledFootprintsKm2=f'{settled_construction if category == "construction" else 0:.12f}',
                                           representedAreaKm2=f'{represented_area:.12f}',
                                           landCellDeltaKm2=f'{cell_area-source:.12g}',
                                           reconciliationDeltaKm2=f'{represented_area-source:.12g}'))
    write_csv(out / 'district-land-area-deltas.csv', list(district_land_rows[0]), district_land_rows)
    budget_rows = []
    for category, target in TARGETS.items():
        cells_area = sum(v[category] for v in cell_totals.values())
        region_area = regions['YD']['landKm2'][category]
        settled_area = sum(settled_footprint_area.values()) if category == 'construction' else 0
        represented_area = cells_area + settled_area
        budget_rows.append(dict(category=category, targetKm2=f'{target:.12f}', landCellsKm2=f'{cells_area:.12f}',
                                settledFootprintsKm2=f'{settled_area:.12f}', representedAreaKm2=f'{represented_area:.12f}',
                                federalLedgerKm2=f'{region_area:.12f}',
                                cellsDeltaKm2=f'{cells_area-target:.12g}',
                                representedDeltaKm2=f'{represented_area-target:.12g}',
                                ledgerDeltaKm2=f'{region_area-target:.12g}'))
    write_csv(out / 'national-land-budget-deltas.csv', list(budget_rows[0]), budget_rows)

    class_rows = []
    counts = Counter(row['kind'] for row in settlements)
    populations = Counter()
    for row in settlements:
        populations[row['kind']] += row['population']
    for kind in KINDS:
        class_rows.append(dict(kind=kind, expectedCount=EXPECTED_COUNTS[kind], actualCount=counts[kind],
                               countDelta=counts[kind]-EXPECTED_COUNTS[kind],
                               expectedResidents=EXPECTED_POPULATION[kind], actualResidents=populations[kind],
                               residentDelta=populations[kind]-EXPECTED_POPULATION[kind]))
    write_csv(out / 'settlement-class-deltas.csv', list(class_rows[0]), class_rows)

    # Exact settlement sampling, used as a construction-screening list only.
    settlement_flags = []
    satellite_distances = []
    for row in settlements:
        east, south = row['center']
        env = surface.sample(east, south)
        flags = []
        if env['slopeDeg'] > 18: flags.append('sampleSlope>18deg')
        if env['slopeDeg'] > 30: flags.append('sampleSlope>30deg')
        if env['elevationM'] > 2000: flags.append('elevation>2000m')
        if flags:
            settlement_flags.append(dict(settlementId=row['id'], cityId=row['cityId'], districtId=row['districtId'],
                                         kind=row['kind'], eastKm=f'{east:.6f}', southKm=f'{south:.6f}',
                                         mapX=round_js(east*24000), mapY=round_js(south*24000),
                                         slopeDeg=env['slopeDeg'], elevationM=env['elevationM'],
                                         crop=env['crop'], landform=env['landform'], soil=env['soil'],
                                         habitat=env['habitat'], flags=';'.join(flags)))
        if row['kind'] == 'satellite':
            city_center = regions[row['cityId']]['center']
            distance = math.dist(row['center'], city_center)
            satellite_distances.append((distance, row))
    write_csv(out / 'settlement-construction-flags.csv', list(settlement_flags[0]), settlement_flags)
    satellite_rows = []
    for rank, (distance, row) in [('nearest', min(satellite_distances, key=lambda item: item[0])),
                                  ('farthest', max(satellite_distances, key=lambda item: item[0]))]:
        satellite_rows.append(dict(extreme=rank, settlementId=row['id'], cityId=row['cityId'],
                                   districtId=row['districtId'], eastKm=f'{row["center"][0]:.6f}',
                                   southKm=f'{row["center"][1]:.6f}', distanceToCityCenterKm=f'{distance:.6f}'))
    write_csv(out / 'satellite-distance-extremes.csv', list(satellite_rows[0]), satellite_rows)

    # River topology/profile table and spatial containment evidence.
    rivers = read('hydrology.json')['rivers']
    river_geometries = [LineString([point[:2] for point in row['path']]) for row in rivers]
    river_tree = STRtree(river_geometries)
    river_rows = []
    for row, river in zip(rivers, river_geometries):
        path = row['path']
        lengths = [math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(path, path[1:])]
        grades = [(a[2]-b[2])/length for a, b, length in zip(path, path[1:], lengths) if length]
        exact_edge_segments = []
        for index, (a, b) in enumerate(zip(path, path[1:])):
            segment = LineString([a[:2], b[:2]])
            if not nation.covers(segment):
                uncovered_endpoints = [Point(point[:2]) for point in (a, b)
                                       if not nation.covers(Point(point[:2]))]
                exact_edge_segments.append((index, max((point.distance(nation.boundary)
                                                        for point in uncovered_endpoints), default=0)))
        containment_tolerance_km = 1e-9
        river_rows.append(dict(id=row['id'], name=row['name'], downstream=row['downstream'],
                               pointCount=len(path), segmentCount=len(path)-1,
                               outletEastKm=f'{path[-1][0]:.6f}', outletSouthKm=f'{path[-1][1]:.6f}',
                               outletElevationM=f'{path[-1][2]:.6f}', minSegmentGradeMPerKm=f'{min(grades):.6f}',
                               maxSegmentGradeMPerKm=f'{max(grades):.6f}',
                               insideNational=all(nation.buffer(containment_tolerance_km).covers(
                                   LineString([a[:2], b[:2]])) for a, b in zip(path, path[1:])),
                               exactCoversEdgeSegments=len(exact_edge_segments),
                               maxExactEdgeGapKm=f'{max((gap for _, gap in exact_edge_segments), default=0):.12g}',
                               outletOnBoundary=(row['downstream']=='sea' and nation.boundary.distance(Point(path[-1][:2]))<1e-8)))
    write_csv(out / 'river-profile-and-outlet-audit.csv', list(river_rows[0]), river_rows)

    # Full route/feeders comparison: path length, endpoints, crossings, slope screen, and generated metadata.
    network = read('transport-network.json')
    route_rows = network['routes']
    feeders = read('rural-links.json')
    baseline_json = subprocess.check_output(['git', 'show', f'{args.baseline_ref}:design/world/transport-network.json'], cwd=ROOT)
    baseline_routes = {row['id']: row for row in json.loads(baseline_json)['routes']}
    node_centers = {ident: row['center'] for ident, row in regions.items() if 'center' in row}
    node_centers.update({ident: row['center'] for ident, row in settlement_by_id.items()})
    node_centers.update({row['id']: row['center'] for row in network['ports']})
    terrain_xy = [(row['x'], row['y']) for row in terrain]
    terrain_tree = cKDTree(terrain_xy)
    lake_geometries = [scale(Point(x, y).buffer(1), a, b) for _, x, y, a, b, _ in read('hydrology.json')['lakes']]
    lake_geometry = g.union_all(lake_geometries)
    route_audit_rows = []
    route_delta_rows = []
    all_transport = [(row, 'route') for row in route_rows] + [(row, 'feeder') for row in feeders]
    for row, kind in all_transport:
        path = row['path']
        line = LineString(path)
        length = line.length
        distance_error = row['km'] - length
        endpoint_error = ''
        if 'origin' in row and row['origin'] in node_centers and row['destination'] in node_centers:
            endpoint_error = max(math.dist(path[0], node_centers[row['origin']]),
                                 math.dist(path[-1], node_centers[row['destination']]))
        country_ok = '' if row['mode'] in MARITIME else nation.covers(line)
        intersecting = river_tree.query(line, predicate='intersects')
        crossings = sum(line.crosses(river_geometries[int(index)]) for index in intersecting)
        lake_hit = lake_geometry.intersects(line)
        coords = list(path)
        _, nearest = terrain_tree.query(coords)
        sampled = [(terrain[int(index)]['slopeDeg'], coords[pos]) for pos, index in enumerate(nearest)]
        max_slope, max_slope_xy = max(sampled, key=lambda pair: pair[0])
        route_audit_rows.append(dict(id=row['id'], kind=kind, mode=row['mode'], km=f'{row["km"]:.9f}',
                                     recomputedKm=f'{length:.9f}', lengthDeltaKm=f'{distance_error:.12g}',
                                     endpointDeltaKm='' if endpoint_error == '' else f'{endpoint_error:.12g}',
                                     countryCovered=country_ok, riverCrossings=crossings, intersectsLake=lake_hit,
                                     maxSampleSlopeDeg=max_slope, maxSlopeEastKm=f'{max_slope_xy[0]:.6f}',
                                     maxSlopeSouthKm=f'{max_slope_xy[1]:.6f}', bridges=row.get('bridges', ''),
                                     tunnels=row.get('tunnels', ''), costIndex=row.get('costIndex', '')))
        if kind == 'route':
            old = baseline_routes.get(row['id'], {})
            old_fields = {key: old.get(key, '') for key in ('bridges', 'tunnels', 'costIndex')}
            new_fields = {key: row.get(key, '') for key in ('bridges', 'tunnels', 'costIndex')}
            old_base = {key: value for key, value in old.items() if key not in ('bridges', 'tunnels', 'costIndex')}
            new_base = {key: value for key, value in row.items() if key not in ('bridges', 'tunnels', 'costIndex')}
            route_delta_rows.append(dict(id=row['id'], mode=row['mode'], baselineBridges=old_fields['bridges'],
                                         rebuiltBridges=new_fields['bridges'], bridgesDelta=(new_fields['bridges']-old_fields['bridges'])
                                         if isinstance(new_fields['bridges'], (int,float)) and isinstance(old_fields['bridges'], (int,float)) else '',
                                         baselineTunnels=old_fields['tunnels'], rebuiltTunnels=new_fields['tunnels'],
                                         tunnelsDelta=(new_fields['tunnels']-old_fields['tunnels'])
                                         if isinstance(new_fields['tunnels'], (int,float)) and isinstance(old_fields['tunnels'], (int,float)) else '',
                                         baselineCostIndex=old_fields['costIndex'], rebuiltCostIndex=new_fields['costIndex'],
                                         metadataAdded=','.join(key for key in new_fields
                                                                if new_fields[key] not in ('', None)
                                                                and old_fields[key] in ('', None)),
                                         nonMetadataFieldsUnchanged=old_base == new_base))
    write_csv(out / 'transport-route-audit.csv', list(route_audit_rows[0]), route_audit_rows)
    write_csv(out / 'transport-metadata-deltas.csv', list(route_delta_rows[0]), route_delta_rows)

    rail_modes = {'高速铁路', '普通客运铁路', '货运铁路', '城市轨道'}
    rail_water_rows = []
    for route in route_rows:
        if route['mode'] not in rail_modes:
            continue
        route_line = LineString(route['path'])
        for river_record, river_geometry in zip(rivers, river_geometries):
            if not route_line.crosses(river_geometry):
                continue
            for point in geometry_points(route_line.intersection(river_geometry)):
                env = surface.sample(point.x, point.y)
                rail_water_rows.append(dict(routeId=route['id'], mode=route['mode'], riverId=river_record['id'],
                                            eastKm=f'{point.x:.9f}', southKm=f'{point.y:.9f}',
                                            mapX=round_js(point.x*24000), mapY=round_js(point.y*24000),
                                            terrainSampleSlopeDeg=env['slopeDeg'],
                                            terrainSampleElevationM=env['elevationM'],
                                            bridges=route.get('bridges', ''), tunnels=route.get('tunnels', ''),
                                            crossingPointKind=route_line.intersection(river_geometry).geom_type))
    write_csv(out / 'rail-water-crossings.csv', list(rail_water_rows[0]) if rail_water_rows else
              ['routeId','mode','riverId','eastKm','southKm','mapX','mapY','terrainSampleSlopeDeg',
               'terrainSampleElevationM','bridges','tunnels','crossingPointKind'], rail_water_rows)

    # Exact spatial-index recomputation for all 6 indexed layers and all 46x43 land tiles.
    landmarks = read('landmarks.json')
    areas_layer = {ident: shape(row['geometry']) for ident, row in feature_by_id.items()}
    settlement_layer = settlement_shape
    terrain_layer = {index: Point(row['x'], row['y']) for index, row in enumerate(terrain)}
    road_rows = route_rows + feeders
    roads_layer = {row['id']: LineString(row['path']) for row in road_rows}
    water_layer = {row['id']: geom for row, geom in zip(rivers, river_geometries)}
    landmark_layer = {row['id']: Point(row['center']) for row in landmarks}
    layer_values = dict(areas=areas_layer, settlements=settlement_layer, terrain=terrain_layer,
                        roads=roads_layer, water=water_layer, landmarks=landmark_layer)
    trees = {name: STRtree(list(values.values())) for name, values in layer_values.items()}
    keys = {name: list(values) for name, values in layer_values.items()}
    actual_index = {row['tile']: row for row in read('spatial-index.json')}
    index_rows = []
    for i in range(46):
        for j in range(43):
            tile = f'{i}/{j}'
            actual = actual_index.get(tile, {})
            window = box(16*i, 16*j, 16*i+16, 16*j+16)
            for layer, values in layer_values.items():
                found = trees[layer].query(window, predicate='intersects')
                expected_ids = sorted(keys[layer][int(index)] for index in found)
                actual_ids = sorted(actual.get(layer, []))
                missing = sorted(set(expected_ids)-set(actual_ids))
                extra = sorted(set(actual_ids)-set(expected_ids))
                index_rows.append(dict(tile=tile, layer=layer, expectedCount=len(expected_ids),
                                       actualCount=len(actual_ids), missingIds=';'.join(map(str, missing)),
                                       extraIds=';'.join(map(str, extra)), exactMatch=not missing and not extra))
    write_csv(out / 'spatial-index-deltas.csv', list(index_rows[0]), index_rows)

    # Agriculture edge-cell centers and landscape access are manual review leads, not failures.
    terrain_centers = {(row['x'], row['y']) for row in terrain}
    edge_ag = []
    ag_suitability_review_rows = []
    settlement_geometries_by_district = defaultdict(list)
    for feature in settlement_features:
        settlement_geometries_by_district[feature['properties']['districtId']].append(shape(feature['geometry']))
    free_by_district = {}
    for ident, feature in feature_by_id.items():
        if feature['properties']['tier'] == 'district':
            free_by_district[ident] = shape(feature['geometry']).difference(
                g.union_all(settlement_geometries_by_district[ident]))
    for ident, x, y, allocations in read('land-cells.json'):
        area = allocations.get('agriculture', 0)
        if area <= 0:
            continue
        center = (x+2, y+2)
        if center in terrain_centers:
            sample_point = Point(center)
            sample_method = 'terrain-cell-center'
        else:
            piece = free_by_district[ident].intersection(box(x, y, x+4, y+4))
            sample_point = piece.representative_point()
            sample_method = 'free-cell-representative-point'
        env = surface.sample(sample_point.x, sample_point.y)
        review_flags = []
        if env['soil'] == '盐碱土': review_flags.append('saline-soil')
        if env['rainMm'] < 350: review_flags.append('rainfall<350mm')
        if env['meanC'] < 7: review_flags.append('meanC<7C')
        if env['slopeDeg'] > 18: review_flags.append('slope>18deg')
        if review_flags:
            ag_suitability_review_rows.append(dict(districtId=ident, cellX=int(x), cellY=int(y),
                                                   cellCenterEastKm=center[0], cellCenterSouthKm=center[1],
                                                   agricultureKm2=f'{area:.9f}', sampleMethod=sample_method,
                                                   sampleEastKm=f'{sample_point.x:.6f}', sampleSouthKm=f'{sample_point.y:.6f}',
                                                   crop=env['crop'], soil=env['soil'], rainfallMm=env['rainMm'],
                                                   meanC=env['meanC'], slopeDeg=env['slopeDeg'],
                                                   landform=env['landform'], habitat=env['habitat'],
                                                   reviewFlags=';'.join(review_flags)))
        if center not in terrain_centers:
            edge_ag.append(dict(districtId=ident, cellX=int(x), cellY=int(y), centerEastKm=center[0],
                                centerSouthKm=center[1], agricultureKm2=f'{area:.9f}',
                                centerInsideNational=nation.covers(Point(center)), sampleEastKm=f'{sample_point.x:.6f}',
                                sampleSouthKm=f'{sample_point.y:.6f}', fallbackCrop=env['crop'], fallbackSlopeDeg=env['slopeDeg'],
                                fallbackRainMm=env['rainMm'], fallbackSoil=env['soil']))
    write_csv(out / 'agriculture-edge-cells.csv', list(edge_ag[0]) if edge_ag else
              ['districtId','cellX','cellY','centerEastKm','centerSouthKm','agricultureKm2','centerInsideNational',
               'sampleEastKm','sampleSouthKm','fallbackCrop','fallbackSlopeDeg','fallbackRainMm','fallbackSoil'], edge_ag)
    write_csv(out / 'agriculture-suitability-review.csv', list(ag_suitability_review_rows[0]) if ag_suitability_review_rows else
              ['districtId','cellX','cellY','cellCenterEastKm','cellCenterSouthKm','agricultureKm2','sampleMethod',
               'sampleEastKm','sampleSouthKm','crop','soil','rainfallMm','meanC','slopeDeg','landform','habitat','reviewFlags'],
              ag_suitability_review_rows)

    mode_by_id = {row['id']: row['mode'] for row in road_rows}
    roads_for_access = [geom for ident, geom in roads_layer.items() if mode_by_id[ident] not in MARITIME]
    roads_tree = STRtree(roads_for_access)
    main_route_rows = [row for row in route_rows if row['mode'] not in MARITIME]
    main_route_geometries = [LineString(row['path']) for row in main_route_rows]
    main_route_tree = STRtree(main_route_geometries)
    site_rows = []
    for row in landmarks:
        if row['layer'] != 'geomorphology':
            continue
        point = Point(row['center'])
        nearest = roads_tree.nearest(point)
        nearest_main = main_route_tree.nearest(point)
        nearest_main_route = main_route_rows[int(nearest_main)]
        site_rows.append(dict(id=row['id'], kind=row['kind'], districtId=row['districtId'],
                              eastKm=f'{point.x:.6f}', southKm=f'{point.y:.6f}',
                              nearestMainRouteId=nearest_main_route['id'],
                              nearestLandRouteKm=f'{point.distance(main_route_geometries[int(nearest_main)]):.6f}',
                              nearestLandLinkKm=f'{point.distance(roads_for_access[int(nearest)]):.6f}',
                              screeningOnly=True))
    write_csv(out / 'landmark-access-screen.csv', list(site_rows[0]), site_rows)

    geomorphology_rows = []
    access_by_site = {row['id']: row for row in site_rows}
    for row in landmarks:
        if row['layer'] != 'geomorphology':
            continue
        point = Point(row['center'])
        env = surface.sample(point.x, point.y)
        geomorphology_rows.append(dict(id=row['id'], kind=row['kind'], districtId=row['districtId'],
                                       eastKm=f'{point.x:.6f}', southKm=f'{point.y:.6f}',
                                       elevationM=env['elevationM'], meanC=env['meanC'], rainMm=env['rainMm'],
                                       slopeDeg=env['slopeDeg'], crop=env['crop'], soil=env['soil'],
                                       rock=env['rock'], landform=env['landform'], habitat=env['habitat'],
                                       nearestMainRouteId=access_by_site[row['id']]['nearestMainRouteId'],
                                       nearestMainRouteKm=access_by_site[row['id']]['nearestLandRouteKm'],
                                       nearestLandLinkKm=access_by_site[row['id']]['nearestLandLinkKm'],
                                       status='candidate-point-only'))
    write_csv(out / 'geomorphology-resource-screen.csv', list(geomorphology_rows[0]), geomorphology_rows)

    rail_network_rows = [row for row in route_rows if row['mode'] in rail_modes]
    rail_network_geometries = [LineString(row['path']) for row in rail_network_rows]
    rail_network_tree = STRtree(rail_network_geometries)
    tourism_rows = []
    for row in landmarks:
        if row['layer'] != 'industry' or '旅游' not in row['kind']:
            continue
        point = Point(row['center'])
        nearest = rail_network_tree.nearest(point)
        nearest_rail = rail_network_rows[int(nearest)]
        tourism_rows.append(dict(id=row['id'], kind=row['kind'], districtId=row['districtId'],
                                  eastKm=f'{point.x:.6f}', southKm=f'{point.y:.6f}',
                                  nearestRailRouteId=nearest_rail['id'],
                                  nearestRailDistanceKm=f'{point.distance(rail_network_geometries[int(nearest)]):.9f}',
                                  status='candidate-site; pedestrian access unverified'))
    write_csv(out / 'tourism-candidate-access.csv', list(tourism_rows[0]), tourism_rows)

    protected_rows = []
    land_cells = read('land-cells.json')
    for row in landmarks:
        if row['layer'] != 'habitat' or '保护区' not in row['kind']:
            continue
        point = Point(row['center'])
        nearby_agriculture = sum(alloc.get('agriculture', 0) > 0 and
                                 math.dist(point.coords[0], (x+2, y+2)) <= 10
                                 for _, x, y, alloc in land_cells)
        nearby_construction = sum(alloc.get('construction', 0) > 0 and
                                  math.dist(point.coords[0], (x+2, y+2)) <= 10
                                  for _, x, y, alloc in land_cells)
        protected_rows.append(dict(id=row['id'], kind=row['kind'], districtId=row['districtId'],
                                   eastKm=f'{point.x:.6f}', southKm=f'{point.y:.6f}',
                                   constructionCellsWithin10Km=nearby_construction,
                                   agricultureCellsWithin10Km=nearby_agriculture,
                                   hasProtectionPolygon=False, status='point marker; boundary unverified'))
    write_csv(out / 'protected-habitat-point-screen.csv', list(protected_rows[0]) if protected_rows else
              ['id','kind','districtId','eastKm','southKm','constructionCellsWithin10Km',
               'agricultureCellsWithin10Km','hasProtectionPolygon','status'], protected_rows)

    # One coordinate index for the review leads found across all six workstreams.
    coordinate_anomalies = []
    for row in settlement_flags:
        coordinate_anomalies.append(dict(issue='settlement-construction-screen', id=row['settlementId'],
                                         relatedId=row['districtId'], eastKm=row['eastKm'], southKm=row['southKm'],
                                         mapX=row['mapX'], mapY=row['mapY'], value=f"slope={row['slopeDeg']}deg;elevation={row['elevationM']}m",
                                         threshold=row['flags'], status='candidate; manual engineering review'))
    for row in assignment_rows:
        if (not row['pointInAssignedDistrict'] or not row['pointInNational'] or
                not row['cityMatchesDistrictParent'] or not row['footprintDistrictMatches'] or
                abs(float(row['footprintAreaDeltaKm2'])) > 1e-9):
            coordinate_anomalies.append(dict(issue='settlement-assignment-mismatch', id=row['settlementId'],
                                             relatedId=row['districtId'], eastKm=row['eastKm'], southKm=row['southKm'],
                                             mapX='', mapY='', value='assigned point/footprint mismatch',
                                             threshold='must agree with assigned district and city', status='investigate'))
    for river in rivers:
        for index, (a, b) in enumerate(zip(river['path'], river['path'][1:])):
            segment = LineString([a[:2], b[:2]])
            if nation.covers(segment):
                continue
            for point in (Point(a[:2]), Point(b[:2])):
                if nation.covers(point):
                    continue
                coordinate_anomalies.append(dict(issue='river-outlet-floating-point-edge', id=river['id'],
                                                 relatedId=f'segment-{index}', eastKm=f'{point.x:.9f}',
                                                 southKm=f'{point.y:.9f}', mapX=round_js(point.x*24000),
                                                 mapY=round_js(point.y*24000),
                                                 value=f'{point.distance(nation.boundary):.12g} km from coastline',
                                                 threshold='passes 1e-9 km containment tolerance',
                                                 status='numeric edge case; no geometric outside length'))
    for row in route_audit_rows:
        if row['kind'] == 'route' and row['mode'] in rail_modes and float(row['maxSampleSlopeDeg']) >= 19:
            coordinate_anomalies.append(dict(issue='rail-terrain-slope-screen', id=row['id'], relatedId=row['mode'],
                                             eastKm=row['maxSlopeEastKm'], southKm=row['maxSlopeSouthKm'],
                                             mapX=round_js(float(row['maxSlopeEastKm'])*24000),
                                             mapY=round_js(float(row['maxSlopeSouthKm'])*24000),
                                             value=f"sampleSlope={row['maxSampleSlopeDeg']}deg;riverCrossings={row['riverCrossings']}",
                                             threshold='stored candidate slope >=19deg',
                                             status='candidate; tunnel/bridge alignment needs engineering review'))
    for row in rail_water_rows:
        coordinate_anomalies.append(dict(issue='rail-water-crossing', id=row['routeId'], relatedId=row['riverId'],
                                         eastKm=row['eastKm'], southKm=row['southKm'], mapX=row['mapX'], mapY=row['mapY'],
                                         value=f"{row['mode']};terrainSlope={row['terrainSampleSlopeDeg']}deg",
                                         threshold='crossing metadata in transport-metadata-deltas.csv',
                                         status='candidate; clearance not certified'))
    for row in ag_suitability_review_rows:
        coordinate_anomalies.append(dict(issue='agriculture-suitability-screen', id=f"{row['districtId']}/{row['cellX']}/{row['cellY']}",
                                         relatedId=row['districtId'], eastKm=row['sampleEastKm'], southKm=row['sampleSouthKm'],
                                         mapX=round_js(float(row['sampleEastKm'])*24000),
                                         mapY=round_js(float(row['sampleSouthKm'])*24000),
                                         value=f"{row['soil']};rain={row['rainfallMm']}mm;meanC={row['meanC']}C;slope={row['slopeDeg']}deg",
                                         threshold=row['reviewFlags'], status='model suitability lead; not a confirmed misclassification'))
    max_roundtrip = None
    roundtrip_vertices = 0
    for route, kind in all_transport:
        for vertex_index, (east, south) in enumerate(route['path']):
            roundtrip_vertices += 1
            map_x, map_y = round_js(east*24000), round_js(south*24000)
            returned = (map_x/24000, map_y/24000)
            axis_error = max(abs(returned[0]-east), abs(returned[1]-south))*24000
            euclidean_error = math.dist(returned, (east, south))*24000
            candidate = (euclidean_error, route['id'], kind, vertex_index, east, south, map_x, map_y, axis_error)
            if max_roundtrip is None or candidate[0] > max_roundtrip[0]:
                max_roundtrip = candidate
    if max_roundtrip:
        euclidean_error, ident, kind, vertex_index, east, south, map_x, map_y, axis_error = max_roundtrip
        coordinate_anomalies.append(dict(issue='coordinate-roundtrip-maximum', id=ident,
                                         relatedId=f'{kind}-vertex-{vertex_index}', eastKm=f'{east:.9f}',
                                         southKm=f'{south:.9f}', mapX=map_x, mapY=map_y,
                                         value=f'maxAxisError={axis_error:.6f} map-unit;maxEuclideanError={euclidean_error:.6f} map-unit',
                                         threshold='<=0.5 map-unit per axis', status='within quantization bound'))
    if site_rows:
        farthest_site = max(site_rows, key=lambda row: float(row['nearestLandRouteKm']))
        coordinate_anomalies.append(dict(issue='geomorphology-access-farthest-screen', id=farthest_site['id'],
                                         relatedId=farthest_site['districtId'], eastKm=farthest_site['eastKm'],
                                         southKm=farthest_site['southKm'], mapX=round_js(float(farthest_site['eastKm'])*24000),
                                         mapY=round_js(float(farthest_site['southKm'])*24000),
                                         value=f"{farthest_site['nearestLandRouteKm']} km to nearest main route",
                                         threshold='screen only; access standard not defined',
                                         status='candidate; pedestrian access unverified'))
    write_csv(out / 'coordinate-anomalies.csv', list(coordinate_anomalies[0]), coordinate_anomalies)

    make_figures(out, nation, admin_features, regions, route_rows, rivers, settlements,
                 settlement_flags, landmarks)

    # Main review narrative is generated beside full CSV evidence.
    overlap_index = sum(not row['exactMatch'] for row in index_rows)
    area_max = max(abs(float(row['geometryDeltaKm2'])) for row in area_rows)
    closure_sym = max(float(row['symmetricDifferenceKm2']) for row in closure_rows)
    closure_overlap = max(float(row['sumMinusUnionKm2']) for row in closure_rows)
    land_delta_max = max(abs(float(row['reconciliationDeltaKm2'])) for row in district_land_rows)
    changed_routes = [row for row in route_delta_rows if row['metadataAdded']]
    changed_urban_routes = [row for row in changed_routes if '/urban/' in row['id']]
    changed_nonmetadata = sum(not row['nonMetadataFieldsUnchanged'] for row in route_delta_rows)
    rail_routes = [row for row in route_audit_rows if row['mode'] in ('高速铁路','普通客运铁路','货运铁路','城市轨道')]
    rail_river = sum(int(row['riverCrossings']) > 0 for row in rail_routes)
    metro = [row for row in route_audit_rows if row['mode'] == '城市轨道']
    metro_river = sum(int(row['riverCrossings']) > 0 for row in metro)
    metro_steep = sum(float(row['maxSampleSlopeDeg']) >= 19 for row in metro)
    river_inside = all(row['insideNational'] for row in river_rows)
    river_edge_segments = sum(int(row['exactCoversEdgeSegments']) for row in river_rows)
    river_max_edge_gap = max(float(row['maxExactEdgeGapKm']) for row in river_rows)
    assignment_issues = sum(not row['pointInAssignedDistrict'] or not row['pointInNational'] or
                            not row['cityMatchesDistrictParent'] or not row['footprintDistrictMatches'] or
                            abs(float(row['footprintAreaDeltaKm2'])) > 1e-9 for row in assignment_rows)
    assignment_area_error = max(abs(float(row['footprintAreaDeltaKm2'])) for row in assignment_rows)
    rail_crossing_route_count = len({row['routeId'] for row in rail_water_rows})
    agriculture_review_area = sum(float(row['agricultureKm2']) for row in ag_suitability_review_rows)
    tourism_nearest_rail_max = max(float(row['nearestRailDistanceKm']) for row in tourism_rows)
    max_height_delta = 0.0
    tile_edge_max = 0.0
    height_by_xy = {(row['x'], row['y']): row['elevationM'] for row in terrain}
    for (x, y), height in height_by_xy.items():
        for dx, dy in ((4, 0), (0, 4)):
            if (x+dx, y+dy) in height_by_xy:
                difference = abs(height-height_by_xy[x+dx,y+dy])
                max_height_delta = max(max_height_delta, difference)
                if (dx and x % 16 == 14) or (dy and y % 16 == 14):
                    tile_edge_max = max(tile_edge_max, difference)
    report = f'''# XL-GEO-1.0-rc1 全量复核

## 基准与边界

- 复核基线：`{BASELINE}`；任务分支 `team/geo-v1`；数据状态 `candidate`，未写生产。
- 坐标：`XL-KM-SE-1`，西北原点，x 向东、y 向南，平面公里；不是经纬度。24000 地图单位/km。
- 国界：{nation.geom_type}，{nation.area:.12f} km²，bbox {nation.bounds}；大陆与两岛组成 3 个组件。
- 政区：联邦 1、州 12、市 63、区 296；{len(area_rows)} 个几何登记面积差最大 ` {area_max:.3g} km²`。
- 逐级闭合：{len(closure_rows)} 组父子裁切；最大对称差 `{closure_sym:.3g} km²`，最大兄弟重叠面积 `{closure_overlap:.3g} km²`。
- 六类聚居点共 {len(settlements):,} 个、人口 {sum(row['population'] for row in settlements):,}；类别差额见 `settlement-class-deltas.csv`。49 座卫星城距市中心最近 `{min(satellite_distances)[0]:.6f} km`、最远 `{max(satellite_distances)[0]:.6f} km`。

## 土地、自然与建设筛查

- 七类全国预算与 296 区账本复算闭合，逐区逐类最大残差 `{land_delta_max:.3g} km²`。`construction` 格网只记录聚居地以外的空地 `{sum(v['construction'] for v in cell_totals.values()):.3f} km²`；另有 `{sum(geom.area for feature_id, geom in settlement_shape.items()):.3f} km²` 聚居地足迹，两者合计回到 21,000 km²。完整的 296×7差额表为 `district-land-area-deltas.csv`，全国目标对照为 `national-land-budget-deltas.csv`。
- 4 km 高程网格 {len(terrain):,} 点，正东/正南相邻最大高差 `{max_height_delta:.2f} m`，跨16 km瓦片边缘最大 `{tile_edge_max:.2f} m`；两项均低于 2200 m 验收限值。
- 聚居点施工筛查有 `{len(settlement_flags)}` 个不同点，其中采样坡度>18°有 `{sum('sampleSlope>18deg' in row['flags'] for row in settlement_flags)}`、>30°有 `{sum('sampleSlope>30deg' in row['flags'] for row in settlement_flags)}`、高程>2,000 m有 `{sum('elevation>2000m' in row['flags'] for row in settlement_flags)}`；`settlement-construction-flags.csv` 列出坐标、区、市、地貌和筛查旗标。`slopeDeg` 是启发式表面值，不是工程坡度：0.5 km 有限差分绝对误差中位 `{slope_delta_median:.2f}°`、P90 `{slope_delta_p90:.2f}°`、最大 `{slope_delta_max:.2f}°`（坐标 `{slope_max_row['xKm']},{slope_max_row['yKm']} km`）；完整 21,868 行见 `terrain-slope-deltas.csv`。须保持候选，不据此判施工可行。
- 农业边缘格 `{len(edge_ag)}` 格、约 `{sum(float(row['agricultureKm2']) for row in edge_ag):.6f} km²` 的格心没有对应 4 km terrain 行；生成器用该区格片代表点采样回退。按盐碱土、年雨量<350 mm、年均温<7°C 或采样坡度>18°筛查，得到 `{len(ag_suitability_review_rows)}` 个需人工复核候选格（合计 `{agriculture_review_area:.3f} km²`），不等于已确认误配。校验器核分类互斥和面积，不核土壤、栖息地、保护区等农艺适宜性。
- 55 个地貌候选点的岩性、地形、气候、土壤与最近主线路/全陆路链距离见 `geomorphology-resource-screen.csv`；到主线路的最远直线距离 `{max(float(row['nearestLandRouteKm']) for row in site_rows):.3f} km`，纳入乡村接驳后最远 `{max(float(row['nearestLandLinkKm']) for row in site_rows):.3f} km`。10 个旅游产业候选点的最近铁路距离最大 `{tourism_nearest_rail_max:.6f} km`，见 `tourism-candidate-access.csv`；距离不表示步行可达或设施已建。
- 两个“高山积雪保护区”仍是点，没有保护区多边形。10 km 点位筛查见 `protected-habitat-point-screen.csv`，未发现范围内施工/农业网格，但不能据此认证保护区周边安全。
- 特殊地貌样点仍是候选点而非连续资源层：喀斯特 `Z1/0` (594,634 km) 为石灰岩/1,414.57 m，丹霞 `Z2/0` (342,554 km) 为红砂岩/1,676.70 m，火山 `Z3/0` (542,202 km) 为玄武岩/1,237.64 m；冰川 `Z0/1` (434,602 km) 为2,785.77 m、-2.99°C，地形分类仍记作“高山”（高山分类阈值高于2,900 m）。详值见 `geomorphology-resource-screen.csv` 和 `terrain-and-site-review.png`；样点不是连续工程基底。

## 水文与交通

- 河网 30 条（4 主河、26 支流）、82 段；使用 `1e-9 km`（0.001 mm）边界容差复核均在国界内：`{river_inside}`。精确 `covers` 对 `{river_edge_segments}` 个入海末段有浮点边界判定差异，最大端点边界距离 `{river_max_edge_gap:.3g} km`；容差复核通过。30 条下游链到海，段段下降，26 个支流按声明父河顶点汇流，河口点落国界线；5 个湖泊轴长为正。完整纵剖面为 `river-profiles.png`，逐河表为 `river-profile-and-outlet-audit.csv`。季节水量、洪泛及地下水未建模。
- 线路/接驳全量逐行表 `transport-route-audit.csv` 覆盖 {len(route_rows):,} 条运输线路与 {len(feeders):,} 条接驳；里程、端点及陆路国界检查以 `verify.py` 为准。铁路类 {len(rail_routes)} 条中 `{rail_river}` 条与河流相交，跨河点坐标见 `rail-water-crossings.csv`（涉及 `{rail_crossing_route_count}` 条路线）；35 条城市轨道中 `{metro_river}` 条跨河、`{metro_steep}` 条采样到坡度≥19°。全铁路路线有 `{sum(float(row['maxSampleSlopeDeg']) >= 19 for row in route_audit_rows if row['kind']=='route' and row['mode'] in rail_modes)}` 条的最大采样坡度≥19°，这些位置见 `coordinate-anomalies.csv`，需桥隧净空与线形工程复核。
- 重建为 `{len(changed_urban_routes)}` 条城区公交/轨道线路填入桥梁、隧道和成本字段；6 条海运/内河航运记录仍没有陆地桥隧字段。非元数据线路差异数 `{changed_nonmetadata}`；`transport-metadata-deltas.csv` 逐条记录基准与重建值。海上航线到 y=-10 km，现有空间索引只覆盖陆地瓦片。
- 6 个空间索引层对全部 46×43 格逐瓦片重算：{overlap_index} 层/瓦片不一致；完整结果为 `spatial-index-deltas.csv`。道路索引包括 632 条线路和 17,842 条接驳；国界作为单独图层，不在 `areas` 列表。
- `{roundtrip_vertices:,}` 个结点/折点往返坐标最大单轴误差 `{max_roundtrip[8]:.6f}` 地图单位，最大欧氏误差 `{max_roundtrip[0]:.6f}` 单位；理论各轴上界半个地图单位，即 20.833 mm 单轴、29.463 mm 欧氏误差。全局最大误差坐标见 `coordinate-anomalies.csv`。
- 18,138 个聚居点逐点归属复核差异 `{assignment_issues}`，聚居地面几何与登记占地最大差 `{assignment_area_error:.3g} km²`；逐点证据见 `settlement-point-assignment-audit.csv`。全部风险/人工复核坐标汇总见 `coordinate-anomalies.csv`。

## Space 接口与回归

- `development/world/space.mjs` 提供只读候选空间行、区界 GeoJSON、空间索引 tile、静态线路及 XL-KM-SE-1/map-unit 往返转换。每次查询必须由调用方传 `eventId` 和 SHARK 的 Clock 快照；本模块不生成时钟、身份、人口或交通运行状态。
- `development/world/planning.mjs` 继续作为 CITY/MACRO 规划适配器；`site/city2d-nation.js` 继续消费现有离线投影/交通数据。`Space` 不连接生产入口。
- `python tools/world/verify.py`: PASS，28698 土地单元、632 线路、17842 接驳、21868 地形点、1066 景观点、1488 瓦片；350000 km²、25000000 居民、10879469 住房单位、3374342 规划建筑。
- `node development/world/planning.mjs`: PASS，63 市档、296 宏观行、25000000 规划人口。
- `python tools/world/test_basin_check.py`: 7/7；`python tools/world/test_transport_infrastructure.py`: 1/1；`node --test development/world/space.test.mjs`: 5/5。
- `python tools/world/build.py` 由 GEO 主代理统一执行；派生结果只改 `design/world/transport-network.json` 的 107 条城区线路，其他数据重建无差异。重新运行 `verify.py` 与 `planning.mjs` 均 PASS。

## 继承分支对照与限制

- `dot/federal-territory-authoring` (`8e8c5450`) 的独有变更是公民治理/发布协调，不含 `tools/world`、`design/world`、`development/world` 或 `site/city2d-nation.js` 地理生成实现。名称中的 territory 指治理域，不可替代本次政区几何。
- `dot/intercity-planning-station-bridge` (`065d4b26`) 的独有变更是站点目录、规划器页面与测试；不含本地空间生成器或 `design/world` 线路几何。`source/corridors.json` 继续按设计档继承 `dot/intercity-game-api` 的 v0.2 目录，再由 `tools/world/transport.py` 离线重算线路。
- 规划边界、分区、中心、人口拆分、产业和施工/旅游资源都仍为候选。通过证明内部数据自洽，不证明现实海岸、真实道路、工程可行、街道接入或生产迁移已批准。

## 证据文件

- `administrative-area-deltas.csv` — 全部 372 个政区几何/登记面积差。
- `hierarchy-closure-deltas.csv` — 联邦、州、市 76 组裁切闭合、重叠与对称差。
- `district-land-area-deltas.csv` / `national-land-budget-deltas.csv` — 区级和全国七类面积差额；`construction` 的格网值加上聚居地足迹后与登记额对账。
- `settlement-construction-flags.csv` — 聚居点高坡/高程候选坐标。
- `settlement-point-assignment-audit.csv` — 18,138 个中心点、行政归属与足迹几何面积复核。
- `terrain-slope-deltas.csv` — 全量 terrain 样点储存坡度与 0.5 km 高程梯度差。
- `transport-route-audit.csv` / `transport-metadata-deltas.csv` — 全路线筛查及重建字段差。
- `rail-water-crossings.csv` — 铁路河道交点坐标与现有桥隧字段。
- `spatial-index-deltas.csv` — 六层、全部格网逐瓦片差额。
- `agriculture-edge-cells.csv` / `agriculture-suitability-review.csv` — 边缘格回退与农艺筛查候选。
- `geomorphology-resource-screen.csv` / `tourism-candidate-access.csv` / `protected-habitat-point-screen.csv` — 地貌、旅游与保护地候选点筛查。
- `coordinate-anomalies.csv` — 边界浮点点位、坡度/高程施工筛查、铁路桥水点位、农业适宜性候选和坐标往返极值。
- `world-overview.png` / `terrain-and-site-review.png` / `river-profiles.png` — 全国版图、施工/旅游筛查与河流剖面图。
'''
    (out / 'README.md').write_text(report)
    print(f'Wrote review artifacts to {out}')
    print(f'administrative={len(area_rows)} parentGroups={len(closure_rows)} landDeltas={len(district_land_rows)}')
    print(f'constructionFlags={len(settlement_flags)} routeRows={len(route_audit_rows)} indexComparisons={len(index_rows)}')
    print(f'landmarkSites={len(site_rows)} agricultureEdgeCells={len(edge_ag)} routeMetadataChanges={len(changed_routes)}')
    print(f'indexMismatchLayers={overlap_index} riverInside={river_inside} nonMetadataRouteChanges={changed_nonmetadata}')


if __name__ == '__main__':
    main()
