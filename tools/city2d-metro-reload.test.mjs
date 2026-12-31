// Exercise the actual pagehide and first-paint handlers against a fresh
// JS context. No browser profile, player state, service or network.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import {inCustody} from '../site/city2d-law.js';
import * as memory from '../site/city2d-visual-return.js';
import {metro2Gate,metro2Stops,savePlatformWait,takePlatformWait} from '../site/city2d-corridors.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function block(first,last){
 const a=source.indexOf(first),b=source.indexOf(last,a);
 assert.ok(a>=0&&b>a);return source.slice(a,b)
}
const hooks=block('function routeStop(','function scopedCityBusBook(')+
 block('function currentPose()','const mainFrames=')+
 block('function revealStreetView()','function frame(t)')+
 block('function startAutoWalk(',"// The station's 29-unit")+
 block('function metroStreetGate(','function updateAutomaticMetro(');
const [from,to]=metro2Stops,scope='f'.repeat(64);
const no=()=>false,yes=()=>true,noop=()=>{};
function run({inside=false,override={},allow=true,hide={},boarded=false}={}){
 const map=new Map(),events={},walks=[],notes=[];
 const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const leg={from,to,line:{mode:'地铁',route:'metro2:'+from+'>'+to}};
 const service={visualReturnScope:()=>scope,tradeSnapshot:()=>({visualReturnScope:scope,me:{generation:1}}),sessionRejected:no,live:yes,boardingIssue:no};
 const common={...memory,world63OwnerPlay:true,ruralTerrain:null,ruralInterior:null,ruralRestoreCandidate:null,
  readBoardedRide:()=>boarded?{}:null,restoreHighwayJourney:noop,motionModalActive:no,metro2Gate,metro2Stops,savePlatformWait,takePlatformWait,
  sessionStorage:storage,addEventListener:(k,f)=>events[k]=f,
  document:{body:{removeAttribute:noop},addEventListener:noop},
  canvas:{parentElement:{removeAttribute:noop}},$:noop,
  visualScope:scope,x:130,y:300,world:{},coreX:0,coreY:0,visualChanged:true,
  here:()=>inside?'metro-0':'street',inMetro:()=>inside,indoor:()=>inside,
  floor:inside?1:0,metro:inside?{name:from}:null,lastSafeStreet:null,
  silverRide:null,bridgeApproach:null,streetTramRide:null,busWait:null,passage:null,
  coastRide:null,trainRide:null,bridgeRide:null,car:null,cycleRide:null,cab:null,roadTrip:null,
  running:true,personalWalkActive:true,waypoint:null,nav:'',path:[],inCustody,walkable:yes,
  arrivedAtTransitPlatform:no,coastService:null,canPlanAtFeet:()=>!inside,
  cross:null,transportStops:new Map([[from,{x:702,y:950}]]),transitPlatformPoint:v=>v,
  route:(x,y)=>{walks.push([x,y]);return allow?[[x,y]]:[]},
  near:()=>'',refresh:noop,clearInput:noop,stop:noop,tell:n=>notes.push(n),setFootRunning:noop,
  transitGuide:{start:(station,mode,p)=>{walks.push([p.x,p.y]);return allow}}};
 const page=args=>{
  const visualReturn=memory.visualReturnMemory({storage:()=>storage,walkable:yes});
  visualReturn.observe(scope);
  const ctx={...common,visualReturn,...args};
  vm.runInNewContext(hooks,ctx);return ctx
 };
 page({society:{...service,...hide},mapEntryPainted:true,path:[[905,901]],
  autoTrip:{state:inside?'metro-platform':'metro-approach',metro:true,scope,leg,from,to,index:1,
    legs:[leg],destination:{name:'终点',x:700,y:600}}});
 events.pagehide();
 const ctx=page({society:{...service,...override},mapEntryPainted:false,autoTrip:null});
 ctx.revealStreetView();ctx.revealStreetView();
 assert.deepEqual([ctx.x,ctx.y],[130,300]);
 return {walks,notes,trip:ctx.autoTrip}
}
for(const inside of [false,true]){
 test('page lifecycle re-plans only the current '+(inside?'platform':'entrance')+' walk',()=>{
  const {walks,trip}=run({inside});
  assert.deepEqual(walks,[inside?[metro2Gate.x,metro2Gate.y]:[702,950]]);
  assert.equal(trip.state,inside?'metro-platform':'metro-approach');
  assert.equal(trip.leg,trip.legs[0]);assert.equal(trip.service,undefined);
  assert.equal(run({inside,allow:false}).trip,null)
 });
 test('do not walk after a rejected or conflicting session '+inside,()=>{
  for(const state of [{sessionRejected:yes},{visualReturnScope:()=>null},{tradeSnapshot:()=>({me:{incident:{}}})},
   {tradeSnapshot:()=>({me:{metro2Journey:{}}})},{tradeSnapshot:()=>({me:{railJourney:{}}})}]){
   for(const opts of [{override:state},{hide:state}]){
    const {walks,trip}=run({inside,...opts});
    assert.deepEqual(walks,[]);assert.equal(trip,null)
   }
  }
 })
}

test('a changed life, custody, stale snapshot and an occupied seat all block the saved walk',()=>{
 for(const inside of [false,true]){
  const current={generation:1};
  for(const data of [
   {visualReturnScope:scope,me:current,life:{generation:2}},
   {visualReturnScope:'a'.repeat(64),me:current},
   {visualReturnScope:scope,me:{generation:0}},
   {visualReturnScope:scope,me:{...current,deceased:true}},
   {visualReturnScope:scope,me:{...current,ride:{}}},
   {visualReturnScope:scope,me:{...current,tram:{}}},
   {visualReturnScope:scope,me:{...current,armory:{case:{stage:'custody'}}}}
  ]){
   for(const side of ['override','hide']){
    const state=run({inside,[side]:{tradeSnapshot:()=>data}});
    assert.deepEqual(state.walks,[]);assert.equal(state.trip,null);
   }
  }
  for(const override of [{live:no},{boardingIssue:yes}]){
   const state=run({inside,override});assert.deepEqual(state.walks,[]);assert.equal(state.trip,null);
  }
  assert.equal(run({inside,boarded:true}).trip,null);
 }
});
