// CITY_NATIONAL=1 XILE_G07_MULTISCENE=1 node development/society/world63-public-safety-dispatch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {admit,initializeStore,sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {buildShiftRuntime,initializeShiftTestStore} from '../../tools/xl32-g07-shift-runtime.mjs';
import {safetyScope,city,districtId} from './world63-public-safety-authority.mjs';
import {createSafetyPilot} from './world63-public-safety-pilot.mjs';
import {createSafetyDispatch} from './world63-public-safety-dispatch.mjs';

const region = {city,districtId}, other = {city,districtId:'YD-XL-02-D02'};
const request = s => ({requestId:crypto.randomUUID(),selection:s.selection});
const send = (s,kind) => ({...request(s),caseNumber:s.call.number,kind});
async function scenario(t, multi = false) {
  const dir=mkdtempSync(join(tmpdir(),'g07-availability-')), path=join(dir,'duty.sqlite');
  let db=sqliteD1(path);
  const second=sqliteD1(path);
  t.after(()=>{db.close();second.close();rmSync(dir,{force:true,recursive:true});});
  let owner, district, open, dispatch, s;
  if (multi) {
    const code = await buildShiftRuntime({operator:true,districtDispatch:true});
    const module = join(dir,'local.mjs');
    writeFileSync(module,code.code);
    const v = await import(pathToFileURL(module));
    await initializeShiftTestStore(db);
    const boot=await v.boot(db,{...v.shiftScope,approved:true,proofId:'test-district-dispatch'});
    assert.ok(boot.ok && !boot.placements);
    open=x=>v.open(x,v.shiftScope);
    dispatch=v.districtDispatch;
  } else {
    await initializeStore(db);
    assert.ok((await admit(db,{roleKey:'extra:firefighter',fireKits:1,rescueKits:1})).ok);
    open=x=>createSafetyPilot(x,safetyScope);
    dispatch=x=>createSafetyDispatch(x,safetyScope);
  }
  const connect = () => {owner=open(db);district=dispatch(db);};
  connect();
  s = await owner.view();
  let actions=0;
  async function run(op) {
    assert.ok(s.capabilities.includes(op),op+' not available in '+s.stage);
    s=await owner.action(op,request(s));
    assert.ok(s.ok,s.reason);
    actions++;
  }
  async function until(op) {
    for (let i=0;i<100;i++) {
      if (s.capabilities.includes(op)) return;
      await run(s.capabilities[0]);
    }
    assert.fail('unreached '+op);
  }
  async function sample() {
    const v=await district.view(region);
    assert.ok(v.ok && v.synthetic && !v.formal,v.reason);
    assert.equal(v.selection,s.selection);
    assert.doesNotMatch(JSON.stringify(v),/local-|civic-|pilot:|actorIndex|certificates|"cid"|proofId|assignmentId|bank|wallet/);
    return v;
  }
  const count = async ()=>(await db.prepare('SELECT total_changes() AS n').first()).n;
  async function exercise(kind) {
    const v=await sample(), q=send(s,kind);
    assert.ok(v.jurisdictionVerified && v.dispatchEligible,JSON.stringify(v));
    assert.equal(v.dispatchKind,kind);
    const before=await count();
    assert.equal((await district.dispatch(other,q)).ok,false);
    for (const invalid of [{caseNumber:q.caseNumber+1},{kind:kind==='fire'?'police':'fire'},
        {selection:'old-snapshot'},{actor:'not-a-real-worker'},{salary:9999}])
      assert.equal((await district.dispatch(region,{...q,...invalid})).ok,false);
    assert.equal(await count(),before);
    const commands=[q,{...q,requestId:crypto.randomUUID()}];
    const results=await Promise.all([district,dispatch(second)].map((d,i)=>d.dispatch(region,commands[i])));
    assert.equal(results.filter(r=>r.ok).length,1,JSON.stringify(results));
    const i=results.findIndex(r=>r.ok);
    assert.equal(results[i].recordedAt,v.worldMs);
    assert.equal(results[i].replayed,false);
    db.close(); db=sqliteD1(path);
    connect();
    s=await owner.view();
    assert.equal(s.wagesPaid,0);
    const after=await count();
    const replay=await district.dispatch(region,commands[i]);
    assert.deepEqual(replay,{...results[i],replayed:true});
    assert.equal((await district.dispatch(region,{...commands[i],caseNumber:q.caseNumber+1})).reason,'request-conflict');
    assert.equal((await district.dispatch(region,send(s,kind))).ok,false);
    const active=await sample();
    assert.equal(active.dispatchEligible,false);
    assert.equal(active.units.find(u=>u.kind===kind).available,0);
    assert.equal(await count(),after);
    actions++;
  }
  return {run,until,exercise,sample,get s(){return s;},get db(){return db;},get district(){return district;},
    get actions(){return actions;}};
}
test('exact jurisdiction, signed assignments, legal police and fire response, replay, stock and rebooking',async t=>{
  const p=await scenario(t);
  const initial=await p.sample();
  assert.deepEqual(initial.units.map(u=>[u.approvedSeats,u.eligibleOffers,u.registered,u.available]),[[1,1,0,0],[1,1,0,0]]);
  for (const q of [other,{...region,city:2},{...region,planned:50000}])
    assert.equal((await p.district.view(q)).reason,'outside-jurisdiction');
  await p.run('reporter-walk');
  await p.run('call-fire');
  const queue=await p.sample();
  assert.equal(queue.caseNumber,1);
  assert.equal(queue.namedAssignments,0);
  assert.equal(queue.dispatchEligible,false);
  assert.equal((await p.district.dispatch(region,send(p.s,'police'))).ok,false);
  await p.until('check-in');
  let v=await p.sample();
  assert.equal(v.namedAssignments,1);
  assert.equal(v.units[0].onSite,0);
  assert.equal(v.units[0].roles[0].reason,'no-attendance');
  await p.run('check-in');
  assert.equal((await p.sample()).dispatchEligible,false);
  await p.run('review-call');
  p.db.exec('SAVEPOINT expiry; UPDATE pop_pilot_duty_head SET world_ms=world_ms+180000,motion_ms=motion_ms+180000,world_version=world_version+1,scene_rev=scene_rev+1');
  const expired=await p.district.view(region);
  assert.ok(expired.ok && expired.jurisdictionVerified && !expired.dispatchEligible);
  assert.equal((await p.district.dispatch(region,{...send(p.s,'police'),selection:expired.selection})).ok,false);
  p.db.exec('ROLLBACK TO expiry; RELEASE expiry');
  await p.exercise('police');
  await p.until('crew-check-in');
  v=await p.sample();
  assert.deepEqual(v.units.map(u=>[u.registered,u.signed,u.onSite,u.available]),[[1,1,0,0],[1,0,0,0]]);
  await p.run('crew-check-in');
  const before=await p.sample();
  assert.equal(before.units[1].supplies,1);
  p.db.exec("SAVEPOINT damage; UPDATE pop_pilot_scene_receipts SET body=json_set(body,'$.walked',-1) WHERE actor_index=4702 AND json_extract(body,'$.phase')='arrived'");
  assert.equal((await p.district.view(region)).ok,false);
  assert.equal((await p.district.dispatch(region,send(p.s,'fire'))).ok,false);
  p.db.exec('ROLLBACK TO damage; RELEASE damage');
  assert.deepEqual(await p.sample(),before);
  await p.exercise('fire');
  await p.until('sign-return');
  await p.run('sign-return');
  assert.ok(p.s.returnedAt>p.s.call.resolvedAt && p.s.response.incident.returnedAt<p.s.call.resolvedAt);
  assert.equal(p.s.response.stock.fire,0);
  assert.ok(!p.s.capabilities.includes('call-fire'));
  await p.run('call-flood');
  await p.until('dispatch-call');
  await p.exercise('police');
  await p.until('crew-dispatch');
  await p.exercise('fire');
  await p.until('sign-return');
  await p.run('sign-return');
  v=await p.sample();
  assert.deepEqual(v.units.map(u=>u.onSite),[1,1]);
  assert.equal(v.dispatchEligible,false);
  const services=await p.db.prepare("SELECT role_key,count(*) AS n FROM pop_pilot_duty_receipt WHERE kind='service' GROUP BY role_key ORDER BY role_key").all();
  assert.deepEqual(services.results.map(r=>[r.role_key,r.n]),[['base:0',2],['extra:firefighter',2]]);
  assert.equal(p.s.serviceCount,2);
  assert.equal(p.s.response.serviceCount,2);
  assert.equal(p.s.wagesPaid,0);
  console.log(JSON.stringify({kind:'police-fire',actions:p.actions,assignments:v.namedAssignments,
    signed:v.units.map(u=>u.signed),services:services.results,remaining:p.s.response.stock,wages:p.s.wagesPaid}));
});
test('multi-seat deployment can only assign a checked-in current field member via the dispatch desk',
  {skip:process.env.XILE_G07_MULTISCENE!=='1',timeout:180000},async t=>{
  const p=await scenario(t,true);
  await p.until('start-patrol');
  const v=await p.sample();
  assert.deepEqual(v.units.map(u=>[u.approvedSeats,u.registered,u.signed,u.available]),[[4,4,2,1],[0,0,0,0]]);
  await p.run('reporter-walk');
  await p.run('call-property');
  await p.run('intake-call');
  assert.equal((await p.sample()).dispatchEligible,false);
  await p.run('relay-call');
  assert.equal((await p.sample()).dispatchEligible,false);
  await p.run('review-call');
  await p.exercise('police');
  await p.until('sign-return');
  await p.run('sign-return');
  const receipt=await p.db.prepare("SELECT actor_index FROM pop_pilot_duty_receipt WHERE kind='service'").first();
  assert.equal(receipt.actor_index,4802);
  const result=await p.sample();
  assert.equal(result.units[0].roles.find(r=>r.available).role,'巡逻员');
  assert.equal(p.s.serviceCount,1);
  console.log(JSON.stringify({kind:'multirole',actions:p.actions,assignments:result.namedAssignments,
    signed:result.units[0].signed,available:result.units[0].available,services:p.s.serviceCount,wages:p.s.wagesPaid}));
});
