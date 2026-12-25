import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildIsolatedBootstrap,fixtureDB} from './build-world63-isolated-bootstrap.mjs';
import {ExclusiveIsolatedMotionOwner} from '../development/society/world63-exclusive-isolated-owner.mjs';
import {withExclusiveIsolationProof} from '../development/society/world63-isolated-motion-gateway.mjs';
import {withProvisionedIsolatedGateway,isolatedLoginOperator} from '../development/society/world63-isolated-login.mjs';
import {apricotTiming} from '../site/city2d-apricot-timing.js';
import {registeredParkingFixtureSchema} from '../development/society/world63-registered-parking-isolated.mjs';
import {registeredDrivingFixtureSchema} from '../development/society/world63-registered-driving-store.mjs';
import {isolatedDriveBridge,isolatedDriveGuardSchema} from '../development/society/world63-isolated-drive-bridge.mjs';
import {createIsolatedDepotIssueOwner,isolatedDepotIssueOwner} from '../development/society/world63-registered-depot-issue.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {quoteCar} from '../site/city2d-fleet.js';
const config={domain:'qa-isolated-domain-fixture',uid:'qa-isolated-user-fixture',cid:'qa-isolated-life-fixture',
 worldMs:1802480205842,revision:1,createdAt:'2026-12-23T00:00:00Z'};

for(const near of [false,true])test(near?'isolated login, actual regional final footstep, purchase, drive/restore through second SQLite connection, physical return':'isolated login, genuine home placement and dealer purchase do not permit remote pickup',async t=>{
 const out=await buildIsolatedBootstrap(config);
 const dir=mkdtempSync(join(tmpdir(),'private-drive-port-')),file=join(dir,'role.db');
 const db=new DatabaseSync(file), other=new DatabaseSync(file), registry=new DatabaseSync(':memory:');
 t.after(()=>{db.close();other.close();registry.close();rmSync(dir,{recursive:true,force:true})});db.exec(out.simulation);registry.exec(out.registry);
 db.exec(registeredParkingFixtureSchema);db.exec(registeredDrivingFixtureSchema);db.exec(isolatedDriveGuardSchema);
 const key=crypto.randomUUID()+crypto.randomUUID(),secret=crypto.randomUUID()+crypto.randomUUID(),
   XILE_DB=fixtureDB(db),isolatedRegistry=fixtureDB(registry),site='https://fixture.invalid';
 let ms=apricotTiming[6].offset+apricotTiming[6].period+766901-75000;
 const WORLD_CLOCK={fetch:()=>Response.json({worldMs:config.worldMs+Math.floor(ms*1.5),motionMs:ms,rate:1.5,
   protocol:'world63-dual-phase-v1',paused:false,revision:config.revision+1})};
 const inner={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:XILE_DB,
   WORLD63_ISOLATED_SCENE_DB:isolatedRegistry,WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,
   WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD_CLOCK};
 const ctx={waitUntil(){},storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 const bound=withExclusiveIsolationProof(new ExclusiveIsolatedMotionOwner(ctx,inner),inner);
 const op={WORLD63_ISOLATED_LOGIN_ROLLOUT:'operator-approved-v1',WORLD63_LOGIN_ISOLATED_DB:XILE_DB,
   WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD63_ISOLATED_OPERATOR_KEY:key};
 const grantResponse=await isolatedLoginOperator.fetch(new Request('https://isolated-operator.internal/v1/isolated-login',{
   method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},
   body:JSON.stringify({op:'issue',domain:config.domain,uid:config.uid,cid:config.cid,generation:1})}),op);
 assert.equal(grantResponse.status,201);
 const grant=await grantResponse.json();
 const outer={WORLD63_ISOLATED_LOGIN_ROLLOUT:'operator-approved-v1',WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',
   WORLD63_ISOLATED_GATEWAY_ORIGIN:site,WORLD63_GATEWAY_ISOLATED_DB:XILE_DB,
   WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD63_ISOLATED_MOTION:bound};
 const gateway=withProvisionedIsolatedGateway({fetch:()=>new Response('base')});
 const prefix='/api/world/world63/isolated-motion-v1/';
 const request=(path,body=null,cookie='')=>gateway.fetch(new Request(site+prefix+path,{method:body?'POST':'GET',
   headers:{cookie,'X-Xile-Map-Mode':'national-63',...(body?{'content-type':'application/json',origin:site}:{})},
   ...(body?{body:JSON.stringify(body)}:{})}),outer);
 const exchanged=await request('session',{op:'exchange',code:grant.code});assert.equal(exchanged.status,200);
 const cookie=exchanged.headers.get('Set-Cookie').split(';')[0];
 const absent=await request('motion',null,cookie);assert.equal(absent.status,409);
 assert.equal((await absent.json()).code,'position-not-established');
 const placed=await request('motion',{op:'place'},cookie),body=await placed.json();
 assert.equal(placed.status,200,JSON.stringify(body));assert.equal(body.worldDomain,'isolated-motion-v1');
 assert.deepEqual([body.x,body.y],[out.manifest.x,out.manifest.y]);
 const row=db.prepare('SELECT uid,cid,x,y,seq FROM world63_bus_motion').get();
 assert.deepEqual([row.uid,row.cid,row.x,row.y,row.seq],[config.uid,config.cid,out.manifest.x,out.manifest.y,0]);
 // Use real purchase processing but fund only this fresh, volatile test DB.
 // The scope of this component test is the physical port; the complete
 // time-span oracle below is an explicit fixture, not production acceptance.
 const clock=()=>({revision:2,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',
    worldMs:config.worldMs+Math.floor(ms*1.5),motion:ms,motionMs:ms,real:Date.now()});
 const issue=createIsolatedDepotIssueOwner(q=>({...q,complete:true,bodies:[]}));
 const purchaseEnv={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD63_INITIAL_DEPOT:'isolated-v1',
    WORLD63_VEHICLE_INSTANCE:'new-issues-v1',XILE_DB,WORLD_CLOCK,[isolatedDepotIssueOwner]:issue};
 const bay=chooseRegisteredDepotBay(issue.world,{city:0,model:0}).pickup;
 if(near){
  // Load an explicit local checkpoint one real walk step west of the door.
  // Do NOT place directly at the door. The #400 regional owner must verify
  // and physically walk the last segment, using only direction and sequence.
  // Home-to-depot routing is outside this component regression.
  db.prepare('UPDATE world63_bus_motion SET x=?,y=? WHERE uid=? AND cid=?').run(bay.door.x-12,bay.door.y,config.uid,config.cid);
  ms+=400;
  const response=await request('motion',{op:'step',direction:'east',sequence:1},cookie),walked=await response.json();
  assert.equal(walked.ok,true,JSON.stringify(walked));
  assert.deepEqual([walked.x,walked.y],[bay.door.x,bay.door.y]);
 }
 ms+=1;
 const price=quoteCar(0).total,order={type:'registerCar',request:crypto.randomUUID(),city:0,model:0,price};
 db.prepare('UPDATE bank_accounts SET deposit=? WHERE user_id=?').run(price,config.uid);
 await processWorld(purchaseEnv,config.uid,order);
 const vehicle=db.prepare('SELECT * FROM r74_depot_parking').get();
 assert.ok(vehicle?.instance_id);assert.equal(vehicle.uid,config.uid);assert.equal(vehicle.cid,config.cid);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts').get().deposit,0);

 let occupancy=q=>({...q,complete:true,cells:[]});
 const readOccupancySpan=q=>occupancy(q);
 const make=(connection=other)=>isolatedDriveBridge({db:connection,world:issue.world,domain:config.domain,clock,readOccupancySpan});
 const req=()=>new Request('https://fixture.invalid/internal',{headers:{cookie}});
 const first=make(db),start=()=>first(req(),{op:'start'});
 assert.equal((await first(req(),{op:'start',x:bay.door.x,y:bay.door.y})).code,'invalid-controls');
 ++ms;
 if(!near){
  assert.equal((await start()).code,'no-authoritative-driver-at-door');
  assert.equal(db.prepare('SELECT count(*) n FROM r78_depot_motion').get().n,0);return
 }
 const free=occupancy;
 occupancy=()=>null;assert.equal((await start()).code,'no-authoritative-driver-at-door');
 occupancy=q=>({...q,complete:true,cells:[{x:bay.door.x,y:bay.door.y,heading:0,halfLength:7,halfWidth:7,level:'surface'}]});
 assert.equal((await start()).code,'no-authoritative-driver-at-door');
 assert.equal(db.prepare('SELECT count(*) n FROM r78_depot_motion').get().n,0);
 occupancy=free;assert.deepEqual(await start(),{ok:true});
 assert.equal((await start()).code,'scene-in-use');
 const gear=Math.sign((bay.access.x-bay.x)*Math.cos(bay.heading)+(bay.access.y-bay.y)*Math.sin(bay.heading));
 assert.throws(()=>db.prepare('UPDATE world63_bus_motion SET x=x+1').run(),/registered-drive-owns-foot/);
 assert.throws(()=>other.prepare('DELETE FROM world63_bus_motion').run(),/registered-drive-owns-foot/);
 assert.throws(()=>other.prepare('INSERT OR REPLACE INTO world63_bus_motion SELECT * FROM world63_bus_motion').run(),/registered-drive-owns-foot/);
 let left=false,steps=0;
 for(let i=0;i<10;i++){
   steps++;ms+=50;const input={op:'step',gear,steer:0,exit:false};
   assert.equal((await first(req(),input)).ok,true);
   const pose=await first(req(),{op:'view'});
   assert.equal(pose.state,'leaving');assert.deepEqual(await make()(req(),{op:'view'}),pose);
   assert.equal((await make()(req(),input)).code,'no-contiguous-step');
   if(i<1)continue;
   const terminal=await make()(req(),{op:'depart',event:crypto.randomUUID()});
   if(terminal.ok){left=true;break}assert.equal(terminal.code,'vehicle-still-in-bay');
 }
 assert.ok(left);
 assert.equal(db.prepare("SELECT count(*) n FROM r74_depot_frames WHERE op='depart'").get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM r78_depot_motion').get().n,1);
 assert.equal(db.prepare('SELECT occupied FROM r74_depot_parking').get().occupied,0);
 const final=await make()(req(),{op:'view'});assert.equal(final.state,'driving');
 const step=(g=0,exit=false)=>{ms+=50;return make()(req(),{op:'step',gear:g,steer:0,exit})};
 for(let n=0;n<steps;n++)assert.equal((await step(-gear)).ok,true);
 for(let n=0;n<3;n++)assert.equal((await step()).ok,true);
 assert.equal((await step(0,true)).ok,true);
 assert.equal((await make()(req(),{op:'view'})).state,'awaiting-park-commit');
 const event=crypto.randomUUID();
 db.exec(`CREATE TRIGGER fixture_refuse_exit BEFORE UPDATE ON world63_bus_motion WHEN NEW.receipt LIKE 'drive-exit:%'
 BEGIN SELECT RAISE(ABORT,'fixture-exit-refusal'); END`);
 await assert.rejects(make()(req(),{op:'park',event}),/fixture-exit-refusal/);
 assert.equal(db.prepare("SELECT count(*) n FROM r74_depot_frames WHERE op='park'").get().n,0);
 assert.equal(db.prepare('SELECT occupied FROM r74_depot_parking').get().occupied,0);
 db.exec('DROP TRIGGER fixture_refuse_exit');
 assert.deepEqual(await make()(req(),{op:'park',event}),{ok:true,state:'parked'});
 const returned=db.prepare('SELECT x,y,receipt,motion_ms FROM world63_bus_motion').get();
 assert.equal(returned.receipt,'drive-exit:'+event);
 assert.equal(returned.motion_ms,ms);
 assert.equal((await make()(req(),{op:'park',event})).code,'scene-replayed');
 assert.equal(db.prepare("SELECT count(*) n FROM r74_depot_frames WHERE op='park'").get().n,1);
 ms+=2000;assert.equal((await make()(req(),{op:'view'})).state,'parked');
 assert.equal((await request('session',{op:'logout'},cookie)).status,200);
 assert.equal((await make()(req(),{op:'view'})).code,'no-authorized-driver');
});
