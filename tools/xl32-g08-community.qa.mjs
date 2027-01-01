// CITY_NATIONAL=1 XILE_WORKPLACE_MODULE=... node tools/xl32-g08-community.qa.mjs
import {newCounter,staffCounter} from './xl32-g08-community-counter.qa.mjs';
// Set XILE_POP_NATIVE_D1_MODULE to repeat against real local D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import {communityFixture,hospitalVisit,pass} from './xl32-g08-community-fixture.mjs';
const workplaces=await import(process.env.XILE_WORKPLACE_MODULE??'../development/society/world63-workplace-space.mjs');
const engine=process.env.XILE_POP_NATIVE_D1_MODULE;
assert.equal(process.env.CITY_NATIONAL,'1');

async function native(t){
 const {Miniflare}=await import(engine),binding='SYNTHETIC_COMMUNITY';
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'qa-local-community',compatibilityDate:'2025-04-01',
  manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:'export default {fetch(){return new Response(null,{status:404})}}'}}},
  env:{[binding]:{type:'d1',id:'88880888-4444-4444-8888-888888888851',dev:{remote:false}}}
 }}]});
 t.after(()=>mf.dispose());assert.equal(new URL(await mf.ready).hostname,'127.0.0.1');
 return async(template,scope)=>{
  const db=await mf.getD1Database(binding);
  const ddl=template.sql.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY rowid").all();
  assert.equal(template.sql.prepare('SELECT count(*) n FROM pop_pilot_identity_records').get().n,0);
  const statements=ddl.map(r=>db.prepare(r.sql));
  statements.push(db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode));
  const result=await db.batch(statements);assert.ok(result.every(r=>r.success));
  return {db,open:()=>{}};
 };
}

test('same-seat transfer from community reception to original hospital, no return home or duplicate bill',async t=>{
 const work=process.env.XILE_G08_RECEPTION_WORK==='1'?newCounter():null;
 const x=await communityFixture(t,workplaces,{},engine?await native(t):null,work);
 const desk=await staffCounter(x,workplaces,work);
 const {service,walk,wait,f,one}=x;
 const duty=desk?desk.trip:await walk('reception'),toClinic=await walk('waiting');
 const queue={op:'queue',requestId:'community_0001'},refer={op:'refer',requestId:'community_0002'};
 const depart={op:'depart',requestId:'community_0003'};
 const tally=async()=>one(`SELECT (SELECT count(*) FROM pop_pilot_community_event) steps,
  (SELECT count(*) FROM pop_pilot_clinic_actions WHERE op='care') bills,
  (SELECT count(*) FROM pop_pilot_duty_receipt WHERE kind='checkin') checkins,
  (SELECT count(*) FROM pop_pilot_duty_receipt WHERE kind='service') services,
  (SELECT balance FROM pop_pilot_clinic_patient) balance,(SELECT stock FROM pop_pilot_clinic_unit) stock,
  (SELECT cash FROM pop_pilot_clinic_unit) cash`);
 const start=await tally();
 assert.deepEqual({...start},{steps:0,bills:0,checkins:desk?1:0,services:0,balance:100,stock:2,cash:0});
 if(desk)await desk.revoke(queue);
 assert.equal((await service().act({...queue,position:[107,244]})).ok,false);
 assert.equal((await service().act(refer)).ok,false);
 const fault=(cmd,mutate)=>service(p=>{mutate(p);return p}).act(cmd);
 for(const mutate of [p=>p.approved=false,p=>p.patientConsent=false,p=>p.bookingApproved=false,
   p=>p.guide.cid=p.patient.cid,p=>p.guide.position=p.patient.position,p=>p.guideAssignment='stale',
   p=>p.doctorAssignment='stale',p=>p.patientCid=p.guide.cid,p=>p.sceneRevision--,p=>p.trip.steps--]){
  assert.equal((await fault(queue,mutate)).ok,false);
 }
 if(!engine){
  for(const sql of ['UPDATE pop_pilot_clinic_unit SET stock=0','UPDATE pop_pilot_clinic_patient SET balance=11',
   'UPDATE pop_pilot_duty_head SET world_ms=world_ms+14400000']){
   f.sql.exec('SAVEPOINT invalid;'+sql);
   try{assert.equal((await service().act(queue)).ok,false)}
   finally{f.sql.exec('ROLLBACK TO invalid; RELEASE invalid')}
  }
 }
 assert.deepEqual(await tally(),start);
 assert.equal(pass(await service().act(queue)).replayed,false);
 f.open();
 assert.equal(pass(await service().act(queue)).replayed,true);
 assert.equal((await service().act({...refer,requestId:queue.requestId})).ok,false);
 assert.equal((await service().act(refer)).ok,false);
 assert.equal(pass(await service().history()).steps,1);
 await wait(queue.requestId);
 for(const mutate of [p=>p.intervals.splice(2,1),p=>p.intervals[4].guide.cid='absent',
  p=>p.intervals[9].patient.position=[420,250],p=>p.intervals[1].id=p.intervals[0].id]){
  assert.equal((await fault(refer,mutate)).ok,false);
 }
 const contest=await Promise.all([service().act(refer),service().act({...refer,requestId:'competitor'})]);
 assert.equal(contest.filter(r=>r.ok).length,1);
 f.open();
 const reserved=pass(await service().history());
 assert.equal(reserved.remainingForms,0);assert.equal(reserved.availableAppointments,0);
 assert.equal(reserved.waitingMinutes,10);assert.equal(reserved.referred,true);assert.equal(reserved.released,false);
 assert.equal((await service().act(depart)).ok,false);
 assert.equal((await fault(depart,p=>p.patient.position=[420,490])).ok,false);
 assert.deepEqual({...await tally()},{...start,steps:2,services:desk?1:0});
 const result=await hospitalVisit(x,desk);f.open();
 const payroll=desk?await desk.verify():null;
 assert.deepEqual({...await tally()},{steps:3,bills:1,checkins:desk?2:1,services:desk?2:1,balance:88,stock:1,cash:12});
 assert.equal(pass(await service().history()).hospitalCharge,12);
 assert.equal((await service(p=>({...p,patientConsent:false})).history()).ok,false);
 if(!engine){
  assert.throws(()=>f.sql.exec('DELETE FROM pop_pilot_community_event'));
  assert.throws(()=>f.sql.exec("UPDATE pop_pilot_clinic_actions SET after_balance=0 WHERE op='care'"));
  assert.throws(()=>f.sql.exec('UPDATE pop_pilot_community_slot SET places=1'));
  f.sql.exec('CREATE TABLE old_player_marker(id INTEGER)');
  assert.equal((await service().history()).ok,false);
 }
 console.log(JSON.stringify({native:Boolean(engine),duty,toClinic,hospital:result,payroll}));
});

if(!engine)test('an unprovisioned appointment slot cannot issue a number or charge',async t=>{
 const x=await communityFixture(t,workplaces,{places:0});
 await x.walk('reception');
 const result=await x.service().act({op:'queue',requestId:'no_places'});
 assert.equal(result.reason,'resources-unavailable');
 assert.equal((await x.one('SELECT count(*) n FROM pop_pilot_community_event')).n,0);
 assert.equal((await x.one('SELECT balance FROM pop_pilot_clinic_patient')).balance,100);
});
