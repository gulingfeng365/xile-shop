import assert from 'node:assert/strict';
import test from 'node:test';
import {admit, initializeStore, sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {responseEmployer, responseProfile, safetyScope} from './world63-public-safety-authority.mjs';
import {createSafetyPilot, readSafetyFrame} from './world63-public-safety-pilot.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

const fixture = {roleKey: 'extra:firefighter', fireKits: 1, rescueKits: 1};
const cmd = (s, requestId = crypto.randomUUID()) => ({requestId, selection: s.selection});
const get = (db, sql) => db.prepare(sql).first();
const total = async (db, table) => (await get(db, 'SELECT count(*) AS n FROM ' + table)).n;
const task = (db, op) => total(db, "pop_pilot_safety_actions WHERE op='" + op + "'");
const step = async (owner, s, op, q = cmd(s)) => {
  const next = await owner.action(op, q);
  assert.ok(next.ok && !next.formal && next.synthetic, op + ': ' + next.reason);
  assert.ok(next.worldMs >= s.worldMs && next.motionMs >= s.motionMs);
  assert.equal(next.wagesPaid, 0);
  if (s.response.unit && next.response.unit && op.startsWith('crew-') && next.worldMs - s.worldMs === 8000) {
    const delta = next.response.unit.walkedMetres - s.response.unit.walkedMetres;
    assert.ok(delta >= 0 && delta <= 32 * 8 / 24 + 1e-6, 'no teleport');
  }
  return next;
};
async function until(owner, s, expected) {
  for (let n = 0; n < 80; n++) {
    if (s.capabilities.includes(expected)) return s;
    assert.equal(s.capabilities.length, 1);
    s = await step(owner, s, s.capabilities[0]);
  }
  assert.fail('could not reach ' + expected);
}
function database(t) {
  const db = sqliteD1(':memory:');
  t.after(() => db.close());
  return db;
}

test('fire response, limited station inventory, verified return, second flood call on same shift', async t => {
  const db = database(t);
  await initializeStore(db);
  assert.ok((await admit(db, fixture)).ok);
  let owner = createSafetyPilot(db, safetyScope), s = await owner.view();
  const invoke = async op => { s = await step(owner, s, op); };
  const blocked = async op => assert.equal((await owner.action(op, cmd(s))).ok, false, op);
  const reach = async op => { s = await until(owner, s, op); };
  const reload = async () => {
    owner = createSafetyPilot(db, safetyScope);
    assert.deepEqual(await owner.view(), s);
  };
  assert.ok(!s.hired && !s.response.hired && !s.response.unit);
  await invoke('reporter-walk');
  await invoke('call-fire');
  assert.equal(s.response.incident.kind, 'fire');
  assert.equal(s.shortStaffed, true);
  await blocked('crew-apply');
  await reach('crew-apply');
  assert.equal(s.call.kind, 'hazard');
  assert.equal(s.call.arrivedAt, s.worldMs);
  assert.equal(s.response.hired, false);
  await blocked('assist-call');
  await blocked('crew-dispatch');
  const hire = cmd(s);
  s = await step(owner, s, 'crew-apply', hire);
  assert.ok((await owner.action('crew-apply', hire)).replayed);
  assert.ok(!(await owner.action('seek-work', hire)).ok);
  assert.ok(s.response.hired && !s.response.checkedInAt);
  await invoke('crew-start');
  await blocked('crew-check-in');
  await invoke('crew-commute');
  await reload();
  await reach('crew-check-in');
  assert.deepEqual(s.response.unit.position, [420,250]);
  assert.equal(s.response.unit.room, 'post-1-2:1');
  assert.equal(s.response.unit.crossedDoors, 2);
  assert.notEqual(s.officer.room, s.response.unit.room);
  await invoke('crew-check-in');
  assert.equal(s.response.checkedInAt, s.worldMs);
  assert.equal(await total(db, "pop_pilot_duty_receipt WHERE kind='checkin'"), 2);
  await invoke('crew-dispatch');
  await blocked('crew-issue');
  await blocked('crew-arrive');
  await reach('crew-issue');
  assert.deepEqual(s.response.unit.position, responseProfile(fixture.roleKey).workPoint);
  const requests = [cmd(s), cmd(s)];
  const pair = await Promise.all(requests.map(q => owner.action('crew-issue', q)));
  const index = pair.findIndex(v => v.ok);
  assert.equal(pair.filter(v => v.ok).length, 1);
  s = pair[index];
  assert.ok((await owner.action('crew-issue', requests[index])).replayed);
  assert.deepEqual(s.response.stock, {fire: 0, flood: 1});
  assert.equal(await task(db, 'crew-issue'), 1);
  await reach('crew-walk-field');
  await invoke('crew-walk-field');
  await reload();
  await blocked('crew-arrive');
  await blocked('crew-assist');
  await reach('crew-arrive');
  const target = s.response.unit.position, frame = await readSafetyFrame(db, safetyScope);
  const [x, y] = target;
  assert.equal(s.response.unit.room, 'street');
  assert.ok(!blocker('street', x, y, frame.map, true));
  assert.notEqual(pedestrianRoadPlace(frame.map.at(x,y), x, y), 'road');
  assert.ok(Math.hypot(x - s.officer.position[0], y - s.officer.position[1]) >= 36);
  await invoke('crew-arrive');
  await blocked('crew-return');
  await invoke('crew-assist');
  await blocked('crew-assist');
  await blocked('resolve-call');
  const finish = cmd(s);
  db.exec("CREATE TRIGGER pop_pilot_safety_service_outage BEFORE INSERT ON pop_pilot_duty_receipt WHEN NEW.kind='service' BEGIN SELECT RAISE(ABORT,'outage'); END;");
  await assert.rejects(owner.action('crew-complete', finish), /outage/);
  await reload();
  db.exec('DROP TRIGGER pop_pilot_safety_service_outage');
  s = await step(owner, s, 'crew-complete', finish);
  assert.equal(s.response.service.label, '火情处置');
  assert.equal(s.response.incident.completedAt - s.response.incident.assistedAt, 120000);
  assert.ok(!s.response.service.careProvided && s.response.service.careRequested &&
    !s.response.service.payable && !s.response.service.completedShift);
  assert.ok((await owner.action('crew-complete', finish)).replayed);
  assert.equal(s.serviceCount, 0);
  await blocked('resolve-call');
  await reach('crew-sign-return');
  assert.equal(s.response.unit.crossedDoors, 2);
  assert.equal(s.response.unit.room, 'post-1-2:1');
  assert.deepEqual(s.response.unit.position, [420,250]);
  assert.ok(s.response.unit.walkedMetres > 100);
  await reach('sign-return');
  await invoke('sign-return');
  assert.equal(s.serviceCount, 1);
  assert.ok(s.call.resolvedAt > s.response.incident.returnedAt);
  await blocked('call-fire');
  await invoke('call-flood');
  await reach('crew-dispatch');
  await blocked('crew-check-in');
  await reach('sign-return');
  await invoke('sign-return');
  await reload();
  assert.equal(s.response.service.label, '接应受困居民');
  assert.equal(s.response.service.missionClosed, false);
  assert.equal(s.response.serviceCount, 2);
  assert.equal(s.serviceCount, 2);
  assert.deepEqual(s.response.stock, {fire: 0, flood: 0});
  assert.ok(!s.capabilities.includes('call-fire') && !s.capabilities.includes('call-flood'));
  assert.ok(s.capabilities.includes('call-help'));
  assert.equal(await total(db, "pop_pilot_duty_receipt WHERE kind='service' AND employer_id='" + responseEmployer + "'"), 2);
  assert.equal(await total(db, "pop_pilot_duty_receipt WHERE kind='service' AND role_key='base:0'"), 2);
  assert.equal(await task(db, 'crew-dispatch'), 2);
  assert.equal(await task(db, 'crew-check-in'), 1);
  const final = await readSafetyFrame(db, safetyScope);
  assert.deepEqual(final.state.response.used, {fire: 1, flood: 1});
  assert.equal(final.state.response.incident.branch.points, 2);
  assert.equal(final.state.response.person.energy, 95);
  assert.equal(final.state.response.incident.care.healthChanged, false);
  assert.equal(final.state.response.incident.care.visibleInjury, false);
  const ledger = JSON.parse((await get(db, 'SELECT body FROM pop_pilot_economy_head')).body);
  assert.equal(ledger.assignments.length, 2);
  assert.equal(ledger.employers.reduce((n,e) => n + e.balance, 0), ledger.openingFunds);
  assert.equal(ledger.wallets.reduce((n,w) => n + w.balance, 0), 0);
  assert.doesNotMatch(JSON.stringify(s), /npc-pilot:|local-|actorScope|subjectScope|requestId/);
  console.log(JSON.stringify({post: s.response.station, commute: s.response.commute.walkedMetres,
    field: s.response.unit.walkedMetres, police: s.serviceCount, responses: s.response.serviceCount,
    consumed: final.state.response.used, wagesPaid: 0, formal: false}));
  db.exec('UPDATE pop_pilot_identity_records SET generation=2 WHERE actor_index=4702');
  assert.equal((await owner.view()).ok, false);
});

test('alternate authorized rescue worker has a distinct workplace and no fire credential', async t => {
  const db = database(t);
  await initializeStore(db);
  const assignment = {...fixture, roleKey: 'extra:rescue-worker'};
  assert.equal((await admit(db, assignment)).reason, 'unapproved-response-crew');
  assert.ok((await admit(db, {...assignment, fireKits: 0})).ok);
  const owner = createSafetyPilot(db, safetyScope);
  let s = await step(owner, await owner.view(), 'reporter-walk');
  assert.equal(s.response.role, '救援员');
  assert.ok(!s.capabilities.includes('call-fire'));
  s = await until(owner, await step(owner, s, 'call-flood'), 'crew-issue');
  assert.deepEqual(s.response.unit.position, [704,244]);
  s = await until(owner, s, 'sign-return');
  s = await step(owner, s, 'sign-return');
  assert.equal(s.response.service.label, '接应受困居民');
  assert.equal(s.response.serviceCount, 1);
  assert.ok(s.returnedAt > s.response.incident.returnedAt);
  assert.equal(await total(db, "pop_pilot_duty_receipt WHERE kind='service' AND role_key='extra:rescue-worker'"), 1);
});
