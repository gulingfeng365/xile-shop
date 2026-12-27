import test from 'node:test';
import assert from 'node:assert/strict';
import {
  metadata, districtAt, getDistrictBoundary, getNationalBoundary,
  getRoute, getSettlementSpace, getTile, toKm, toMap,
} from './space.mjs';

const context = {eventId: 'geo-test/read-1', clock: {worldMs: 0, revision: 1, paused: false, rate: 50}};

test('Space exposes the candidate coordinate frame and requires caller Clock context', () => {
  assert.equal(metadata.status, 'candidate');
  assert.equal(metadata.frame, 'XL-KM-SE-1');
  assert.equal(metadata.unitsPerKm, 24000);
  assert.throws(() => getSettlementSpace('YD-XL-XLC/main/0001'), /eventId/);
  assert.throws(() => getSettlementSpace('YD-XL-XLC/main/0001', {
    eventId: 'geo-test/bad-clock', clock: {worldMs: 1, revision: 1, paused: false, rate: 1},
  }), /Clock/);
});

test('Space settlement row carries stable geometry, ownership, and caller time', () => {
  const row = getSettlementSpace('YD-XL-XLC/main/0001', context);
  assert.equal(row.version, 'XL-GEO-1.0-rc1');
  assert.equal(row.sourceRevision, '29443bf41dfeb875bdc73ddce055bd716cdcbde9');
  assert.equal(row.worldMs, 0);
  assert.equal(row.districtId, 'YD-XL-XLC-YX');
  assert.deepEqual([row.eastKm, row.southKm], [328.89426, 347.903846]);
  assert.deepEqual(row.polygon[0], row.polygon.at(-1));
  assert.ok(row.areaKm2 > 0);
  assert.equal(districtAt(row.eastKm, row.southKm, context).districtId, row.districtId);
});

test('Space district and national boundaries retain GeoJSON polygon topology', () => {
  const district = getDistrictBoundary('YD-XL-XLC-YX', context);
  assert.equal(district.cityId, 'YD-XL-XLC');
  assert.ok(['Polygon', 'MultiPolygon'].includes(district.geometry.type));
  const national = getNationalBoundary(context);
  assert.equal(national.boundary.type, 'MultiPolygon');
});

test('Space tiles and route geometry are spatial reads only', () => {
  const tile = getTile(328.89426, 347.903846, context);
  assert.equal(tile.tile, '20/21');
  assert.ok(tile.layers.settlements.includes('YD-XL-XLC/main/0001'));
  const route = getRoute('T0000', context);
  assert.equal(route.route.id, 'T0000');
  assert.equal(route.route.mode, '高速铁路');
  assert.ok(route.route.path.length > 2);
  assert.equal(getRoute('unknown', context), null);
});

test('Space conversion round-trips within half a map unit', () => {
  const xy = [328.89426, 347.903846];
  const back = toKm(toMap(xy));
  assert.ok(Math.abs(back[0] - xy[0]) <= .5 / metadata.unitsPerKm);
  assert.ok(Math.abs(back[1] - xy[1]) <= .5 / metadata.unitsPerKm);
});

test('all geographic lookups check the caller context even when no row matches', () => {
  const paused = {...context, clock: {...context.clock, paused: true, rate: 0, worldMs: 1234}};
  for (const lookup of [
    c => getSettlementSpace('unknown', c),
    c => getDistrictBoundary('unknown', c),
    c => getTile(-100, 42, c),
    c => getRoute('unknown', c),
  ]) {
    assert.throws(() => lookup(undefined), /eventId/);
    assert.throws(() => lookup({...paused, clock: {...paused.clock, rate: 50}}), /Clock/);
    assert.equal(lookup(paused), null);
  }
  const row = getRoute('T0000', paused);
  assert.equal(row.worldMs, 1234);
  assert.equal(row.eventId, paused.eventId);
  assert.equal(paused.clock.worldMs, 1234);
});

test('an edited route or polygon copy cannot mutate the source geography', () => {
  const id = 'YD-XL-XLC/main/0001';
  const first = getSettlementSpace(id, context);
  const point = first.polygon[0].slice();
  first.polygon[0][0] = -999;
  assert.deepEqual(getSettlementSpace(id, context).polygon[0], point);
  const route = getRoute('T0000', context);
  const original = route.route.path[0].slice();
  route.route.path[0].fill(-1);
  assert.deepEqual(getRoute('T0000', context).route.path[0], original);
});
