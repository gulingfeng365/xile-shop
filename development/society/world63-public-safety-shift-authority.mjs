// Optional #534 adapter. Four approved applicants, paired by the existing
// economy's least-filled shift rule. No migration of a two-person database.
import {activatePilotLocalIdentity, approvedPilotIdentityBootstrap, readPilotLocalIdentity,
  registerApprovedPilotLocalProof} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {occupationCapacityPlan, populationGroup} from './world63-occupation-roster.mjs';
import {occupationCurrency, occupationEconomyScope, popPilotMode} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy, initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {createPilotSceneOwner, pilotSceneMap, pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {atDesk, city, deny, districtId, insideDoor, reporter, sector, startClock} from './world63-public-safety-authority.mjs';
import {safetyRole, safetyStation} from './world63-public-safety-planning.mjs';

export const shiftScope = Object.freeze({pilotId: 'trial-shifts-city1', epoch: 'synthetic.pop.safety.shifts.city1.v2',
  mode: popPilotMode, sceneVersion: 'private-pop-scene-multirole-v2'});
export const approvedShiftBootstrap = Symbol('signed-synthetic-multiscene-installation');
const {pilotId, epoch, mode, sceneVersion} = shiftScope;
export const unitId = 'pilot:' + pilotId + ':police';
const principal = 'server:' + pilotId;
const tag = {scope: occupationEconomyScope, formal: false};
export const windows = Object.freeze([480, 690].map(startMinute =>
  Object.freeze({startMinute, durationMinutes: shiftMs / 60000})));
const jobs = [
  ['base:0', 'local-10633-10692-0', 'road-890897205', 'intake'],
  ['base:3', 'local-10632-10694-0', 'road-891063833', 'team-lead'],
  ['base:1', 'local-10633-10693-0', 'road-890980521', 'patrol'],
  ['base:2', 'local-10633-10694-0', 'road-891063837', 'investigation']
];
// Exact base assignments. The first officer performs the existing 接听报案
// duty; it does not grant the separate proposed dispatcher occupation.
export const shiftJobs = Object.freeze(jobs.map(([roleKey, localId, home, task], index) => Object.freeze({
  roleKey, localId, home, index, actorIndex: 4800 + index, group: index % 2,
  certificate: 'pilot-' + task, task, slot: index < 2 ? 'desk' : 'field'
})));
export const shiftRealm = `(SELECT count(*) FROM pop_pilot_meta)=1
 AND EXISTS(SELECT 1 FROM pop_pilot_meta m JOIN pop_pilot_scene_v2_config c USING(pilot_id,epoch)
   WHERE m.pilot_id='trial-shifts-city1' AND m.epoch='synthetic.pop.safety.shifts.city1.v2'
   AND m.mode='isolated-nonplayer-v1' AND c.version='private-pop-scene-multirole-v2'
   AND c.capacity=4 AND c.employer_id='pilot:trial-shifts-city1:police')
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger')
   AND name NOT GLOB 'sqlite_*'
   AND NOT (type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')=
     'CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID')
   AND name NOT IN ('_cf_METADATA','d1_migrations','pop_pilot_meta')
   AND name NOT GLOB 'pop_pilot_identity_*' AND name NOT GLOB 'pop_pilot_economy_*'
   AND name NOT GLOB 'pop_pilot_scene_*' AND name NOT GLOB 'pop_pilot_duty_*'
   AND name NOT GLOB 'pop_pilot_safety_shift*')`;
export function matchShiftScope(scope) {
  return scope?.pilotId === pilotId && scope.epoch === epoch && scope.mode === mode &&
    scope.sceneVersion === sceneVersion;
}
export async function approvedScene(db, api) {
  if (!api || api.multiSceneVersion !== sceneVersion ||
      typeof api.roleWorkstation !== 'function' || typeof api.readMultiSceneConfig !== 'function') return false;
  const config = await api.readMultiSceneConfig(db, shiftScope);
  return config?.capacity === shiftJobs.length && config.employerId === unitId &&
    (await db.prepare('SELECT 1 AS admitted WHERE ' + shiftRealm).first())?.admitted === 1;
}

export async function bootstrapShifts(db, authority, approval, api, extension) {
  if (authority !== approvedShiftBootstrap || !matchShiftScope(approval) ||
      approval.approved !== true || !/^[A-Za-z0-9_.:-]{1,96}$/.test(approval.proofId ?? ''))
    return deny('shift-bootstrap-unauthorized');
  if (!await approvedScene(db, api)) return deny('multiscene-required');
  const referenced = ['identity_proofs', 'identity_records', 'identity_receipts', 'economy_head', 'economy_receipts',
    'scene_state', 'scene_receipts', 'duty_head', 'duty_binding', 'duty_receipt', 'safety_shifts',
    'safety_shift_actions'];
  const occupied = referenced.map(n => 'EXISTS(SELECT 1 FROM pop_pilot_' + n + ')').join(' OR ');
  if ((await db.prepare('SELECT ' + occupied + ' AS busy').first()).busy) return deny('shift-store-not-empty');

  const map = pilotSceneMap(), station = safetyStation(map, city, 'police');
  if (!station) return deny('police-station-unavailable');
  const site = {city, sector, plotId: station.plotId, floor: 1};
  // Optional command trial extends this fresh seed only. All proofs, offers,
  // budgets and receipts still come from one unmodified occupation authority.
  const rows = [...shiftJobs, {localId: reporter, home: 'road-890980525', actorIndex: 4804},
    ...(extension?.people ?? [])];
  const applicants = rows.filter(p => p.roleKey).length;
  const points = new Set();
  for (const j of rows) {
    const e = readLocalResidentEvidence({city, localId: j.localId});
    const siteStation = j.branch ? safetyStation(map, city, j.branch) : station;
    if (!siteStation || !e.ok || e.home.plotId !== j.home || e.mapIdentity.student ||
        !pilotScenePath(map, 'street', city, e.home.door, siteStation.door)) return deny('shift-residence-unverified');
    if (!shiftJobs.includes(j)) continue;
    const desk = api.roleWorkstation(map, site, j.roleKey);
    if (desk?.room !== station.room || !pilotScenePath(map, station.room, city, insideDoor, desk.position))
      return deny('shift-desk-unverified');
    points.add(JSON.stringify(desk.position));
  }
  if (points.size !== shiftJobs.length) return deny('shared-shift-desk');
  const plan = occupationCapacityPlan(), base = populationGroup(plan, city, districtId);
  if (!(base?.counts.unclassified >= rows.length)) return deny('population-unavailable');
  const group = populationGroup(plan, city, districtId, {minor: 0, retired: 0, unemployed: applicants,
    otherInactive: rows.length - applicants, unclassified: base.counts.unclassified - rows.length});
  group.pinned = {...group.counts, unemployed: 0};
  const members = [], wallets = [];
  for (const j of rows) {
    const {localId, actorIndex} = j;
    const proof = {source: 'synthetic-independent-civil-register', proofId: pilotId + ':' + actorIndex,
      proofRevision: 1, actorIndex, localId, generation: 1, city, districtId, homePlotId: j.home,
      originDistrictId: null, age: 35, education: 14, experience: 7, minWage: 12,
      certificates: j.roleKey ? j.certificates ?? [j.certificate] : [], employmentStatus: j.roleKey ? 'unemployed' : 'otherInactive',
      preferences: Array.from({length: 12}, (_, i) => j.roleKey && i === sector ? 1000 : 0)};
    const saved = await registerApprovedPilotLocalProof(db, shiftScope, proof, approvedPilotIdentityBootstrap);
    if (!saved.ok) return deny(saved.code);
    const on = await activatePilotLocalIdentity(db, {...shiftScope, localId, proofId: proof.proofId,
      proofRevision: 1, expectedRevision: 0, requestId: 'activate:' + j.actorIndex});
    if (!on.ok) return deny(on.code);
    if (!j.roleKey) continue;
    const i = await readPilotLocalIdentity(db, {...shiftScope, localId});
    if (!i.ok || i.formal || !i.certificates.includes(j.certificate)) return deny('unqualified-police-candidate');
    const wallet = 'pilot-wallet:' + localId;
    wallets.push({...tag, id: wallet, balance: 0});
    members.push({...tag, localId, cid: i.cid, generation: i.generation, identityRevision: i.revision, wallet});
  }
  const roles = shiftJobs.map(({roleKey: key}) => ({key, capacity: 1, verifiedIncumbents: 0,
    wagePerShift: safetyRole(key).modeledPay, currency: occupationCurrency}));
  const employer = {...tag, id: unitId, city, districtId, sector, revision: 1, capacity: roles.length,
    open: true, hiring: true, existing: true, institution: 'public', roles, worksite: site,
    funding: {kind: 'appropriation', sourceRef: pilotId + ':isolated-budget',
      amount: roles.reduce((n,r) => n + r.wagePerShift, 0), isolated: true, approved: true},
    desk: {source: 'mapped-default-service-point', room: station.room, position: atDesk}, shifts: windows, shiftMs};
  const seed = {...tag, epoch, groups: [group], employers: [employer, ...(extension?.employers ?? [])], wallets, members};
  const init = await initializeD1OccupationPilot(db, {requestedScope: occupationEconomyScope, pilotId,
    epoch, serverPrincipal: principal, plan, seed, additionalRoles: extension?.catalog});
  if (!init.ok) return deny(init.reason);
  const state = {stage: 'quiet', team: 0, serviceCount: 0, patrolCount: 0, intakeCount: 0, patrols: [0, 0]};
  if (extension) state.combined = extension.state;
  const [head, job] = await db.batch([
    db.prepare('INSERT INTO pop_pilot_duty_head SELECT ?,?,1,1,?,0 WHERE ' + shiftRealm +
      ' RETURNING world_version').bind(epoch, 'private-pop-duty-d1-v1', startClock),
    db.prepare('INSERT INTO pop_pilot_safety_shifts(epoch,body) SELECT ?,? WHERE ' + shiftRealm +
      ' RETURNING revision').bind(epoch, JSON.stringify(state))
  ]);
  return head.results[0]?.world_version === 1 && job.results[0]?.revision === 0 ?
    {ok: true, formal: false, synthetic: true, mappedSeats: points.size, placements: 0} : deny('shift-open-failed');
}

export function shiftOwners(db, nomination) {
  const proofs = new Map();
  const economy = createD1OccupationEconomy(db, {requestedScope: occupationEconomyScope, pilotId, epoch,
    serverPrincipal: principal, readAuthority: id => proofs.get(id)});
  const policy = {approvalId: pilotId, principal, syntheticOnly: true, workingAge: 18, retirementAge: 65,
    employers: [{id: unitId, city, districtId, sector, syntheticOnly: true, open: true,
      capacity: shiftJobs.length, roleCatalog: [], roles: shiftJobs.map(job => ({
        roleKey: job.roleKey, policy: {minAge: 20, minEducation: 12, minExperience: 2, rank: 3,
          openings: 1, capacity: 1, certificates: [job.certificate]}
      }))}]};
  if (nomination) policy.employers = [nomination.policy];
  const coordinator = createPilotOccupationCoordinator({
    openEconomy: () => economy, readPilotIdentity: readPilotLocalIdentity,
    readApprovedConfig: (_db, scope, person) => !nomination || person.localId === nomination.job.localId ?
      structuredClone(policy) : null,
    authorizeTransition(_db, scope, {person, decision, command}) {
      const j = nomination ? nomination.job : shiftJobs.find(q => person.localId === q.localId);
      if (!matchShiftScope(scope) || !j || !decision.ok || !person.certificates.includes(j.certificate) ||
          person.localId !== j.localId || command.named?.localId !== j.localId ||
          command.target?.employerId !== (nomination ? j.employerId : unitId) ||
          command.target.roleKey !== j.roleKey || command.expectedGroupRevision !== j.index) return false;
      const {requestId, authorityId, ...intent} = command;
      proofs.set(authorityId, {id: authorityId, scope: occupationEconomyScope, epoch, kind: 'transition',
        approved: true, intent, eligibilityVerified: true, qualificationVerified: true,
        assignmentAuthorized: true, materializedInSource: 0});
      return true;
    }
  });
  return {economy, coordinator, scene: createPilotSceneOwner(db, shiftScope, {sceneVersion})};
}
