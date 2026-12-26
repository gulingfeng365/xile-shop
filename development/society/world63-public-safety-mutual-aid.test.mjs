// CITY_NATIONAL=1 XILE_G07_MULTISCENE=1 node development/society/world63-public-safety-mutual-aid.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {aidApproval, initializeAidTest} from '../../tools/xl32-g07-aid-store.mjs';
import {buildShiftRuntime, initializeShiftTestStore} from '../../tools/xl32-g07-shift-runtime.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';

const req = s => ({requestId:crypto.randomUUID(),selection:s.selection});
const record = (db,sql) => db.prepare(sql).first();
const authority = db => record(db,`SELECT h.world_version,h.scene_rev,h.world_ms,s.revision,s.body
  FROM pop_pilot_duty_head h JOIN pop_pilot_safety_shifts s ON s.epoch=h.epoch_id`);
const where = {city:1,districtId:'YD-XL-02-D01'};
test('same-city approved single entrance, signed reserve, dispatch/withdraw races, handoff and one original case',
  {skip:process.env.XILE_G07_MULTISCENE !== '1',timeout:180000}, async t => {
  const root = mkdtempSync(join(tmpdir(),'g07-approval-')), file = join(root,'pilot.sqlite');
  const load = async operator => {
    const {code,sha256} = await buildShiftRuntime({mutualAid:true,operator,districtDispatch:true});
    const path = join(root,sha256+'.mjs');
    writeFileSync(path,code);
    return import(pathToFileURL(path));
  };
  const seed = await load(true), runtime = await load(false);
  const scope = seed.shiftScope, open = db => runtime.aidOwner(db,scope);
  assert.ok(seed.authorizeAid && !runtime.boot && !runtime.authorizeAid);
  let db = sqliteD1(file);
  const other = sqliteD1(file), old = sqliteD1(':memory:'), copies = [];
  t.after(() => {
    for (const c of [db,other,old,...copies]) c.close();
    rmSync(root,{recursive:true,force:true});
  });
  const copy = () => {
    const path = join(root,'snapshot-'+copies.length+'.db');
    db.exec("VACUUM INTO '" + path.replaceAll("'","''") + "'");
    const clone = sqliteD1(path);
    copies.push(clone);
    return clone;
  };
  const approval = aidApproval();
  await initializeShiftTestStore(old);
  assert.ok((await seed.boot(old,{...scope,approved:true,proofId:'original-watch'})).ok);
  const original = await authority(old);
  assert.equal((await open(old).view()).ok,false);
  assert.equal((await seed.authorizeAid(old,approval)).ok,false);
  assert.deepEqual(await authority(old),original);
  assert.ok((await runtime.open(old,scope).view()).ok);

  db.exec('CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID');
  assert.ok((await initializeAidTest(db,seed)).ok);
  assert.equal((await open(db).view()).ok,false);
  for (const change of [{city:0},{approved:false},{limitOut:2},{retained:2},{isolated:false},{plotId:'district-2-3'},
    {receiving:{...approval.receiving,department:'YD-XL-03-D02/police'}},
    {receiving:{...approval.receiving,availableResponders:1}},
    {receiving:{...approval.receiving,receipt:approval.sending.receipt}},
    {receiving:{...approval.receiving,approved:false}},
    {sending:{...approval.sending,approved:false}},{ends:approval.ends+1000},{entrance:[8931557,7698576]}])
    assert.equal((await seed.authorizeAid(db,{...approval,...change})).ok,false);
  assert.equal(await record(db,'SELECT * FROM pop_pilot_safety_shift_aid'),null);
  assert.ok((await seed.authorizeAid(db,approval)).ok);
  assert.throws(() => db.exec("UPDATE pop_pilot_safety_shift_aid SET agreement='stale'"),/fixed trial/);
  assert.throws(() => db.exec('DELETE FROM pop_pilot_safety_shift_aid'),/fixed trial/);

  let api = open(db), s = await api.view(), actions = 0, reloads = 0;
  const reload = async () => {
    db.close(); db = sqliteD1(file); api = open(db);
    assert.deepEqual(await api.view(),s);
    reloads++;
  };
  const run = async op => {
    assert.ok(s.capabilities.includes(op),op + ' during ' + s.stage + ' ' + s.aid.status);
    const old = s, q = req(old);
    s = await api.action(op,q);
    assert.ok(s.ok,op + ' ' + s.reason);
    assert.equal(s.formal,false);
    assert.equal(s.wagesPaid,0);
    assert.ok(s.aid.active <= s.aid.limit && (!s.aid.active || s.aid.retained >= s.aid.minimumReserve));
    assert.equal(s.worldMs - old.worldMs,s.motionMs - old.motionMs);
    if (op === 'reporter-walk' && s.aid.visit) {
      const delta = s.aid.visit.metres - (old.aid.visit?.metres ?? 0);
      assert.ok(delta >= 0 && delta <= 32*8/24+1e-6);
      assert.equal(s.worldMs-old.worldMs,8000);
    }
    assert.ok(++actions < 260);
    return q;
  };
  const until = async op => {
    while (!s.capabilities.includes(op)) {
      assert.ok(s.capabilities.length,'unexpected stop before '+op);
      await run(s.capabilities[0]);
    }
  };
  const reject = async op => {
    const before = await authority(db);
    assert.equal((await api.action(op,req(s))).ok,false);
    assert.deepEqual(await authority(db),before);
  };
  await reject('request-aid');
  await reject('call-help');
  await until('start-patrol');
  assert.deepEqual(s.staff.map(p => p.active),[true,false,true,false]);
  await reject('reporter-walk');
  await until('reporter-walk');
  assert.equal(s.aid.retained,4);
  assert.equal(s.worldMs,approval.starts);
  assert.ok(s.staff.every(p => p.hired && p.active && p.checkedInAt && p.commuteDoors === 2 &&
    p.commuteMetres > 0 && p.location.room === 'district-1-1:1'));
  assert.equal(new Set(s.staff.map(p=>p.location.position.join(','))).size,4);
  await until('call-help');
  assert.ok(s.aid.doorVerified && s.aid.visit.metres > 100);
  await reload();
  const current = JSON.parse((await authority(db)).body);
  assert.deepEqual(current.caller.position,approval.entrance);
  assert.notDeepEqual(current.visit.origin,approval.entrance);
  await reject('call-property');
  await run('call-help');
  const caseNumber = s.call.number;
  await run('intake-call');
  await reject('relay-call');
  await reject('approve-aid');
  const legacy = runtime.open(other,scope);
  const before = await authority(db);
  await assert.rejects(legacy.action('offer-handover',req(s)),/approved aid required/);
  assert.deepEqual(await authority(db),before);
  const request = await run('request-aid');
  assert.ok((await api.action('request-aid',request)).replayed);
  assert.equal((await api.action('approve-aid',request)).reason,'request-conflict');
  assert.equal((await api.action('approve-aid',{...req(s),officer:4801})).reason,'invalid-command');
  const rivals = await Promise.all([api.action('approve-aid',req(s)),open(other).action('withdraw-aid',req(s))]);
  assert.equal(rivals.filter(r=>r.ok).length,1);
  s = rivals.find(r=>r.ok);
  actions++;
  if (s.aid.status === 'approved') await run('withdraw-aid');
  assert.equal(s.aid.status,'withdrawn');
  await reject('dispatch-call');
  await reject('offer-handover');
  await reload();
  await run('request-aid');
  await run('approve-aid');
  assert.equal(s.aid.attempt,2);
  const signed = (await db.prepare(`SELECT op, actor_index,attendance_id FROM pop_pilot_safety_shift_actions
    WHERE op IN ('request-aid','approve-aid') ORDER BY seq DESC LIMIT 2`).all()).results;
  assert.deepEqual(signed.map(r=>r.actor_index),[4801,4800]);
  assert.notEqual(signed[0].attendance_id,signed[1].attendance_id);
  await run('offer-handover');
  await reload();
  await run('accept-handover');
  assert.equal(s.team,1);
  assert.equal(s.handover.pendingNumber,caseNumber);
  assert.equal(s.call.intakeRole,s.staff[0].role);
  assert.equal(s.call.relayRole,undefined);
  await run('relay-call');
  assert.equal(s.call.relayRole,s.staff[1].role);
  await run('review-call');

  const normal = runtime.districtDispatch(db);
  assert.equal((await normal.view({...where, districtId:'YD-XL-02-D02'})).reason,'outside-jurisdiction');
  assert.equal((await normal.dispatch(where,{...req(s),caseNumber,kind:'police'})).ok,false);
  const missing = copy();
  missing.exec("DELETE FROM pop_pilot_duty_receipt WHERE kind='checkin' AND actor_index=4802");
  assert.equal((await open(missing).action('dispatch-call',req(s))).ok,false);
  const late = copy();
  late.exec("UPDATE pop_pilot_duty_head SET world_ms=world_ms+600000,motion_ms=motion_ms+600000,"+
    "world_version=world_version+1,scene_rev=scene_rev+1");
  assert.equal((await open(late).view()).capabilities.includes('dispatch-call'),false);
  const withdraw = await run('withdraw-aid');
  await reject('dispatch-call');
  assert.ok((await api.action('withdraw-aid',withdraw)).replayed);
  await assert.rejects(legacy.action('dispatch-call',req(s)),/approved aid required/);
  await run('request-aid');
  await run('approve-aid');
  const key = req(s), cancellation = req(s);
  const competing = await Promise.all([api.action('dispatch-call',key),open(other).action('withdraw-aid',cancellation)]);
  assert.equal(competing.filter(r=>r.ok).length,1);
  s = competing.find(r=>r.ok);
  actions++;
  if (s.aid.status === 'withdrawn') {
    assert.equal(s.call.dispatchAt,undefined);
    await reject('dispatch-call');
    await run('request-aid'); await run('approve-aid'); await run('dispatch-call');
  } else assert.ok((await api.action('dispatch-call',key)).replayed);
  assert.equal(s.aid.active,1);
  assert.equal(s.aid.retained,3);
  await reject('withdraw-aid');
  await reject('dispatch-call');
  await until('walk-field');
  await run('walk-field');
  await reload();
  const map = pilotSceneMap();
  while (s.capabilities.includes('walk-field')) {
    const p = s.staff[3].location;
    assert.ok(!blocker('street',...p.position,map,true));
    assert.notEqual(pedestrianRoadPlace(map.at(...p.position),...p.position),'road');
    await run('walk-field');
  }
  assert.equal(s.staff[3].location.room,'street');
  assert.equal(s.staff[3].location.crossedDoors,1);
  const d = Math.hypot(...s.staff[3].location.position.map((z,i) => z-approval.entrance[i]));
  assert.ok(d>=36 && d<=120);
  await run('arrive-call');
  await run('assist-call');
  const closes = await Promise.all([api.action('resolve-call',req(s)),open(other).action('resolve-call',req(s))]);
  assert.equal(closes.filter(r=>r.ok).length,1);
  actions++;
  s = closes.find(r=>r.ok);
  assert.equal(s.serviceCount,1);
  assert.equal(s.aid.active,1);
  await reject('sign-return');
  await until('sign-return');
  await run('sign-return');
  await reload();
  assert.equal(s.aid.active,0);
  assert.equal(s.aid.retained,4);
  assert.ok(s.aid.returned && s.returnedAt > s.call.resolvedAt);
  assert.deepEqual(s.staff[3].location.position,[704,244]);
  assert.equal(s.staff[3].location.crossedDoors,2);
  assert.equal(s.call.number,caseNumber);
  assert.equal(s.call.intakeRole,s.staff[0].role);
  assert.equal(s.call.relayRole,s.staff[1].role);
  assert.equal(s.call.relayAt,s.handover.acceptedAt);
  assert.deepEqual(s.capabilities,[]);
  const counts = (await db.prepare(`SELECT op,count(*) AS n FROM pop_pilot_safety_shift_actions
    WHERE op IN ('call-help','intake-call','relay-call','dispatch-call','resolve-call')
      AND call_number=? GROUP BY op`).bind(caseNumber).all()).results;
  assert.equal(counts.length,5);
  assert.ok(counts.every(x => x.n===1));
  const proof = await db.prepare("SELECT * FROM pop_pilot_duty_receipt WHERE kind='service'").all();
  assert.equal(proof.results.length,1);
  assert.equal(proof.results[0].actor_index,4803);
  assert.equal(proof.results[0].performed_at,s.call.resolvedAt);
  assert.match(proof.results[0].reference_key,/^case:/);
  assert.ok(!/local-106|npc-pilot:|synthetic-d01|synthetic-d02/.test(JSON.stringify(s)));
  t.diagnostic(JSON.stringify({actions,reloads,active:s.aid.active,retained:s.aid.retained,service:s.serviceCount,
    visitorMetres:s.aid.visit.metres,officerMetres:s.staff[3].location.walkedMetres,attempts:s.aid.attempt}));
  db.exec("DELETE FROM pop_pilot_safety_shift_actions WHERE op='approve-aid'");
  assert.equal((await api.view()).ok,false);
});
