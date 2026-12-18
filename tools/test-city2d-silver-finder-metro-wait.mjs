// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-silver-finder-metro-wait.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width,column,row} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {placeBlock} from '../site/city2d-grid.js';
import {metro2Name,metro2Stops,metro2Gate,metro2SampleAtMotion,metro2AutoJourney,installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {currentTripPlanner,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {silverRightBus,compilePhysicalBus,silverRightRunAt,silverRightWalkFor} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {findFootPath,nextFootSegment,roadsideWalkingPath,outwardFootSegment} from '../site/city2d-journey-guide.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const [silver,civic]=metro2Stops,openGround=(x,y)=>!blocker('street',x,y,world,true);
const gate=installSilverMetro2Entrance(world,{name:silver},openGround),[i,j]=placeBlock(0,60,4);
const hall=world.at(i*width,originY(j)),target=hall.stops['metro-'+hall.key];
assert.equal(hall.subway.name,civic);
const origin=[gate[0]-120,gate[1]];
assert.ok(openGround(...origin));
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const cut=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+1);assert.ok(i>=0&&j>i);return map.slice(i,j)};
const planner=currentTripPlanner(()=>origin,()=>({services:[],floorPoint:()=>null,verifiedWalking:()=>Infinity}));
const walks=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable:openGround});
const transportStops=new Map([[silver,{name:silver,i:column(gate[0]),j:row(gate[1])}],[civic,{name:civic,i,j}]]);
const dialog={open: true,close(){this.open=false},showModal(){this.open=true}},controls={travel:{close(){}},autoPublicTrip:{checked:true},tripIntro:{}};
let phase=6000,commits=0,caption='';
const openTransit={legacyRailChoice:()=>null,boardMetro2:()=>{commits++;throw Error('platform test must not request a seat')}};
const physicalSilver=compilePhysicalBus(world,silverRightBus);
const deps={world,silverRightSurvey:{relevant:()=>true},silverRightBus,silverRightWalkFor,
 silverRightPlatform:()=>streetBusStandingPoint(silverRightRunAt(1,physicalSilver)),pedestrianRoadPlace,
 nextFootSegment,roadsideWalkingPath,outwardFootSegment,street:{...streetStops,'metro-0':gate},originY,width,column,row,metro2Stops,metro2Name,metro2Gate,metro2SampleAtMotion,metro2AutoJourney,
 findFootPath,transportStops,blocker,transitPlatformKind:mode=>mode==='地铁'?'metro':null,world63OwnerPlay:true,openTransit,
 terminalGuideSign:{x:280,y:420,box:[]},store:{exit:[0,0,0,0,[]]},locNames:{},guideLines:{},refresh(){},destinations(){},
 document:{hidden:false,querySelectorAll:()=>[{value:'地铁'}]},paused:()=>false,
 society:{trafficTime:()=>phase,boardingIssue:()=>'',live:()=>true,visualReturnScope:()=> 'qa-fixture',tradeSnapshot:()=>({me:{}})},
 blockIndoorFinderRoute:()=>false,tell:s=>{caption=s},$:(id)=>controls[id],tripApproval:dialog,tripConfirm:{},tripWalkInstead:{},tripSummary:{},
 tripPlanner:planner,walkingStationDistance:walks,newLongWalkingBudget:()=>()=>null,journeyHud:{hidden:true},pedestrianVehicleBlocked:()=>false,
 roadBodies:[],metro2Board:{},legacyRailClose:{},performance:{now:()=>0},guideWalkingDestination:()=>{throw Error('wrong mode')},
};
const body=`let [x,y]=origin,path=[],nav='',locationId='street',floor=0,room=null,metro=null,autoTrip=null,refreshTripPlanning,
 car=null,cab=null,passage=null,silverRide=null,bridgeRide=null,cycleRide=null,coastRide=null,legacyRailBusy=false,metro2Busy=false,roadTrip=null;
 const inDetention=()=>false,here=()=>locationId,indoor=()=>locationId!=='street',inMetro=()=>locationId.startsWith('metro-');
 const walkable=(u,v,i=+indoor())=>!blocker(i?locationId+':'+floor:'street',u,v,world,true);
 const near=()=>Object.keys(room??{}).find(k=>Math.hypot(x-room[k][0],y-room[k][1])<29);
 const watching=false;const clearInput=()=>{},stop=()=>{path=[]},canPlanAtFeet=()=>!indoor(),cancelAutoTrip=()=>{autoTrip=null};
 const transitGuide={cancel:()=>{},start:(_q,_mode,p)=>{return !!startFootSegment(p)}};
 function stepFeet(){const begin=[x,y],end=path.at(-1);assert.ok(end&&path.length>0);
  const points=path.slice();
  for(const [u,v] of points){
   const d=Math.hypot(u-x,v-y),n=Math.max(1,Math.ceil(d/2));
   for(let k=1;k<=n;k++)assert.ok(walkable(x+(u-x)*k/n,y+(v-y)*k/n),'actual accessible geometry throughout');
   x=u;y=v
  }
  path=[];return {begin,end,steps:points.length}
 }
 `+cut('function route(','function plan(')+cut('function subway(','function walkBridge(')
  +cut('function transitPlatformPoint(','const journeyHud=')+cut('function startAutoWalk(','function updateAutoTrip(')+cut('function startFootSegment(','function updateBridgeApproach(')
  +cut('function metroStreetGate(','tripApproval.addEventListener(')
  +cut('function updateMetro2(','function openTransportDesk(')+cut('function selectFormalDestination(','function resolveMapAccess(')
  +`return {select:selectFormalDestination,foot:stepFeet,metro(){updateAutomaticMetro(autoTrip);updateMetro2()},state:()=>({x,y,locationId,room,autoTrip})}`;
const app=Function(...Object.keys(deps),'assert','origin',body)(...Object.values(deps),assert,origin);
app.select(civic,target.slice(0,2));assert.match(deps.tripSummary.textContent,/步行到 银杏路.*步行到站台/);
deps.tripConfirm.onclick();assert.equal(app.state().autoTrip.state,'metro-approach');
assert.deepEqual(app.foot().end,gate.slice(0,2));app.metro();
assert.equal(app.state().locationId,'metro-0');assert.deepEqual([app.state().x,app.state().y],[420,470]);
assert.equal(app.state().autoTrip.state,'metro-platform');
assert.equal(deps.metro2Board.hidden,true,'entry is not a platform');
assert.deepEqual(app.foot().end,[metro2Gate.x,metro2Gate.y]);
app.metro();assert.equal(deps.metro2Board.hidden,false);assert.equal(deps.metro2Board.disabled,true);
assert.match(deps.metro2Board.textContent,/等待列车到站/);
phase=9500;app.metro();assert.equal(deps.metro2Board.disabled,true);
phase=1000;
const signal=metro2SampleAtMotion(phase);
assert.equal(signal.from,silver);assert.equal(signal.docked,true);assert.ok(signal.doors>=.8);
// Reveal is the same original read loop; do not run the automatic boarding writer on this frame.
const refresh=Function('env',`const {society,openTransit,metro2Board,legacyRailClose,metro2SampleAtMotion,metro2Stops}=env;
 const world63OwnerPlay=true,passage=null,cab=null,car=null,cycleRide=null,silverRide=null,coastRide=null,roadTrip=null,bridgeRide=null,
 legacyRailBusy=false,metro2Busy=false,document={hidden:false},metro={name:'银杏路'},inDetention=()=>false,inMetro=()=>true,near=()=> 'service';
 `+cut('function updateMetro2(','function openTransportDesk(')+'return updateMetro2') (deps);
refresh();assert.equal(deps.metro2Board.disabled,false);assert.match(deps.metro2Board.textContent,/喜乐市政厅/);
assert.equal(commits,0);
console.log(JSON.stringify({origin,gate:gate.slice(0,2),platform:[metro2Gate.x,metro2Gate.y],state:app.state().autoTrip.state,physicalService:signal.id,caption,boarded:false}));
