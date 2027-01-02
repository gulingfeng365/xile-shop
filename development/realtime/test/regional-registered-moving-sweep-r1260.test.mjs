import{test}from'node:test';import assert from'node:assert/strict';
import{originalMovingPairWindow,createOriginalAcceptedMovingSweepPreparation,verifyOriginalCommittedMovingSweep,createOriginalRegisteredMovingSourceReview,movingSweepSQL}from'../src/regional-registered-moving-sweep-r1260.mjs';
const clock={protocol:'world63-dual-phase-v1',paused:false,rate:50,worldMs:20000,motionMs:100,revision:3};
const prior={key:'same-original',seen:1000,pose:{x:10,y:20,angle:0},anchorPhase:{v:1,seen:1000,worldMs:20000,motionMs:100,clockRevision:3,rate:50}};
const current={key:'same-original',seen:1500,pose:{x:30,y:20,angle:.1}},c={seen:1000,registeredPriorRoom:'street',registeredPriorVehicle:1,registeredPriorX:10,registeredPriorY:20},next={seen:1500,room:'street',vehicle:1,x:30,y:20},detail={angle:.1};
const now={...clock,worldMs:20500,motionMs:600};
test('exact accepted pair phase only, original real server elapsed',()=>{
 const p=originalMovingPairWindow(prior,current,c,next,detail,now,20500);assert.deepEqual(p.from,{x:10,y:20,angle:0});assert.deepEqual(p.to,{x:30,y:20,angle:.1});
 assert.deepEqual(p.window,{fromRealMs:1000,throughRealMs:1500,fromMotionMs:100,motionMs:600,clockRevision:3});assert.equal(p.throughPhase.worldMs,20500);
 assert.equal(originalMovingPairWindow({...prior,anchorPhase:null},current,c,next,detail,now,20500),null);
 assert.equal(originalMovingPairWindow(prior,{...current,key:'other'},c,next,detail,now,20500),null);
 assert.equal(originalMovingPairWindow(prior,current,{...c,seen:999},next,detail,now,20500),null);
 assert.equal(originalMovingPairWindow(prior,current,c,{...next,x:40},detail,now,20500),null);
 assert.equal(originalMovingPairWindow(prior,current,c,next,{angle:2},now,20500),null);
 assert.equal(originalMovingPairWindow(prior,current,c,next,detail,{...now,revision:4},20500),null);
 assert.equal(originalMovingPairWindow(prior,current,c,next,detail,{...now,motionMs:2500},20500),null);
 assert.equal(originalMovingPairWindow(prior,current,c,next,detail,now,20499),null);
});
test('no original owner/committed sweep is not reconstructed from position',async()=>{
 const p=createOriginalAcceptedMovingSweepPreparation();assert.equal(await p.prepare({},'actor',c,next,detail,now,20500),null);assert.equal(p.take({},'actor',c,next,detail,{}),null);
 assert.equal(await verifyOriginalCommittedMovingSweep({body:'{}',detail:JSON.stringify({registeredMotion:current})},{worldMs:20500},{},{}),null);
 const source=createOriginalRegisteredMovingSourceReview();const r=await source.read({},'actor',{});
 assert.equal(r.complete,false);assert.equal(r.committable,false);assert.equal(r.writes,0);assert.equal(source.take(r),null);
 assert.match(movingSweepSQL,/p\.room='street' AND p\.vehicle=1/);assert.match(movingSweepSQL,/registered|vehicleParking/);assert.match(movingSweepSQL,/LIMIT 129/);
});
