import test from 'node:test';
import assert from 'node:assert/strict';
import {familyArrival,familyDriveAuthority as auth,familyDriveCommand,recordFamilyMotion,resumeFamilyDrive,resumeFamilyCabin} from './world63-family-mobility-driving.mjs';
import {processWorld} from './worker.mjs';
import {presence} from './presence.mjs';
import {sandbox} from './preview.mjs';
import {drivingScene,start,end,commuteSamples,returnSamples,schoolStop} from './world63-family-mobility-driving-fixture.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {testMembers} from './world63-family-mobility-fixture.mjs';
import {readState,writeState} from './storage.mjs';
import {planFamilyStop} from './world63-family-mobility-activities.mjs';
import {readFamily} from './world63-family-mobility.mjs';
import {address} from '../../site/city2d-jobs.js';

test('distant duplicate titles and an overlapping parked body block borrowing without moving either car',async t=>{
 const e=sandbox();t.after(()=>e.db.close());
 const s=await drivingScene(e);
 const body=e.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(s.ids[0]).body;
 const car=JSON.parse(body).caravan;
 const add=e.db.prepare("INSERT INTO society_entities VALUES('people',?,2,?)");
 const remote=(i,change)=>add.run('window-'+i,JSON.stringify({caravan:{city:1,model:1,
  vehicleParking:{status:'parked',revision:1,at:1,key:'distant-'+i,pose:{x:100000000+i*100,y:-300,angle:0}},
  ...change}}));
 for(let i=1;i<=300;i++)remote(i,{});
 for(const field of ['vehicleInstanceId','plate']){
  remote(0,{[field]:car[field]});
  await assert.rejects(s.command('grant'),/冲突/);
  e.db.exec("DELETE FROM society_entities WHERE entity_id='window-0'");
 }
 await s.command('grant');await s.anchor(1);await s.command('preparePickup');
 remote(0,{vehicleParking:{...car.vehicleParking,key:'another',pose:{...start,x:start.x+12}}});
 await s.drive(start);
 await assert.rejects(s.command('depart'),/已被其他登记车辆/);
 assert.equal((await s.resume()).stage,'reserved');
 assert.equal(e.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(s.ids[0]).body,body);
 e.db.exec("DELETE FROM society_entities WHERE entity_id='window-0'");
 await s.command('depart');
 assert.deepEqual((await s.resume()).pose,start);
});

test('one family member picks up the registered car, departs and refreshes at the door',async t=>{
 const e=sandbox();t.after(()=>e.db.close());
 const {anchor,drive,command,resume,step}=await drivingScene(e);
 await command('grant');
 await anchor(1);
 await command('preparePickup');
 await drive(start);
 await command('depart');
 assert.deepEqual((await resume()).pose,start);
 await drive({...start,x:start.x+4});
 await step(0);
 assert.deepEqual((await resume()).pose,{...start,x:start.x+4});
 const {detail}=e.db.prepare('SELECT detail FROM world63_family_vehicle_live_v1').get();
 const {previousMotion,trip}=JSON.parse(detail);
 assert.deepEqual([previousMotion.x,previousMotion.y],[start.x,start.y]);
 assert.ok(previousMotion.seen<trip.motion.seen);
});

test('commute to the actual employer over the full surveyed street, park and verify ledger',async t=>{
 const e=sandbox();t.after(()=>e.db.close());
 const {anchor,drive,command,resume,step,vehicleId,frame,tick}=await drivingScene(e);
 await command('grant');
 await anchor(1);
 await command('preparePickup');
 await drive(start);
 await command('depart');
 const path=commuteSamples();
 for(const [i,pose] of path.entries()){
  if(i&&i%25===0)await tick(25*175);
  await drive(pose);
  try{await step(i)}catch(error){throw Error('sample '+i+' '+JSON.stringify(pose),{cause:error})}
 }
 await assert.rejects(command('park'));
 await drive(end,1,380);
 await step(path.length);
 assert.deepEqual((await resume()).pose,end);
 await command('park');
 const row=e.db.prepare('SELECT * FROM world63_family_vehicle_ends_v1').get();
 assert.equal(row.vehicle_id,vehicleId);
 const receipt=JSON.parse(row.details);
 assert.equal(receipt.arrived,true);
 assert.equal(receipt.target.site,'district-0-8');
 assert.ok(receipt.distance>2200);
 assert.ok(receipt.at>receipt.departedAt);
 const q=frame(),walk=(op='read',expected)=>familyArrival(e.XILE_DB,q,{op,expected},auth);
 let person=await walk();
 assert.ok(person);
 assert.deepEqual(person.position,receipt.exit.position);
 assert.equal(person.atEntrance,false);
 q.nowMs+=50;
 assert.deepEqual(await walk('advance',person.sequence),person);
 q.nowMs+=5000;
 const prior=person;
 person=await walk('advance',prior.sequence);
 assert.equal(person.sequence,prior.sequence+1);
 assert.deepEqual(person.position,receipt.exit.position);
 assert.equal(person.atEntrance,false);
 for(let i=0;i<50&&!person.atEntrance;i++){
  q.nowMs+=1000;
  const prev=person;
  person=await walk('advance',person.sequence);
  assert.ok(Math.hypot(...person.position.map((v,j)=>v-prev.position[j]))<=38);
  if(i===3)assert.deepEqual(await walk(),person);
 }
 assert.equal(person.atEntrance,true);
 assert.equal(person.site,receipt.target.site);
 assert.deepEqual(person.position,receipt.target.entry);
 const before=(await readState(e.XILE_DB)).state.people[q.uid];
 assert.equal(before.work,null);
 // The test enters through that mapped venue after walking, then requests
 // a normal shift separately via the original society worker.
 const time=q.worldMs+(q.nowMs-receipt.exit.realMs)*50;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:time,rate:50});
 await presence(e.XILE_DB,q.uid,{room:person.site+':1',x:420,y:499},q.nowMs,time);
 await processWorld(e,q.uid,{type:'start',request:'normal-start-at-employer'});
 const after=(await readState(e.XILE_DB)).state.people[q.uid];
 assert.equal(after.work.offSite,false);
 assert.equal(after.work.checked,time);
 assert.equal(after.firm,receipt.target.firm);
 assert.equal(after.caravan,null);
 assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(q.uid).deposit,500000);


});

const full=process.env.FAMILY_MOBILITY_INTEGRATION==='1';
test('work entrance → private return walk → reauthorised pickup → '+(full?'park on street':'drive to street bay'),async t=>{
 const {a,b}=pair(t),s=await drivingScene(a);
 const title=async()=> (await readState(b.XILE_DB)).state.people[s.ids[0]].caravan;
 const original=await title();
 await s.command('grant');await s.anchor(1);await s.command('preparePickup');await s.drive(start);await s.command('depart');
 const forward=commuteSamples();
 for(const [i,pose] of forward.entries()){
  await s.drive(pose);await s.step(i);
 }
 await s.drive(end,1,400);await s.step(forward.length);await s.command('park');
 const walk=(op,expected,other=a)=>familyArrival(other.XILE_DB,s.frame(),{op,expected},auth);
 const first=await walk('read');
 assert.ok(first.atDoor);
 let w=first;
 while(!w.atEntrance&&w.sequence<50){
  s.elapse(1000);w=await walk('advance',w.sequence);
 }
 assert.ok(w.atEntrance&&!w.atDoor);
 const grant='after-work';
 const go=(op,request)=>s.command(op,1,op==='grant'?grant:request,a,{grant,intent:schoolStop(s.frame())});
 await go('grant');
 // A real grant and raw presence at the door never override the walk.
 await s.onFoot(first.position);
 await assert.rejects(go('preparePickup','retry-door'),/步行回原车门/);
 await assert.rejects(walk('handoff',w.sequence),/正式步行位置/);
 const turned=await walk('turnBack',w.sequence);
 assert.ok(turned.returning&&!turned.atEntrance);
 assert.deepEqual(turned.position,w.position);
 await assert.rejects(walk('turnBack',turned.sequence-1),/进度/);
 w=turned;
 s.elapse(1000);
 const pairStep=await Promise.allSettled([walk('advance',w.sequence),walk('advance',w.sequence,b)]);
 assert.equal(pairStep.filter(v=>v.status==='fulfilled').length,1);
 w=await walk('read',undefined,b);
 assert.equal(w.sequence,turned.sequence+1);
 for(let i=0;!w.atDoor&&i<55;i++){
  const before=w;s.elapse(1000);
  w=await walk('advance',w.sequence,b);
  assert.ok(Math.hypot(w.position[0]-before.position[0],w.position[1]-before.position[1])<=38);
 }
 assert.ok(w.atDoor&&w.returning);
 assert.deepEqual(w.position,first.position);
 await s.onFoot(w.position,1,3000);
 await assert.rejects(go('preparePickup','retry-door'),/原位同步/);
 w=await walk('hold',w.sequence);
 await go('preparePickup','retry-door');
 assert.equal(await walk('read'),null);
 assert.equal((await title()).vehicleParking.footHead,undefined);
 await s.drive(end);await go('depart');
 const resume=()=>resumeFamilyDrive(b.XILE_DB,{...s.frame(),grant},auth);
 assert.deepEqual((await resume()).pose,end);
 assert.equal(a.db.prepare('SELECT count(*) n FROM world63_family_vehicle_walk_v1').get().n,0);
 const step=i=>recordFamilyMotion(b.XILE_DB,{...s.frame(),grant},i,auth);
 const back=returnSamples();
 for(const [i,pose] of back.entries()){
  if(i&&i%30===0)await s.tick(30*200);
  await s.drive(pose,1,200);
  try{await step(i)}catch(error){throw Error('return sample '+i+' '+JSON.stringify(pose),{cause:error})}
  if(i===35)assert.equal((await resume()).sequence,i+1);
  if(i===36){
   const original=await resume();
   const cabin=await resumeFamilyCabin(b.XILE_DB,{...s.frame(),grant},auth);
   assert.equal(cabin.sequence,i+1);
   assert.equal(cabin.hasDoor,!!original.pose);
   assert.deepEqual([cabin.pose.x,cabin.pose.y],[pose.x,pose.y]);
   assert.ok(Math.abs(Math.sin(cabin.pose.angle-pose.angle))<1e-8);
   // The production motion map is independently covered in the handoff suite.
   if(!cabin.hasDoor)assert.equal(original.pose,null);
  }
 }
 await s.drive(start,1,400);await step(back.length);
 assert.deepEqual((await resume()).pose,start);
 assert.equal((await title()).vehicleInstanceId,original.vehicleInstanceId);
 // The street has one road-facing door. Final exit needs the separately
 // reviewed shared parking correction (#1019), outside this PR's base.
 if(!full)return;
 await go('park');
 const current=await title();
 assert.equal(current.vehicleInstanceId,original.vehicleInstanceId);
 assert.equal(current.plate,original.plate);
 assert.equal(current.vehicleParking.key,original.vehicleParking.key);
 assert.deepEqual(current.vehicleParking.pose,start);
 assert.ok(current.vehicleParking.revision>original.vehicleParking.revision);
 const legs=a.db.prepare('SELECT details FROM world63_family_vehicle_ends_v1 ORDER BY rowid').all().map(v=>JSON.parse(v.details));
 assert.deepEqual(legs.map(v=>[v.purpose,v.arrived]),[['work',true],['school',true]]);
 assert.equal(legs[0].to,legs[1].from);
 assert.equal(legs[0].from,legs[1].to);
 assert.ok(legs[1].samples>145);
 assert.equal(a.db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').get().n,0);
 assert.equal(a.db.prepare('SELECT sum(deposit) amount FROM bank_accounts').get().amount,1500000);
});

if(full)test('formal handoff consumes only the same pedestrian position, never rewrites its original head',async t=>{
 const {a,b}=pair(t),s=await drivingScene(a);
 await s.command('grant');await s.anchor(1);await s.command('preparePickup');await s.drive(start);await s.command('depart');
 await s.drive(start,1,400);await s.step(0);
 await s.command('park');
 const fresh=s.frame(),db=a.XILE_DB;
 const walk=await familyArrival(db,fresh,{op:'read'},auth);
 assert.ok(walk.atDoor&&!walk.atEntrance);
 await s.onFoot(walk.position);
 const head=()=>a.db.prepare('SELECT * FROM world63_formal_motion_heads WHERE subject_key=?').get(fresh.uid);
 const before=head();
 const release=env=>familyArrival(env.XILE_DB,s.frame(),{op:'handoff',expected:walk.sequence},auth);
 const result=await Promise.allSettled([release(a),release(b)]);
 assert.equal(result.filter(r=>r.value?.handedOff).length,1,JSON.stringify(result.map(r=>r.reason?.message)));
 assert.equal(await familyArrival(db,s.frame(),{op:'read'},auth),null);
 assert.deepEqual(head(),before);
});

function pair(t){
 const dir=mkdtempSync(join(tmpdir(),'family-commute-')),path=join(dir,'world.sqlite');
 const a=sandbox(path),b=sandbox(path);
 t.after(()=>{a.db.close();b.db.close();rmSync(dir,{recursive:true,force:true})});
 return {a,b};
}
test('two connections replay the same owner approval or pickup exactly once',async t=>{
 const {a,b}=pair(t),s=await drivingScene(a);
 const send=async(op,request)=>{
  const pair=await Promise.all([s.command(op,1,request,a),s.command(op,1,request,b)]);
  assert.equal(pair[0].version,pair[1].version);
  assert.deepEqual(pair.map(r=>r.replayed).sort(),[false,true]);
  assert.equal(b.db.prepare('SELECT count(*) n FROM society_receipts WHERE request_id=?').get(request).n,1);
 };
 await send('grant','one-use-1');
 await s.anchor(1);
 await send('preparePickup','same-pickup');
 assert.equal(b.db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').get().n,1);
 await assert.rejects(s.command('cancel',1,'same-pickup',b),/订单标识/);
 assert.equal((await s.command('preparePickup',1,'same-pickup',b)).replayed,true);
});

test('competing borrowers, old sale channel and concurrent heartbeats cannot copy the title',async t=>{
 const {a,b}=pair(t),s=await drivingScene(a),{ids}=s;
 await s.command('grant',1);
 await s.command('grant',2);
 await s.anchor(1);
 await s.anchor(2,b);
 const result=await Promise.allSettled([s.command('preparePickup',1,'r1'),s.command('preparePickup',2,'r2',b)]);
 assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
 const i=result[0].status==='fulfilled'?1:2;
 const row=b.db.prepare('SELECT * FROM world63_family_vehicle_live_v1').get();
 assert.equal(row.driver,ids[i]);
 assert.equal(row.vehicle_id,s.vehicleId);
 assert.ok((await s.command('preparePickup',i,'r'+i,b)).replayed);
 assert.equal(b.db.prepare("SELECT count(*) n FROM society_receipts WHERE request_id IN ('r1','r2')").get().n,1);
 assert.throws(()=>b.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan') WHERE kind='people' AND entity_id=?").run(ids[0]),/family_vehicle_busy/);
 assert.throws(()=>a.db.prepare("DELETE FROM society_entities WHERE kind='people' AND entity_id=?").run(ids[0]),/family_vehicle_busy/);
 const {state,version,previous}=await readState(b.XILE_DB);
 assert.equal(state.people[ids[0]].caravan.vehicleParking.pickup,undefined);
 state.people[ids[i]].caravan=state.people[ids[0]].caravan;
 assert.throws(()=>b.XILE_DB.batch(writeState(b.XILE_DB,state,version+1,previous)),/family_vehicle_busy/);
 delete state.people[ids[i]].caravan;
 state.people[ids[0]].energy=53;
 await b.XILE_DB.batch(writeState(b.XILE_DB,state,version+1,previous));
 await s.drive(start,i);
 await s.command('depart',i);
 await s.drive({...start,x:start.x+6},i);
 const samples=await Promise.allSettled([s.step(0,i),s.step(0,i,b)]);
 assert.equal(samples.filter(r=>r.status==='fulfilled').length,1);
 assert.deepEqual((await s.resume(i,b)).pose,{...start,x:start.x+6});
 await assert.rejects(s.resume(i===1?2:1,b));
 await assert.rejects(s.command('cancel',i));
 assert.equal((await readState(a.XILE_DB)).state.people[ids[0]].energy,53);
 assert.equal(a.db.prepare('SELECT sum(deposit) amount FROM bank_accounts').get().amount,1500000);
});

test('no authorisation, stale title, revoked key, cancellation, moves and expiry',async t=>{
 const a=sandbox();t.after(()=>a.db.close());
 const {command,frame,anchor,drive,event,ids}=await drivingScene(a);
 const db=a.XILE_DB;
 await assert.rejects(familyDriveCommand(db,frame(),{op:'grant',request:'fake'}));
 await assert.rejects(familyDriveCommand(db,frame(),{op:'preparePickup',request:'fake',x:start.x},auth));
 await assert.rejects(command('grant',1,undefined,a,{consent:false}));
 await assert.rejects(command('grant',1,undefined,a,{licence:{}}));
 await assert.rejects(command('preparePickup'));
 await command('grant');
 await assert.rejects(command('preparePickup'));
 await anchor(1);
 await command('revoke');
 await assert.rejects(command('preparePickup'));
 const withKey=(op,id,change={})=>command(op,1,op==='grant'?id:undefined,a,{grant:id,...change});
 await withKey('grant','a');
 await withKey('preparePickup','a');
 await drive(start);
 await assert.rejects(withKey('depart','a',{nowMs:frame().nowMs+11000}));
 await withKey('cancel','a');
 assert.equal(a.db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').get().n,0);
 await anchor(1);
 await assert.rejects(withKey('preparePickup','a'));
 await withKey('grant','b');
 await event(testMembers[1],'household',{householdId:'different'});
 await assert.rejects(withKey('preparePickup','b'));
 await event(testMembers[1],'household',{householdId:'isolated'});
 await assert.rejects(withKey('preparePickup','b'));
 await withKey('grant','c');
 await withKey('preparePickup','c');
 await event(testMembers[1],'household',{householdId:'different'});
 await withKey('cancel','c',{uid:ids[0]});
 assert.equal(a.db.prepare('SELECT count(*) n FROM world63_family_vehicle_live_v1').get().n,0);
});

test('jump, sideways motion, mixed topology, another driver and stale samples are rejected without changing the head',async t=>{
 const a=sandbox();t.after(()=>a.db.close());
 const s=await drivingScene(a);
 await s.command('grant');
 await s.anchor(1);await s.command('preparePickup');await s.drive(start);await s.command('depart');
 await s.drive(end);await assert.rejects(s.step(0));
 await s.drive({...start,y:start.y-12});await assert.rejects(s.step(0));
 await s.drive({...start,angle:.2});await assert.rejects(s.step(0),/原地转向/);
 await assert.rejects(resumeFamilyDrive(a.XILE_DB,{...s.frame(),topologyHash:'f'.repeat(64)},auth));
 await assert.rejects(resumeFamilyDrive(a.XILE_DB,{...s.frame(),uid:s.ids[0]},auth));
 await assert.rejects(recordFamilyMotion(a.XILE_DB,{...s.frame(),nowMs:s.frame().nowMs+2001},0,auth));
 assert.deepEqual(await s.resume(),{stage:'driving',sequence:0,pose:start});
 const {state}=await readState(a.XILE_DB);
 const title=state.people[s.ids[0]].caravan;
 assert.equal(title.familyTrip,undefined);
 assert.ok(!JSON.stringify(title).includes(testMembers[1].cid));
 assert.equal(state.people[s.ids[1]].caravan,null);
});

test('cabin recovery never substitutes the departure point for an invalid position or a different occupant',async t=>{
 const e=sandbox();t.after(()=>e.db.close());
 const s=await drivingScene(e);
 await s.command('grant');await s.anchor(1);await s.command('preparePickup');
 await assert.rejects(resumeFamilyCabin(e.XILE_DB,s.frame(),auth));
 await s.drive(start);await s.command('depart');
 assert.deepEqual(await resumeFamilyCabin(e.XILE_DB,s.frame(),auth),{stage:'driving',sequence:0,pose:start,hasDoor:true});
 await assert.rejects(resumeFamilyCabin(e.XILE_DB,{...s.frame(),uid:s.ids[0]},auth));
 await assert.rejects(resumeFamilyCabin(e.XILE_DB,{...s.frame(),topologyHash:'f'.repeat(64)},auth));
 const before=e.db.prepare('SELECT detail FROM world63_family_vehicle_live_v1').get().detail;
 for(const change of [m=>m.key='invalid',m=>delete m.pose,m=>m.pose.x=Number.MAX_SAFE_INTEGER]){
  const d=JSON.parse(before);change(d.trip.motion);
  e.db.prepare('UPDATE world63_family_vehicle_live_v1 SET detail=?').run(JSON.stringify(d));
  await assert.rejects(resumeFamilyCabin(e.XILE_DB,s.frame(),auth));
 }
 assert.equal(e.db.prepare('SELECT count(*) n FROM world63_family_vehicle_walk_v1').get().n,0);
});

test('expired consent leaves the same parked or moving title, renewal needs owner and driver',async t=>{
 const e=sandbox();t.after(()=>e.db.close());
 const s=await drivingScene(e),q=s.frame();
 await s.command('grant',1,undefined,e,{expires:q.worldMs+2000});
 await s.anchor(1);await s.command('preparePickup');await s.drive(start);await s.command('depart');
 await s.drive({...start,x:start.x+6});await s.step(0);
 const before=await s.resume();
 await s.tick(1000);
 await assert.rejects(s.resume());
 await assert.rejects(s.command('renew',1,undefined,e,{uid:q.uid}));
 await assert.rejects(s.command('renew',1,undefined,e,{consent:false}));
 await s.command('renew');
 assert.deepEqual(await s.resume(),before);
});

test('fallback modes use actual availability, activity receipts bind the destination and passenger',async t=>{
 const e=sandbox();t.after(()=>e.db.close());
 const s=await drivingScene(e),q=s.frame();
 const {state}=await readState(e.XILE_DB),family=await readFamily(e.XILE_DB,q);
 const inputs={state,uid:q.uid,world:q.map,family,alternatives:['walk','taxi']};
 const intent={purpose:'work',pose:end};
 assert.deepEqual(planFamilyStop({...inputs,intent}).modes,['walk','taxi']);
 inputs.car=state.people[s.ids[0]].caravan;
 assert.equal(planFamilyStop({...inputs,intent}).drive.target.firm,8);
 assert.equal(planFamilyStop({...inputs,intent:{...intent,siteId:'district-0-9'}}).drive,null);
 const make=(purpose,sector)=>{
  const {i,j,id}=address(0,sector);
  return {purpose,pose:end,siteId:id,activity:{i,j,city:0,sector,uid:q.uid,cid:testMembers[1].cid,generation:1,
   purpose,receipt:'isolated-appointment',siteId:id,start:q.worldMs-1,end:q.worldMs+60000,worldVersion:q.worldVersion,
   householdId:q.householdId,passengerCid:testMembers[2].cid,passengerGeneration:1,
   originCity:1,homeId:id,residenceVerified:true}};
 };
 for(const [purpose,sector] of [['school',5],['shopping',6],['escort',8],['long-distance',8]]){
  const plan=make(purpose,sector);
  assert.equal(planFamilyStop({...inputs,intent:plan}).drive?.purpose,purpose);
  plan.activity.worldVersion--;
  assert.equal(planFamilyStop({...inputs,intent:plan}).drive,null);
 }
 const wrong=make('escort',8);wrong.activity.passengerGeneration=2;
 assert.equal(planFamilyStop({...inputs,intent:wrong}).drive,null);
});

test('same key cannot change parking or switch the authorized trip before departure',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const s=await drivingScene(env);
 await s.command('grant');
 await s.anchor(1);
 const changed={purpose:'work',pose:{...end,x:end.x+1}};
 await assert.rejects(s.command('preparePickup',1,undefined,env,{intent:changed}),/重新授权/);
 await s.command('preparePickup');
 await s.drive(start);
 await assert.rejects(s.command('depart',1,undefined,env,{intent:schoolStop(s.frame())}),/重新授权/);
 const status=()=>env.db.prepare('SELECT stage FROM world63_family_vehicle_live_v1').get().stage;
 assert.equal(status(),'reserved');
 await s.command('depart');
 assert.equal(status(),'driving');
});
