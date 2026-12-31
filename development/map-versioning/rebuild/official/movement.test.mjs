import test from 'node:test';
import assert from 'node:assert/strict';
import {movementRecovery as decision} from '../../../../site/city2d-rebuild-session.js';

const saved={seq:6,point:[10,8],scene:'street'};
const request={seq:6,action:'move',points:[[11,8],[14,8]]};
const current={ok:true,pose:{...saved,seq:7,point:[14,8]},journey:{ok:true}};
test('a read can confirm only the matching movement, never a purchase or entering a building',()=>{
 assert.equal(decision(saved,request,current),'committed');
 for(const action of ['enter','board','travel','claim','exit','handoff'])
  assert.equal(decision(saved,{...request,action},current),'reconnect');
});
test('restore only the unchanged or exact negotiated prefix; refuse another page or rewound sequence',()=>{
 const check=pose=>decision(saved,request,{...current,pose});
 assert.equal(check(saved),'restore');
 assert.equal(check({...saved,seq:7}),'reconnect');
 assert.equal(check({...current.pose,seq:9}),'reconnect');
 assert.equal(decision(saved,{...request,acceptPrefix:true},{...current,pose:{...saved,seq:7,point:[11,8]}}),'restore');
 assert.equal(check({...current.pose,point:[11,8]}),'reconnect');
 assert.equal(check({...current.pose,seq:5}),'reconnect');
 assert.equal(check({...current.pose,seq:6}),'reconnect');
 assert.equal(check({...current.pose,point:[NaN,10]}),'reconnect');
});
test('do not infer a location through another journey, floor or room',()=>{
 for(const extra of [{ok:false},{journey:null},{journey:{ok:true,pose:{}}},{link:{held:true}},{air:{pose:{}}},{parkArrivalPending:true},
    {pose:{...current.pose,scene:'indoor'}}])
  assert.equal(decision(saved,request,{...current,...extra}),'reconnect');
 const floor={...saved,door:'one',scene:'indoor',level:2};
 const q={...current,pose:{...floor,seq:7,point:[14,8]}};
 assert.equal(decision(floor,request,q),'committed');
 assert.equal(decision({...floor,door:'two'},request,q),'reconnect');
 assert.equal(decision({...floor,level:1},request,q),'reconnect');
});
