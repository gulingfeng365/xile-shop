import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {rememberMetroWalk,resumeMetroWalk} from '../site/city2d-corridors.js';
const script=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const update=script.slice(script.indexOf('function updateAutoTrip(){'),script.indexOf('const tripApproval=document'));
const train=script.slice(script.indexOf('function updateAutomaticMetro('),script.indexOf('function metroPlanningServices('));
const scope='a'.repeat(64);
const bus={from:'大学路',to:'银杏路',line:{mode:'公交'}};
const metro={from:'银杏路',to:'喜乐市政厅',line:{mode:'地铁'}};
const onward={from:'换乘站',to:'终站',line:{mode:'公交'}};
const destination={name:'末段入口',x:15,y:16};
const me={generation:2,metro2Journey:{generation:2,id:'m-42',from:metro.from,to:metro.to}};
function transfer(legs,canWalk=true){
 const trip={state:'resume-connector',scope,legs,index:1,leg:bus,destination};
 const walks=[];
 const ctx={autoTrip:trip,canvas:{dataset:{}},walkingSheetOpen:()=>false,
  society:{sessionRejected:()=>false,visualReturnScope:()=>scope,roadClockPaused:()=>false,tradeSnapshot:()=>({me:{metro2History:{...me.metro2Journey}}})},
  busSeatScope:()=> 'same',canPlanAtFeet:()=>true,metroStreetGate:()=>({x:1,y:2}),
  startAutoWalk:p=>{walks.push(p.name);return canWalk},cancelAutoTrip:()=>{ctx.autoTrip=null},tell:()=>{},
  paused:()=>false,inMetro:()=>true,metro:{name:metro.to},path:[],near:()=> 'exit',interact:()=>{},
  routeStop:name=>ctx.transportStops.get(name),transportStops:new Map([[onward.from,{x:22,y:24}]]),transitPlatformPoint:p=>p,
  x:2,y:3,walkingStationDistance:()=>0,newLongWalkingBudget:()=>null,verifyBusConnector:()=>destination};
 runInNewContext(update+';updateAutoTrip()',ctx);
 return {trip,ctx,walks};
}
test('bus to metro preserves final walk only for the matching active journey',()=>{
 const {trip}=transfer([bus,metro]);
 trip.state='metro-riding';trip.service='m-42';
 let saved;
 const storage=()=>({getItem:()=>saved,setItem:(_,s)=>{saved=s},removeItem:()=>{saved=null}});
 rememberMetroWalk(storage,me,trip);
 assert.deepEqual(resumeMetroWalk(storage,scope,me)?.destination,destination);
 assert.equal(resumeMetroWalk(storage,'b'.repeat(64),me),null);
 assert.equal(resumeMetroWalk(storage,scope,{...me,generation:3}),null);
 assert.equal(resumeMetroWalk(storage,scope,{...me,metro2Journey:{...me.metro2Journey,id:'other'}}),null);
});
test('after bus to metro the exit starts the next approved bus, not the final walk',()=>{
 const {trip,ctx,walks}=transfer([bus,metro,onward]);
 trip.state='metro-exit';trip.service='m-42';
 runInNewContext(train+';updateAutomaticMetro(autoTrip)',ctx);
 assert.deepEqual(walks,[metro.from,onward.from]);
 assert.equal(trip.index,2);
 assert.equal(trip.leg,onward);
 assert.equal(trip.state,'approach');
});
test('a blocked entrance cannot advance the index',()=>{
 const {trip,ctx}=transfer([bus,metro],false);
 assert.equal(ctx.autoTrip,null);
 assert.equal(trip.index,1);
});

test('a temporary obstruction on the walk from the bus cannot cancel the pending metro',()=>{
 const {ctx,trip}=transfer([bus,metro]);
 Object.assign(ctx,{indoor:()=>false,journeyHud:{hidden:false},journeyStatus:{textContent:'暂时没有可走的路。可以等候、点「重新找路」，或自行绕行。'},
  x:80,y:0,transitGuide:{cancel:()=>assert.fail('not at the entrance')}});
 runInNewContext(train+';updateAutomaticMetro(autoTrip)',ctx);
 assert.equal(ctx.autoTrip,trip);
 assert.equal(trip.state,'metro-approach');
 ctx.journeyStatus.textContent='保留目的地方向，可接管继续步行。';
 runInNewContext(train+';updateAutomaticMetro(autoTrip)',ctx);
 assert.equal(ctx.autoTrip,null);
});
