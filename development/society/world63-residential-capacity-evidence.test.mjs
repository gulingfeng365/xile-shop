import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planVerifiedInitialHouseholdBatch as plan, proposePublicFamilyFurnishing as propose }
 from './world63-residential-capacity-batch-planner.mjs';

const household = (n, size = 2) => ({
 householdId: 'group-' + n, memberCount: size, district: 'A', settlementClass: 'main', cohort: 'append',
 sourceClosed: true, noCurrentHousingConflict: true, currentLifecycleVerified: true, sourceDigest: 'a'.repeat(64)
});
const home = (n, beds = 2) => ({
 homeId: 'fixture-' + n, floorKey: 'road-' + n + ':2', actualIndependentBeds: beds, geometrySha: 'b'.repeat(64),
 district: 'A', settlementClass: 'main', liveGeometryVerified: true, noExistingRightsVerified: true,
 publicUseEligibleVerified: true, currentLayoutPersisted: true
});
const spare = () => ({ limit: 3, used: 0 });
const one = evidence => plan({ households: [household(1)], homes: [{ ...home(1), ...evidence }], quotaFor: spare });

test('public catalogue alternatives and proposals do not become stock when combined with old flags', async () => {
 const geometry = {
  geometryOnly: true, registeredPhysicalUnit: false, actualVacancy: null, actualOwnership: null,
  actualTenancy: null, actualOccupants: null, mayEnter: false, mayRegister: false, mayAllocate: false, maySignLease: false
 };
 const proposal = await propose({ floorKey: home(1).floorKey, householdSize: 2, currentlyVacantVerified: true,
  publicFurnishingApproved: true });
 assert.equal(proposal.actualIndependentBeds, 1);
 assert.equal(proposal.proposedIndependentBeds, 2);
 for (const evidence of [geometry, { ...proposal, actualIndependentBeds: proposal.proposedIndependentBeds },
    { scope: 'physical-layout-proposal-only' }, { geometryOnly: true }, { registeredPhysicalUnit: false }, { mayAllocate: false }, { actualLayoutPersisted: false },
    { currentOccupancyApproved: false }, { exclusiveGroup: 'road-2:2' }, { verifiedIndependentBeds: 1 }]) {
  const result = await one(evidence);
  assert.equal(result.households, 0);
  assert.equal(result.blocked[0].reason, 'no-verified-capacity-in-assigned-geography');
 }
});

test('unknown or occupied units cannot override the requirement for a verified vacant floor', async () => {
 for (const evidence of [{ currentlyVacantVerified: false }, { actualVacancy: false }, { actualVacancy: null },
    { actualOccupants: 1 }, { actualOccupants: null }, { actualTenancy: true }, { actualOwnership: true }]) {
  assert.equal((await one(evidence)).people, 0);
 }
 const valid = await one({ actualVacancy: true, actualOccupants: 0, registeredPhysicalUnit: true,
  geometryOnly: false, mayAllocate: true, verifiedIndependentBeds: 2, exclusiveGroup: home(1).floorKey });
 assert.equal(valid.people, 2);
 assert.equal(valid.authorizesWrite, false);
 assert.equal(valid.formalAssignments, 0);
 assert.equal(valid.selected[0].verifiedAreaM2, null);
});

test('a family never splits across undersized units or consumes a quota already used', async () => {
 const homes = [home(1), home(2, 1)];
 let r = await plan({ households: [household(1, 3)], homes, quotaFor: spare });
 assert.equal(r.people, 0);
 r = await plan({ households: [household(1), household(2)], homes: [home(1), home(2)],
  quotaFor: () => ({ limit: 2, used: 1 }) });
 assert.equal(r.people, 2);
 assert.equal(r.households, 1);
 assert.equal(r.blocked[0].reason, 'district-class-quota');
 const occupied = await plan({ households: [household(1)], homes, quotaFor: () => ({ limit: 2, used: 2 }) });
 assert.equal(occupied.people, 0);
 assert.equal(await plan({ households: [household(1)], homes: [home(1), { ...home(2), floorKey: home(1).floorKey }],
  quotaFor: spare }), null);
});

test('discard the whole read-only plan if the household or previously selected floor changed while awaiting quotas', async () => {
 for (const change of [
  (h, v) => { v.noExistingRightsVerified = false; },
  (h, v) => { v.actualOccupants = 1; },
  (h, v) => { v.geometrySha = 'c'.repeat(64); },
  (h, v) => { v.floorKey = home(2).floorKey; },
  h => { h.sourceClosed = false; },
  h => { h.memberCount = 1; },
  h => { h.sourceDigest = 'd'.repeat(64); }
 ]) {
  const households = [household(1), household(2)], homes = [home(1), home(2)];
  let calls = 0;
  const result = await plan({ households, homes, quotaFor: async () => {
   if (++calls === 2) change(households[0], homes[0]);
   return spare();
  } });
  assert.equal(calls, 2);
  assert.equal(result, null);
 }
});

test('a missing household or floor key cannot claim a quota or a distinct unit', async () => {
 for (const patch of [{ homeId: '' }, { floorKey: '' }, { floorKey: ' road-1:2' }]) {
  assert.equal((await one(patch)).households, 0);
 }
 const r = await plan({ households: [{ ...household(1), householdId: ' ' }], homes: [home(1)],
  quotaFor: () => assert.fail('invalid household must not reach quota lookup') });
 assert.equal(r.households, 0);
 assert.equal(r.blocked.length, 1);
});
