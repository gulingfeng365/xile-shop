import assert from 'node:assert/strict';
import test from 'node:test';
import {classifyIsolatedFederalReturnExit as classify} from './world63-federal-return-exit-contract.mjs';

const authority={uid:'fixture-account',cid:'fixture-character',generation:3,worldEpoch:'fixture-world',sessionBinding:'opaque-fixture',topologyRevision:'r137-federal-1'};
const seat={...authority,route:'federal-avenue-bus:01',vehicleId:'federal-avenue-bus:01:vehicle',
 from:'喜乐西站公交站',to:'总统府站',locomotion:'bus-seat',receiptId:'fixture-original-board-1',boardedCycle:0,arrivalCycle:1,
 dwellOpenMotionMs:177311.56482472108,dwellCloseMotionMs:186311.56482472108};
const pin={...authority,motionMs:177312.56482472108,clockRevision:1,frameRevision:98,controlRevision:4,blockerRevision:51,
 paused:false,clockProtocol:'world63-dual-phase-v1'};
const motion={...seat,...pin,routeCycle:1,station:seat.to,stopped:true,doorSide:1,rightDoorClear:true,completeScene:true};
const base={session:authority,seat,pin,motion};
const check=(state,input)=>assert.deepEqual(classify(input),{state});

test('same original return seat, authoritative complete unblocked right-door frame: report waiting only',()=>{
 check('awaiting-exit',base);
 check('awaiting-exit',{...base,wallMs:9e15,x:1,y:2,browserAlreadyAlighted:true});
 check('exit-blocked',{...base,motion:{...motion,rightDoorClear:false}});
 check('exit-blocked',{...base,motion:{...motion,rightDoorClear:'true'}});
});
test('missed window, wrong loop, wrong station, moving, left door: never clear the original seat',()=>{
 for(const m of [{routeCycle:2},{station:seat.from},{stopped:false},{doorSide:-1}])
  check('riding',{...base,motion:{...motion,...m}});
 const atClose={motionMs:seat.dwellCloseMotionMs};check('riding',{...base,pin:{...pin,...atClose},motion:{...motion,...atClose}});
 const before={motionMs:seat.dwellOpenMotionMs-1};check('riding',{...base,pin:{...pin,...before},motion:{...motion,...before}});
});
test('reconnect only uses the private current jointly pinned frame; wrong role and clocks cannot create an exit',()=>{
 for(const e of [{motion:undefined},{motion:{...motion,completeScene:false}},
  {motion:{...motion,controlRevision:0}},{motion:{...motion,frameRevision:97}},{motion:{...motion,blockerRevision:50}},
  {motion:{...motion,vehicleId:'other-vehicle'}},{motion:{...motion,receiptId:'different-seat'}},
  {pin:{...pin,clockProtocol:'legacy'}},{pin:{...pin,paused:true}},
  {session:{...authority,generation:4}},{session:{...authority,sessionBinding:'new-opaque-session'}},
  {seat:{...seat,arrivalCycle:2}},{seat:{...seat,locomotion:'street-foot'}}])
  check('recovering',{...base,...e});
 check('awaiting-exit',base);
});
