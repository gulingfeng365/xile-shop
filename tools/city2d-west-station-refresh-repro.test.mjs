import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const slice=(src,start,end)=>{
 const a=src.indexOf(start),b=src.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'expected released source fence: '+start);
 return src.slice(a,b);
};
const map=source('site/city2d.js');
const view=slice(map,'function stableStreetView(data){','if(visualReturn){');
const rail=slice(source('site/city2d-transit.js'),' open.resumeRail=me=>{',' open.legacyRailChoice=');
const rules=slice(source('site/city2d-rail-resume.js'),'export const railMotionProtocol=','// Camera commands').replaceAll('export ','');
const street={x:1110,y:2270},generation=4;

test('R116 reproduction: normal station visitors refresh back to the last safe street checkpoint',()=>{
 let last={...street};
 const storage={observe:()=>last,locked:()=>false,remember(x,y){last={x,y}}};
 const frame=(standingInStation)=>{
  const defaults=standingInStation?[420,220]:[100,200];
  const run=new Function('visualReturn','indoor','painted',`
   let world={},x=${defaults[0]},y=${defaults[1]},mapEntryPainted=painted;
   let car=false,cycleRide=false,cab=false,passage=false,bridgeRide=false,silverRide=false,coastRide=false,coastService=null;
   let visualScope='same-character-scope',lastSafeStreet={x:1110,y:2270},lastPaint='',visualChanged=false;
   const society={visualReturnScope:()=>visualScope,tradeSnapshot:()=>({me:{generation:4}})};
   const inCustody=()=>false,walkable=()=>true,destinations=()=>{},refresh=()=>{};
   const coreX=0,coreY=0;
   ${view}
   if(painted)rememberStreetView(true);else resumeStreetView();
   return {x,y};
  `);
  return run(storage,()=>standingInStation,standingInStation);
 };
 assert.deepEqual(frame(true),{x:420,y:220});
 assert.deepEqual(last,street);
 assert.deepEqual(frame(false),street);
});

test('an old arrival history or a different character generation does not reopen the current train',()=>{
 const run=new Function('me',`
  const open={},enforcePlatforms=true,pendingFlight=false,ordinaryPending=false,clockReady=()=>true,clock=()=>8000;
  const connections=[{name:'G102',mode:'高铁',path:['松泽湖站','喜乐西站'],seconds:5}];
  const verifiedRail=new Map();
  let trip,rides=0;
  const ride=()=>{rides++};
  ${rules}
  ${rail}
  return [open.resumeRail(me),rides];
 `);
 for(const extra of [
   {railHistory:[{id:'ended',line:'G102',from:'松泽湖站',to:'喜乐西站',generation}]},
   {metro2History:{id:'prior-metro',to:'银杏路'}},
   {railJourney:{id:'another-generation',line:'G102',from:'松泽湖站',to:'喜乐西站',generation:generation-1,motionProtocol:'world63-dual-phase-v1',departMotion:6000,arriveMotion:11000}}
 ])assert.deepEqual(run({generation,...extra}),[false,0]);
 assert.deepEqual(run({generation,railJourney:{id:'same-live-journey',line:'G102',from:'松泽湖站',to:'喜乐西站',generation,motionProtocol:'world63-dual-phase-v1',departMotion:6000,arriveMotion:11000}}),[true,1]);
});
