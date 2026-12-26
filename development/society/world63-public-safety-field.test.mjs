import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sqliteD1, initializeStore, admit} from '../../tools/xl32-g07-store.mjs';
import {initializeField, fieldApproval, admitField} from '../../tools/xl32-g07-field-store.mjs';
import {approvedFieldBootstrap, bootstrapField, fieldJobs, fieldScope} from './world63-public-safety-field-authority.mjs';
import {createSafetyField} from './world63-public-safety-field.mjs';
import {atDesk} from './world63-public-safety-authority.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {pace, stepMs, pilotSceneMap} from './world63-occupation-pilot-scene.mjs';

const command = s => ({requestId: crypto.randomUUID(), selection: s.selection});
const row = (db, q) => db.prepare(q).first();
const scope = job => ({...fieldScope, roleKey: job.roleKey});
const state = async db => JSON.parse((await row(db, 'SELECT body FROM pop_pilot_safety_field')).body);
const marks = db => row(db, `SELECT world_ms,scene_rev,(SELECT count(*) FROM pop_pilot_duty_receipt) AS receipts,
  (SELECT count(*) FROM pop_pilot_safety_field_log) AS entries,
  (SELECT count(*) FROM pop_pilot_scene_receipts) AS moves FROM pop_pilot_duty_head`);

test('isolated approval only, no entitlement by catalog, no crossing into old pilot or mixed accounts', async t => {
  const db = sqliteD1(':memory:'), old = sqliteD1(':memory:');
  t.after(() => { db.close(); old.close(); });
  const a = fieldApproval('traffic');
  assert.equal((await bootstrapField(db, a, approvedFieldBootstrap)).ok, false);
  await initializeField(db);
  assert.equal((await bootstrapField(db, a, null)).ok, false);
  for (const partial of [{certificate: 'pilot-gate-watch'}, {approved: false}, {budget: 15}, {stock: -1},
      {roleKey: 'base:0'}, {roleKey: 'extra:fire-inspector'}, {mode: 'live'}, {stock: 2}]) {
    assert.equal((await bootstrapField(db, {...a, ...partial}, approvedFieldBootstrap)).ok, false);
  }
  assert.equal(await row(db, 'SELECT * FROM pop_pilot_identity_proofs'), null);
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY,save TEXT); INSERT INTO users VALUES('old','unchanged')");
  assert.equal((await admitField(db, 'traffic')).ok, false);
  assert.equal((await createSafetyField(db, a).view()).ok, false);
  assert.equal((await row(db, "SELECT save FROM users WHERE id='old'")).save, 'unchanged');
  await initializeStore(old);
  assert.ok((await admit(old)).ok);
  const before = await row(old, 'SELECT body FROM pop_pilot_safety_state');
  assert.equal((await admitField(old, 'traffic')).ok, false);
  assert.equal((await createSafetyField(old, a).view()).ok, false);
  assert.deepEqual(await row(old, 'SELECT body FROM pop_pilot_safety_state'), before);
});

test('missing vest permits a genuine check-in but no departure, command or service', async t => {
  const db = sqliteD1(':memory:');
  t.after(() => db.close());
  await initializeField(db);
  assert.ok((await admitField(db, 'traffic', 0)).ok);
  const api = createSafetyField(db, fieldApproval('traffic'));
  let s = await api.view(), steps = 0;
  while (s.capabilities.length && steps++ < 30) {
    s = await api.action(s.capabilities[0], command(s));
    assert.ok(s.ok);
  }
  assert.ok(s.checkedInAt && s.unavailable === 'equipment-unavailable' && !s.service);
  assert.equal((await api.action('open-post', command(s))).ok, false);
  assert.equal((await marks(db)).receipts, 1);
  db.exec('UPDATE pop_pilot_identity_records SET active=0');
  assert.equal((await api.view()).ok, false);
});

for (const job of fieldJobs) test(job.kind + ' uses authorized shift, physical field event, recovery and one return',
  {timeout: 180000}, async t => {
  const root = mkdtempSync(join(tmpdir(), 'safety-field-')), file = join(root, job.kind + '.db');
  let db = sqliteD1(file);
  const other = sqliteD1(file), map = pilotSceneMap();
  t.after(() => { db.close(); other.close(); rmSync(root, {recursive: true, force: true}); });
  await initializeField(db);
  db.exec('CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID');
  const admission = await admitField(db, job.kind);
  assert.deepEqual(admission, {ok: true, formal: false, synthetic: true, placements: 0, attendance: 0, services: 0});
  assert.equal((await admitField(db, job.kind)).reason, 'field-store-not-empty');
  const differentJob = fieldJobs.find(j => j.roleKey !== job.roleKey);
  assert.equal((await createSafetyField(db, scope(differentJob)).view()).ok, false);
  let api = createSafetyField(db, scope(job)), s = await api.view(), n = 0, refreshed = 0;
  const rival = createSafetyField(other, scope(job));
  assert.ok(s.ok && !s.hired && !s.checkedInAt && !s.service && s.wageOffer === job.wage);
  assert.deepEqual(s.capabilities, ['seek-work']);
  assert.equal((await api.action('open-post', command(s))).ok, false);
  assert.equal((await api.action('seek-work', {...command(s), position: atDesk})).reason, 'invalid-command');
  let economy;
  const seen = new Set();
  while (s.capabilities.length && ++n < 170) {
    const before = s, op = before.capabilities[0], q = command(s);
    if (['issue-vest', 'issue-kit', 'recover-item', 'sign-return'].includes(op)) {
      const race = await Promise.all([api.action(op, q), rival.action(op, command(s))]);
      assert.equal(race.filter(r => r.ok).length, 1, op + ': ' + JSON.stringify(race.map(r => r.reason)));
      s = race.find(r => r.ok);
    } else s = await api.action(op, q);
    assert.ok(s.ok, op + ': ' + s.reason);
    assert.equal(s.formal, false);
    assert.equal(s.wagesPaid, 0);
    assert.equal(s.motionMs - before.motionMs, s.worldMs - before.worldMs);
    const walking = ['walk-field', 'walk-visitor', 'advance-commute'].includes(op);
    if (walking) {
      const key = op === 'walk-visitor' ? 'visitor' : 'worker';
      const a = before[key], b = s[key], delta = b.walkedMetres - a.walkedMetres;
      assert.ok(delta >= 0 && delta <= pace * stepMs / 24000 + 1e-5);
      assert.equal(s.worldMs - before.worldMs, stepMs);
      assert.ok(!blocker(b.room, ...b.position, map, true));
      if (b.room === 'street') assert.notEqual(pedestrianRoadPlace(map.at(...b.position), ...b.position), 'road');
      if (s.visitor?.room === s.worker.room)
        assert.ok(Math.hypot(...s.visitor.position.map((x, i) => x - s.worker.position[i])) > 16);
    }
    if (op === 'seek-work') {
      assert.ok(s.hired && !s.checkedInAt);
      economy = await row(db, 'SELECT revision,body FROM pop_pilot_economy_head');
    }
    if (op === 'check-in') {
      assert.equal(s.checkedInAt, s.shiftStart);
      assert.equal(s.commute.crossedDoors, 2);
      assert.deepEqual(s.commute.position, atDesk);
      assert.equal(s.commute.room, job.kind === 'inspection' ? 'post-1-2:1' : 'district-1-1:1');
    }
    if (op === 'direct-traffic') {
      const x = await state(db);
      assert.equal(x.orders.length, 1);
      assert.equal(x.orders[0].key, x.person.work.post.key);
      assert.equal(s.stock, 0);
    }
    if (op === 'leave-item') {
      const x = await state(db);
      assert.equal(x.lost.length, 1);
      assert.equal(x.lost[0].ticket, s.event.ticket);
      assert.ok(!x.borrower.carried && !x.person.carried);
    }
    if (op === 'complete-session') {
      assert.equal(s.worker.room, 'district-1-5:1');
      assert.deepEqual(s.event.progress, [0, 0, 2]);
      assert.equal(s.event.energyUsed, 5);
      assert.equal(s.stock, 0);
    }
    if (!seen.has(op) && ['seek-work', 'advance-commute', 'check-in', 'direct-traffic', 'restore-signal',
        'start-session', 'complete-session', 'leave-item', 'walk-visitor', 'return-vest', 'restock-kit'].includes(op)) {
      db.close(); db = sqliteD1(file); api = createSafetyField(db, scope(job)); refreshed++;
      assert.deepEqual(await api.view(), s);
      const prior = await marks(db), replay = await api.action(op, q);
      assert.ok(replay.ok && replay.replayed, op);
      assert.equal((await api.action(op === 'seek-work' ? 'open-post' : 'seek-work', q)).reason, 'request-conflict');
      assert.equal((await api.action(op, command(before))).reason, 'snapshot-changed');
      assert.deepEqual(await marks(db), prior);
    }
    seen.add(op);
  }
  assert.ok(refreshed >= 5);
  assert.equal(s.stage, 'done');
  assert.equal(s.stock, 1);
  assert.ok(s.event.startedAt <= s.event.issuedAt && s.event.issuedAt < s.event.performedAt &&
    s.event.performedAt <= s.event.restockedAt && s.event.restockedAt < s.event.returnedAt);
  assert.deepEqual(s.worker.position, atDesk);
  assert.equal(s.worker.crossedDoors, job.kind === 'inspection' ? 4 : 2);
  assert.equal(s.service.payable, false);
  assert.equal(s.service.completedShift, false);
  assert.equal(s.service.dispatchEligible, false);
  assert.deepEqual(await row(db, 'SELECT revision,body FROM pop_pilot_economy_head'), economy);
  assert.equal((await marks(db)).receipts, 2);
  const proof = await row(db, "SELECT * FROM pop_pilot_duty_receipt WHERE kind='service'");
  assert.equal(proof.role_key, job.roleKey);
  assert.equal(proof.reference_key, s.service.reference);
  assert.equal(proof.performed_at, s.event.performedAt);
  assert.equal((await api.action('sign-return', command(s))).ok, false);
  const x = await state(db);
  assert.ok(!x.person.carried && !x.person.assignment && !x.person.tickets && !x.kit && !x.lost?.length);
  if (job.kind === 'guard') {
    assert.equal(s.visitor.crossedDoors, 4);
    assert.equal(s.visitor.room, 'road-890980525:1');
    assert.ok(s.event.recoveredAt > s.event.droppedAt && s.event.recoveredAt < s.event.restockedAt);
  } else if (job.kind === 'traffic') {
    assert.deepEqual(s.event.active, {mode: '东西放行', lights: [2, 0]});
    assert.equal(s.event.restored, '自动');
    assert.equal(x.orders[0].until, s.event.performedAt);
    assert.ok(!x.person.work.post && x.orders[0].until - x.orders[0].at >= 100000);
  } else {
    assert.equal(s.event.task, '开展安全课堂');
    assert.equal(s.event.districtClosed, false);
    assert.equal(x.mission.result, undefined);
    assert.equal(x.mission.people[job.localId].points, 2);
  }
  assert.ok(!/npc-pilot:|local-106|pilot-wallet|assignmentId|actorIndex/.test(JSON.stringify(s)));
  t.diagnostic(JSON.stringify({role: s.role, actions: n, refreshed, fieldMetres: s.worker.walkedMetres,
    waitMs: s.worker.waitMs, service: s.service.service, stock: s.stock}));
  db.exec("DELETE FROM pop_pilot_duty_receipt WHERE kind='service'");
  assert.equal((await api.view()).ok, false);
});
