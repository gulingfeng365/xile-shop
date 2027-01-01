import test from 'node:test';
import assert from 'node:assert/strict';
import {healthFixture} from '../../tools/xl32-g08-health-fixture.mjs';
import {initializeHealthService,healthOperator} from './world63-health-service-bootstrap.mjs';
import {healthTeam,healthDoctor,healthPolicies,healthScope,planHealthUnit} from './world63-health-service-plan.mjs';
import {protectedHealthService,healthServicePath,healthPageEnabled} from './world63-health-service-gateway.mjs';
const pass=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
test('rural clinic and hospital planning never grant employment, capacity, credentials or money',()=>{
 const input={population:280458,clinicDemand:3384,kind:'clinic',capacity:200,workplaces:11,shiftBudget:200,
  districtVacancies:922,authorizedRoleKeys:healthPolicies().map(q=>q.key)};
 const plan=planHealthUnit(input);
 assert.equal(plan.volumeCeiling,60);
 assert.deepEqual([plan.registered,plan.employed,plan.confirmedOnDuty,plan.paid],[0,0,0,0]);
 assert.equal(planHealthUnit({...input,shiftBudget:11}).allocatedPosts,0);
 assert.equal(planHealthUnit({...input,districtVacancies:0}).allocatedPosts,0);
 assert.equal(planHealthUnit({...input,authorizedRoleKeys:[]}).allocatedPosts,0);
 assert.equal(planHealthUnit({...input,workplaces:2}).allocatedPosts,2);
 assert.equal(planHealthUnit({...input,clinicDemand:0}).allocatedPosts,0);
 assert.equal(planHealthUnit({...input,authorizedRoleKeys:['extra:nonexistent']}),null);
 assert.equal(planHealthUnit({...input,kind:'hospital'}).posts.filter(r=>r.count===1).length,11);
});
test('hospital team, one physical visit, eleven verified 4-hour wages and refresh recovery',async t=>{
 const f=healthFixture(t);
 f.sql.exec(`CREATE TABLE _cf_KV (
        key TEXT PRIMARY KEY,
        value BLOB
      ) WITHOUT ROWID`);
 const seeded=pass(await initializeHealthService(f.db,healthOperator));
 assert.deepEqual([seeded.unemployed,seeded.hired,seeded.services,seeded.paid],[11,0,0,0]);
 const one=(q,...args)=>f.sql.prepare(q).get(...args);
 const cmd=(action,selection=healthDoctor)=>f.cmd({action,selection});
 const unchanged=()=>one(`SELECT v.revision,u.stock,u.cash,p.balance,h.world_version,
  (SELECT body FROM pop_pilot_economy_head) AS economy,
  (SELECT count(*) FROM pop_pilot_duty_receipt) AS receipts
  FROM pop_pilot_health_visit v,pop_pilot_clinic_unit u,pop_pilot_clinic_patient p,pop_pilot_duty_head h`);
 async function blocked(q,sql,reason){
  f.sql.exec('SAVEPOINT fault;'+sql);
  try{
   const before=unchanged(),v=await f.owner().view();
   assert.equal(v.blocked,reason,JSON.stringify(v));
   assert.equal((await f.owner().act(q)).ok,false);
   assert.deepEqual(unchanged(),before);
  }finally{f.sql.exec('ROLLBACK TO fault; RELEASE fault')}
 }
 let r=pass(await f.owner().view()),i=0,max=0;
 assert.equal((await initializeHealthService(f.db,healthOperator)).ok,false);
 assert.equal((await f.owner().act(cmd('care'))).ok,false);
 assert.equal((await f.owner().act(cmd('seek-work'))).ok,false);
 const counts={};
 while(r.next&&i++<360){
  const q=f.cmd(r.next),op=q.action;
  counts[op]=(counts[op]??0)+1;
  if(process.env.XL32_TEST_SQL)console.log(i,r.next.role,op,new Date(r.worldMs+28800000).toISOString().slice(11,19));
  if(op==='hold-shift'){
   assert.equal(r.payroll.length,counts[op]-1);assert.equal(r.budget,200);
   assert.equal(r.paidWages,0);
   assert.equal((await f.owner().act(cmd('settle-wage',q.selection))).ok,false);
  }
  if(op==='take-post'&&counts[op]===1){
   f.sql.exec('SAVEPOINT skip;UPDATE pop_pilot_duty_head SET world_ms=world_ms+8000,world_version=world_version+1,scene_rev=scene_rev+1');
   assert.equal(one('SELECT count(*) n FROM pop_pilot_health_frame').n,0);
   assert.equal((await f.owner().act(q)).ok,false);
   f.sql.exec('ROLLBACK TO skip;RELEASE skip');
  }
  if(op==='queue'){
   f.sql.exec('SAVEPOINT skip;UPDATE pop_pilot_duty_head SET world_ms=world_ms+8000,world_version=world_version+1,scene_rev=scene_rev+1');
   assert.equal(one('SELECT count(*) n FROM pop_pilot_health_frame WHERE end_ms=(SELECT world_ms FROM pop_pilot_duty_head)').n,0);
   f.sql.exec('ROLLBACK TO skip;RELEASE skip');
   assert.equal(r.payroll.length,11);
   assert.equal(r.payroll.reduce((n,s)=>n+s.amount,0),178);
  }
  if(op==='queue'){
   await blocked(q,"DELETE FROM pop_pilot_duty_receipt WHERE kind='checkin' AND role_key='base:1'",'staff-unavailable');
   await blocked(q,'UPDATE pop_pilot_health_visit SET forms=0','supplies-unavailable');
   assert.equal((await f.owner().act(cmd('care'))).ok,false);
  }
  if(op==='nursing')await blocked(q,'UPDATE pop_pilot_health_visit SET nursing_kits=0','supplies-unavailable');
  if(op==='laboratory')await blocked(q,'UPDATE pop_pilot_health_visit SET lab_packs=0','supplies-unavailable');
  if(op==='care'){
   await blocked(q,'UPDATE pop_pilot_clinic_unit SET stock=0','stock-unavailable');
   await blocked(q,'UPDATE pop_pilot_clinic_patient SET balance=11','patient-funds-insufficient');
   const before=unchanged();
   f.sql.exec(`CREATE TRIGGER abort_ledger BEFORE INSERT ON pop_pilot_duty_receipt
    WHEN NEW.reference_key LIKE 'clinic:%' BEGIN SELECT RAISE(ABORT,'test rollback'); END`);
   assert.equal((await f.owner().act(cmd('care'))).ok,false);
   assert.deepEqual(unchanged(),before);
   f.sql.exec('DROP TRIGGER abort_ledger');
  }
  if(op==='settle-wage'){
   assert.equal(r.settled,counts[op]-1);assert.equal(r.budget+r.paidWages,200);
   const p=healthTeam[counts[op]-1];assert.equal(q.selection,p.localId);
   assert.equal(r.payroll[p.slot].status,'held');
   if(counts[op]===1){
    const denied=async (change,reason)=>{
     f.sql.exec('SAVEPOINT payrollFault;'+change);
     try{
      const before=unchanged();
      const refused=await f.owner().act(q);
      assert.equal(refused.ok,false);
      assert.equal(refused.reason,reason);
      assert.deepEqual(unchanged(),before);
     }finally{f.sql.exec('ROLLBACK TO payrollFault;RELEASE payrollFault')}
    };
    await denied(`DROP TRIGGER pop_pilot_health_frame_retain;
     DELETE FROM pop_pilot_health_frame WHERE rowid=(SELECT min(rowid) FROM pop_pilot_health_frame WHERE role_key='base:1')`,
     'attendance-gap-or-unverified-interval');
    await denied("DELETE FROM pop_pilot_duty_receipt WHERE kind='service' AND role_key='base:1'",'action-not-ready');
    // Let the owner open its own batch transaction. Fail *after* it has
    // written the receipt and attempted to move the money.
    const before=unchanged();
    f.sql.exec(`CREATE TRIGGER reject_wage AFTER UPDATE OF body ON pop_pilot_economy_head
      WHEN EXISTS(SELECT 1 FROM pop_pilot_economy_receipts WHERE kind='settle')
      BEGIN SELECT RAISE(ABORT,'test wage rollback'); END`);
    try{
     const refusal=await f.owner().act(q);
     assert.equal(refusal.reason,'pilot-repository-unavailable');
     assert.deepEqual(unchanged(),before);
     assert.equal(one("SELECT count(*) n FROM pop_pilot_economy_receipts WHERE kind='settle'").n,0);
    }finally{f.sql.exec('DROP TRIGGER reject_wage')}
    assert.equal((await f.owner().act(cmd('settle-wage'))).ok,false);
   }
  }
  f.resetCalls();
  let saved;
  if(op==='care'||op==='settle-wage'&&counts[op]===1){
   const competing=cmd(op,q.selection),results=await Promise.all([f.owner().act(q),f.owner().act(competing)]);
   assert.equal(results.filter(x=>x.ok).length,1);
   if(results[1].ok)q.requestId=competing.requestId;
   saved=results.find(x=>x.ok);
  }else{
   saved=pass(await f.owner().act(q));max=Math.max(max,f.calls);
  }
  if(i===1||i===63||op==='queue'||op==='care'||op==='settle-wage'||op==='family-space'||op==='hold-shift'||op==='check-in'&&counts[op]===1){
   f.open();
   assert.equal(pass(await f.owner().act(q)).replayed,true);
   assert.equal((await f.owner().act({...q,action:'nursing'})).ok,false);
   if(op==='hold-shift'||op==='settle-wage'){
    const other=healthTeam.find(p=>p.localId!==q.selection);
    assert.equal((await f.owner().act({...q,selection:other.localId})).ok,false);
   }
  }
  r=pass(await f.owner().view());
  assert.equal(saved.replayed,false);
 }
 assert.equal(r.completed,true,JSON.stringify(r));
 assert.equal(r.staffing.assigned,11);assert.equal(r.staffing.stationed.length,10);
 assert.equal(r.patient.phase,'arrived');assert.equal(r.patient.doors,2);
 assert.deepEqual([r.patient.health,r.patient.energy,r.patient.balance,r.clinicCash,r.resources.stock,r.paidWages],[85,80,88,12,1,178]);
 assert.equal(r.records.length,8);
 assert.equal(r.readiness.length,3);assert.equal(r.readiness[1].routes.length,2);
 assert.equal(one("SELECT count(DISTINCT cid) n FROM pop_pilot_duty_receipt WHERE kind='service'").n,11);
 assert.equal(one("SELECT count(*) n FROM pop_pilot_health_post WHERE json_extract(body,'$.walked')>json_extract(from_body,'$.walked')").n,10);
 assert.deepEqual(r.resources,{forms:0,nursingKits:0,labPacks:0,stock:1});
 assert.equal(r.records[1].at-r.patient.queuedAt,600000);
 assert.equal(one("SELECT count(*) n FROM pop_pilot_clinic_actions WHERE op='care'").n,1);
 assert.equal(one("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE kind='checkin'").n,11);
 const e=JSON.parse(one('SELECT body FROM pop_pilot_economy_head').body);
 assert.equal(e.employers[0].balance,22);assert.equal(e.wallets.reduce((s,w)=>s+w.balance,0),178);
 assert.equal(e.group.counts.unemployed,0);assert.equal(e.group.population,280458);
 assert.equal(r.settled,11);assert.equal(r.budget,22);
 assert.equal(e.shifts.length,11);assert.equal(new Set(e.shifts.map(s=>s.completion)).size,11);
 for(const [i,s] of e.shifts.entries()){
  const post=healthTeam[i];assert.equal(s.roleKey,post.roleKey);assert.equal(s.status,'paid');
  assert.equal(s.completion,'work-seal:'+s.shiftId);
  const expected=healthPolicies().find(r=>r.key===post.roleKey).wage;
  assert.equal(e.wallets.find(w=>w.id==='pilot-wallet:'+post.localId).balance,expected);
  assert.equal(r.payroll[i].amount,expected);
  assert.equal(r.payroll[i].end-r.payroll[i].start,14400000);
  if(post.localId!==healthDoctor){
   const span=one('SELECT min(start_ms) a,max(end_ms) b,sum(end_ms-start_ms) duration FROM pop_pilot_health_frame WHERE shift_id=?',s.shiftId);
   assert.deepEqual([span.a,span.b,span.duration],[s.startMs,s.endMs,14400000]);
  }
 }
 assert.equal((await f.owner().act(cmd('care'))).ok,false);
 assert.equal((await f.owner().act(cmd('settle-wage'))).ok,false);
 console.log(JSON.stringify({counts,max,doors:r.patient.doors,patientMetres:r.patient.walkedMetres,receipts:r.records.length,paid:r.paidWages}));
});
test('closed by default, no cross-origin, legacy, alias, partial schema or unapproved bootstrap',async t=>{
 const f=healthFixture(t),legacy={prepare(){throw Error('formal database read')}};
 const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_DB:legacy,WORLD_CLOCK:{fetch(){}},
  POP_HEALTH_TEAM_DB:f.db,WORLD63_POP_HEALTH_TEAM_ID:healthScope.pilotId,WORLD63_POP_HEALTH_TEAM_EPOCH:healthScope.epoch,
  WORLD63_POP_HEALTH_TEAM_UID:'isolatedQA',WORLD63_POP_HEALTH_TEAM_ACTIVE:healthScope.mode};
 const origin='https://isolated.invalid',page=suffix=>new URL(origin+'/open-world?pop-health-team=1'+suffix);
 const req=(body,from=origin,url=healthServicePath)=>new Request(origin+url,{method:body?'POST':'GET',
  headers:{'X-Xile-Map-Mode':'national-63',origin:from,'content-type':'application/json'},body:body&&JSON.stringify(body)});
 const allow=protectedHealthService({enabled:true,authorize:()=>env.WORLD63_POP_HEALTH_TEAM_UID});
 const deny=protectedHealthService({enabled:true,authorize:()=>'legacy'});
 assert.ok(healthPageEnabled(page(''),env,'isolatedQA'));
 assert.ok(!healthPageEnabled(page('&pop-pilot=1'),env,'isolatedQA'));
 assert.ok(!healthPageEnabled(page(''),env,'legacy'));
 assert.equal((await protectedHealthService()(req(),env)).status,404);
 assert.equal((await deny(req(),env)).status,404);
 assert.equal((await allow(req(),{...env,XILE_DB:f.db})).status,404);
 assert.equal((await allow(req(),{...env,POP_CLINIC_PILOT_DB:f.db})).status,404);
 assert.equal((await allow(req({},'https://elsewhere.invalid'),env)).status,403);
 const command=f.cmd({action:'seek-work',selection:healthTeam[0].localId});
 assert.equal((await allow(req({...command,price:0}),env)).status,400);
 assert.equal((await allow(req({...command,x:420,y:250}),env)).status,400);
 assert.equal((await allow(req(null,origin,healthServicePath+'?uid=isolatedQA'),env)).status,400);
 assert.equal((await initializeHealthService(f.db,Symbol('fake'))).ok,false);
 f.sql.exec("CREATE TABLE users(id TEXT, balance INTEGER);INSERT INTO users VALUES('legacy',2468)");
 assert.equal((await allow(req(command),env)).status,404);
 assert.equal((await initializeHealthService(f.db,healthOperator)).ok,false);
 assert.equal(f.sql.prepare('SELECT balance FROM users').get().balance,2468);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_proofs').get().n,0);
 const partial=healthFixture(t);
 partial.sql.exec('DROP TABLE pop_pilot_health_opening');
 assert.equal((await initializeHealthService(partial.db,healthOperator)).ok,false);
 assert.equal(partial.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_proofs').get().n,0);
 const old=healthFixture(t);
 old.sql.exec("UPDATE pop_pilot_meta SET epoch='synthetic.pop.health.city1.v1'");
 assert.equal((await initializeHealthService(old.db,healthOperator)).ok,false);
 assert.equal((await old.owner().view()).ok,false);
 assert.equal(old.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_proofs').get().n,0);
});

test('only the reserved managed D1 definition may accompany an empty service trial',async t=>{
 for(const sql of ['CREATE TABLE _cf_KV(uid TEXT)', 'CREATE VIEW _cf_KV AS SELECT 1',
   'CREATE TABLE _cf_KV_extra(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID']){
  const f=healthFixture(t);
  f.sql.exec(sql);
  assert.equal((await initializeHealthService(f.db,healthOperator)).ok,false);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_proofs').get().n,0);
 }
});
