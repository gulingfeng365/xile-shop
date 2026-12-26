// Only for a separately authorized, physically isolated nonplayer pilot.
// The occupation owner registers identities, offers jobs and verifies attendance.
// No browser input can supply an identity, qualification, funding or location.
import {
  activatePilotLocalIdentity, approvedPilotIdentityBootstrap,
  readPilotLocalIdentity, registerApprovedPilotLocalProof
} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {occupationCapacityPlan, populationGroup} from './world63-occupation-roster.mjs';
import {occupationCurrency, occupationEconomyScope, popPilotMode} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy, initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {createPilotSceneOwner, pilotSceneMap, pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';

export const safetyScope = Object.freeze({
  pilotId: 'trial-safety-city1', epoch: 'synthetic.pop.safety.city1.v1', mode: popPilotMode
});
export const approvedSafetyBootstrap = Symbol('approved-synthetic-safety-operator');
export const city = 1, districtId = 'YD-XL-02-D01', sector = 1;
export const officer = 'local-10633-10693-0', reporter = 'local-10634-10693-0';
export const employerId = 'pilot:trial-safety-city1:police', roleKey = 'base:0';
export const responseEmployer = 'pilot:trial-safety-city1:fire';
const responseProfiles = [
  {key: 'extra:firefighter', localId: 'local-10635-10693-0', home: 'road-890980529', index: 4702,
    wage: 16, certificates: ['pilot-fire-duty', 'pilot-flood-response'], workPoint: [107, 244]},
  {key: 'extra:rescue-worker', localId: 'local-10636-10692-0', home: 'road-890897218', index: 4703,
    wage: 14, certificates: ['pilot-flood-response'], workPoint: [704, 244]}
];
// One approved specialist per rehearsal. The shared two-person scene permits
// one additional worker besides the officer. Do not create a larger crowd.
export function responseProfile(roleKey) {
  const profile = responseProfiles.find(p => p.key === roleKey);
  return profile && structuredClone(profile);
}
export const atDesk = [420, 250], insideDoor = [420, 490];
export const startClock = Date.UTC(2026, 11, 24, 23, 30);
export const deny = reason => ({ok: false, formal: false, synthetic: true, reason, capabilities: []});
const {pilotId, epoch, mode} = safetyScope;
const role = safetyRole(roleKey), certificate = 'pilot-police-duty';
const tag = {scope: occupationEconomyScope, formal: false};
const policy = {
  approvalId: pilotId, principal: 'server:' + pilotId, syntheticOnly: true, workingAge: 18, retirementAge: 65,
  employers: [{
    id: employerId, city, districtId, sector, syntheticOnly: true, open: true, capacity: 1, roleCatalog: [],
    roles: [{roleKey, policy: {minAge: 20, minEducation: 12, minExperience: 2, rank: 1,
      openings: 1, capacity: 1, certificates: [certificate]}}]
  }]
};

function careerPolicy(person) {
  if (person.localId === officer) return structuredClone(policy);
  const p = responseProfiles.find(p => p.localId === person.localId);
  if (!p) return null;
  const cfg = structuredClone(policy), unit = cfg.employers[0];
  unit.id = responseEmployer;
  unit.roleCatalog = roleCatalogForSector(sector);
  unit.roles[0].roleKey = p.key;
  unit.roles[0].policy.certificates = p.certificates.slice();
  return cfg;
}

export const scopeMatches = s => s?.pilotId === pilotId && s.epoch === epoch && s.mode === mode;

// Reject any mixed store, not just aliases of the standard production binding.
// The deployment owner must also check the physical D1 UUID before attachment.
export const safetyRealm = `(SELECT COUNT(*) FROM pop_pilot_meta)=1
  AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-safety-city1'
             AND epoch='synthetic.pop.safety.city1.v1' AND mode='isolated-nonplayer-v1')
  AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger')
    AND name NOT GLOB 'sqlite_*' AND NOT (type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')='CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID') AND name NOT IN ('_cf_METADATA','d1_migrations','pop_pilot_meta')
    AND name NOT GLOB 'pop_pilot_identity_*' AND name NOT GLOB 'pop_pilot_economy_*'
    AND name NOT GLOB 'pop_pilot_scene_*' AND name NOT GLOB 'pop_pilot_duty_*'
    AND name NOT GLOB 'pop_pilot_safety_*')`;
export async function dedicatedSafetyDB(db) {
  return (await db.prepare('SELECT 1 AS ok WHERE ' + safetyRealm).first())?.ok === 1;
}

function personProof(localId, homePlotId, actorIndex, worker) {
  return {source: 'synthetic-independent-civil-register', localId, proofId: pilotId + ':' + actorIndex,
    proofRevision: 1, actorIndex, generation: 1, city, districtId, homePlotId, originDistrictId: null,
    age: worker ? 31 : 43, education: 14, experience: 5, minWage: 12,
    certificates: worker ? [certificate] : [], employmentStatus: worker ? 'unemployed' : 'otherInactive',
    preferences: Array.from({length: 12}, (_, i) => worker && i === sector ? 1000 : 0)};
}
const originalProofs = [
  personProof(officer, 'road-890980521', 4700, true),
  personProof(reporter, 'road-890980525', 4701, false)
];

// Privileged offline provisioning on a NEW, marked store only. No HTTP route.
export async function bootstrapSafetyPilot(db, approval, authority) {
  if (authority !== approvedSafetyBootstrap || !scopeMatches(approval) ||
      approval.approved !== true || !/^[A-Za-z0-9_.:-]{1,96}$/.test(approval.proofId ?? ''))
    return deny('safety-bootstrap-not-authorized');
  if (!await dedicatedSafetyDB(db)) return deny('not-a-safety-pilot');
  const tables = ['identity_proofs', 'identity_records', 'identity_receipts', 'economy_head', 'economy_receipts',
    'duty_head', 'duty_binding', 'duty_receipt', 'scene_state', 'scene_receipts', 'safety_state', 'safety_actions'];
  const occupied = tables.map(name => 'EXISTS(SELECT 1 FROM pop_pilot_' + name + ')').join(' OR ');
  if ((await db.prepare('SELECT ' + occupied + ' AS busy').first()).busy) return deny('pilot-not-empty');

  const map = pilotSceneMap(), station = safetyStation(map, city, 'police');
  if (!station) return deny('police-station-unavailable');
  const proofs = originalProofs.slice();
  const request = approval.response, profile = responseProfile(request?.roleKey);
  const rescuePost = profile && safetyStation(map, city, 'fire');
  const quantity = k => Number.isSafeInteger(k) && k >= 0 && k <= 4;
  if (request !== undefined) {
    if (!profile || !rescuePost || !quantity(request.fireKits) || !quantity(request.rescueKits) ||
        (!profile.certificates.includes('pilot-fire-duty') && request.fireKits !== 0) ||
        !pilotScenePath(map, rescuePost.room, city, atDesk, profile.workPoint))
      return deny('unapproved-response-crew');
    const proof = personProof(profile.localId, profile.home, profile.index, true);
    proof.certificates = profile.certificates;
    proofs.push(proof);
  }
  for (const p of proofs) {
    const r = readLocalResidentEvidence(p);
    if (!r.ok || r.home.plotId !== p.homePlotId || r.mapIdentity.student ||
        !pilotScenePath(map, 'street', city, r.home.door,
          p.localId === profile?.localId ? rescuePost.door : station.door))
      return deny('unverified-residence-or-path');
  }
  const plan = occupationCapacityPlan(), base = populationGroup(plan, city, districtId);
  if (!(base?.counts.unclassified >= proofs.length)) return deny('population-unavailable');
  const cohort = populationGroup(plan, city, districtId, {minor: 0, retired: 0, unemployed: proofs.length - 1,
    otherInactive: 1, unclassified: base.counts.unclassified - proofs.length});
  cohort.pinned = {...cohort.counts, unemployed: 0};
  for (const p of proofs) {
    const r = await registerApprovedPilotLocalProof(db, safetyScope, p, approvedPilotIdentityBootstrap);
    if (!r.ok) return deny(r.code);
    const activated = await activatePilotLocalIdentity(db, {...safetyScope, localId: p.localId,
      proofId: p.proofId, proofRevision: p.proofRevision, expectedRevision: 0, requestId: 'admit:' + p.actorIndex});
    if (!activated.ok) return deny(activated.code);
  }
  const i = await readPilotLocalIdentity(db, {...safetyScope, localId: officer});
  if (!i.ok || i.formal !== false || !i.certificates.includes(certificate)) return deny('civil-unverified');
  const wallet = 'pilot-wallet:' + officer;
  const employer = {...tag, id: employerId, city, districtId, sector, revision: 1,
    capacity: 1, open: true, hiring: true, existing: true, institution: 'public',
    funding: {kind: 'appropriation', sourceRef: pilotId + ':isolated-budget', amount: 100, isolated: true, approved: true},
    roles: [{key: roleKey, capacity: 1, verifiedIncumbents: 0, wagePerShift: role.modeledPay,
      currency: occupationCurrency, requiredService: 'police-case'}],
    worksite: {city, sector, plotId: station.plotId, floor: 1},
    desk: {source: 'mapped-default-service-point', room: station.room, position: atDesk},
    shifts: [{startMinute: 480, durationMinutes: shiftMs / 60000}], shiftMs};
  const seed = {...tag, epoch, groups: [cohort], employers: [employer],
    wallets: [{...tag, id: wallet, balance: 0}],
    members: [{...tag, localId: officer, cid: i.cid, generation: i.generation, identityRevision: i.revision, wallet}]};
  const state = {stage: 'quiet', serviceCount: 0, patrolCount: 0};
  if (profile) {
    const actor = await readPilotLocalIdentity(db, {...safetyScope, localId: profile.localId});
    if (!actor.ok || actor.formal || !profile.certificates.every(k => actor.certificates.includes(k)))
      return deny('unqualified-responder');
    const crewWallet = 'pilot-wallet:' + profile.localId;
    seed.wallets.push({...tag, id: crewWallet, balance: 0});
    seed.members.push({...tag, localId: profile.localId, cid: actor.cid, generation: actor.generation,
      identityRevision: actor.revision, wallet: crewWallet});
    seed.employers.push({...employer, id: responseEmployer,
      funding: {...employer.funding, sourceRef: pilotId + ':isolated-fire-budget', amount: 64},
      worksite: {...employer.worksite, plotId: rescuePost.plotId}, desk: {...employer.desk, room: rescuePost.room},
      roles: [{key: profile.key, capacity: 1, verifiedIncumbents: 0, wagePerShift: profile.wage,
        currency: occupationCurrency}]});
    const stock = {fire: request.fireKits, flood: request.rescueKits};
    state.response = {roleKey: profile.key, stock, supplied: {...stock}, used: {fire: 0, flood: 0},
      serviceCount: 0, stage: 'standby'};
  }
  const init = await initializeD1OccupationPilot(db, {requestedScope: occupationEconomyScope, pilotId,
    epoch, serverPrincipal: policy.principal, plan, seed, additionalRoles: roleCatalogForSector(sector)});
  if (!init.ok) return deny(init.reason);
  const r = await db.prepare('INSERT INTO pop_pilot_duty_head SELECT ?,?,1,1,?,0 WHERE ' +
    safetyRealm + ' RETURNING world_version').bind(epoch, 'private-pop-duty-d1-v1', startClock).first();
  if (r?.world_version !== 1) return deny('pilot-clock-unavailable');
  const open = await db.prepare('INSERT INTO pop_pilot_safety_state(epoch, body) SELECT ?,? WHERE ' +
    safetyRealm + ' RETURNING revision').bind(epoch, JSON.stringify(state)).first();
  return open?.revision === 0 ? {ok: true, formal: false, synthetic: true, seededJobs: 0,
    seededAttendance: 0, seededCases: 0} : deny('pilot-clock-unavailable');
}

// No grant survives a request. Coordinator and economy recheck the actual
// named applicant, civilian proof, active cohort, policy, vacancy and money.
export function safetyOwners(db) {
  const permissions = new Map();
  const economy = createD1OccupationEconomy(db, {requestedScope: occupationEconomyScope, pilotId, epoch,
    serverPrincipal: policy.principal, readAuthority: id => permissions.get(id)});
  const coordinator = createPilotOccupationCoordinator({
    openEconomy: () => economy, readPilotIdentity: readPilotLocalIdentity,
    readApprovedConfig: (_db, _scope, person) => careerPolicy(person),
    authorizeTransition(_db, scope, {person, decision, command}) {
      const unit = careerPolicy(person)?.employers[0];
      if (!scopeMatches(scope) || !unit || !decision.ok || command.named?.localId !== person.localId ||
          command.target?.employerId !== unit.id || command.target.roleKey !== unit.roles[0].roleKey) return false;
      const {requestId, authorityId, ...intent} = command;
      permissions.set(authorityId, {id: authorityId, scope: occupationEconomyScope, epoch,
        kind: 'transition', approved: true, intent, eligibilityVerified: true, qualificationVerified: true,
        assignmentAuthorized: true, materializedInSource: 0});
      return true;
    }
  });
  return {economy, coordinator, scene: createPilotSceneOwner(db, safetyScope)};
}
