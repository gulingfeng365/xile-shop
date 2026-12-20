import test from 'node:test';
import assert from 'node:assert/strict';
import {saveBusQueue,takeBusQueue,saveWalkIntent,takeWalkIntent} from '../site/city2d-visual-return.js';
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
  const ctx={autoTrip:takeBusQueue(s,scope,pose),canvas:{dataset:{}},walkingSheetOpen:()=>false,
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
 const unload=js.slice(js.indexOf(' const flushPose='),js.indexOf(" addEventListener('beforeunload',flushPose)"));
 const reveal=js.slice(js.indexOf('function revealStreetView(){'),js.indexOf('function frame(t){'));
 const events={};
 const ctx={saveBusQueue,takeBusQueue,saveWalkIntent,takeWalkIntent,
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
