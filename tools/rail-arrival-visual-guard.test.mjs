import test from 'node:test';
import assert from 'node:assert/strict';
import {decideRailArrivalVisualRecovery as decide} from './rail-arrival-visual-guard.mjs';

const scope='a'.repeat(64),cid='fixture-character',tabNonce='fixture-tab';
const routes=[
 ['喜乐西站','松泽湖站','metro-226825328',[7012126.5,7840760]],
 ['松泽湖站','喜乐西站','metro-241469164',[7893290,8346600]],
];
function setup([from,to,key,point]=routes[0],mode='高铁'){
 const line=mode==='高铁'?'G102':'K102';
 const receipt={id:'fixture-arrival',generation:3,line,from,to,departedAt:100,arrivedAt:250};
 const stamp={...receipt,state:'confirmed-in-hall',scope,cid,tabNonce,mode,stationKey:key};
 const identity={authenticated:true,hasActiveJourney:false,scope,cid,generation:3};
 const tabProof={sameContext:true,reloaded:true,hallContinuity:true,nonce:tabNonce};
 const station={name:to,key,terminalMode:'高铁',route:{line,mode,from,to},hallAvailable:true,
  door:{key,verifiedWalkable:true,point}};
 return {stamp,identity,tabProof,station,receipts:[{...receipt,id:'unrelated-first-record'},receipt]};
}
test('only an exact same-tab receipt admits the known arrival hall, for either direction of both services',()=>{
 for(const route of routes)for(const mode of ['高铁','普通铁路']){
  const arg=setup(route,mode);
  assert.deepEqual(decide(arg),{kind:'station-hall',stationKey:route[2]});
 }
});
test('cloned nonce alone, active/new role, missing or ambiguous receipt, and leaving the hall cannot restore',()=>{
 const a=setup(),receipt=a.receipts[1];
 for(const changed of [
  {tabProof:undefined},{tabProof:{...a.tabProof,sameContext:undefined}},{tabProof:{...a.tabProof,reloaded:false}},
  {tabProof:{...a.tabProof,hallContinuity:undefined}},{tabProof:{...a.tabProof,nonce:'different-tab'}},{identity:{...a.identity,authenticated:false}},
  {identity:{...a.identity,hasActiveJourney:true}},{identity:{...a.identity,generation:4}},
  {identity:{...a.identity,scope:'b'.repeat(64)}},{identity:{...a.identity,cid:'another-role'}},
  {stamp:{...a.stamp,state:'left-hall'}},{stamp:{...a.stamp,arrivedAt:251}},
  {receipts:[{...receipt,to:'云埠东站'}]},{receipts:[receipt,receipt]},
  {receipts:[{...receipt,legacyBoardReceipt:'not-a-current-protocol-receipt'}]},
  {station:{...a.station,route:{...a.station.route,from:a.station.name}}},
 ])assert.equal(decide({...a,...changed}),null,JSON.stringify(changed));
});
test('only the same real station exterior door is a fallback, without returning a writable reference',()=>{
 const a=setup(),station={...a.station,hallAvailable:false};
 const fallback=decide({...a,station});
 assert.deepEqual(fallback,{kind:'station-street-door',stationKey:station.key,point:station.door.point});
 assert.notStrictEqual(fallback.point,station.door.point);
 for(const door of [undefined,{...station.door,key:'metro-241469164'},
  {...station.door,verifiedWalkable:false},{...station.door,point:[NaN,1]}]){
  assert.equal(decide({...a,station:{...station,door}}),null);
 }
});
