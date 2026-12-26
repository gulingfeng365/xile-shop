// A single offline-approved appointment in a fresh, dedicated nonplayer
// rehearsal. The existing economy and identity owners retain all authority.
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {activatePilotLocalIdentity, approvedPilotIdentityBootstrap, registerApprovedPilotLocalProof,
  readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {occupationCapacityPlan, populationGroup} from './world63-occupation-roster.mjs';
import {occupationCurrency, occupationEconomyScope, popPilotMode} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy, initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {createPilotSceneOwner, pilotSceneMap, pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {atDesk, city, deny, districtId, insideDoor, sector, startClock} from './world63-public-safety-authority.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';
import {surveyField} from './world63-public-safety-field-operations.mjs';

export const fieldScope = Object.freeze({pilotId: 'trial-field-city1',
  epoch: 'synthetic.pop.safety.field.city1.v1', mode: popPilotMode});
const {pilotId, epoch, mode} = fieldScope;
export const approvedFieldBootstrap = Symbol('isolated-public-safety-field-approval');
export const matchFieldScope = s => s?.pilotId === pilotId && s.epoch === epoch && s.mode === mode;
const tag = {scope: occupationEconomyScope, formal: false};
const principal = 'server:' + pilotId;
// These are three alternative synthetic approvals, never the registered
// staffing of a city. Security here is a public building's entrance post.
// The shared sector-1 pilot has no private-enterprise payroll path.
const appointments = [
  ['extra:traffic-officer', 'traffic', 'local-10632-10694-1', 'road-891063833', 16, 'junction-duty'],
  ['extra:fire-inspector', 'inspection', 'local-10635-10693-1', 'road-890980529', 16, 'fire-inspection'],
  ['extra:security-guard', 'guard', 'local-10633-10692-1', 'road-890897205', 12, 'gate-watch']
];
export const fieldJobs = Object.freeze(appointments.map(([roleKey, kind, localId, home, wage, cert], n) =>
  Object.freeze({roleKey, kind, localId, home, wage, certificate: 'pilot-' + cert, actorIndex: 4900 + n,
    employerId: 'pilot:' + pilotId + ':' + kind, branch: kind === 'inspection' ? 'fire' : 'police'})));
export const guest = Object.freeze({localId: 'local-10634-10693-1', home: 'road-890980525', actorIndex: 4903});
export const fieldRealm = `(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(
  SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-field-city1' AND epoch='synthetic.pop.safety.field.city1.v1'
    AND mode='isolated-nonplayer-v1')
  AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger')
    AND name NOT GLOB 'sqlite_*'
    AND NOT (type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')=
      'CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID')
    AND name NOT IN ('_cf_METADATA','d1_migrations','pop_pilot_meta')
    AND name NOT GLOB 'pop_pilot_identity_*' AND name NOT GLOB 'pop_pilot_economy_*'
    AND name NOT GLOB 'pop_pilot_scene_*' AND name NOT GLOB 'pop_pilot_duty_*'
    AND name NOT GLOB 'pop_pilot_safety_field*')`;
export async function fieldDB(db) {
  try { return (await db.prepare('SELECT 1 AS ok WHERE ' + fieldRealm).first())?.ok === 1; }
  catch { return false; }
}

async function register(db, person) {
  const {localId, home: homePlotId, actorIndex, certificate} = person;
  const proof = {source: 'synthetic-independent-civil-register', proofId: pilotId + ':' + actorIndex,
    proofRevision: 1, localId, homePlotId, actorIndex, generation: 1, city, districtId, originDistrictId: null,
    age: 34, education: 14, experience: 6, minWage: 12, certificates: certificate ? [certificate] : [],
    employmentStatus: certificate ? 'unemployed' : 'otherInactive',
    preferences: Array.from({length: 12}, (_, n) => certificate && sector === n ? 1000 : 0)};
  const stored = await registerApprovedPilotLocalProof(db, fieldScope, proof, approvedPilotIdentityBootstrap);
  if (!stored.ok) return deny(stored.code);
  const activated = await activatePilotLocalIdentity(db, {...fieldScope, localId, proofId: proof.proofId,
    proofRevision: 1, expectedRevision: 0, requestId: 'admit:' + actorIndex});
  return activated.ok ? readPilotLocalIdentity(db, {...fieldScope, localId}) : deny(activated.code);
}

export async function bootstrapField(db, approval, authority) {
  const job = fieldJobs.find(j => j.roleKey === approval?.roleKey);
  if (authority !== approvedFieldBootstrap || !matchFieldScope(approval) || !job ||
      approval.approved !== true || !/^[a-zA-Z0-9_.:-]{1,96}$/.test(approval.proofId ?? '') ||
      ![0, 1].includes(approval.stock) || approval.budget !== job.wage ||
      approval.certificate !== job.certificate) return deny('field-approval-required');
  if (!await fieldDB(db)) return deny('field-store-required');
  const tables = ['identity_proofs', 'identity_records', 'identity_receipts', 'economy_head', 'economy_receipts',
    'duty_head', 'duty_binding', 'duty_receipt', 'scene_state', 'scene_receipts', 'safety_field', 'safety_field_log'];
  const occupied = tables.map(n => 'EXISTS(SELECT 1 FROM pop_pilot_' + n + ')').join(' OR ');
  if ((await db.prepare('SELECT ' + occupied + ' AS busy').first()).busy) return deny('field-store-not-empty');
  const map = pilotSceneMap(), station = safetyStation(map, city, job.branch);
  if (!station || !safetyRole(job.roleKey)?.isolatedProposedRole) return deny('field-station-unavailable');
  const rows = job.kind === 'guard' ? [job, guest] : [job];
  for (const p of rows) {
    const e = readLocalResidentEvidence({city, localId: p.localId});
    if (!e.ok || e.home.plotId !== p.home || e.mapIdentity.student ||
        !pilotScenePath(map, 'street', city, e.home.door, station.door) ||
        !pilotScenePath(map, station.room, city, insideDoor, atDesk)) return deny('field-residence-unverified');
  }
  // Plan long routes offline with the game's own pathfinder. Every movement
  // is still rechecked against the map, signals and the other occupant.
  const survey = surveyField(map, station, job);
  if (!survey) return deny('field-route-unavailable');
  const plan = occupationCapacityPlan(), base = populationGroup(plan, city, districtId);
  if (!(base?.counts.unclassified >= rows.length)) return deny('population-unavailable');
  const group = populationGroup(plan, city, districtId, {minor: 0, retired: 0, unemployed: 1,
    otherInactive: rows.length - 1, unclassified: base.counts.unclassified - rows.length});
  group.pinned = {...group.counts, unemployed: 0};
  const i = await register(db, job);
  if (!i.ok || i.formal || !i.certificates.includes(job.certificate)) return deny('field-qualification-missing');
  if (rows.length === 2) {
    const g = await register(db, guest);
    if (!g.ok || g.formal || g.cid === i.cid || g.employmentStatus !== 'otherInactive') return deny('guest-unverified');
  }
  const wallet = 'pilot-wallet:' + i.localId;
  const employer = {...tag, id: job.employerId, city, districtId, sector, revision: 1, capacity: 1,
    open: true, hiring: true, existing: true, institution: 'public',
    funding: {kind: 'appropriation', sourceRef: pilotId + ':isolated-' + job.kind,
      amount: approval.budget, isolated: true, approved: true},
    roles: [{key: job.roleKey, capacity: 1, verifiedIncumbents: 0, wagePerShift: job.wage, currency: occupationCurrency}],
    worksite: {city, sector, plotId: station.plotId, floor: 1},
    desk: {source: 'mapped-default-service-point', room: station.room, position: atDesk},
    shifts: [{startMinute: 480, durationMinutes: shiftMs / 60000}], shiftMs};
  const seed = {...tag, epoch, groups: [group], employers: [employer], wallets: [{...tag, id: wallet, balance: 0}],
    members: [{...tag, localId: i.localId, cid: i.cid, generation: i.generation, identityRevision: i.revision, wallet}]};
  const init = await initializeD1OccupationPilot(db, {requestedScope: occupationEconomyScope,
    pilotId, epoch, serverPrincipal: principal, plan, seed, additionalRoles: roleCatalogForSector(sector)});
  if (!init.ok) return deny(init.reason);
  const state = {stage: 'open', supplied: approval.stock, available: approval.stock};
  const [clock, opened] = await db.batch([
    db.prepare('INSERT INTO pop_pilot_duty_head SELECT ?,?,1,1,?,0 WHERE ' + fieldRealm +
      ' RETURNING world_version').bind(epoch, 'private-pop-duty-d1-v1', startClock),
    db.prepare('INSERT INTO pop_pilot_safety_field(epoch, role_key, survey, body) SELECT ?,?,?,? WHERE ' +
      fieldRealm + ' RETURNING revision').bind(epoch, job.roleKey, JSON.stringify(survey), JSON.stringify(state))
  ]);
  return clock.results[0]?.world_version === 1 && opened.results[0]?.revision === 0 ?
    {ok: true, formal: false, synthetic: true, placements: 0, attendance: 0, services: 0} : deny('field-open-failed');
}

export function fieldOwners(db, job) {
  const grants = new Map();
  const economy = createD1OccupationEconomy(db, {requestedScope: occupationEconomyScope, pilotId, epoch,
    serverPrincipal: principal, readAuthority: id => grants.get(id)});
  const policy = {approvalId: pilotId, principal, syntheticOnly: true, workingAge: 18, retirementAge: 65,
    employers: [{id: job.employerId, city, districtId, sector, syntheticOnly: true, open: true,
      capacity: 1, roleCatalog: roleCatalogForSector(sector), roles: [{roleKey: job.roleKey,
        policy: {minAge: 20, minEducation: 12, minExperience: 2, rank: 1, openings: 1, capacity: 1,
          certificates: [job.certificate]}}]}]};
  const coordinator = createPilotOccupationCoordinator({
    openEconomy: () => economy, readPilotIdentity: readPilotLocalIdentity,
    readApprovedConfig: (_db, scope, p) =>
      matchFieldScope(scope) && p.localId === job.localId ? structuredClone(policy) : null,
    authorizeTransition(_db, scope, {person, decision, command}) {
      if (!matchFieldScope(scope) || !decision.ok || person.localId !== job.localId ||
          !person.certificates.includes(job.certificate) || command.named?.localId !== job.localId ||
          command.target?.employerId !== job.employerId || command.target.roleKey !== job.roleKey ||
          command.expectedGroupRevision !== 0) return false;
      const {requestId, authorityId, ...intent} = command;
      grants.set(authorityId, {id: authorityId, scope: occupationEconomyScope, epoch, kind: 'transition',
        approved: true, intent, eligibilityVerified: true, qualificationVerified: true,
        assignmentAuthorized: true, materializedInSource: 0});
      return true;
    }
  });
  return {economy, coordinator, scene: createPilotSceneOwner(db, fieldScope)};
}
