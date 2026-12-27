import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createOccupationPilotRuntime} from './world63-occupation-pilot-runtime.mjs';
import {occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {prepareTrialCity2Bootstrap,bootstrapTrialCity2Identities,approvedTrialCity2Bootstrap} from './world63-occupation-trial-city2-bootstrap.mjs';
import {createD1OccupationEconomy,initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope,popPilotMode} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {pilotEconomyPlan} from './world63-career-pilot.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const sqliteD1=(db, beforeBatch=()=>{})=>{
 const p=(sql,args=[])=>({bind(...v){return p(sql,v)},async first(){return db.prepare(sql).get(...args)??null},
 all(){return {success:true,results:db.prepare(sql).all(...args)}},_run(){return {success:true,meta:{changes:db.prepare(sql).run(...args).changes}}},
 async run(){return this._run()},_apply(){return /^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?this.all():this._run()}});
 return {prepare:p,async batch(stmts){await beforeBatch();db.exec('BEGIN IMMEDIATE');try{const r=stmts.map(s=>s._apply());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
};
const row=(db,q)=>db.prepare(q).get();
const n=(db,table)=>row(db,'SELECT count(*) AS n FROM '+table).n;
const writes=db=>row(db,'SELECT total_changes() AS n').n;
const sql=file=>readFileSync(new URL(file,import.meta.url),'utf8');
async function setup(t,withScene=true){
 const pilot=new DatabaseSync(':memory:'),formal=new DatabaseSync(':memory:');
 t.after(()=>{pilot.close();formal.close()});
 formal.exec('CREATE TABLE users(uid TEXT PRIMARY KEY); CREATE TABLE society_world(revision INTEGER); INSERT INTO society_world VALUES(3086);');
 const approved=prepareTrialCity2Bootstrap();assert.ok(approved.ok,JSON.stringify(approved));
 const {pilotId,epoch,mode}=approved.scope;
 pilot.exec('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)');
 pilot.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,mode);
 pilot.exec(sql('./world63-occupation-pilot-identity-d1.sql'));
 pilot.exec(sql('./world63-occupation-economy-pilot.sql'));
 if(withScene){pilot.exec(sql('./world63-occupation-duty-d1.sql'));pilot.exec(sql('./world63-occupation-pilot-scene.sql'));
 pilot.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').run(epoch,'private-pop-duty-d1-v1',1,1,Date.UTC(2026,11,24,23,30),0);}
 const d1=sqliteD1(pilot);
 const boot=await bootstrapTrialCity2Identities(d1,approvedTrialCity2Bootstrap);assert.ok(boot.ok,JSON.stringify(boot));
 const adjustedPlan=pilotEconomyPlan(occupationCapacityPlan(),boot.pilot);assert.ok(adjustedPlan);
 const opts={requestedScope:occupationEconomyScope,pilotId,epoch,plan:adjustedPlan,serverPrincipal:approved.manifest.principal};
 const init=await initializeD1OccupationPilot(d1,{...opts,seed:boot.economySeed});assert.ok(init.ok,JSON.stringify(init));
 const localIds=approved.proofs.map(p=>p.localId);
 const manifest={pilotId,epoch,formal:false,syntheticOnly:true,localIds,policy:approved.manifest,modelCopyDistrictId:approved.modelCopyDistrictId,sourceRef:approved.sourceRef,physicalMapWorksite:approved.physicalMapWorksite};
 const env={XILE_DB:sqliteD1(formal),POP_PILOT_DB:d1,WORLD63_POP_PILOT_UID:'qa-owner',WORLD63_POP_PILOT_ACTIVE:popPilotMode,
  WORLD63_POP_PILOT_ID:pilotId,WORLD63_POP_PILOT_EPOCH:epoch};
 const authorize=async req=>req.headers.get('x-fixture-auth')??null;
 // The runtime is rebuilt as an ordinary Worker request can be. No retained
 // authority cache is permitted to make subsequent reads/replays look valid.
 const handler=()=>createOccupationPilotRuntime({manifest,authorize});
 const fetch=async(method='GET',body=null,uid='qa-owner',overrides={})=>{
  const response=await handler()(new Request('https://sandbox.invalid'+occupationPilotPath,{method,headers:{
   'x-fixture-auth':uid,'x-xile-map-mode':'national-63','origin':'https://sandbox.invalid','content-type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})}),{...env,...overrides});
  return {http:response.status,cache:response.headers.get('cache-control'),body:await response.json()};
 };
 const head=()=>JSON.parse(row(pilot,'SELECT body FROM pop_pilot_economy_head').body);
 return {pilot,formal,env,fetch,localIds,head,boot,init,opts};
}
const action=(selection,requestId='workforce_action_000001')=>({action:'seek-work',selection,requestId});
test('actual manifest/identity/economy/coordinator/runtime on one independent SQLite: seek race and reload are exactly-once, no formal or wallet writes',async t=>{
 const f=await setup(t),formalBefore=writes(f.formal),pilotBefore=writes(f.pilot);
 const hidden=await f.fetch('GET',null,'wrong-uid');assert.equal(hidden.http,404);
 const initial=await f.fetch();assert.equal(initial.http,200);assert.equal(initial.cache,'private, no-store');
 assert.ok(initial.body.pilot.ok,JSON.stringify(initial));assert.equal(initial.body.pilot.formal,false);
 assert.equal(initial.body.pilot.actors.length,2);assert.ok(initial.body.pilot.actors.every(a=>a.state==='eligible-offer'));
 assert.deepEqual(initial.body.pilot.capabilities,['seek-work']);assert.equal(initial.body.pilot.summary.revision,1);
 assert.equal(writes(f.pilot),pilotBefore);assert.equal(writes(f.formal),formalBefore);
 const [a,b]=f.localIds;
 const injection=await f.fetch('POST',{...action(a),authorityId:'forged'});
 assert.equal(injection.http,400);assert.equal(writes(f.pilot),pilotBefore);
 const [r1,r2]=await Promise.all([f.fetch('POST',action(a)),f.fetch('POST',action(b,'workforce_action_000002'))]);
 const worked=[r1,r2].filter(r=>r.body.pilot?.ok===true);
 assert.equal(worked.length,1,JSON.stringify([r1,r2]));const id=worked[0].body.pilot.localId,other=id===a?b:a;
 assert.equal(worked[0].http,200);assert.equal(worked[0].body.pilot.state,'employed-in-pilot');
 assert.equal(worked[0].body.pilot.moneyMoved,0);assert.equal(f.head().group.population,50461);
 assert.equal(f.head().group.counts.unemployed,3);assert.equal(f.head().group.counts['employed:5'],f.boot.pilot.group.counts['employed:5']+1);
 assert.deepEqual(f.head().wallets.map(w=>w.balance),[0,0]);assert.equal(n(f.pilot,'pop_pilot_economy_receipts'),1);
 const after=await f.fetch();assert.ok(after.body.pilot.ok,JSON.stringify(after));
 assert.equal(after.body.pilot.actors.find(x=>x.localId===id).state,'employed-in-pilot');
 assert.equal(after.body.pilot.actors.find(x=>x.localId===other).state,'no-eligible-offer');
 assert.deepEqual(after.body.pilot.capabilities,['start-commute']);
 assert.equal(after.body.pilot.geography.modelCopyDistrictId,'YD-XL-03-D04');
 assert.equal(after.body.pilot.geography.physicalCandidateDistrictId,'YD-XL-03-D01');
 assert.equal(after.body.pilot.geography.formalDistrictId,null);
 const requestId=id===a?'workforce_action_000001':'workforce_action_000002';
 const written=writes(f.pilot),dup=await f.fetch('POST',action(id,requestId));
 assert.equal(dup.body.pilot.ok,true,JSON.stringify(dup));assert.equal(dup.body.pilot.replay,true);
 const conflict=await f.fetch('POST',action(other,requestId));assert.equal(conflict.body.pilot.ok,false);
 const again=await f.fetch('POST',action(id,'workforce_action_000003'));assert.equal(again.body.pilot.ok,false);
 assert.equal(writes(f.pilot),written);assert.equal(writes(f.formal),formalBefore);
 const serialized=JSON.stringify(after.body);for(const word of ['npc-pilot:','authorityId','identityRevision','walletId','qa-owner','proofRevision','sourceRef'])assert.ok(!serialized.includes(word),word);
});
test('physical same-db alias + formal-table race deny even when gateway identity matches',async t=>{
 const f=await setup(t),before=writes(f.pilot);
 f.pilot.exec('CREATE TABLE Society_Entities(id TEXT)');
 const shared=sqliteD1(f.pilot);
 const a=await f.fetch('GET',null,'qa-owner',{XILE_DB:shared});assert.equal(a.http,404);
 const b=await f.fetch('POST',action(f.localIds[0]),'qa-owner',{XILE_DB:shared});assert.equal(b.http,404);
 assert.equal(n(f.pilot,'pop_pilot_economy_receipts'),0);assert.equal(writes(f.pilot),before);
});

for(const selectedIndex of [0,1])test('manifest applicant '+selectedIndex+' complete actual gateway seek → physical walk → desk → attendance → refresh',async t=>{
 const f=await setup(t,true),p=f.localIds[selectedIndex],beforeFormal=writes(f.formal);
 const selected=await f.fetch('POST',action(p));assert.ok(selected.body.pilot.ok,JSON.stringify(selected));
 const read=async()=>{const r=await f.fetch();assert.equal(r.http,200);assert.ok(r.body.pilot.ok,JSON.stringify(r));return r.body.pilot.actors.find(a=>a.localId===p)};
 const cmd=(action,requestId,extra={})=>f.fetch('POST',{selection:p,action,requestId,...extra});
 const atBefore=writes(f.pilot),ready=await read();assert.deepEqual(ready.capabilities,['start-commute']);assert.equal(ready.scene,null);
 const early=await cmd('check-in','init_no_attendance_00001');assert.equal(early.body.pilot.ok,false);
 assert.equal(writes(f.pilot),atBefore);
 const fake=await cmd('advance-commute','fake_commute_position_01',{x:420,y:250});assert.equal(fake.http,400);assert.equal(writes(f.pilot),atBefore);
 const start=await cmd('start-commute','real_start_commute_0001');assert.ok(start.body.pilot.ok,JSON.stringify(start));
 let scene=(await read()).scene;assert.equal(scene.phase,'home-interior');assert.equal(scene.clock,'private-discrete-test-clock');
 const rooms=new Set([scene.room]);
 for(let i=0;i<90&&scene.phase!=='arrived';i++){
   const prev=scene,key='real_physical_step_'+String(i).padStart(5,'0'),next=await cmd('advance-commute',key);
   assert.ok(next.body.pilot.ok,JSON.stringify(next));const observed=await read();scene=observed.scene;rooms.add(scene.room);
   assert.equal(scene.seq,prev.seq+1);assert.ok(scene.walkedMetres-prev.walkedMetres<=32*8/24+0.00001);
   assert.equal(scene.formal,false);assert.equal(scene.externalTrafficSimulated,false);
   if(i===2){const at=writes(f.pilot),again=await cmd('advance-commute',key);assert.equal(again.body.pilot.replay,true);assert.equal(writes(f.pilot),at);}
 }
 assert.equal(scene.phase,'arrived');assert.equal(scene.room,'district-2-5:1');assert.deepEqual(scene.position,[420,250]);
 assert.equal(scene.crossedDoors,2);assert.ok(rooms.has('street'));assert.equal((await read()).scene.confirmedOnDuty,false);
 assert.deepEqual((await read()).capabilities,['wait-for-shift']);
 const beforeWait=writes(f.pilot),premature=await cmd('check-in','not_yet_shift_start_0001');assert.equal(premature.body.pilot.ok,false);assert.equal(writes(f.pilot),beforeWait);
 const physicalAt=scene.position,walkedAt=scene.walkedMetres,readHead=()=>f.pilot.prepare('SELECT world_ms,motion_ms,scene_rev FROM pop_pilot_duty_head').get();
 for(let k=0;k<5;k++){const a=await read();if(a.scene.scheduledNow)break;assert.equal(a.scene.waitingForShift,true);const h=readHead(),q=await cmd('wait-for-shift','real_wait_shift_'+String(k).padStart(5,'0'));assert.ok(q.body.pilot.ok,JSON.stringify(q));const b=await read(),now=readHead();assert.deepEqual(b.scene.position,physicalAt);assert.equal(b.scene.walkedMetres,walkedAt);assert.ok(now.world_ms>h.world_ms&&now.world_ms-h.world_ms<=600000);
 const writesBefore=writes(f.pilot),dup=await cmd('wait-for-shift','real_wait_shift_'+String(k).padStart(5,'0'));assert.equal(dup.body.pilot.replay,true);assert.equal(writes(f.pilot),writesBefore);}
 assert.equal(readHead().world_ms,Date.UTC(2026,11,25,0));assert.deepEqual((await read()).capabilities,['check-in']);
 const check=await cmd('check-in','first_real_desk_checkin_1');assert.ok(check.body.pilot.ok,JSON.stringify(check));assert.equal(check.body.pilot.scene.confirmedOnDuty,true);
 const again=await cmd('check-in','first_real_desk_checkin_1');assert.equal(again.body.pilot.replay,true);assert.equal(n(f.pilot,'pop_pilot_duty_receipt'),1);
 const after=await read();assert.equal(after.scene.confirmedOnDuty,true);assert.deepEqual(after.capabilities,[]);assert.equal(after.actualWagesPaid,0);assert.deepEqual(after.scene.position,[420,250]);
 assert.equal((await cmd('perform-service','unknown_actual_lesson_1')).http,400);
 assert.deepEqual(f.head().wallets.map(w=>w.balance),[0,0]);assert.equal(writes(f.formal),beforeFormal);
 console.log(JSON.stringify({selectedIndex,routeMetres:scene.routeMetres,walkedMetres:scene.walkedMetres,frames:scene.seq,doors:scene.crossedDoors,checkIn:true,gatewayRefresh:true,serviceOwner:false,formalWrites:0}));
});
test('mixed real-schema table appearing only after gateway admission cannot commit a lower-level transition',async t=>{
 const f=await setup(t),base=f.head(),orig=writes(f.pilot),formalBefore=writes(f.formal);
 let raced=0;const racedBinding=sqliteD1(f.pilot,()=>{if(!raced++){f.pilot.exec('CREATE TABLE SeSsIoNs(session TEXT)')}});
 const q=await f.fetch('POST',action(f.localIds[0]),'qa-owner',{POP_PILOT_DB:racedBinding});
 assert.equal(raced,1);assert.equal(q.body.pilot?.ok,false,JSON.stringify(q));
 assert.equal(n(f.pilot,'pop_pilot_economy_receipts'),0);assert.deepEqual(f.head(),base);
 assert.equal(writes(f.pilot),orig);assert.equal(writes(f.formal),formalBefore);
 assert.equal((await f.fetch()).http,404);
});
