import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// The inputs are complete map modules, not synthetic snippets. For release, use decoded immutable assets.
if(process.argv.length!==4)throw Error('Usage: node tools/test-r137-bus-wait-touch-cancel.mjs ORIGINAL_MAP CANDIDATE_MAP');
export function verifyTouchCancellation(baseline,candidate,assert){
 const hunks=[
  {
    "old": "const busCancel=button('取消出行',()=>{if(!cancelAutoTrip()){busWait=null;busHud.hidden=true}});",
    "next": "let busCancelPress=null;\nconst busCancel=button('取消出行',()=>{\n busCancelPress=null;\n if(!cancelAutoTrip()){busWait=null;busHud.hidden=true}\n});\nfunction cancelPressMatchesWait(){\n if(!busCancelPress)return false;\n if(performance.now()>=busCancelPress.until||busCancelPress.trip!==autoTrip||\n    busCancelPress.wait!==busWait||autoTrip?.state!=='wait'||busWait.planned!==autoTrip.leg){\n  busCancelPress=null;return false\n }\n return true;\n}\nbusCancel.addEventListener('pointerdown',e=>{\n if(e.pointerType!=='touch'||!e.isPrimary||e.button!==0||!busWait||\n    autoTrip?.state!=='wait'||busWait.planned!==autoTrip.leg||silverRide)return;\n // Do not cancel on press. Keep automatic boarding from hiding the control before the native click.\n busCancelPress={id:e.pointerId,trip:autoTrip,wait:busWait,until:performance.now()+5000};\n});\nfor(const type of ['pointermove','pointerup','pointercancel'])document.addEventListener(type,e=>{\n if(busCancelPress?.id!==e.pointerId)return;\n const r=busCancel.getBoundingClientRect();\n if(type==='pointercancel'||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){\n  busCancelPress=null;return\n }\n // A synthesized tap can dispatch click after pointerup.\n if(type==='pointerup')busCancelPress.until=Math.min(busCancelPress.until,performance.now()+400);\n},true);"
  },
  {
    "old": " const bus=silverTraffic(leg.route),canBoard=canEnterSilver(bus);\n const menuWait=",
    "next": " if(cancelPressMatchesWait())return;\n const bus=silverTraffic(leg.route),canBoard=canEnterSilver(bus);\n const menuWait="
  }
];
 let patched=baseline;
 for(const {old,next} of hunks){
  assert.equal(patched.split(old).length,2,'unique source anchor');
  patched=patched.replace(old,next);
 }
 assert.equal(candidate,patched,'only two touch hunks, no Esc or ticket changes');
 function replay(source,scenario){
  function segment(a,b){
   const start=source.indexOf(a),end=source.indexOf(b,start+1);
   assert.ok(start>=0&&end>start,a);
   return source.slice(start,end);
  }
  const layout=segment("const busBoard=button('上车'","const busLastWalk=");
  const button=segment("function button(label,action){","function transportTime");
  const entry=segment("function canEnterSilver(bus){","// Android can suspend");
  const frame=segment("function updateSilverBus(confirmedPhase=null){","function matchingBusLine");
  const cancel=segment("function cancelAutoTrip(){","function startAutoWalk");
  return new Function("scenario",`
   const leg={from:'杏花北苑西南站',to:'杏花北苑',line:{label:'杏花北苑 6 路'}};
   const route='apricot-north-bus:06',bus={route,atStop:leg.from,nextStop:leg.to,vehicleId:'six-test'};
   const busHud={hidden:false},busCaption={},busLastWalk={},canvas={dataset:{autoTrip:'wait'}};
   const makeWait=()=>({...leg,line:leg.line,route,planned:leg});
   let autoTrip=scenario==='manual'?null:{state:'wait',leg},busWait=makeWait(),silverRide=null,coastRide=null;
   if(scenario==='seated'){silverRide={key:route,seat:true};autoTrip.state='ride';busWait=null}
   let now=0,chargeCalls=0,footSaves=0,pointerListeners={},btnListeners=new Map();
   const performance={now:()=>now};
   const document={hidden:false,addEventListener:(key,fn)=>{pointerListeners[key]=fn},
    createElement:()=>({getBoundingClientRect:()=>({left:10,right:60,top:10,bottom:60}),
     addEventListener(key,fn){btnListeners.set(this,fn)}})};
   const society={trafficTime:()=>100,boardingIssue:()=>null,live:()=>true,
    visualReturnScope:()=> 'isolated-role',sessionRejected:()=>false};
   const fetch=()=>{chargeCalls++;throw Error('No HTTP/charge expected from touch or local seat path')};
   const world={},world63OwnerPlay=true,silverRightBus={},apricotBus={key:route},civicFeeder={};
   const apricotBusNextArrival=()=>null,apricotLocal={nextArrival:()=>null},qingheBus=apricotLocal,regionalBus=apricotLocal,
     campusFederalValidation=apricotLocal,xuelinValidation=apricotLocal;
   const paused=()=>false,car=null,cab=null,cycleRide=null,passage=null,indoor=()=>false,inDetention=()=>false;
   const renderedBuses=new Map([[route,bus]]),transportStops=new Map(),roadBodies=[],x=0,y=0;
   const arrivedAtTransitPlatform=()=>true,walkable=()=>true,visibleStreetBusBoarding=(q,rendered)=>q===rendered;
   const silverTraffic=()=>bus,busSeatScope=()=> 'same',getApricotRoute=()=>({}),
    stampApricotBoarding=({observed})=>observed===bus?{cycle:0}:null,rememberStreetView=()=>{footSaves++};
   const transitGuide={cancel(){}},stop=()=>{},clearInput=()=>{},setWaypoint=()=>{},closePerspective=()=>{},tell=()=>{};
   const federalHere=()=>null,federalBoardPrompt={},pocketModalOpen=()=>false,$=()=>null;
   `+button+layout+cancel+entry+frame+`
   const event={pointerType:scenario==='mouse'?'mouse':'touch',pointerId:8,isPrimary:true,button:0,clientX:30,clientY:30};
   if(scenario!=='caption')btnListeners.get(busCancel)?.(event);
   if(scenario==='seated')return {before:true,after:silverRide.seat,footSaves,chargeCalls};
   if(scenario==='slide')pointerListeners.pointermove?.({...event,clientX:80});
   if(scenario==='cancel')pointerListeners.pointercancel?.(event);
   if(scenario==='timeout')now=5000;
   if(scenario==='stale'){autoTrip={state:'wait',leg};busWait=makeWait()}
   if(scenario==='up-timeout'){pointerListeners.pointerup?.(event);now=401}
   if(scenario==='tap'){pointerListeners.pointerup?.(event);now=300}
   updateSilverBus();
   const frameBoarded=!!silverRide;
   if(scenario==='tap'&&!frameBoarded){busCancel.onclick();updateSilverBus()}
   return {frameBoarded,seated:!!silverRide,wait:!!busWait,hidden:busHud.hidden,chargeCalls,footSaves};
  `)(scenario);
 }
 const old=replay(baseline,'tap'),tap=replay(candidate,'tap');
 assert.equal(old.frameBoarded,true);
 assert.equal(old.footSaves,1);
 assert.deepEqual(tap,{frameBoarded:false,seated:false,wait:false,hidden:true,chargeCalls:0,footSaves:0});
 const held=replay(candidate,'held');
 assert.equal(held.seated,false);assert.equal(held.wait,true);assert.equal(held.hidden,false);
 for(const name of ['slide','cancel','timeout','up-timeout','stale','caption','mouse']){
  const state=replay(candidate,name);
  assert.equal(state.seated,true,name);
  assert.equal(state.chargeCalls,0,name);
 }
 const manual=replay(candidate,'manual');
 assert.equal(manual.wait,true);assert.equal(manual.seated,false);
 const seat=replay(candidate,'seated');
 assert.deepEqual(seat,{before:true,after:true,footSaves:0,chargeCalls:0});
}

verifyTouchCancellation(readFileSync(process.argv[2],'utf8'),readFileSync(process.argv[3],'utf8'),assert);
console.log('11 cases: hold, complete tap, slide out, pointercancel, both expiry boundaries, stale wait, caption, mouse, manual wait, seated');
