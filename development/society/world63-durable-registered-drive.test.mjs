import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {processWorld} from './worker.mjs';
import {registeredParkingFixtureSchema,isolatedRegisteredParking} from './world63-registered-parking-isolated.mjs';
import {createRegisteredParkingScene} from './world63-registered-parking-scene.mjs';
import {registeredDrivingFixtureSchema} from './world63-registered-driving-store.mjs';
import {readRegisteredVehicleSurface,withRegisteredVehicleEvidence} from './world63-parked-obstacles.mjs';
import {createIsolatedDepotIssueOwner,isolatedDepotIssueOwner} from './world63-registered-depot-issue.mjs';
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {quoteCar} from '../../site/city2d-fleet.js';

const ms=1810000000000,epoch='national-initial-world.formal.v1',at=ms-10000;
const price=quoteCar(0).total;
const request=(u,body)=>new Request('https://example.invalid/private-park',{method:'POST',
 headers:{Cookie:'__Host-xile_session='+u.token},body:JSON.stringify(body)});
const ext=k=>({...k,version:1,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:[]});
async function fixture(t){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const dir=mkdtempSync(join(tmpdir(),'durable-drive-')),path=join(dir,'test.db'),env=sandbox(path);
 t.after(()=>{env.db.close();rmSync(dir,{recursive:true,force:true})});
 const now={protocol:'world63-dual-phase-v1',worldMs:ms,motionMs:1200,revision:7,rate:1.5,paused:false};
 const u=await guest(env.db,500000),state=create(at),cid='cid-'+u.id;
 state.people[u.id]={...newBlankPlayer(),cid,generation:2};
 await env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epoch,'initial-national-world',0,1,at),
  ...writeState(env.XILE_DB,state,1)]);
 env.db.exec(registeredParkingFixtureSchema);env.db.exec(registeredDrivingFixtureSchema);
 const owner=createIsolatedDepotIssueOwner(k=>({...k,complete:true,bodies:[]}));
 const world=owner.world;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD63_VEHICLE_INSTANCE='new-issues-v1';
 env.WORLD63_INITIAL_DEPOT='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json(now);
 env[isolatedDepotIssueOwner]=owner;
 const order={type:'registerCar',city:0,model:0,price,request:crypto.randomUUID(),vehicleInstanceId:crypto.randomUUID(),x:21,y:43};
 await processWorld(env,u.id,order);
 const head=()=>env.db.prepare('SELECT version FROM society_world').get().version;
 const clock=()=>({...now,motion:now.motionMs,real:ms});
 const k=await readRegisteredVehicleKey(env.XILE_DB,{ok:true,actor:{uid:u.id,cid,generation:2},expectedVersion:head(),epoch:{id:epoch,at},clock:now});
 assert.ok(k?.vehicleInstanceId);assert.notEqual(k.vehicleInstanceId,order.vehicleInstanceId);
 const scope={uid:u.id,cid,generation:2,epoch,epochAt:at,title:k.titleKey,vehicleInstanceId:k.vehicleInstanceId,city:k.city,model:k.model};
 const bay=chooseRegisteredDepotBay(world,scope).pickup;
 const key=()=>({epoch:epoch+':'+at,worldVersion:head(),worldMs:now.worldMs,motionMs:now.motionMs,revision:now.revision,vehicleId:null});
 let readSpan=q=>({...q,complete:true,cells:[]});
 const owned=new Set();
 const open=()=>{const e=sandbox(path);owned.add(e);return e};
 const close=e=>{e.db.close();owned.delete(e)};
 t.after(()=>{for(const e of owned)e.db.close()});
 const scene=e=>createRegisteredParkingScene({db:e.db,world,clock,durable:true,
  readActor:()=>({...scope,...bay.door,motion:now.motionMs,revision:now.revision,room:'street',floor:0}),
  readOccupancySpan:q=>readSpan(q)});
 const tx=(e,s)=>isolatedRegisteredParking({db:e.db,world,clock,observe:s.observe});
 const direction=Math.sign((bay.access.x-bay.x)*Math.cos(bay.heading)+(bay.access.y-bay.y)*Math.sin(bay.heading));
 const row=()=>env.db.prepare('SELECT * FROM r74_depot_parking').get();
 const motion=()=>env.db.prepare('SELECT last_motion,body FROM r78_depot_motion').get();
 const read=(e=env)=>readRegisteredVehicleSurface(e.XILE_DB,world,key());
 const advance=(s,gear=0,exit=false)=>{now.motionMs+=50;const r=s.step(scope,{gear,exit});assert.equal(r.ok,true,JSON.stringify(r));return r};
 const depart=async(s,service)=>{
  let steps=0;while(steps<10){advance(s,direction);steps++;if(steps<2)continue;
   const r=await service.apply(request(u,{vehicleInstanceId:order.vehicleInstanceId,x:23,y:41}),'depart',crypto.randomUUID());
   if(r.ok)return steps;
   assert.equal(r.code,'vehicle-still-in-bay');
  }throw Error('did not depart');
 };
 return {env,now,clock,world,u,scope,bay,key,head,row,motion,read,advance,depart,scene,tx,open,close,direction,setSpan:f=>{readSpan=f}};
}
test('real purchase anchor → persisted departure → restart during motion → physical return/park; no static double or client pose',async t=>{
 const f=await fixture(t),{scope,bay,now,direction}=f,original=f.row();
 assert.equal((await f.read()).parked.length,1);assert.deepEqual((await f.read()).vehicles,[]);
 const a=f.open(),b=f.open(),first=f.scene(a),second=f.scene(b);
 now.motionMs+=20;assert.equal(first.start(scope).ok,true);
 assert.equal(second.start(scope).code,'scene-in-use');
 f.advance(first,direction);
 const view=first.view(scope),onMove=await f.read(b);
 assert.equal(view.state,'leaving');
 assert.notDeepEqual(view.pose,{x:original.x,y:original.y,heading:original.heading});
 assert.equal(onMove.parked.length,0,'reservation is not a second static car');
 assert.equal(onMove.vehicles.length,1);
 assert.deepEqual([onMove.vehicles[0].x,onMove.vehicles[0].y],[view.pose.x,view.pose.y]);
 assert.ok(!JSON.stringify(onMove).includes(scope.vehicleInstanceId)&&!JSON.stringify(onMove).includes(scope.uid));
 assert.deepEqual(second.view(scope),view);
 assert.equal(second.step(scope,{gear:direction}).code,'no-contiguous-step','same clock frame cannot be advanced twice');
 assert.equal(second.forget(scope),false,'cannot erase moved body and respawn at the parked anchor');
 let steps=1;
 while(steps<10){
  f.advance(first,direction);steps++;
  const r=await f.tx(b,second).apply(request(f.u,{x:999,y:13}),'depart',crypto.randomUUID());
  if(r.ok)break;assert.equal(r.code,'vehicle-still-in-bay');
 }
 assert.equal(f.row().occupied,0);assert.equal(second.view(scope).state,'driving');
 const initial=second.view(scope),moving=await f.read(b);
 assert.equal(moving.parked.length,0);assert.equal(moving.vehicles[0].id,onMove.vehicles[0].id);
 f.close(a);f.close(b);
 const c=f.open(),fresh=f.scene(c),reopened=fresh.view(scope);
 assert.deepEqual(reopened,initial);
 assert.equal(fresh.start({...scope,vehicleInstanceId:crypto.randomUUID()}).ok,false);
 assert.equal(fresh.forget(scope),false);
 assert.deepEqual(await f.read(c),moving,'independent reopened SQLite reader sees same actual current vehicle');
 for(let i=0;i<steps;i++)f.advance(fresh,-direction);
 for(let i=0;i<3;i++)f.advance(fresh);
 f.advance(fresh,0,true);
 assert.equal(fresh.view(scope).state,'awaiting-park-commit');assert.equal((await f.read(c)).vehicles.length,1);
 const d=f.open(),last=f.scene(d),event=crypto.randomUUID(),svc=f.tx(d,last);
 assert.deepEqual(await svc.apply(request(f.u,{x:123,y:42}),'park',event),{ok:true,state:'parked'});
 assert.equal((await svc.apply(request(f.u,{}),'park',event)).code,'scene-replayed');
 assert.equal(last.view(scope).state,'parked');
 const parked=await f.read(d);
 assert.deepEqual(parked.vehicles,[]);assert.equal(parked.parked.length,1);
 assert.deepEqual([parked.parked[0].x,parked.parked[0].y],[bay.x,bay.y]);
 assert.equal(f.env.db.prepare("SELECT count(*) n FROM r74_depot_frames").get().n,3);
 assert.equal(f.env.db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(f.u.id).deposit,500000-price);
 // Report saturation only at the capacity query, without manufacturing any
 // other vehicle or changing the completed parking receipt.
 const saturated=f.scene({db:{exec:sql=>d.db.exec(sql),prepare:sql=>
  sql.includes('COUNT(*) AS n FROM r78_depot_motion')?{get:()=>({n:32})}:d.db.prepare(sql)}});
 now.motionMs+=20;
 const completed=f.motion();
 assert.equal(saturated.start(scope).code,'scene-capacity');
 assert.deepEqual(f.motion(),completed);
 assert.equal(last.start(scope).ok,true);
});
test('gap or missing frame stays unresolved, cannot fabricate a departure pose or static bay',async t=>{
 const f=await fixture(t),{scope,now}=f,a=f.open(),s=f.scene(a);
 now.motionMs+=20;assert.equal(s.start(scope).ok,true);
 await f.depart(s,f.tx(a,s));
 const checkpoint=f.motion(),pose=s.view(scope);
 assert.equal(pose.state,'driving');assert.equal((await f.read()).vehicles.length,1);
 f.close(a);now.motionMs+=200;
 const b=f.open(),fresh=f.scene(b);
 assert.deepEqual(fresh.view(scope),{state:'awaiting-scene',lastMotion:checkpoint.last_motion});
 assert.equal(await f.read(b),null);
 assert.equal(fresh.step(scope,{gear:f.direction}).code,'scene-clock-gap');
 assert.equal(JSON.parse(f.motion().body).broken,true);assert.equal(f.motion().last_motion,checkpoint.last_motion);
 assert.equal(await f.read(b),null);assert.equal(fresh.forget(scope),false);
 assert.equal(fresh.start(scope).ok,false);assert.equal(f.row().occupied,0);
 // Even if the current database clock later advances, the old last frame
 // is not a current obstruction/green light until a trusted recovery exists.
 now.motionMs+=50;assert.equal(fresh.step(scope,{gear:0}).ok,false);assert.equal(await f.read(b),null);
});
test('durable vehicle surface fails closed on wrong identity, authority revision, untrusted span or omitted coverage',async t=>{
 const f=await fixture(t),{scope,now}=f,a=f.open(),s=f.scene(a);
 now.motionMs+=20;assert.equal(s.start(scope).ok,true);
 f.advance(s,f.direction);
 const k=f.key(),moving=(await f.read(a)).vehicles[0],wrap=external=>withRegisteredVehicleEvidence(a.XILE_DB,f.world,external);
 assert.deepEqual((await wrap(ext)(k)).vehicles,[moving]);
 assert.equal(await wrap(p=>({...ext(p),parked:[moving]}))(k),null);
 assert.equal(await wrap(p=>({...ext(p),vehicles:[{...moving,x:moving.x+1}]}))(k),null);
 for(const group of ['vehicles','parked','pedestrians','closures','seats']){
  assert.equal(await wrap(p=>{const sample=ext(p);sample.coverage[group]=false;return sample})(k),null);
 }
 assert.equal(await readRegisteredVehicleSurface(a.XILE_DB,f.world,{...k,worldVersion:k.worldVersion+1}),null);
 assert.equal(await readRegisteredVehicleSurface(a.XILE_DB,f.world,{...k,revision:k.revision+1}),null);
 assert.equal(await readRegisteredVehicleSurface(a.XILE_DB,f.world,{...k,epoch:'wrong'}),null);
 // A different CID cannot acquire or project this instance.
 assert.equal(s.view({...scope,cid:'other'}),null);
 const row=f.row(),orig=f.motion();
 f.env.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.cid') WHERE kind='people' AND entity_id=?").run(f.u.id);
 assert.equal(await f.read(),null);assert.equal(s.view(scope),null);assert.deepEqual(f.row(),row);assert.deepEqual(f.motion(),orig);
 f.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?").run(scope.cid,f.u.id);
 f.setSpan(q=>({...q,cid:'wrong',complete:true,cells:[]}));
 now.motionMs+=50;assert.equal(s.step(scope,{gear:0}).code,'missing-authoritative-span');
 assert.equal(await f.read(),null);assert.equal(JSON.parse(f.motion().body).broken,true);
});

test('a durable departure cannot reuse a prior world head with the same motion time',async t=>{
 const f=await fixture(t),s=f.scene(f.env),{now,scope}=f;
 now.motionMs+=20;
 assert.equal(s.start(scope).ok,true);
 f.advance(s,f.direction);f.advance(s,f.direction);
 const expected={...scope,op:'depart',event:crypto.randomUUID(),version:f.head(),revision:now.revision,rev:f.row().rev};
 assert.ok(s.observe(expected));
 const saved=f.motion(),row=f.row();
 f.env.db.exec('UPDATE society_world SET version=version+1 WHERE singleton=1');
 assert.equal(s.observe({...expected,version:f.head()}),null);
 assert.equal(s.view(scope).state,'awaiting-scene');
 now.motionMs+=50;
 assert.equal(s.step(scope,{gear:f.direction}).code,'awaiting-scene');
 assert.equal(s.view(scope).state,'awaiting-scene');
 assert.equal(await f.read(),null);
 assert.deepEqual(f.motion(),saved);
 assert.deepEqual(f.row(),row);
});
test('caller reuse and a same-head drive change during the read cannot move an earlier vehicle to a later frame',async t=>{
 const f=await fixture(t),s=f.scene(f.env),{scope,now}=f;
 now.motionMs+=20;assert.equal(s.start(scope).ok,true);
 f.advance(s,f.direction);
 const key=f.key(),original={...key},db=f.env.XILE_DB;
 const pending=readRegisteredVehicleSurface(db,f.world,key);
 key.motionMs++;
 const stable=await pending;
 assert.equal(stable.vehicles.length,1);
 const wrap=external=>withRegisteredVehicleEvidence(db,f.world,external);
 assert.equal(await wrap(k=>{k.motionMs++;return ext(k)})(original),null);
 assert.deepEqual(original,f.key());
 assert.equal(await wrap(k=>({...ext(k),vehicles:[{...stable.vehicles[0],actor:{uid:'unexpected'}}]}))(original),null);
 let reads=0;
 const race={prepare(sql){return {bind(...args){return {all:async()=>{
  const result=await db.prepare(sql).bind(...args).all();
  if(++reads===1)f.advance(s,f.direction);
  return result;
 }}}}}};
 assert.equal(await readRegisteredVehicleSurface(race,f.world,original),null);
 assert.equal(reads,2);
 assert.equal((await f.read()).vehicles.length,1);
});

test('the same head cannot report a parked body after its owner has started leaving',async t=>{
 const f=await fixture(t),s=f.scene(f.env),db=f.env.XILE_DB;
 f.now.motionMs+=20;
 const key=f.key();
 let reads=0;
 const race={prepare(sql){return {bind(...args){return {all:async()=>{
  const result=await db.prepare(sql).bind(...args).all();
  if(++reads===1)assert.equal(s.start(f.scope).ok,true);
  return result;
 }}}}}};
 assert.equal(await readRegisteredVehicleSurface(race,f.world,key),null);
 assert.equal(reads,2);
 assert.deepEqual(f.key(),key);
 const current=await f.read();
 assert.equal(current.vehicles.length,1);
 assert.equal(current.parked.length,0);
});
