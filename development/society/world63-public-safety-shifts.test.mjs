// CITY_NATIONAL=1 XILE_G07_MULTISCENE=1 node development/society/world63-public-safety-shifts.test.mjs
// Requires the pinned #534 object and esbuild 0.28.2. No network operations.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {overlayShiftStaff} from './world63-public-safety-shift-viewport.mjs';
import {initializeStore, sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {buildShiftRuntime, initializeShiftTestStore, sceneRevision} from '../../tools/xl32-g07-shift-runtime.mjs';

const request = s => ({requestId: crypto.randomUUID(), selection: s.selection});
const localTime = (hour, minute) => Date.UTC(2026,11,25,hour-8,minute);
const desks = [[420,153],[107,297],[107,244],[704,244]];
const skip = process.env.XILE_G07_MULTISCENE !== '1';

test('two actual watches, separate intake and patrol, queued handover and physical returns under #534',
  {skip, timeout: 180000}, async t => {
  const root = mkdtempSync(join(tmpdir(), 'g07-shift-'));
  const path = join(root, 'roles.sqlite');
  let db = sqliteD1(path);
  const other = sqliteD1(path);
  t.after(() => { db.close(); other.close(); rmSync(root, {recursive: true, force: true}); });
  const load = async operator => {
    const {code, sha256} = await buildShiftRuntime({operator});
    const file = join(root, (operator ? 'init-' : 'runtime-') + sha256 + '.mjs');
    writeFileSync(file, code);
    return {...await import(pathToFileURL(file)), sha256};
  };
  const seed = await load(true), runtime = await load(false);
  assert.ok(seed.boot && !runtime.boot && !runtime.nativeOwners);
  const {open, shiftScope: scope} = runtime;
  const approval = {...scope, approved: true, proofId: 'test-local-rotation'};
  const v1 = sqliteD1(':memory:');
  try {
    await initializeStore(v1);
    await assert.rejects(initializeShiftTestStore(v1), /empty disposable/);
    assert.equal((await open(v1, scope).view()).ok, false);
    assert.equal((await seed.boot(v1, approval)).ok, false);
    assert.equal((await v1.prepare('SELECT count(*) AS n FROM pop_pilot_identity_records').first()).n, 0);
  } finally { v1.close(); }
  const unrelated = sqliteD1(':memory:');
  try {
    unrelated.exec('CREATE TABLE _cf_KV(uid TEXT)');
    await assert.rejects(initializeShiftTestStore(unrelated), /empty disposable/);
  } finally { unrelated.close(); }
  db.exec('CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID');
  await initializeShiftTestStore(db);
  assert.equal((await seed.boot(db, {...approval, approved: false})).ok, false);
  assert.equal((await seed.boot(db, {...approval, sceneVersion: 'v1'})).ok, false);
  assert.deepEqual(await seed.boot(db, approval), {ok: true, synthetic: true, formal: false, mappedSeats: 4, placements: 0});
  assert.equal((await seed.boot(db, approval)).reason, 'shift-store-not-empty');
  assert.throws(() => open(db, {...scope, epoch: 'live'}), /independent/);
  let pilot = open(db,scope), s = await pilot.view();
  const rows = async sql => (await db.prepare(sql).all()).results;
  const actions = async op => rows("SELECT * FROM pop_pilot_safety_shift_actions WHERE op='" + op + "' ORDER BY seq");
  const count = {};
  async function overlay(room, bounds, stale = []) {
    const frame = await seed.frame(db);
    const query = {city: 1, room, bounds, worldVersion:frame.head.worldVersion, sceneRevision:frame.head.sceneRevision};
    assert.equal(overlayShiftStaff(frame, {...query, sceneRevision:query.sceneRevision-1}, stale), stale);
    assert.equal(overlayShiftStaff(frame, {...query, city:2}, stale), stale);
    return overlayShiftStaff(frame,query,stale);
  }
  async function reload() {
    db.close(); db = sqliteD1(path);
    pilot = open(db,scope);
    assert.deepEqual(await pilot.view(), s);
  }
  async function run(op, q = request(s)) {
    assert.ok(s.capabilities.includes(op), op + ' missing from ' + s.capabilities.join(','));
    const old = s;
    s = await pilot.action(op,q);
    assert.ok(s.ok && s.synthetic && !s.formal, op + ' failed: ' + s.reason);
    assert.ok(s.worldMs >= old.worldMs && s.worldMs - old.worldMs <= 600000);
    assert.equal(s.worldMs - old.worldMs, s.motionMs - old.motionMs);
    assert.equal(s.wagesPaid, 0);
    if (['walk-field','walk-patrol','walk-back','shift-commute','walk-home'].includes(op)) {
      assert.equal(s.worldMs - old.worldMs, 8000);
      const changed = s.staff.filter((p,i) => p.location?.walkedMetres !== old.staff[i].location?.walkedMetres);
      assert.ok(changed.length <= 1);
      for (const p of changed) {
        const d = p.location.walkedMetres - old.staff[s.staff.indexOf(p)].location.walkedMetres;
        assert.ok(d >= 0 && d <= 32 * 8 / 24 + 1e-6, 'walking pace');
      }
    }
    count[op] = (count[op] ?? 0) + 1;
    return q;
  }
  async function until(op) {
    for (let i = 0; i < 90; i++) {
      if (s.capabilities.includes(op)) return;
      await run(s.capabilities[0]);
    }
    assert.fail('unreachable ' + op);
  }
  const blocked = async op => assert.equal((await pilot.action(op, request(s))).ok, false, op);
  async function race(op) {
    const inputs = [request(s), request(s)];
    const pair = await Promise.all([pilot, open(other,scope)].map((p,i) => p.action(op, inputs[i])));
    const winner = pair.findIndex(r => r.ok);
    assert.equal(pair.filter(r => r.ok).length, 1);
    s = pair[winner];
    assert.equal((await pilot.action(op, inputs[winner])).replayed, true);
    assert.equal((await pilot.action('walk-field', inputs[winner])).reason, 'request-conflict');
    count[op] = (count[op] ?? 0) + 1;
  }
  async function patrol() {
    const i = s.team+2;
    await run('start-patrol');
    await blocked('offer-handover');
    await blocked('advance-watch');
    await until('log-patrol');
    await run('log-patrol');
    await until('sign-return');
    assert.ok(s.staff[i].location.walkedMetres > 300);
    assert.deepEqual(s.staff[i].location.position, desks[i]);
    await run('sign-return');
  }
  async function closeCase() {
    await blocked('dispatch-call');
    await run('relay-call');
    await run('review-call');
    await race('dispatch-call');
    await blocked('accept-handover');
    await blocked('intake-call');
    await blocked('arrive-call');
    await until('walk-field');
    await run('walk-field');
    const [u,v] = s.staff[2+s.team].location.position;
    const id = seed.shiftJobs[s.team+2].localId;
    const stale = [{id,room:'district-1-1:1',name:'同一人',canDispatch:true},{id},{id:'nearby'}];
    const onRoad = await overlay('street',[u-12,v-12,u+12,v+12],stale);
    assert.equal(onRoad.length,2);
    assert.equal(onRoad.find(p => p.id === id).name,'同一人');
    assert.equal(onRoad.find(p => p.id === id).dispatchEligible,false);
    assert.equal(onRoad.find(p => p.id === id).canDispatch,undefined);
    assert.equal((await overlay('district-1-1:1',[0,0,840,720],stale)).some(p => p.id === id), false);
    await reload();
    await until('resolve-call');
    const q = await run('resolve-call');
    assert.ok((await pilot.action('resolve-call', q)).replayed);
    assert.ok(s.call.resolvedAt > s.call.arrivedAt && s.call.arrivedAt > s.call.departedAt);
    await until('sign-return');
    await run('sign-return');
    assert.ok(s.returnedAt > s.call.resolvedAt);
  }
  assert.deepEqual(s.staff.map(p => p.role), ['警员','分队长','巡逻员','调查员']);
  assert.ok(s.staff.every(p => !p.hired && !p.active));
  assert.equal((await pilot.action('shift-apply', {...request(s), roleKey: 'base:4'})).ok, false);
  await blocked('shift-check-in');
  await until('shift-check-in');
  assert.equal(s.worldMs, localTime(8,0));
  await run('shift-check-in');
  await blocked('start-patrol');
  await run('shift-check-in');
  assert.deepEqual(s.staff.map(p => p.active), [true,false,true,false]);
  for (const index of [0,2]) {
    assert.deepEqual(s.staff[index].location.position, desks[index]);
    assert.equal(s.staff[index].commuteDoors, 2);
  }
  // Independent routine patrol even when no caller has left home.
  await patrol();
  assert.equal(s.stage, 'quiet');
  await run('reporter-walk');
  await run('call-help');
  await blocked('relay-call');
  await race('intake-call');
  await closeCase();
  assert.equal(s.serviceCount, 1);
  await blocked('offer-handover');
  while (s.capabilities.includes('advance-watch')) await run('advance-watch');
  assert.equal(s.worldMs, localTime(11,0));
  await until('offer-handover');
  assert.equal(s.worldMs, localTime(11,30));
  assert.ok(s.staff.every((p,i) => p.active && p.commuteDoors === 2 &&
    desks[i].every((x,k) => p.location.position[k] === x)));
  assert.equal(new Set(s.staff.map(p => JSON.stringify(p.location.position))).size, 4);
  const full = await overlay('district-1-1:1',[0,0,840,720]);
  assert.equal(full.length,4);
  assert.equal(new Set(full.map(v=>v.cid)).size,4);
  assert.ok(full.every(v=>v.confirmedOnDuty && !v.dispatchEligible));
  assert.equal((await overlay('street',[0,0,840,720])).length,0);
  await run('call-property');
  await blocked('offer-handover');
  await run('intake-call');
  await run('offer-handover');
  assert.equal(s.handover.pendingNumber, 2);
  await reload();
  await blocked('relay-call');
  await blocked('dispatch-call');
  db.exec("CREATE TRIGGER pop_pilot_safety_shift_fault BEFORE INSERT ON pop_pilot_safety_shift_actions WHEN NEW.op='accept-handover' BEGIN SELECT RAISE(ABORT,'desk outage'); END;");
  await assert.rejects(pilot.action('accept-handover', request(s)), /desk outage/);
  assert.deepEqual(await pilot.view(),s);
  db.exec('DROP TRIGGER pop_pilot_safety_shift_fault');
  await race('accept-handover');
  assert.equal(s.team, 1);
  assert.equal(s.intakeCount, 2);
  assert.equal(s.operator, '分队长');
  assert.equal(s.responder, '调查员');
  await blocked('intake-call');
  await closeCase();
  await patrol();
  while (s.capabilities.includes('advance-watch')) await run('advance-watch');
  assert.equal(s.worldMs, localTime(12,0));
  assert.deepEqual(s.staff.map(p => p.active), [false,true,false,true]);
  await until('call-help');
  assert.deepEqual(s.released, [true,true]);
  assert.equal((await overlay('district-1-1:1',[0,0,840,720],full)).length,2);
  assert.ok([0,2].every(i => s.staff[i].location.room === 'home' && s.staff[i].location.crossedDoors === 2));
  await reload();
  assert.deepEqual(s.patrols, [1,1]);
  assert.equal(s.serviceCount, 2);
  assert.equal((await actions('accept-handover')).length, 1);
  assert.deepEqual((await actions('intake-call')).map(r => r.actor_index), [4800,4800]);
  assert.deepEqual((await actions('relay-call')).map(r => r.actor_index), [4800,4801]);
  assert.deepEqual((await actions('dispatch-call')).map(r => r.actor_index), [4802,4803]);
  assert.deepEqual((await actions('resolve-call')).map(r => r.actor_index), [4802,4803]);
  assert.equal((await rows("SELECT * FROM pop_pilot_duty_receipt WHERE kind='checkin'")).length, 4);
  assert.equal((await rows("SELECT * FROM pop_pilot_duty_receipt WHERE kind='service'")).length, 2);
  assert.doesNotMatch(JSON.stringify(s), /npc-pilot:|actorScope|local-|road-|dispatchLink/);
  const ledger = JSON.parse((await db.prepare('SELECT body FROM pop_pilot_economy_head').first()).body);
  assert.equal(ledger.employers[0].balance, ledger.openingFunds);
  assert.equal(ledger.openingFunds, 60);
  assert.equal(ledger.wallets.reduce((n,w) => n + w.balance, 0), 0);
  assert.deepEqual(ledger.assignments.map(a => a.shiftGroup), [0,1,0,1]);
  console.log(JSON.stringify({sceneRevision, runtime:runtime.sha256, jobs:s.staff.map(p => p.role),
    actions: Object.values(count).reduce((n,x) => n+x), arrivals:s.staff.map(p => p.commuteMetres),
    handover:s.handover, cases:s.serviceCount, patrols:s.patrols, released:s.released, wagesPaid:s.wagesPaid}));
  db.exec("UPDATE pop_pilot_identity_records SET generation=2 WHERE actor_index=4803");
  assert.equal((await pilot.view()).ok, false);
});
