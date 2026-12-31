import test from 'node:test';
import assert from 'node:assert/strict';
import { APPROVED_TERRITORY_ROWS, TERRITORY_APPROVAL_DIGEST } from './registry.mjs';
import { createApprovedTerritoryNationalState } from './national-adapter.mjs';

function baseline() {
  return Object.fromEntries(APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district').map((row, index) => {
    const population = 500 + index * 3;
    return [row.id, { population, housingUnits: Math.max(1, Math.round(population / 2.5)), jobs: Math.round(population * .5), employed: Math.round(population * .45), medianRent: 400 + index }];
  }));
}

test('creates a national state from the explicit approved 296-district baseline', () => {
  const state = createApprovedTerritoryNationalState({ startPeriod: '2026-01', seed: 'adapter-test', baseline: baseline() });
  assert.equal(state.city.regions.length, 296);
  assert.equal(state.territory.schema, 'xile-national-territory/1');
  assert.equal(state.territory.mode, 'approved-district');
  assert.equal(state.territory.approvalDigest, TERRITORY_APPROVAL_DIGEST);
  assert.equal(state.territory.electoralUseActivated, false);
  assert.equal(state.territory.territoryActivation, null);
});

test('refuses to invent a national baseline', () => {
  assert.throws(() => createApprovedTerritoryNationalState({ startPeriod: '2026-01' }), /baseline is required/);
  assert.throws(() => createApprovedTerritoryNationalState({ startPeriod: '2026-01', baseline: {} }), /missing district/);
});
