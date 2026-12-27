import test from 'node:test';
import assert from 'node:assert/strict';
import {saveMetroApproach,takeMetroApproach,saveBusQueue,takeBusQueue,saveWalkIntent,takeWalkIntent} from '../site/city2d-visual-return.js';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const scope='a'.repeat(64),pose={scene:'auto',x:51,y:83,at:410};
const leg={from:'银杏路',to:'大学路',line:{mode:'公交',name:'银杏 1 路',route:'silver-bus:01'}};
const wait={from:leg.from,to:leg.to,planned:leg,route:leg.line.route};
const trip={leg,scope,state:'wait',index:1,legs:[{},leg],destination:{x:55,y:84,name:'目的地'}};
function tab(){
 const raw=new Map();
 return ()=>({setItem:(k,v)=>raw.set(k,v),getItem:k=>raw.get(k),removeItem:k=>raw.delete(k)});
}
test('pending bus intent is one-shot, carries no seat, and starts at the unboarded leg',()=>{
 const s=tab();
 saveBusQueue(s,scope,pose,trip,wait);
 const plan=takeBusQueue(s,scope,pose);
 assert.equal(plan.state,'verify-wait');
 assert.equal(plan.leg,plan.legs[0]);
 assert.deepEqual(plan.legs,[leg]);
 assert.equal(plan.index,0);
 assert.equal(takeBusQueue(s,scope,pose),null);
 saveBusQueue(s,scope,pose,plan,null);
 assert.deepEqual(takeBusQueue(s,scope,pose),plan);
});
test('movement, another role, pose replacement, manual waiting, cancellation and boarding clear intent',()=>{
 const s=tab();
 for(const [id,p] of [['b'.repeat(64),pose],[scope,{...pose,at:411}],[scope,{...pose,x:52}],[scope,{...pose,scene:'drive'}]]){
  saveBusQueue(s,scope,pose,trip,wait);
  assert.equal(takeBusQueue(s,id,p),null);
  assert.equal(takeBusQueue(s,scope,pose),null);
 }
 for(const changed of [null,{...trip,state:'ride'},{...trip,index:0},{...trip,legs:[{},leg,leg]}]){
  saveBusQueue(s,scope,pose,trip,wait);
  saveBusQueue(s,scope,pose,changed,wait);
  assert.equal(takeBusQueue(s,scope,pose),null);
 }
 assert.equal(takeBusQueue(()=>{throw Error('denied')},scope,pose),null);
});
test('wait only after the current service and platform pass live checks',()=>{
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const tick=js.slice(js.indexOf('function updateAutoTrip(){'),js.indexOf('const tripApproval=document'));
 for(const ready of [true,false]){
  const s=tab();saveBusQueue(s,scope,pose,trip,wait);
  let line=null,checks=0;
  const ctx={world:{},apricotLocal:{pendingRoute:()=>false},busCaption:{},needsCurbApproach:()=>false,
   autoTrip:takeBusQueue(s,scope,pose),canvas:{dataset:{}},walkingSheetOpen:()=>false,
   society:{sessionRejected:()=>false,visualReturnScope:()=>scope,live:()=>true,roadClockPaused:()=>false},
   document:{hidden:false},canPlanAtFeet:()=>true,matchingBusLine:()=>line,
   silverService:{localState:()=> 'validating',wait:item=>{checks++;assert.deepEqual(item,leg);return ready}},
   cancelAutoTrip:()=>{ctx.autoTrip=null},tell:()=>{}};
  const run=()=>runInNewContext(tick+';updateAutoTrip()',ctx);
  run();assert.equal(checks,0);
  line=leg.line;
  run();assert.equal(checks,1);
  assert.equal(ctx.autoTrip?.state,ready?'wait':undefined);
 }
});

test('the real pagehide and map reveal keep a waiting trip distinct from a saved walk',()=>{
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const unload=js.slice(js.indexOf(' const flushPose='),js.indexOf(" addEventListener('beforeunload',checkpointTravel)"));
 const reveal=js.slice(js.indexOf('function revealStreetView(){'),js.indexOf('function frame(t){'));
 const events={};
 const ctx={saveMetroApproach,takeMetroApproach,saveBusQueue,takeBusQueue,saveWalkIntent,takeWalkIntent,
  ruralTerrain:null,ruralRestoreCandidate:null,roadTrip:null,bridgeApproach:null,streetTramRide:null,
  restoreHighwayJourney:()=>{},metro:null,running:false,path:[],nav:'',
  sessionStorage:tab()(),visualScope:scope,visualReturn:{pose:()=>pose},mapEntryPainted:true,
  autoTrip:trip,busWait:wait,silverRide:null,personalWalkActive:false,
  x:pose.x,y:pose.y,waypoint:null,rememberStreetView:()=>{},canPlanAtFeet:()=>true,
  addEventListener:(k,f)=>{events[k]=f},society:{visualReturnScope:()=>scope,tradeSnapshot:()=>({me:{}})},
  $:()=>null,canvas:{parentElement:{removeAttribute(){}}},document:{body:{removeAttribute(){}}},
  walkable:()=>true,stableStreetView:()=>true,busHud:{},busCancel:{},busBoard:{},busLastWalk:{},busCaption:{}};
 runInNewContext(unload,ctx);
 events.pagehide();
 ctx.autoTrip=null;ctx.busWait=null;ctx.mapEntryPainted=false;
 runInNewContext(reveal+';revealStreetView()',ctx);
 assert.equal(ctx.autoTrip?.state,'verify-wait');
 assert.equal(ctx.busWait,null);
 assert.equal(ctx.busBoard.hidden,true);
 assert.equal(ctx.busCaption.textContent,'正在核对候车点「银杏路」和实车班次。');
 ctx.autoTrip=null;ctx.mapEntryPainted=false;
 ctx.takeBusQueue=()=>({state:'verify-wait',leg:{from:'杏花北苑东站'}});
 runInNewContext(reveal+';revealStreetView()',ctx);
 assert.equal(ctx.busCaption.textContent,'正在核对候车点「杏花北苑东站」和实车班次。');
});

import {persistBoardedRide,readBoardedRide} from '../site/city2d-bus-ride-resume.js';
import {metro2Name,metro2Stops} from '../site/city2d-corridors.js';
const train=(from,to)=>({from,to,line:{mode:'地铁',route:'metro2:'+from+'>'+to,label:metro2Name,path:[from,to]}});
test('reload while waiting for a bus keeps a later Metro 2 transfer, never a boarding proof',()=>{
 for(const [from,to] of [metro2Stops,[...metro2Stops].reverse()]){
  const s=tab(),first={...leg,from:'大学路',to:from},metro=train(from,to);
  const tail={from:to,to:'杏花北苑',line:{mode:'公交',name:'社区接驳',route:'feeder'}};
  const plan={...trip,legs:[{},first,{...metro,service:'untrusted',paid:true},tail],leg:first};
  saveBusQueue(s,scope,pose,plan,{...wait,from:first.from,to:first.to,planned:first});
  const result=takeBusQueue(s,scope,pose);
  assert.equal(result?.state,'verify-wait');
  assert.deepEqual(result.legs,[first,metro,tail]);
  assert.equal(result.leg,result.legs[0]);
  assert.equal(takeBusQueue(s,scope,pose),null);
  saveBusQueue(s,scope,pose,result,null);
  assert.deepEqual(takeBusQueue(s,scope,pose),result);
  assert.equal(readBoardedRide(s(),scope),null);
  // A different ride can never inherit the remaining route.
  assert.ok(persistBoardedRide(s(),scope,{key:'bus',from:first.from,to:from},result));
  assert.equal(readBoardedRide(s(),scope).autoTrip,null);
  assert.ok(persistBoardedRide(s(),scope,{key:first.line.route,from:first.from,to:from},result));
  assert.deepEqual(readBoardedRide(s(),scope).autoTrip.legs,result.legs);
 }
});
test('reject metro-first queues, invalid stations, invented routes, repeated metro or rail',()=>{
 const metro=train(...metro2Stops);
 for(const legs of [[metro],[leg,train('未知','银杏路')],[leg,{...metro,line:{...metro.line,route:'fake'}}],
  [leg,metro,train(...[...metro2Stops].reverse())],[leg,{...metro,line:{...metro.line,mode:'高铁'}}]]){
  const s=tab();
  saveBusQueue(s,scope,pose,{...trip,state:'verify-wait',index:0,leg:legs[0],legs},null);
  assert.equal(takeBusQueue(s,scope,pose),null);
 }
});

import {civicFeeder} from '../site/city2d-apricot-civic-geometry.js';
test('a cold civic feeder waits for its own survey, then verifies the curb or fails closed',()=>{
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const helper=js.slice(js.indexOf('function civicStopPending()'),js.indexOf('function maybeValidateCivic()'));
 const tick=js.slice(js.indexOf('function updateAutoTrip(){'),js.indexOf('const tripApproval=document'));
 for(const outcome of ['valid','unavailable','offsite','rejected','moved']){
  const first={from:'杏花北苑',to:'喜乐市政厅',line:{mode:'公交',name:civicFeeder.name,route:civicFeeder.key}};
  let surveyed=false,attempts=0;
  const ctx={world63OwnerPlay:true,busCaption:{},needsCurbApproach:()=>false,world:{},civicFeederPhasePolicy:{},civicFeeder,x:0,y:0,
   column:()=>outcome==='offsite'?1:9403,row:()=>11617,civicValidation:{settled:()=>surveyed},
   apricotSix:{state:()=>outcome==='unavailable'?'unavailable':'operating'},apricotLocal:{pendingRoute:()=>false},
   autoTrip:{state:'verify-wait',leg:first,scope},canvas:{dataset:{}},walkingSheetOpen:()=>false,
   society:{sessionRejected:()=>false,visualReturnScope:()=>scope,live:()=>true,roadClockPaused:()=>false},
   document:{hidden:false},canPlanAtFeet:()=>true,matchingBusLine:()=>surveyed&&outcome!=='rejected'?first.line:null,
   silverService:{localState:()=> 'operating',wait:()=>{attempts++;return outcome!=='moved'}},
   cancelAutoTrip:()=>{ctx.autoTrip=null},tell:()=>{}};
  const run=()=>runInNewContext(helper+tick+';updateAutoTrip()',ctx);
  run();assert.equal(attempts,0);
  if(['unavailable','offsite'].includes(outcome)){assert.equal(ctx.autoTrip,null);continue}
  assert.equal(ctx.autoTrip.state,'verify-wait');
  surveyed=true;run();
  assert.equal(ctx.autoTrip?.state,outcome==='valid'?'wait':undefined);
  assert.equal(attempts,outcome==='rejected'?0:1);
 }
});

test('a boarded civic feeder rebuilds even if refresh starts outside its viewport',()=>{
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const survey=js.slice(js.indexOf('function maybeValidateCivic(){'),js.indexOf('const regionalInitial='));
 for(const world63OwnerPlay of [true,false])for(const key of [null,'silver-bus:01',civicFeeder.key]){
  let queued,requests=0,pumps=0;
  const world={},route={};
  const ctx={world63OwnerPlay,civicFeeder,civicFeederPhasePolicy:{},world,civicIdle:false,x:160,y:200,
   silverRide:key?{key}:null,xuelinValidation:{state:()=> 'out-of-area'},activeXuelinFinderStop:()=>null,
   getApricotRoute(){requests++;return route},requestIdleCallback(fn){queued=fn},
   civicValidation:{settled:()=>false,pump(w,r,budget){
    assert.equal(w,world);assert.equal(r,world63OwnerPlay?null:route);assert.equal(budget,2);pumps++;
   }}};
  runInNewContext(survey+';maybeValidateCivic();maybeValidateCivic()',ctx);
  assert.equal(requests,!world63OwnerPlay&&key===civicFeeder.key?1:0);
  queued?.();
  assert.equal(pumps,key===civicFeeder.key?1:0);
 }
});
