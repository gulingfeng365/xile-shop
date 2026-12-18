import test from 'node:test';
import assert from 'node:assert/strict';
import {makeApricot6MotionHealth} from './world63-apricot6-motion-health.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {resumableLine} from '../../site/city2d-bus-continuation.js';

function setup(purpose='boarding'){
 const owner=Object.freeze({}), scope={uid:'fixture-only',cid:'fixture-life',generation:2,
  worldEpoch:'fixture-world-epoch',topologyVersion:'sandbox-map-v1',restricted:false,
  ...(purpose==='exit'?{seat:{receiptId:'fixture-receipt',vehicleId:resumableLine,boardedCycle:5}}:{})};
 const clock={protocol:dualPhaseV1,motionMs:2000,worldMs:10000,revision:3,paused:false,rate:1.5};
 const basis={...scope,owner,source:'authoritative-world63-motion',mode:purpose==='boarding'?'street-foot':'bus-seat',
  controlRevision:4,frameRevision:9,blockerRevision:12,clockRevision:clock.revision};
 const controller={...basis},frame={...basis,motionMs:clock.motionMs,worldMs:clock.worldMs,
  blockerMotionMs:clock.motionMs,blockerWorldMs:clock.worldMs,x:111,y:222,secret:'never-output'};
 return {owner,args:{purpose,scope,clock,controller,frame},check:makeApricot6MotionHealth({trustedMotionOwner:owner})};
}

test('unwired and client-derived positions are never ready, even with correct data shape',()=>{
 const {args,check}=setup();
 assert.equal(makeApricot6MotionHealth()(args).code,'motion-source-unwired');
 assert.equal(check({...args,controller:{...args.controller,source:'presence'}}).code,'motion-controller-untrusted');
 assert.equal(check({...args,frame:{...args.frame,source:'presence'}}).code,'motion-frame-untrusted');
 assert.equal(check({...args,frame:{...args.frame,owner:{}}}).code,'motion-frame-untrusted');
 assert.equal(check({...args,frame:null}).code,'motion-frame-missing');
 assert.equal(check({...args,clock:{worldMs:10000,rate:50}}).code,'motion-clock-unverified');
});

test('a pinned controller, exact blocker frame and <=500 motion-ms valid movement sample are eligible for geometry check only',()=>{
 const {args,check}=setup();
 const result=check({...args,frame:{...args.frame,motionMs:1500,worldMs:9500}});
 assert.deepEqual(result,{ok:true,state:'ready-for-geometry-check',purpose:'boarding',controlRevision:4,
  frameRevision:9,blockerRevision:12,footSampleAgeMs:500});
 assert.doesNotMatch(JSON.stringify(result),/fixture|secret|coordinate|authorization|x":|y":/);
 assert.equal(check({...args,frame:{...args.frame,motionMs:1499}}).code,'motion-frame-expired');
 assert.equal(check({...args,frame:{...args.frame,blockerMotionMs:1999}}).code,'motion-frame-expired');
 assert.equal(check({...args,frame:{...args.frame,worldMs:10001}}).code,'motion-frame-invalid-time');
 assert.equal(check({...args,frame:{...args.frame,blockerWorldMs:9999}}).code,'motion-frame-expired');
});

test('scope, controller transition and combined motion/obstruction revisions cannot be replayed',()=>{
 const {args,check}=setup();
 for(const k of ['controlRevision','frameRevision','blockerRevision','clockRevision']){
  assert.equal(check({...args,frame:{...args.frame,[k]:args.frame[k]-1}}).code,'motion-revision-mismatch');
 }
 assert.equal(check({...args,controller:{...args.controller,clockRevision:2}}).code,'motion-clock-revision-mismatch');
 assert.equal(check({...args,controller:{...args.controller,mode:'car-driver'}}).code,'motion-control-incompatible');
 assert.equal(check({...args,frame:{...args.frame,generation:1}}).code,'motion-frame-scope-changed');
 assert.equal(check({...args,controller:{...args.controller,worldEpoch:'different-world'}}).code,'motion-controller-scope-changed');
 assert.equal(check({...args,clock:{...args.clock,paused:true,rate:0}}).code,'motion-clock-paused');
});

test('exit must be on exact current original seat with no foot or blocker phase grace',()=>{
 const {args,check}=setup('exit');
 assert.equal(check(args).state,'ready-for-geometry-check');
 assert.equal(check({...args,frame:{...args.frame,motionMs:1999}}).code,'motion-frame-expired');
 assert.equal(check({...args,frame:{...args.frame,worldMs:9999}}).code,'motion-frame-expired');
 assert.equal(check({...args,controller:{...args.controller,seat:{...args.scope.seat,boardedCycle:6}}}).code,'motion-control-incompatible');
 assert.equal(check({...args,frame:{...args.frame,seat:{...args.scope.seat,receiptId:'other'}}}).code,'motion-control-incompatible');
});
