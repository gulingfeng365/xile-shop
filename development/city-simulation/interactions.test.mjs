import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCity } from './engine.mjs';
import { createBuildingInteractionProfile, interactWithBuilding } from './interactions.mjs';

test('functional buildings expose stable browser interaction profiles', () => {
  const city = generateCity({ seed: 'interaction-profile' });
  const building = city.buildings.find(item => item.use === 'retail');
  const profile = createBuildingInteractionProfile(building);
  assert.equal(profile.interactions.some(item => item.action === 'checkout'), true);
  assert.deepEqual(profile, createBuildingInteractionProfile(building));
  assert.equal(interactWithBuilding(profile, { requestId: 'enter-1', interactionId: profile.interactions[0].interactionId }).accepted, true);
  const office = city.buildings.find(item => item.use === 'office');
  const officeProfile = createBuildingInteractionProfile(office);
  assert.equal(interactWithBuilding(officeProfile, { requestId: 'staff-1', interactionId: officeProfile.interactions.find(item => item.access === 'permissioned').interactionId, role: 'public' }).accepted, false);
});
