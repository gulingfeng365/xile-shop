import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {admit, initializeStore, sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {city, officer, reporter, bootstrapSafetyPilot, safetyScope} from './world63-public-safety-authority.mjs';
import {overlaySafetyOfficer, stepSafety} from './world63-public-safety-duty.mjs';
import {safetyStation} from './world63-public-safety-planning.mjs';
import {createSafetyPilot, readSafetyFrame} from './world63-public-safety-pilot.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {legalAction} from './legal.mjs';

const request = () => crypto.randomUUID();
const a = safetyScope;
const input = (s, requestId = request()) => ({requestId, selection: s.selection});
const row = (db, sql) => db.prepare(sql).first();
const count = async (db, table) => (await row(db, 'SELECT count(*) AS n FROM ' + table)).n;
const act = async (owner, s, op, requestId) => {
  const next = await owner.action(op, input(s, requestId));
  assert.ok(next.ok, op + ': ' + next.reason);
  assert.equal(next.formal, false);
  return next;
};
async function walk(owner, state, op, limit = 60) {
  let n = 0;
  while (state.capabilities.includes(op) && n++ < limit) {
    const before = state.officer, h = state.motionMs;
    state = await act(owner, state, op);
    assert.equal(state.motionMs - h, 8000);
    const d = state.officer.walkedMetres - before.walkedMetres;
    assert.ok(d >= 0 && d <= 32 * 8 / 24 + 1e-6);
    if (op === 'walk-field' || op === 'walk-patrol') assert.ok(!state.call.arrivedAt || op === 'walk-patrol');
  }
  assert.ok(n < limit && n > 0, op + ' should reach a real point');
  return state;
}
test('isolated police shift: assignment, physical field operation, return, patrol and private service attribution', async t => {
  const root = mkdtempSync(join(tmpdir(), 'safety-case-')), path = join(root, 'trial.sqlite');
  let db = sqliteD1(path);
  const other = sqliteD1(path);
  t.after(() => { db.close(); other.close(); rmSync(root, {recursive: true, force: true}); });
  await initializeStore(db);
  db.exec(`CREATE TABLE _cf_KV (
        key TEXT PRIMARY KEY,
        value BLOB
      ) WITHOUT ROWID`);
  assert.equal((await bootstrapSafetyPilot(db, a, null)).ok, false);
  const boot = await admit(db);
  assert.deepEqual(boot, {ok: true, formal: false, synthetic: true, seededJobs: 0, seededAttendance: 0, seededCases: 0});
  assert.equal((await admit(db)).reason, 'pilot-not-empty');
  let owner = createSafetyPilot(db, a);
  const renew = () => { db.close(); db = sqliteD1(path); owner = createSafetyPilot(db, a); };
  let s = await owner.view();
  assert.ok(s.ok && !s.hired && !s.call);
  assert.equal(await count(db, 'pop_pilot_duty_receipt'), 0);
  assert.equal((await owner.action('reporter-walk', {...input(s), x: 42})).ok, false);
  assert.equal((await owner.action('call-help', input(s))).ok, false);
  s = await act(owner, s, 'reporter-walk');
  s = await act(owner, s, 'call-help');
  assert.ok(s.reporterOutside && s.shortStaffed && s.call.number === 1);
  assert.equal((await owner.action('review-call', input(s))).reason, 'action-unavailable');
  assert.equal((await owner.action('dispatch-call', input(s))).reason, 'action-unavailable');
  assert.deepEqual(s.capabilities, ['seek-work']);
  s = await act(owner, s, 'seek-work');
  assert.equal(s.wageOffer, 12);
  s = await act(owner, s, 'start-commute');
  s = await walk(owner, s, 'advance-commute');
  assert.equal(s.commute.crossedDoors, 2);
  assert.equal((await owner.action('check-in', input(s))).ok, false);
  for (let i = 0; i < 3; i++) s = await act(owner, s, 'wait-for-shift');
  s = await act(owner, s, 'check-in');
  assert.equal(s.checkedInAt, Date.UTC(2026, 11, 25));
  assert.equal(s.shortStaffed, false);
  assert.equal(await count(db, 'pop_pilot_duty_receipt'), 1);
  assert.equal((await owner.action('dispatch-call', input(s))).ok, false);
  const misplaced = await readSafetyFrame(db, a);
  const [x, y] = safetyStation(misplaced.map, city + 1, 'police').door;
  misplaced.state.call.location = {room: 'street', x, y};
  await assert.rejects(stepSafety(misplaced, 'review-call', request()), /case-action-refused/);
  assert.equal((await owner.view()).stage, 'queued');
  s = await act(owner, s, 'review-call');
  const ids = [request(), request()];
  const pair = await Promise.all([owner, createSafetyPilot(other, a)].map((o, i) =>
    o.action('dispatch-call', input(s, ids[i]))));
  assert.equal(pair.filter(v => v.ok).length, 1);
  const dispatchKey = ids[pair.findIndex(v => v.ok)];
  s = pair.find(v => v.ok);
  assert.equal((await owner.action('dispatch-call', input(s, dispatchKey))).replayed, true);
  assert.equal((await owner.action('arrive-call', input(s, dispatchKey))).reason, 'request-conflict');
  for (const op of ['dispatch-call', 'call-help', 'depart-call', 'arrive-call', 'resolve-call', 'start-patrol'])
    assert.equal((await owner.action(op, input(s))).ok, false, op);
  assert.equal(await count(db, "pop_pilot_safety_actions WHERE op='dispatch-call'"), 1);
  s = await act(owner, s, 'exit-station');
  assert.equal(s.officer.crossedDoors, 1);
  s = await act(owner, s, 'depart-call');
  assert.equal((await owner.action('arrive-call', input(s))).ok, false);
  s = await act(owner, s, 'walk-field');
  renew();
  assert.deepEqual(await owner.view(), s);
  const current = await readSafetyFrame(db, a);
  const stale = [{id: officer, room: s.room}, {id: officer, room: s.room}, {id: 'nearby'}];
  const [u, v] = s.officer.position;
  const nearby = overlaySafetyOfficer(current, {room: 'street', bounds: [u-10, v-10, u+10, v+10]}, stale);
  assert.equal(nearby.length, 2);
  const live = nearby.find(p => p.id === officer);
  assert.deepEqual([live.x, live.y], [u, v]);
  assert.equal(live.confirmedOnDuty, false, 'desk projection cannot coexist with field work');
  assert.deepEqual(overlaySafetyOfficer(current, {room: s.room, bounds: [0,0,840,720]}, stale), [{id: 'nearby'}]);
  assert.equal(overlaySafetyOfficer(current, {room: 'street', bounds: [0,0,840,720]}, []).length, 0);
  s = await walk(owner, s, 'walk-field');
  assert.equal(s.stage, 'scene');
  assert.equal((await owner.action('resolve-call', input(s))).ok, false);
  s = await act(owner, s, 'arrive-call');
  assert.equal((await owner.action('resolve-call', input(s))).ok, false);
  s = await act(owner, s, 'assist-call');
  db.exec("CREATE TRIGGER pop_pilot_safety_fail BEFORE INSERT ON pop_pilot_duty_receipt WHEN NEW.kind='service' BEGIN SELECT RAISE(ABORT,'fixture outage'); END;");
  await assert.rejects(owner.action('resolve-call', input(s)), /fixture outage/);
  assert.deepEqual(await owner.view(), s, 'failed service must not close the case or move the clock');
  db.exec('DROP TRIGGER pop_pilot_safety_fail');
  const finishId = request();
  s = await act(owner, s, 'resolve-call', finishId);
  assert.equal(s.call.resolvedAt - s.call.assistedAt, 120000);
  assert.ok(s.call.at < s.call.reviewedAt && s.call.reviewedAt <= s.call.dispatchAt &&
    s.call.dispatchAt < s.call.departedAt && s.call.departedAt < s.call.arrivedAt);
  assert.equal(s.service.service, 'police-case');
  assert.equal(s.service.phase, 'completed');
  assert.ok(!s.service.payable && !s.service.completedShift && !s.wagesPaid);
  const onScene = s.officer.walkedMetres;
  s = await act(owner, s, 'return-station');
  assert.equal((await owner.action('sign-return', input(s))).ok, false);
  s = await walk(owner, s, 'walk-back');
  s = await act(owner, s, 'sign-return');
  const response = s.officer.walkedMetres;
  assert.equal(s.officer.room, s.room);
  assert.deepEqual(s.officer.position, [420, 250]);
  assert.equal(s.officer.crossedDoors, 2);
  assert.ok(s.returnedAt > s.call.resolvedAt);
  assert.equal((await owner.action('resolve-call', input(s, finishId))).replayed, true);
  assert.equal(await count(db, "pop_pilot_duty_receipt WHERE kind='service'"), 1);
  s = await act(owner, s, 'start-patrol');
  s = await walk(owner, s, 'walk-patrol');
  assert.equal((await owner.action('dispatch-call', input(s))).ok, false);
  s = await act(owner, s, 'log-patrol');
  s = await walk(owner, s, 'walk-back');
  s = await act(owner, s, 'sign-return');
  assert.equal(s.patrolCount, 1);
  assert.equal(await count(db, "pop_pilot_safety_actions WHERE op LIKE '%patrol' AND call_number IS NOT NULL"), 0);
  renew();
  assert.deepEqual(await owner.view(), s);
  const events = (await db.prepare("SELECT * FROM pop_pilot_safety_actions WHERE room='street' ORDER BY seq").all()).results;
  for (const e of events) {
    const tile = current.map.at(e.x, e.y);
    assert.ok(!blocker('street', e.x, e.y, current.map, true));
    assert.notEqual(pedestrianRoadPlace(tile, e.x, e.y), 'road');
  }
  const economy = JSON.parse((await row(db, 'SELECT body FROM pop_pilot_economy_head')).body);
  assert.equal(economy.assignments.length, 1);
  assert.equal(economy.group.population, Object.values(economy.group.counts).reduce((m, n) => m + n, 0));
  assert.equal(economy.wallets[0].balance, 0);
  assert.equal(economy.employers[0].balance, economy.openingFunds);
  assert.doesNotMatch(JSON.stringify(s), /npc-pilot:|actorScope|subjectScope|dispatchLink|local-/);
  console.log(JSON.stringify({city, station: s.station, commute: s.commute.walkedMetres, onScene,
    response, patrol: s.officer.walkedMetres, streetFrames: events.length,
    uniqueServices: s.serviceCount, wagesPaid: s.wagesPaid, formal: s.formal}));
  db.exec("UPDATE pop_pilot_identity_proofs SET generation=2 WHERE local_id='" + reporter + "'");
  assert.equal((await owner.view()).ok, false);
  assert.equal((await owner.action('call-help', input(s))).ok, false);
});

test('unrelated stores and legacy accounts do not gain work or pilot powers', async t => {
  const db = sqliteD1(':memory:');
  t.after(() => db.close());
  await initializeStore(db);
  db.exec('CREATE VIEW PoP_PiLoT_ClInIc_ShAdOw AS SELECT 1');
  assert.equal((await admit(db)).ok, false);
  assert.equal(await count(db, 'pop_pilot_identity_records'), 0);
  assert.throws(() => createSafetyPilot(db, {...a, epoch: 'production'}), /private/);
  const user = {policeCall: {kind: 'help', at: 1, status: 'awaiting-review', location: null}};
  const s = {people: {legacy: user}, now: 200000, firms: []}, before = structuredClone(s);
  assert.throws(() => legalAction(s, 'legacy', user, {op: 'reviewCall', number: 1},
    {room: 'district-1-1:1'}, [], ok => assert.ok(ok), () => {}, true));
  assert.deepEqual(s, before);
});

test('no similarly named table or view can pass a dedicated D1 scope check', async t => {
  for (const ddl of ['CREATE TABLE _cf_KV(uid TEXT)', 'CREATE VIEW _cf_KV AS SELECT 1',
    'CREATE TABLE _cf_KV_extra(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID']) {
    const db=sqliteD1(':memory:');
    t.after(()=>db.close());
    await initializeStore(db);
    db.exec(ddl);
    assert.equal((await admit(db)).ok,false);
    assert.equal(await count(db,'pop_pilot_identity_proofs'),0);
  }
});
