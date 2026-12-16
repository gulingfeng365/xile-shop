import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metadata, districtAt, getSettlementSpace} from './space.mjs';

const fixtures = JSON.parse(readFileSync(new URL(
  './review/XL-GEO-1.0-rc1/r2-district-query-fixtures.json', import.meta.url,
), 'utf8'));
const context = {
  eventId: 'geo-r2/isolated-district-query-fixtures',
  clock: fixtures.clockContext,
};

test('R2 settlement center reconnects to one versioned district ID', () => {
  assert.equal(fixtures.datasetVersion, metadata.version);
  assert.equal(fixtures.sourceRevision, metadata.sourceRevision);
  assert.equal(fixtures.coordinateFrame, metadata.frame);
  const sample = fixtures.samples.find(row => row.caseId === 'YD-QL-04-interior-unique');
  assert.ok(sample);
  const settlement = getSettlementSpace(sample.candidateSettlementId, context);
  assert.ok(settlement);
  assert.deepEqual([settlement.eastKm, settlement.southKm], sample.pointEastSouthKm);
  assert.equal(settlement.districtId, sample.expectedDistrictId);
  const result = districtAt(...sample.pointEastSouthKm, context);
  assert.equal(result.districtId, sample.expectedDistrictId);
  assert.deepEqual(result.candidates, sample.expectedCandidates);
  assert.equal(result.ambiguous, false);
});

test('R2 shared district border returns both IDs without forced assignment', () => {
  const sample = fixtures.samples.find(row => row.caseId === 'YD-QL-04-shared-boundary-ambiguous');
  assert.ok(sample);
  const result = districtAt(...sample.pointEastSouthKm, context);
  assert.equal(result.districtId, null);
  assert.deepEqual(result.candidates, sample.expectedCandidates);
  assert.deepEqual(result.candidates, sample.sharedBoundaryDistrictIds);
  assert.equal(result.ambiguous, true);
});
