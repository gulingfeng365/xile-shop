import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createProtectedOccupationServicePilot,occupationServicePilotPath} from './world63-occupation-service-pilot-gateway.mjs';
import {approvedServicePilotBootstrap,prepareServicePilot,bootstrapApprovedOccupationServicePilot} from './world63-occupation-service-pilot-bootstrap.mjs';
const root='https://isolated.test',url=root+occupationServicePilotPath,allowed='server-admitted-fixture';
function D1(s){
 const statement=(sql,args=[])=>{
  const params=/\?\d+/.test(sql)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const run=()=>({success:true,meta:{changes:s.prepare(sql).run(...params).changes}}),all=()=>({success:true,results:s.prepare(sql).all(...params)});
  return {bind:(...v)=>statement(sql,v),first:async()=>s.prepare(sql).get(...params)??null,all:async()=>all(),run:async()=>run(),apply:()=>/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?all():run()};
 };
 return {prepare:sql=>statement(sql),batch:async b=>{s.exec('BEGIN IMMEDIATE');try{const out=b.map(x=>x.apply());s.exec('COMMIT');return out}catch(e){s.exec('ROLLBACK');throw e}}};
}
async function fixture(t,kind){
 const m=prepareServicePilot(kind);assert.ok(m.ok,m.reason);
 const s=new DatabaseSync(':memory:'),formal=new DatabaseSync(':memory:'),primary=new DatabaseSync(':memory:');t.after(()=>{s.close();formal.close();primary.close()});
 const db=D1(s),fd=D1(formal),pd=D1(primary);
 s.exec('PRAGMA foreign_keys=ON; CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)');
 s.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(m.pilotId,m.epoch,m.scope.mode);
 for(const f of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-'+kind+'-pilot.sql'])s.exec(readFileSync(new URL('./'+f,import.meta.url),'utf8'));
 formal.exec("CREATE TABLE users(uid TEXT);CREATE TABLE wallet_canary(n INTEGER);INSERT INTO wallet_canary VALUES(9876)");
 primary.exec("CREATE TABLE pop_pilot_meta(pilot_id TEXT,epoch TEXT,mode TEXT);INSERT INTO pop_pilot_meta VALUES('trial-city2','synthetic.pop.city2.v1','isolated-nonplayer-v1');CREATE TABLE payroll_canary(n INTEGER);INSERT INTO payroll_canary VALUES(12)");
 const approval={approved:true,kind,proofId:'operator-approved-fixture',...m.scope,selection:m.selection};
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,approval,null)).ok,false);
 const opposite=kind==='clinic'?'Pop_Pilot_Cleaning_Probe':'Pop_Pilot_Clinic_Probe';
 s.exec('CREATE TABLE '+opposite+'(n INTEGER)');
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,approval,approvedServicePilotBootstrap)).ok,false);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM pop_pilot_identity_records').get().n,0);
 s.exec('DROP TABLE '+opposite);
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,{...approval,selection:'local-1-2-3'},approvedServicePilotBootstrap)).ok,false);
 const boot=await bootstrapApprovedOccupationServicePilot(db,kind,approval,approvedServicePilotBootstrap);assert.ok(boot.ok,boot.reason);
 const n=t=>s.prepare('SELECT count(*) n FROM '+t).get().n;
 for(const table of ['pop_pilot_economy_receipts','pop_pilot_duty_receipt','pop_pilot_duty_binding','pop_pilot_scene_state','pop_pilot_scene_receipts',kind==='clinic'?'pop_pilot_clinic_actions':'pop_pilot_cleaning_actions'])assert.equal(n(table),0);
 assert.equal(JSON.parse(s.prepare('SELECT body FROM pop_pilot_economy_head').get().body).assignments.length,0);
 assert.equal(s.prepare('SELECT world_ms FROM pop_pilot_duty_head').get().world_ms,m.initialClock);
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,approval,approvedServicePilotBootstrap)).reason,'service-pilot-not-empty');
 const authorize=(request,env)=>request.headers.get('x-fixture-auth');
 const handler=createProtectedOccupationServicePilot({enabled:true,kind,authorize}),off=createProtectedOccupationServicePilot({kind,authorize});
 const env={XILE_DB:fd,POP_PILOT_DB:pd,POP_SERVICE_PILOT_DB:db,WORLD63_POP_SERVICE_ACTIVE:m.scope.mode,WORLD63_POP_SERVICE_ID:m.pilotId,WORLD63_POP_SERVICE_EPOCH:m.epoch,WORLD63_POP_SERVICE_UID:allowed};
 async function send(body=null,opts={}){
  const headers={'X-Xile-Map-Mode':'national-63','x-fixture-auth':opts.uid??allowed,...(body?{origin:root,'Content-Type':'application/json'}:{}),...opts.headers};
  const req=new Request(opts.url??url,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})});
  const res=await (opts.off?off:handler)(req,{...env,...opts.env});return {status:res.status,value:await res.json()};
 }
 let serial=0;
 const mix=()=>s.exec('CREATE VIEW '+opposite+' AS SELECT 1 AS n');
 const unmix=()=>s.exec('DROP VIEW '+opposite);
 const perform=async(action,requestId='srv_action_'+String(++serial).padStart(10,'0'))=>send({action,requestId,selection:m.selection});
 return {m,s,db,formal,primary,n,send,perform,env,mix,unmix};
}
async function reachDuty(f){
 let r=await f.send();assert.equal(r.status,200);assert.ok(r.value.ok,JSON.stringify(r.value));assert.deepEqual(r.value.capabilities,['seek-work']);assert.equal(r.value[f.m.kind],null);
 assert.ok((await f.perform('seek-work','seek_approved_0001')).value.ok);
 assert.equal((await f.perform('seek-work','seek_approved_0001')).value.replayed,true);
 r=await f.send();assert.deepEqual(r.value.capabilities,['start-commute']);assert.equal(r.value[f.m.kind],null);
 let a=await f.perform('start-commute');assert.ok(a.value.ok,JSON.stringify(a.value));let v=a.value.scene;
 for(let i=0;i<100&&v.phase!=='arrived';i++){a=await f.perform('advance-commute');assert.ok(a.value.ok,JSON.stringify(a.value));v=a.value.scene}
 assert.equal(v.phase,'arrived');assert.equal(v.waitingForShift,true);assert.equal(v.confirmedOnDuty,false);
 const writes=f.s.prepare('SELECT total_changes() n').get().n;
 assert.equal((await f.perform('check-in')).value.ok,false);assert.equal(f.s.prepare('SELECT total_changes() n').get().n,writes);
 for(let i=0;i<10&&v.waitingForShift;i++){a=await f.perform('wait-for-shift');assert.ok(a.value.ok,JSON.stringify(a.value));v=a.value.scene}
 assert.equal(v.scheduledNow,true);assert.equal(v.worldMs,Date.UTC(2026,11,25,0));
 assert.ok((await f.perform('check-in','check_approved_0001')).value.ok);
 const duty=await f.send();assert.equal(duty.value.scene.confirmedOnDuty,true);assert.equal(f.n('pop_pilot_duty_receipt'),1);assert.ok(duty.value[f.m.kind]);
 return duty.value;
}
test('protected clinic actual initial-only bootstrap, exact auth/role/DB gates, occupation through two real care actions direct GET/POST',async t=>{
 const f=await fixture(t,'clinic');
 assert.equal((await f.send(null,{off:true})).status,404);
 assert.equal((await f.send(null,{uid:'wrong'})).status,404);
 assert.equal((await f.send(null,{env:{POP_SERVICE_PILOT_DB:f.env.POP_PILOT_DB}})).status,404);
 assert.equal((await f.send(null,{env:{POP_SERVICE_PILOT_DB:f.env.XILE_DB}})).status,404);
 assert.equal((await f.send(null,{env:{WORLD63_POP_SERVICE_EPOCH:'synthetic.other'}})).status,404);
 for(const extra of [{role:'cleaning'},{price:0},{clock:0},{proof:{}},{x:420}])assert.equal((await f.send({action:'seek-work',requestId:'seek_forbidden_0001',selection:f.m.selection,...extra})).status,400);
 assert.equal((await f.send({action:'seek-work',requestId:'wrong_worker_0001',selection:'local-10631-10692-0'})).value.ok,false);
 assert.equal(f.n('pop_pilot_economy_receipts'),0);
 f.mix();assert.equal((await f.send()).value.ok,false);assert.equal((await f.perform('seek-work')).value.ok,false);assert.equal(f.n('pop_pilot_economy_receipts'),0);f.unmix();
 let r=await reachDuty(f);assert.deepEqual(r.capabilities,['patient-start']);assert.equal(r.carePrice,12);assert.equal(r.doctorSelection,f.m.selection);assert.equal(r.clinic.careReady,false);
 assert.equal((await f.perform('care')).value.ok,false);
 let a=await f.perform('patient-start');assert.ok(a.value.clinic?.ok,JSON.stringify(a.value));assert.equal(a.value.scope,'isolated-nonplayer-v1');assert.equal(a.value.pilot,undefined);
 for(let i=0;i<100&&a.value.clinic.patient.phase!=='arrived';i++){a=await f.perform('patient-step');assert.ok(a.value.ok,JSON.stringify(a.value));}
 r=(await f.send()).value;assert.deepEqual(r.capabilities,['care']);
 const first=await f.perform('care','care_approved_0001');assert.ok(first.value.ok);assert.deepEqual([first.value.clinic.patient.health,first.value.clinic.patient.balance,first.value.clinic.unit.cash],[85,88,12]);
 const replay=await f.perform('care','care_approved_0001');assert.equal(replay.value.clinic.replayed,true);assert.equal(f.n('pop_pilot_duty_receipt'),2);
 assert.ok((await f.perform('care','care_approved_0002')).value.ok);
 r=(await f.send()).value;assert.deepEqual(r.capabilities,[]);assert.equal(r.clinic.unit.stock,0);assert.equal(r.clinic.unit.cash,24);assert.equal(r.clinic.service.label,'接诊');
 assert.equal(f.formal.prepare('SELECT n FROM wallet_canary').get().n,9876);assert.equal(f.primary.prepare('SELECT n FROM payroll_canary').get().n,12);
});
test('protected cleaner actual candidate-only bootstrap, approved role hire, physical clean and waste giving through one gateway',async t=>{
 const f=await fixture(t,'cleaning');assert.equal((await f.perform('care')).status,400);
 f.mix();assert.equal((await f.send()).value.ok,false);assert.equal((await f.perform('seek-work')).value.ok,false);assert.equal(f.n('pop_pilot_economy_receipts'),0);f.unmix();
 let r=await reachDuty(f);assert.deepEqual(r.capabilities,['cleaning-start']);assert.equal(r.career.roleLabel,'保洁员');
 let a=await f.perform('cleaning-start');assert.ok(a.value.ok,JSON.stringify(a.value));
 for(let i=0;i<20&&a.value.cleaning.worker.phase!=='cleaning-ready';i++){a=await f.perform('cleaning-walk');assert.ok(a.value.ok,JSON.stringify(a.value));}
 for(let i=0;i<3;i++){a=await f.perform('cleaning-clean','clean_action_000'+i);assert.ok(a.value.ok,JSON.stringify(a.value));}
 r=(await f.send()).value;assert.deepEqual(r.capabilities,['cleaning-return']);assert.deepEqual([r.cleaning.job.dirt,r.cleaning.job.clothCharges,r.cleaning.job.wasteHeld],[0,0,60]);
 assert.equal((await f.perform('cleaning-dispose')).value.ok,false);
 a=await f.perform('cleaning-return');assert.ok(a.value.ok,JSON.stringify(a.value));
 for(let i=0;i<20&&a.value.cleaning.worker.phase!=='disposal-ready';i++){a=await f.perform('cleaning-return-walk');assert.ok(a.value.ok,JSON.stringify(a.value));}
 a=await f.perform('cleaning-dispose','dispose_approved_0001');assert.ok(a.value.ok,JSON.stringify(a.value));assert.equal(a.value.cleaning.job.completed,true);
 assert.equal((await f.perform('cleaning-dispose','dispose_approved_0001')).value.cleaning.replayed,true);assert.equal(f.n('pop_pilot_duty_receipt'),2);
 r=(await f.send()).value;assert.deepEqual(r.capabilities,[]);assert.equal(r.cleaning.job.wasteCollected,60);assert.equal(r.cleaning.service.label,'清洁及废弃物交接');assert.equal(f.n('pop_pilot_duty_receipt'),2);
 assert.equal(f.formal.prepare('SELECT n FROM wallet_canary').get().n,9876);assert.equal(f.primary.prepare('SELECT n FROM payroll_canary').get().n,12);
});

// Independent real authorization check: no x-fixture auth, no real account
// or session. Use the existing official-shaped sessions and authorizeWorld63.
for(const kind of ['clinic','cleaning'])test('real account cookie protects '+kind+' service gateway from ordinary/expired sessions, forged headers and separate realm aliases',async t=>{
 const f=await fixture(t,kind);
 const {sandbox,guest}=await import('./preview.mjs');
 const {authorizeWorld63}=await import('./world63-auth-entry.mjs');
 const formal=sandbox(),owner=await guest(formal.db,100),ordinary=await guest(formal.db,100),expired=await guest(formal.db,100);
 t.after(()=>formal.db.close());
 formal.db.prepare('UPDATE sessions SET expires_at=? WHERE user_id=?').run('2000-01-01',expired.id);
 const guard=createProtectedOccupationServicePilot({enabled:true,kind,authorize:authorizeWorld63});
 const bindings={...f.env,XILE_DB:formal.XILE_DB,SOCIETY:'enabled',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:1,rate:0,paused:true})},WORLD63_POP_SERVICE_UID:owner.id};
 const send=async(token,command=null,extraEnv={},headers={},path=url)=>{
  const rr=await guard(new Request(path,{method:command?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',
   ...(token?{cookie:'__Host-xile_session='+token}:{}),...(command?{origin:root,'Content-Type':'application/json'}:{}),...headers},...(command?{body:JSON.stringify(command)}:{})}),{...bindings,...extraEnv});
  return {status:rr.status,value:await rr.json()};
 };
 const beforeFormal=formal.db.prepare('SELECT total_changes() n').get().n,beforeService=f.s.prepare('SELECT total_changes() n').get().n;
 const seek={action:'seek-work',requestId:'authorized_service_seek_001',selection:f.m.selection};
 for(const token of [null,ordinary.token,expired.token,'synthetic-wrong-token']){
  assert.equal((await send(token,null,{}, {'x-fixture-auth':owner.id})).status,404);
  assert.equal((await send(token,seek,{}, {'x-fixture-auth':owner.id})).status,404);
 }
 assert.equal((await send(owner.token,null,{POP_SERVICE_PILOT_DB:D1(f.primary)})).status,404);
 assert.equal((await send(owner.token,null,{POP_SERVICE_PILOT_DB:D1(formal.db)})).status,404);
 assert.equal((await send(owner.token,seek,{}, {origin:'https://foreign.invalid'})).status,403);
 assert.equal((await send(owner.token,{...seek,uid:owner.id})).status,400);
 assert.equal((await send(owner.token,null,{}, {},url+'?uid='+owner.id)).status,400);
 const allowed=await send(owner.token);assert.equal(allowed.status,200);assert.ok(allowed.value.ok,JSON.stringify(allowed.value));
 assert.deepEqual(allowed.value.capabilities,['seek-work']);
 assert.equal(f.s.prepare('SELECT total_changes() n').get().n,beforeService);assert.equal(f.n('pop_pilot_economy_receipts'),0);
 const hired=await send(owner.token,seek);assert.equal(hired.status,200);assert.ok(hired.value.ok,JSON.stringify(hired.value));
 const after=await send(owner.token);assert.deepEqual(after.value.capabilities,['start-commute']);
 assert.equal(f.n('pop_pilot_economy_receipts'),1);assert.equal((await send(owner.token,seek)).value.replayed,true);assert.equal(f.n('pop_pilot_economy_receipts'),1);
 assert.equal((await send(ordinary.token)).status,404);assert.equal(formal.db.prepare('SELECT total_changes() n').get().n,beforeFormal);
 assert.equal(f.primary.prepare('SELECT n FROM payroll_canary').get().n,12);
 console.log(JSON.stringify({kind,trueAuthorizeWorld63:true,ordinaryExpiredForgedDenied:true,aliasedFormalAndPrimaryDenied:true,validCookieHireOne:true,formalWrites:0}));
});
