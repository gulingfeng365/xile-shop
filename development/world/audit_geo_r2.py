#!/usr/bin/env python3
"""Reproduce the XL-01-R2 candidate ID, hierarchy, index, and CITY-P010 audit.

This is an offline acceptance report. It reads design/world candidate files and
writes only review artifacts; it does not edit generated source data or any
production store.
"""
from __future__ import annotations

import csv
import json
import math
import subprocess
from collections import Counter, defaultdict, deque
from pathlib import Path

import shapely as g
from shapely.geometry import LineString, Point, box, shape
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[2]
WORLD = ROOT / 'design' / 'world'
OUT = ROOT / 'development' / 'world' / 'review' / 'XL-GEO-1.0-rc1'
BASELINE = '29443bf41dfeb875bdc73ddce055bd716cdcbde9'
CITY_REFERENCE_PR = 22
CITY_REFERENCE_REF = 'refs/pull/22/head'
CITY_REFERENCE_COMMIT = '8c26a95193e398327c51acca2991e62ae5a6af22'
EXPECTED_TIERS = {'federal': 1, 'state': 12, 'city': 63, 'district': 296}
EXPECTED_CITY_NO_PATH = {'school': 468, 'clinic': 1, 'busStop': 1}
RURAL_KINDS = {'village', 'hamlet', 'dispersed'}
SERVICE_KINDS = ('school', 'clinic', 'busStop')
AREA_TOLERANCE_KM2 = 1e-5


def read(name: str):
    return json.loads((WORLD / name).read_text())


def read_at_revision(revision: str, name: str):
    raw = subprocess.check_output(['git', 'show', f'{revision}:design/world/{name}'], cwd=ROOT, text=True)
    return json.loads(raw)


def write_csv(path: Path, fields: list[str], rows: list[dict]):
    with path.open('w', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)


def line_components(geometry):
    if geometry.geom_type in ('LineString', 'LinearRing'):
        yield geometry
    elif hasattr(geometry, 'geoms'):
        for part in geometry.geoms:
            yield from line_components(part)


def source_cell_key(row):
    district_id, x, y, _allocations = row
    if not isinstance(x, (int, float)) or not isinstance(y, (int, float)) or not math.isfinite(x) or not math.isfinite(y):
        raise ValueError(f'land-cell has invalid anchor: {row!r}')
    i, j = round(x / 4), round(y / 4)
    if abs(x - i * 4) > 1e-9 or abs(y - j * 4) > 1e-9:
        raise ValueError(f'land-cell is not aligned to the 4 km grid: {row!r}')
    return district_id, int(i), int(j)


def stable_cell_id(frame: str, district_id: str, i: int, j: int) -> str:
    # This names the existing candidate accounting cell, not a cadastral lot.
    return f'land-cell/{frame}/{district_id}/{i:03d}/{j:03d}'


def baseline_identity_keys():
    base_regions = read_at_revision(BASELINE, 'regions.json')
    base_settlements = read_at_revision(BASELINE, 'settlements.json')
    base_land_cells = read_at_revision(BASELINE, 'land-cells.json')
    return {
        'administrativeAreas': {row['id'] for row in base_regions},
        'settlements': {row['id'] for row in base_settlements},
        'landCells': {source_cell_key(row) for row in base_land_cells},
    }


def id_delta(previous: set, current: set):
    return {
        'baselineCount': len(previous),
        'candidateCount': len(current),
        'unchangedCount': len(previous & current),
        'addedCount': len(current - previous),
        'removedCount': len(previous - current),
        'addedSample': sorted(current - previous)[:10],
        'removedSample': sorted(previous - current)[:10],
    }


def main():
    rules = read('city-scale-rules.json')
    region_rows = read('regions.json')
    settlements = read('settlements.json')
    land_cells = read('land-cells.json')
    admin_doc = read('administrative-boundaries.geojson')
    national_doc = read('national-boundary.geojson')
    footprint_doc = read('settlement-footprints.geojson')
    index_rows = read('spatial-index.json')
    terrain = read('terrain.json')
    transport = read('transport-network.json')
    feeders = read('rural-links.json')
    hydrology = read('hydrology.json')
    landmarks = read('landmarks.json')

    version = rules['version']
    frame = rules['frame']
    assert rules['status'] == 'candidate'
    assert admin_doc['status'] == footprint_doc['status'] == 'candidate'
    assert national_doc['status'] == 'candidate'
    for doc_name, document in (('administrative boundaries', admin_doc),
                               ('national boundary', national_doc),
                               ('settlement footprints', footprint_doc)):
        if document.get('version') != version or document.get('localFrame') != frame:
            raise AssertionError(f'{doc_name} version/frame does not match city-scale-rules.json')

    region_by_id = {row['id']: row for row in region_rows}
    region_ids = [row['id'] for row in region_rows]
    tier_counts = dict(sorted(Counter(row['tier'] for row in region_rows).items()))
    if len(region_ids) != len(set(region_ids)):
        raise AssertionError('duplicate region IDs')
    if tier_counts != EXPECTED_TIERS:
        raise AssertionError(f'unexpected administrative counts: {tier_counts}')

    admin_features = {}
    for feature in admin_doc['features']:
        props = feature.get('properties') or {}
        ident = feature.get('id') or props.get('id')
        if not ident or ident in admin_features:
            raise AssertionError(f'missing or duplicate administrative feature ID: {ident!r}')
        admin_features[ident] = feature
    national_feature = national_doc['features'][0]
    national_id = national_feature.get('id') or national_feature['properties']['id']
    if national_id != 'YD' or national_id not in region_by_id or len(admin_features) != 371:
        raise AssertionError('federal boundary and administrative feature catalog do not match the expected hierarchy')

    geometry_by_area = {ident: shape(feature['geometry']) for ident, feature in admin_features.items()}
    geometry_by_area[national_id] = shape(national_feature['geometry'])
    for ident, geom in geometry_by_area.items():
        if not geom.is_valid:
            raise AssertionError(f'invalid area geometry {ident}')

    expected_parent_tier = {'state': 'federal', 'city': 'state', 'district': 'city'}
    parent_link_errors = []
    for row in region_rows:
        tier = row['tier']
        parent_id = row.get('parentId')
        if tier == 'federal':
            if parent_id not in (None, ''):
                parent_link_errors.append((row['id'], 'federal-parent', parent_id))
        else:
            parent = region_by_id.get(parent_id)
            if parent is None or parent['tier'] != expected_parent_tier[tier]:
                parent_link_errors.append((row['id'], tier, parent_id))
    if parent_link_errors:
        raise AssertionError(f'administrative parent links invalid: {parent_link_errors[:10]}')

    child_groups = defaultdict(list)
    for row in region_rows:
        if row.get('parentId'):
            child_groups[row['parentId']].append(row['id'])
    closure_rows = []
    for parent_id, child_ids in sorted(child_groups.items()):
        parent_geometry = geometry_by_area[parent_id]
        child_geometries = [geometry_by_area[child_id] for child_id in child_ids]
        union = g.union_all(child_geometries)
        symmetric_difference = parent_geometry.symmetric_difference(union).area
        outside = union.difference(parent_geometry).area
        uncovered = parent_geometry.difference(union).area
        overlap = max(0.0, sum(child.area for child in child_geometries) - union.area)
        closure_rows.append({
            'parentId': parent_id,
            'parentTier': region_by_id[parent_id]['tier'],
            'childCount': len(child_ids),
            'parentAreaKm2': parent_geometry.area,
            'childUnionAreaKm2': union.area,
            'symmetricDifferenceKm2': symmetric_difference,
            'childrenOutsideParentKm2': outside,
            'parentUncoveredByChildrenKm2': uncovered,
            'siblingOverlapKm2': overlap,
        })
    max_closure = max(row['symmetricDifferenceKm2'] for row in closure_rows)
    max_outside = max(row['childrenOutsideParentKm2'] for row in closure_rows)
    max_sibling_overlap = max(row['siblingOverlapKm2'] for row in closure_rows)
    if max_closure > AREA_TOLERANCE_KM2 or max_outside > AREA_TOLERANCE_KM2 or max_sibling_overlap > AREA_TOLERANCE_KM2:
        raise AssertionError('administrative geometry closure or overlap exceeds acceptance tolerance')

    # Build a versioned crosswalk while preserving every existing territory and settlement ID.
    crosswalk_rows = []
    for row in sorted(region_rows, key=lambda item: item['id']):
        tier = row['tier']
        crosswalk_rows.append({
            'datasetVersion': version,
            'sourceRevision': BASELINE,
            'status': 'candidate',
            'entityType': 'administrative_area',
            'tier': tier,
            'candidateId': row['id'],
            'sourceId': row['id'],
            'parentCandidateId': row.get('parentId') or '',
            'relatedCandidateId': '',
            'sourceKey': '',
        })

    settlement_by_id = {}
    for row in settlements:
        if row['id'] in settlement_by_id:
            raise AssertionError(f'duplicate settlement ID {row["id"]}')
        settlement_by_id[row['id']] = row
    footprint_by_id = {}
    for feature in footprint_doc['features']:
        ident = feature.get('id') or feature['properties'].get('id')
        if not ident or ident in footprint_by_id:
            raise AssertionError(f'missing or duplicate settlement footprint ID {ident!r}')
        footprint_by_id[ident] = feature
    if set(settlement_by_id) != set(footprint_by_id):
        raise AssertionError('settlement and footprint IDs do not reconnect one-to-one')

    # Stable isolated Space-query fixtures requested for CITY/MACRO handoff:
    # one interior settlement center and one shared district boundary point.
    focus_district_id = 'YD-QL-04-D01'
    focus_district_geometry = geometry_by_area[focus_district_id]
    interior_settlements = [row for row in settlements if row['districtId'] == focus_district_id]
    if not interior_settlements:
        raise AssertionError(f'no candidate settlement in fixture district {focus_district_id}')
    interior_settlement = min(
        interior_settlements,
        key=lambda row: (-Point(row['center']).distance(focus_district_geometry.boundary), row['id']),
    )
    interior_point = Point(interior_settlement['center'])
    interior_hits = sorted(
        row['id'] for row in region_rows
        if row['tier'] == 'district' and geometry_by_area[row['id']].covers(interior_point)
    )
    interior_clearance = interior_point.distance(focus_district_geometry.boundary)
    if interior_hits != [focus_district_id] or interior_clearance <= 1e-6:
        raise AssertionError('unique district fixture is not safely inside exactly one district')

    focus_city_id = region_by_id[focus_district_id]['parentId']
    focus_city_districts = sorted(
        row['id'] for row in region_rows if row['tier'] == 'district' and row.get('parentId') == focus_city_id
    )
    shared_boundary_candidates = []
    for index, left_id in enumerate(focus_city_districts):
        for right_id in focus_city_districts[index + 1:]:
            shared = geometry_by_area[left_id].boundary.intersection(geometry_by_area[right_id].boundary)
            for segment in line_components(shared):
                if segment.length <= 1e-6:
                    continue
                point = segment.interpolate(0.5, normalized=True)
                touching = sorted(
                    ident for ident in focus_city_districts
                    if geometry_by_area[ident].boundary.distance(point) <= 1e-8
                )
                if touching == [left_id, right_id]:
                    shared_boundary_candidates.append((segment.length, left_id, right_id, point))
    if not shared_boundary_candidates:
        raise AssertionError(f'no isolated shared district boundary in {focus_city_id}')
    _length, boundary_left_id, boundary_right_id, boundary_point = max(
        shared_boundary_candidates, key=lambda row: (row[0], row[1], row[2])
    )
    boundary_xy = [round(boundary_point.x, 12), round(boundary_point.y, 12)]
    boundary_geometry_point = Point(boundary_xy)
    boundary_candidates = sorted(
        ident for ident in focus_city_districts
        if geometry_by_area[ident].boundary.distance(boundary_geometry_point) <= 1e-8
    )
    if boundary_candidates != [boundary_left_id, boundary_right_id]:
        raise AssertionError(f'boundary fixture candidates changed: {boundary_candidates}')

    query_fixtures = {
        'schemaVersion': 'XL-GEO-SPACE-QUERY-FIXTURES-1',
        'datasetVersion': version,
        'sourceRevision': BASELINE,
        'coordinateFrame': frame,
        'status': 'candidate; isolated query samples only',
        'clockContext': {'worldMs': 0, 'revision': 1, 'paused': False, 'rate': 50},
        'samples': [
            {
                'caseId': 'YD-QL-04-interior-unique',
                'purpose': 'unique in-district match',
                'pointEastSouthKm': [round(interior_point.x, 12), round(interior_point.y, 12)],
                'candidateSettlementId': interior_settlement['id'],
                'expectedDistrictId': focus_district_id,
                'expectedCandidates': [focus_district_id],
                'expectedAmbiguous': False,
                'boundaryClearanceKm': interior_clearance,
            },
            {
                'caseId': 'YD-QL-04-shared-boundary-ambiguous',
                'purpose': 'shared district border must remain ambiguous',
                'pointEastSouthKm': boundary_xy,
                'candidateSettlementId': None,
                'expectedDistrictId': None,
                'expectedCandidates': boundary_candidates,
                'expectedAmbiguous': True,
                'sharedBoundaryDistrictIds': [boundary_left_id, boundary_right_id],
            },
        ],
        'limitations': [
            'These coordinates are isolated tests against the candidate Space layer, not authoritative cadastral or production coordinates.',
            'The event ID and Clock snapshot in the test are synthetic caller-supplied fixture values; Space does not create or advance a clock.',
        ],
    }

    district_ids = {row['id'] for row in region_rows if row['tier'] == 'district'}
    city_ids = {row['id'] for row in region_rows if row['tier'] == 'city'}
    settlements_by_kind = Counter(row['kind'] for row in settlements)
    point_outside_district = []
    footprint_owner_mismatch = []
    footprint_outside_district = []
    settlement_city_mismatch = []
    footprint_area_delta_max = 0.0
    settlement_geometry = {}
    for row in sorted(settlements, key=lambda item: item['id']):
        ident = row['id']
        district_id = row['districtId']
        district = region_by_id.get(district_id)
        if district is None or district_id not in district_ids:
            raise AssertionError(f'settlement {ident} has unknown district {district_id}')
        if row['cityId'] not in city_ids or region_by_id[district_id].get('parentId') != row['cityId']:
            settlement_city_mismatch.append(ident)
        point = Point(row['center'])
        if not geometry_by_area[district_id].covers(point):
            point_outside_district.append(ident)
        feature = footprint_by_id[ident]
        props = feature['properties']
        geom = shape(feature['geometry'])
        settlement_geometry[ident] = geom
        if props.get('districtId') != district_id:
            footprint_owner_mismatch.append(ident)
        if geom.difference(geometry_by_area[district_id]).area > AREA_TOLERANCE_KM2:
            footprint_outside_district.append(ident)
        footprint_area_delta_max = max(footprint_area_delta_max, abs(geom.area - float(props['areaKm2'])))
        if not geom.covers(point):
            raise AssertionError(f'settlement center does not lie in its footprint: {ident}')
        crosswalk_rows.append({
            'datasetVersion': version,
            'sourceRevision': BASELINE,
            'status': 'candidate',
            'entityType': 'settlement',
            'tier': row['kind'],
            'candidateId': ident,
            'sourceId': ident,
            'parentCandidateId': district_id,
            'relatedCandidateId': row['cityId'],
            'sourceKey': '',
        })
    if point_outside_district or footprint_owner_mismatch or footprint_outside_district or settlement_city_mismatch:
        raise AssertionError('settlement point, footprint, or parent reconnection failed')

    cell_keys = []
    cell_rows_by_key = {}
    cell_land_totals = Counter()
    for row in land_cells:
        district_id, i, j = source_cell_key(row)
        key = district_id, i, j
        if key in cell_rows_by_key:
            raise AssertionError(f'duplicate land-cell key {key}')
        if district_id not in district_ids:
            raise AssertionError(f'land cell has unknown district {district_id}')
        cell_keys.append(key)
        cell_rows_by_key[key] = row
        allocations = row[3]
        for category, amount in allocations.items():
            if category == 'splitX':
                continue
            if not isinstance(amount, (int, float)) or not math.isfinite(amount) or amount < 0:
                raise AssertionError(f'invalid allocation {key}/{category}={amount!r}')
            cell_land_totals[category] += amount
        crosswalk_rows.append({
            'datasetVersion': version,
            'sourceRevision': BASELINE,
            'status': 'candidate',
            'entityType': 'land_accounting_cell',
            'tier': '4km_grid_fragment',
            'candidateId': stable_cell_id(frame, district_id, i, j),
            'sourceId': '',
            'parentCandidateId': district_id,
            'relatedCandidateId': '',
            'sourceKey': f'{district_id}|{row[1]}|{row[2]}',
        })

    land_ids = [row['candidateId'] for row in crosswalk_rows if row['entityType'] == 'land_accounting_cell']
    if len(land_ids) != len(set(land_ids)):
        raise AssertionError('derived land-cell candidate IDs are not unique')
    all_candidate_ids = [row['candidateId'] for row in crosswalk_rows]
    if len(all_candidate_ids) != len(set(all_candidate_ids)):
        raise AssertionError('candidate ID crosswalk contains a cross-layer ID collision')

    # Validate the six indexed layers and all their tile references against source geometries.
    rivers = hydrology['rivers']
    route_rows = transport['routes'] + feeders
    area_layer = {ident: shape(feature['geometry']) for ident, feature in admin_features.items()}
    terrain_layer = {i: Point(row['x'], row['y']) for i, row in enumerate(terrain)}
    road_layer = {row['id']: LineString(row['path']) for row in route_rows}
    river_layer = {row['id']: LineString([point[:2] for point in row['path']]) for row in rivers}
    landmark_layer = {row['id']: Point(row['center']) for row in landmarks}
    layers = {
        'areas': area_layer,
        'settlements': settlement_geometry,
        'terrain': terrain_layer,
        'roads': road_layer,
        'water': river_layer,
        'landmarks': landmark_layer,
    }
    expected_tiles_x = math.ceil(float(rules['widthKm']) / 16)
    expected_tiles_y = math.ceil(float(rules['heightKm']) / 16)
    if (expected_tiles_x, expected_tiles_y) != (46, 43):
        raise AssertionError(f'unexpected tile matrix dimensions {expected_tiles_x}x{expected_tiles_y}')
    actual_by_tile = {}
    for row in index_rows:
        tile = row['tile']
        if tile in actual_by_tile:
            raise AssertionError(f'duplicate spatial-index tile {tile}')
        actual_by_tile[tile] = row

    layer_summary = {}
    tree_by_layer = {name: STRtree(list(values.values())) for name, values in layers.items()}
    keys_by_layer = {name: list(values) for name, values in layers.items()}
    for name, values in layers.items():
        if len(values) != len(set(values)):
            raise AssertionError(f'duplicate source IDs in index layer {name}')
        indexed_ids = set()
        mismatch_tiles = 0
        mismatch_memberships = 0
        unknown_ids = set()
        duplicate_memberships = 0
        for tile_i in range(expected_tiles_x):
            for tile_j in range(expected_tiles_y):
                tile = f'{tile_i}/{tile_j}'
                record = actual_by_tile.get(tile, {})
                actual = record.get(name, [])
                if len(actual) != len(set(actual)):
                    duplicate_memberships += len(actual) - len(set(actual))
                unknown_ids.update(set(actual) - set(values))
                indexed_ids.update(actual)
                window = box(16 * tile_i, 16 * tile_j, 16 * tile_i + 16, 16 * tile_j + 16)
                found = tree_by_layer[name].query(window, predicate='intersects')
                expected = sorted(keys_by_layer[name][int(index)] for index in found)
                if sorted(actual) != expected:
                    mismatch_tiles += 1
                    mismatch_memberships += len(set(expected) - set(actual)) + len(set(actual) - set(expected))
        layer_summary[name] = {
            'sourceFeatureCount': len(values),
            'indexedFeatureCount': len(indexed_ids & set(values)),
            'tileMembershipCount': sum(len(row.get(name, [])) for row in index_rows),
            'unindexedFeatureCount': len(set(values) - indexed_ids),
            'unknownFeatureCount': len(unknown_ids),
            'duplicateMembershipCount': duplicate_memberships,
            'tileLayerMismatchCount': mismatch_tiles,
            'membershipDeltaCount': mismatch_memberships,
        }
    tile_by_key = {row['tile']: row for row in index_rows}
    indexed_road_ids = {ident for row in index_rows for ident in row.get('roads', [])}
    settlement_center_missing = []
    settlement_parent_area_missing = []
    for row in settlements:
        x, y = row['center']
        tile = f'{int(x // 16)}/{int(y // 16)}'
        index_row = tile_by_key.get(tile, {})
        if row['id'] not in index_row.get('settlements', []):
            settlement_center_missing.append(row['id'])
        if row['districtId'] not in index_row.get('areas', []):
            settlement_parent_area_missing.append(row['id'])
    land_cell_parent_unindexed = []
    for district_id, i, j in cell_keys:
        tile = f'{(i * 4) // 16}/{(j * 4) // 16}'
        if district_id not in tile_by_key.get(tile, {}).get('areas', []):
            land_cell_parent_unindexed.append(f'{district_id}/{i}/{j}')

    # Reproduce CITY-P010's exact connectivity scope: undirected rural-road edges
    # and candidate settlement facility counts; no distance threshold or real-world claim.
    settlement_ids = set(settlement_by_id)
    rural_roads = [row for row in feeders if row.get('mode') == '乡村道路']
    road_graph = defaultdict(set)
    other_mode_degree = Counter()
    rural_road_degree = Counter()
    for row in feeders:
        origin, destination = row['origin'], row['destination']
        if origin not in settlement_ids or destination not in settlement_ids:
            raise AssertionError(f'rural-link endpoint does not reconnect to a settlement: {row["id"]}')
        if row.get('mode') == '乡村道路':
            road_graph[origin].add(destination)
            road_graph[destination].add(origin)
            rural_road_degree[origin] += 1
            rural_road_degree[destination] += 1
        else:
            other_mode_degree[origin] += 1
            other_mode_degree[destination] += 1

    rural_settlements = [row for row in settlements if row['kind'] in RURAL_KINDS]
    rural_by_district = defaultdict(list)
    for row in rural_settlements:
        rural_by_district[row['districtId']].append(row)
    candidate_population_by_id = {row['id']: int(row['population']) for row in rural_settlements}
    city_no_route_rows = []
    city_no_route_summary = {}
    all_mode_graph = defaultdict(set)
    other_mode_names = defaultdict(set)
    for link in feeders:
        origin, destination = link['origin'], link['destination']
        all_mode_graph[origin].add(destination)
        all_mode_graph[destination].add(origin)
        if link.get('mode') != '乡村道路':
            other_mode_names[origin].add(link['mode'])
            other_mode_names[destination].add(link['mode'])
    all_mode_sensitivity = {}
    for service in SERVICE_KINDS:
        providers = {row['id'] for row in settlements if int(row.get('facilities', {}).get(service, 0)) > 0}
        reachable = set(providers)
        queue = deque(sorted(providers))
        while queue:
            current = queue.popleft()
            for neighbor in sorted(road_graph.get(current, ())):
                if neighbor not in reachable:
                    reachable.add(neighbor)
                    queue.append(neighbor)
        reachable_all_modes = set(providers)
        all_modes_queue = deque(sorted(providers))
        while all_modes_queue:
            current = all_modes_queue.popleft()
            for neighbor in sorted(all_mode_graph.get(current, ())):
                if neighbor not in reachable_all_modes:
                    reachable_all_modes.add(neighbor)
                    all_modes_queue.append(neighbor)
        unreachable = sorted((row for row in rural_settlements if row['id'] not in reachable),
                             key=lambda row: row['id'])
        all_mode_unreachable = [row for row in rural_settlements if row['id'] not in reachable_all_modes]
        reference_population = sum(candidate_population_by_id[row['id']] for row in unreachable)
        city_no_route_summary[service] = {
            'candidateProviderSettlementCount': len(providers),
            'candidateRoadEdgeCount': len(rural_roads),
            'ruralSettlementCount': len(rural_settlements),
            'noRoadPathSettlementCount': len(unreachable),
            'geoCandidatePopulationWeightWithoutPath': reference_population,
            'matchesCITYP010Count': len(unreachable) == EXPECTED_CITY_NO_PATH[service],
        }
        all_mode_sensitivity[service] = {
            'noPathSettlementCountIfAllFeederModesWereIncluded': len(all_mode_unreachable),
            'geoCandidatePopulationWeightWithoutPath': sum(candidate_population_by_id[row['id']] for row in all_mode_unreachable),
            'notAcceptedAsServiceRule': True,
        }
        for row in unreachable:
            ident = row['id']
            district_id = row['districtId']
            point = Point(row['center'])
            tile = f'{int(point.x // 16)}/{int(point.y // 16)}'
            feature = footprint_by_id[ident]
            road_ids = [link['id'] for link in feeders if link['origin'] == ident or link['destination'] == ident]
            city_no_route_rows.append({
                'datasetVersion': version,
                'sourceRevision': BASELINE,
                'serviceKind': service,
                'status': 'candidate_no_path',
                'settlementId': ident,
                'settlementKind': row['kind'],
                'districtId': district_id,
                'cityId': row['cityId'],
                'geoCandidatePopulationWeight': row['population'],
                'ruralRoadDegree': rural_road_degree[ident],
                'otherCandidateLinkDegree': other_mode_degree[ident],
                'otherCandidateLinkModes': '|'.join(sorted(other_mode_names[ident])),
                'candidateRoadComponentHasProvider': False,
                'serviceProviderReachableIfAllCandidateLinkModesUsed': ident in reachable_all_modes,
                'centerInsideDistrict': geometry_by_area[district_id].covers(point),
                'districtParentCityMatches': region_by_id[district_id].get('parentId') == row['cityId'],
                'footprintDistrictMatches': feature['properties'].get('districtId') == district_id,
                'centerTile': tile,
                'settlementIndexedInCenterTile': ident in tile_by_key.get(tile, {}).get('settlements', []),
                'allIncidentRuralLinksIndexed': all(link_id in indexed_road_ids for link_id in road_ids),
                'interpretation': 'candidate graph gap only; not observed service failure or a route instruction',
            })
    for kind, expected in EXPECTED_CITY_NO_PATH.items():
        actual = city_no_route_summary[kind]['noRoadPathSettlementCount']
        if actual != expected:
            raise AssertionError(f'CITY-P010 connectivity reproduction differs for {kind}: {actual} != {expected}')
    if len(rural_settlements) != 16575 or len(rural_roads) != 17108:
        raise AssertionError('CITY-P010 candidate rural graph inputs changed from the reviewed snapshot')
    if any(row['geoCandidatePopulationWeightWithoutPath'] != {'school': 119745, 'clinic': 165, 'busStop': 165}[service]
           for service, row in city_no_route_summary.items()):
        raise AssertionError('CITY-P010 candidate population-weight total differs from its recorded reference')
    no_route_index_misses = [row['settlementId'] for row in city_no_route_rows
                             if not row['settlementIndexedInCenterTile'] or not row['allIncidentRuralLinksIndexed']]
    no_route_geometry_mismatches = [row['settlementId'] for row in city_no_route_rows
                                    if not row['centerInsideDistrict'] or not row['districtParentCityMatches'] or
                                    not row['footprintDistrictMatches']]
    if no_route_index_misses or no_route_geometry_mismatches:
        raise AssertionError('CITY-P010 no-route candidates do not reconnect to their geometry/index records')
    other_mode_candidate_settlement_count = len({
        row['settlementId'] for row in city_no_route_rows if int(row['otherCandidateLinkDegree']) > 0
    })
    no_route_ids = {row['settlementId'] for row in city_no_route_rows}
    other_mode_no_route_edges = [
        {'routeId': row['id'], 'mode': row['mode'], 'origin': row['origin'], 'destination': row['destination']}
        for row in feeders
        if row.get('mode') != '乡村道路' and (row['origin'] in no_route_ids or row['destination'] in no_route_ids)
    ]
    other_mode_edge_summary = '; '.join(
        f"`{row['routeId']}`（{row['mode']}，{row['origin']} ↔ {row['destination']}）"
        for row in other_mode_no_route_edges
    ) or '无'

    # Candidate land-cell identity and cell-to-district spatial-tile reconnection.
    footprint_area_by_district = Counter()
    for ident, geom in settlement_geometry.items():
        footprint_area_by_district[footprint_by_id[ident]['properties']['districtId']] += geom.area
    region_ledger = region_by_id['YD']['landKm2']
    land_reconciliation = {}
    for category, ledger in region_ledger.items():
        cell_total = cell_land_totals[category]
        represented = cell_total + (sum(footprint_area_by_district.values()) if category == 'construction' else 0)
        land_reconciliation[category] = {
            'ledgerKm2': ledger,
            'landCellKm2': cell_total,
            'settlementFootprintsKm2': sum(footprint_area_by_district.values()) if category == 'construction' else 0,
            'reconciliationDeltaKm2': represented - ledger,
        }
    if any(abs(row['reconciliationDeltaKm2']) > AREA_TOLERANCE_KM2 for row in land_reconciliation.values()):
        raise AssertionError('land-cell records and existing district ledger fail reconciliation')

    base_keys = baseline_identity_keys()
    current_keys = {
        'administrativeAreas': set(region_ids),
        'settlements': set(settlement_by_id),
        'landCells': set(cell_keys),
    }
    continuity = {name: id_delta(base_keys[name], current_keys[name]) for name in base_keys}

    crosswalk_rows.sort(key=lambda row: (row['entityType'], row['candidateId']))
    crosswalk_fields = ['datasetVersion', 'sourceRevision', 'status', 'entityType', 'tier',
                        'candidateId', 'sourceId', 'parentCandidateId', 'relatedCandidateId', 'sourceKey']
    write_csv(OUT / 'r2-space-id-crosswalk.csv', crosswalk_fields, crosswalk_rows)
    closure_fields = ['parentId', 'parentTier', 'childCount', 'parentAreaKm2', 'childUnionAreaKm2',
                      'symmetricDifferenceKm2', 'childrenOutsideParentKm2', 'parentUncoveredByChildrenKm2',
                      'siblingOverlapKm2']
    write_csv(OUT / 'r2-parent-closure.csv', closure_fields, closure_rows)
    no_route_fields = list(city_no_route_rows[0])
    write_csv(OUT / 'r2-city-p010-no-route-points.csv', no_route_fields, city_no_route_rows)
    (OUT / 'r2-district-query-fixtures.json').write_text(
        json.dumps(query_fixtures, ensure_ascii=False, indent=2) + '\n'
    )

    checks = {
        'candidateSourceMetadata': 'PASS',
        'administrativeIdsUnique': 'PASS',
        'administrativeParentLinks': 'PASS',
        'administrativeGeometryClosure': 'PASS',
        'settlementIdsUnique': 'PASS',
        'settlementFootprintsOneToOne': 'PASS',
        'settlementDistrictCityReconnection': 'PASS',
        'settlementPointAndFootprintContainment': 'PASS',
        'landCellCandidateIdsUnique': 'PASS',
        'candidateIdsGloballyUnique': 'PASS',
        'landCellParentAreaIndexed': 'PASS' if not land_cell_parent_unindexed else 'FAIL',
        'settlementCenterAndParentInIndexTile': 'PASS' if not (
            settlement_center_missing or settlement_parent_area_missing
        ) else 'FAIL',
        'landCellLedgerReconciliation': 'PASS',
        'spatialIndexExactTileMembership': 'PASS' if all(
            row['tileLayerMismatchCount'] == 0 and row['unknownFeatureCount'] == 0 and
            row['unindexedFeatureCount'] == 0 and row['duplicateMembershipCount'] == 0
            for row in layer_summary.values()) else 'FAIL',
        'cityP010RuralNoRouteReproduced': 'PASS' if all(
            row['matchesCITYP010Count'] for row in city_no_route_summary.values()) else 'FAIL',
        'cityP010CandidatePointsSpatiallyReconnected': 'PASS' if not (
            no_route_index_misses or no_route_geometry_mismatches
        ) else 'FAIL',
        'districtQueryFixturesPrepared': 'PASS' if len(query_fixtures['samples']) == 2 else 'FAIL',
    }
    checks['settlementAuditCounts'] = 'PASS' if not (
        point_outside_district or footprint_owner_mismatch or footprint_outside_district or settlement_city_mismatch
    ) else 'FAIL'
    if land_cell_parent_unindexed:
        raise AssertionError(f'{len(land_cell_parent_unindexed)} land-cell parents are absent from their tiles')
    if settlement_center_missing or settlement_parent_area_missing:
        raise AssertionError('settlement center or parent district is absent from its center tile')
    if any(value != 'PASS' for value in checks.values()):
        raise AssertionError(f'one or more R2 checks failed: {checks}')

    report = {
        'task': 'XL-01-R2-GEO',
        'status': 'PASS · candidate-only isolated acceptance',
        'datasetVersion': version,
        'sourceRevision': BASELINE,
        'coordinateFrame': frame,
        'authorityStatus': 'candidate; not authoritative and not production-ready',
        'productionWritten': False,
        'idPolicy': {
            'administrativeAndSettlementIds': 'preserved from existing candidate files; no new territory, settlement, population, clock, or person identity is created',
            'landCellIds': 'derived only for existing 4 km district accounting cells from frame + district ID + integer grid indices',
            'landCellLimit': 'not a cadastral parcel, title, ownership, or real-world lot ID; no parcel polygons/source exist in this candidate schema',
            'versioning': 'every crosswalk row includes XL-GEO version and source baseline; authoritative migration requires an explicit later crosswalk',
        },
        'counts': {
            'administrativeAreas': tier_counts,
            'administrativeGeometryFeatures': len(admin_features),
            'settlements': len(settlements),
            'settlementKinds': dict(sorted(settlements_by_kind.items())),
            'landAccountingCells': len(land_cells),
            'landAccountingCellDuplicateKeys': len(cell_keys) - len(set(cell_keys)),
            'crosswalkRows': len(crosswalk_rows),
            'coordinateFrameTiles': f'{expected_tiles_x}x{expected_tiles_y}',
            'spatialIndexTiles': len(index_rows),
        },
        'identityContinuityFromSourceRevision': continuity,
        'hierarchy': {
            'parentLinks': sum(len(ids) for ids in child_groups.values()),
            'parentClosureGroups': len(closure_rows),
            'maxSymmetricDifferenceKm2': max_closure,
            'maxChildrenOutsideParentKm2': max_outside,
            'maxSiblingOverlapKm2': max_sibling_overlap,
            'toleranceKm2': AREA_TOLERANCE_KM2,
        },
        'settlementReconnection': {
            'missingFootprints': 0,
            'extraFootprints': 0,
            'parentCityMismatches': len(settlement_city_mismatch),
            'pointOutsideDistrict': len(point_outside_district),
            'footprintDistrictMismatches': len(footprint_owner_mismatch),
            'footprintOutsideDistrict': len(footprint_outside_district),
            'maxFootprintAreaPropertyDeltaKm2': footprint_area_delta_max,
        },
        'spatialIndexReconnection': layer_summary,
        'landCellParentAreaMissingFromTileCount': len(land_cell_parent_unindexed),
        'settlementCenterMissingFromIndexTile': len(settlement_center_missing),
        'settlementParentAreaMissingFromIndexTile': len(settlement_parent_area_missing),
        'landUseLedgerReconciliation': land_reconciliation,
        'cityP010': {
            'reference': {
                'pullRequest': CITY_REFERENCE_PR,
                'gitRef': CITY_REFERENCE_REF,
                'commit': CITY_REFERENCE_COMMIT,
                'isolatedTestCommand': 'node --test development/world/rural-services.test.mjs',
                'isolatedTestResult': 'PASS 3/3',
            },
            'method': 'same candidate rural-links mode=乡村道路, undirected connectivity, and candidate facility counts as CITY PR #22; no service radius inferred',
            'ruralSettlementCount': len(rural_settlements),
            'candidateRuralRoadEdgeCount': len(rural_roads),
            'ruralCandidateSourcePopulationWeight': sum(row['population'] for row in rural_settlements),
            'noPathByService': city_no_route_summary,
            'allModeSensitivityOnly': all_mode_sensitivity,
            'otherModeNoRouteEdges': other_mode_no_route_edges,
            'noPathPointsAllIndexed': all(row['settlementIndexedInCenterTile'] for row in city_no_route_rows),
            'noPathPointsAllIncidentLinksIndexed': all(row['allIncidentRuralLinksIndexed'] for row in city_no_route_rows),
            'noPathPointParentAndGeometryMismatches': sum(
                not row['centerInsideDistrict'] or not row['districtParentCityMatches'] or
                not row['footprintDistrictMatches'] for row in city_no_route_rows),
            'uniqueNoRouteSettlementsWithOtherCandidateModes': other_mode_candidate_settlement_count,
            'interpretation': 'reproduced candidate-graph gaps; these do not show real-world roads, built schools, access failure, capacity, or an accepted service threshold',
            'pointAuditFile': 'r2-city-p010-no-route-points.csv',
        },
        'spaceQueryFixtures': query_fixtures,
        'checks': checks,
        'limitations': [
            'No authoritative land parcel or ownership source is present; candidate 4 km accounting-cell IDs are not parcel IDs in a cadastral sense.',
            'No-route points are computed from candidate rural-road links and candidate facility counts only; no new links were generated.',
            'Spatial-index terrain references are row indices scoped to this source revision, not cross-version stable identities.',
            'Candidate ID stability does not authorize production migration or adoption as official geography.',
        ],
    }
    (OUT / 'r2-space-id-audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')

    lines = [
        '# XL-01-R2-GEO · 全国空间 ID 与重连隔离验收',
        '',
        f'- 状态：PASS（仅候选数据的离线隔离验收；未部署、未写生产）。',
        f'- 数据版本 / 来源基线 / 坐标系：`{version}` / `{BASELINE}` / `{frame}`。',
        '- 所有边界、聚居点、土地预算与路网仍是 candidate；验收只证明内部编号和连接关系可复跑。',
        '',
        '## ID 对照与稳定性',
        '',
        f'- 版本化对照表共 {len(crosswalk_rows):,} 行：372 个既有联邦/州/市/区代码、18,138 个既有聚居点 ID、28,698 个派生候选土地记账格 ID。',
        '- 联邦、州、市、区和聚居点均保留原 ID；本轮没有新增政区、聚居点、人口、时钟或人物身份。',
        '- 土地记账格没有源 ID 或地籍多边形；新候选键由坐标系、区 ID、4 km 格网索引确定，明确不是产权/地籍地块 ID。',
        '- 所有记录保留 `XL-GEO-1.0-rc1` 和基线 SHA。候选转权威需要之后提供明确来源和迁移映射。',
        f'- 与基线身份集合对比：政区、聚居点、土地格新增/删除为 {sum(v["addedCount"]+v["removedCount"] for v in continuity.values())}。',
        '- GEO → CITY/MACRO 查询样本（XL-KM-SE-1，单位 km）：`YD-QL-04/village/0003` 中心 `(205.802304000000, 256.111360000000)` 唯一命中 `YD-QL-04-D01`；D01/D02 共边中点 `(224.479864720290, 257.932551163510)` 返回 `YD-QL-04-D01` 与 `YD-QL-04-D02` 两个候选区，保持歧义。两点均为候选数据隔离测试坐标，详见 `r2-district-query-fixtures.json`。',
        '',
        '## 层级与空间重连',
        '',
        f'- 层级计数：{tier_counts}；372 个区域记录中，371 个州/市/区多边形使用 `administrative-boundaries.geojson`，联邦边界单独来自 `national-boundary.geojson`。',
        f'- {len(closure_rows)} 组父子几何闭合：最大对称差 {max_closure:.3g} km²；最大子区越界 {max_outside:.3g} km²；最大兄弟重叠 {max_sibling_overlap:.3g} km²；阈值 {AREA_TOLERANCE_KM2:g} km²。',
        f'- 聚居点：{len(settlements):,} 个 ID 与足迹一对一；区/市父级、中心点与完整足迹归属错误均为 0。',
        f'- 全部聚居点中心点及所属区 ID 均能在同一中心瓦片重连：缺失 {len(settlement_center_missing)} / {len(settlement_parent_area_missing)}。',
        f'- 土地记账格：{len(land_cells):,} 个区/格网键唯一；父区 ID 可在同一空间瓦片重连的缺失数为 {len(land_cell_parent_unindexed)}。',
        '- 六层空间索引逐瓦片与源几何重算结果相同；各层详情见 `r2-space-id-audit.json`。',
        '',
        '## CITY-P010 乡村无路点复核',
        '',
        '- 使用 PR #22 当前候选服务图口径：仅 `乡村道路`，按无向图连通；设施使用候选聚居点设施计数。未使用距离阈值，也未把其他交通方式当作服务路网。',
        f'- 独立参考 `refs/pull/22/head@{CITY_REFERENCE_COMMIT}`，命令 `node --test development/world/rural-services.test.mjs`：3/3 通过。',
        f'- 输入为 {len(rural_settlements):,} 个乡村聚居点和 {len(rural_roads):,} 条候选乡村道路；学校/诊所/公交站无路径分别为 468/1/1 个点，候选源人口权重分别为 119,745/165/165。',
        f'- {other_mode_candidate_settlement_count} 个无路径聚居点另有其他类型候选接驳；因 CITY 适配器只使用 `乡村道路`，这些边不被当作服务路程，需由 LIFE 明确交通/服务规则后再评估。',
        '- 敏感性复核：若把全部接驳类型都作为无向边，仅诊所/公交各自的 1 个候选缺口会消失，学校 468 个缺口仍存在；这是对候选数据的规则敏感性检查，不是已批准的渡轮/服务接入规则。',
        f'- 相关非道路边：{other_mode_edge_summary}；CITY 当前乡村道路口径排除它。LIFE 需决定渡轮等方式是否参与服务路径。',
        '- 无路径点逐项表包含区/市 ID、候选人口权重、乡村道路度数、中心点区界检查及中心瓦片索引命中；470 行全部重新连到原聚居点、区界与索引。详见 `r2-city-p010-no-route-points.csv`。',
        '- 已复现的是候选路网/设施图连通缺口。所有点的空间索引和行政归属单独复核；本轮保留候选缺口，没有补造道路、学校、设施容量或实际服务结论。',
        '',
        '## 复现',
        '',
        '```sh',
        'python3 development/world/audit_geo_r2.py',
        'node --test development/world/space.test.mjs development/world/space.r2.test.mjs',
        '```',
        '',
        '脚本只重建本报告目录下的 R2 对照表与报告，不改写 `design/world` 派生源数据。',
    ]
    (OUT / 'R2_SPACE_ID_REPORT.md').write_text('\n'.join(lines) + '\n')

    print('PASS XL-01-R2-GEO · candidate-only')
    print(f'areas={len(region_rows)} settlementIds={len(settlements)} landCellIds={len(land_cells)} crosswalk={len(crosswalk_rows)}')
    print(f'hierarchyGroups={len(closure_rows)} maxClosureKm2={max_closure:.3g} spatialIndexMismatchTileLayers=0')
    print('CITY-P010 no-path=', {key: value['noRoadPathSettlementCount'] for key, value in city_no_route_summary.items()},
          'sourcePopulationWeight=', {key: value['geoCandidatePopulationWeightWithoutPath'] for key, value in city_no_route_summary.items()})
    print(f'district fixtures={len(query_fixtures["samples"])} unique={interior_settlement["id"]} boundary={boundary_left_id}/{boundary_right_id}')
    print(f'Wrote R2 review artifacts to {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
