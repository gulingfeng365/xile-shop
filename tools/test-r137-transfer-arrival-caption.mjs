import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Release check: use complete decoded Worker source assets. No website account or seat fixture.
if(process.argv.length!==5)throw Error('Usage: node tools/test-r137-transfer-arrival-caption.mjs ORIGINAL_MAP CANDIDATE_MAP TRAFFIC_CLOCK');
export function verifyTransferArrivalCaption(before,after,clock,assert){
 const hunk={
  "old": "  journeyStatus.textContent=station+' · '+caption;\n  tell(journeyStatus.textContent)",
  "next": "  const nextBus=mode==='步行'&&state==='arrived'&&autoTrip?.state==='approach'&&autoTrip.index>0\n   ?autoTrip.legs?.[autoTrip.index]:null;\n  const checkingTransfer=nextBus&&nextBus===autoTrip.leg&&nextBus.from===station&&busWait?.planned!==nextBus&&\n   arrivedAtTransitPlatform(transportStops.get(station),'公交');\n  journeyStatus.textContent=station+' · '+(checkingTransfer?'已到换乘站，正在核对下一班。':caption);\n  tell(journeyStatus.textContent)"
};
 assert.equal(before.split(hunk.old).length,2);
 assert.equal(after,before.replace(hunk.old,hunk.next),'one display hunk only');
 const cut=(s,a,b)=>{
  const start=s.indexOf(a),end=s.indexOf(b,start+1);
  assert.ok(start>=0&&end>start,a);
  return s.slice(start,end);
 };
 const connector=cut(clock,'export function verifyBusConnector','export function currentTripPlanner').replaceAll('export function','function');
 function run(map,scenario){
  const update=cut(map,'function updateAutoTrip(){','const tripApproval=');
  const cancel=cut(map,'function cancelAutoTrip(){','function startAutoWalk');
  const publisher=cut(map,' publish:update=>{','}):null;').trim().slice('publish:'.length);
  return new Function('scenario', `
  // Actual registered Qinghe 4→5 line IDs. Geometry and availability are isolated inputs.
  // The offset fixture below models a different physically proven curb only in tests.
  const A='清河北苑西站',B='清河北苑',C='清河北苑东站';
  const f={from:A,to:B,line:{route:'city-physical-bus:0:9463:11617:9459:11617'}},
   n={from:B,to:C,line:{route:'city-physical-bus:0:9463:11617:9467:11617'}};
  const goal={name:C,x:500,y:100},curb={x:scenario==='offset'?140:100,y:100};
  let x=100,y=100,msg='',waitCalls=0,staged=null;
  let autoTrip={scope:'audit',index:1,actualAlight:{name:B,x:100,y:100},legs:[f,n],destination:goal,state:'resume-connector'};
  let busWait=null,silverRide=null,coastRide=null;
  const transportStops=new Map([[B,curb]]),canvas={dataset:{}},document={hidden:false};
  const society={visualReturnScope:()=> 'audit',sessionRejected:()=>false,roadClockPaused:()=>false};
  const busSeatScope=()=> 'same',canPlanAtFeet=()=>true,walkingSheetOpen=()=>false,metresFor=v=>v/24,
    transitPlatformPoint=s=>s,walkingStationDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),campusFederalWalkLimit=()=>750;
  const busHud={hidden:true},busCancel={},busBoard={},busLastWalk={},busCaption={};
  const journeyHud={hidden:true},journeyStatus={},retryJourney={},tell=s=>{msg=s};
  const arrivedAtTransitPlatform=(station)=>station===curb&&x===curb.x&&y===curb.y,
    startAutoWalk=(p,exact)=>{staged={p,exact};return true};
  let ready=scenario==='ready';
  const silverService={serves:l=>scenario!=='no-service'&&l===n,wait:l=>{
   waitCalls++;if(!ready||l!==n)return false;
   busWait={planned:l};return true;
  }};
  const publish=(`+publisher+`);
  const transitGuide={cancel:()=>publish(null)},stop=()=>{};
  `+connector+cancel+update+`
  if(scenario==='ordinary'||scenario==='final'||scenario==='initial'){
   if(scenario==='ordinary')autoTrip=null;
   if(scenario==='final')autoTrip.state='last';
   if(scenario==='initial'){autoTrip.state='approach';autoTrip.index=0;autoTrip.leg=f}
   publish({station:scenario==='final'?C:B,state:'arrived',mode:'步行'});
   return {msg}
  }
  updateAutoTrip();
  if(scenario==='no-service')return {state:autoTrip.state,msg:busCaption.textContent,goal:autoTrip.destination.name,waitCalls};
  if(scenario==='offset'){
   updateAutoTrip();const approach=autoTrip.state,callsBefore=waitCalls;
   x=curb.x;
   publish({station:B,state:'arrived',mode:'步行'});
   const atCurb=msg;ready=true;
   updateAutoTrip();return {approach,callsBefore,atCurb,msg,state:autoTrip.state,waitCalls,exact:staged.exact,goal:autoTrip.destination.name};
  }
  if(scenario==='wrong-platform')x=99;
  if(scenario==='existing-wait')busWait={planned:n};
  if(scenario==='unrelated-leg')autoTrip.leg={...n};
  publish({station:scenario==='other-name'?A:B,state:'arrived',mode:'步行'});
  const beforeWait=msg;
  if(scenario==='cancel'){cancelAutoTrip();updateAutoTrip();return {msg,state:autoTrip,hidden:journeyHud.hidden,waitCalls}}
  updateAutoTrip();
  return {beforeWait,msg,state:autoTrip.state,goal:autoTrip.destination.name,waitCalls}
  `)(scenario);
 }
 const cases=['unknown','offset','ready','no-service','cancel','ordinary','final','initial','wrong-platform','existing-wait','unrelated-leg','other-name'];
 const former=Object.fromEntries(cases.map(k=>[k,run(before,k)]));
 const current=Object.fromEntries(cases.map(k=>[k,run(after,k)]));
 assert.equal(former.unknown.beforeWait,'清河北苑 · 已到目的地。');
 assert.deepEqual(current.unknown,{beforeWait:'清河北苑 · 已到换乘站，正在核对下一班。',msg:'清河北苑 · 已到换乘站，正在核对下一班。',state:'approach',goal:'清河北苑东站',waitCalls:1});
 assert.equal(current.offset.callsBefore,0);assert.equal(current.offset.approach,'approach');
 assert.equal(current.offset.atCurb,'清河北苑 · 已到换乘站，正在核对下一班。');
 assert.equal(current.offset.state,'wait');assert.equal(current.offset.waitCalls,1);assert.equal(current.offset.exact,true);
 assert.equal(current.ready.state,'wait');assert.equal(current.ready.msg,'已到 清河北苑，正在候车。');
 assert.equal(current['no-service'].state,'paused-at-stop');assert.equal(current['no-service'].waitCalls,0);
 assert.equal(current.cancel.state,null);assert.equal(current.cancel.hidden,true);assert.equal(current.cancel.waitCalls,0);
 assert.equal(current.ordinary.msg,'清河北苑 · 已到目的地。');
 assert.equal(current.final.msg,'清河北苑东站 · 已到目的地。');
 for(const name of ['no-service','cancel','ordinary','final','initial','wrong-platform','existing-wait','unrelated-leg','other-name'])
  assert.deepEqual(current[name],former[name],name);
 return current;
}

const verified=verifyTransferArrivalCaption(...process.argv.slice(2).map(p=>readFileSync(p,'utf8')),assert);
console.log(Object.keys(verified).length+' cases: registered Qinghe 4→5 state-machine replay (not a ride), plus an explicit isolated curb-offset case');
