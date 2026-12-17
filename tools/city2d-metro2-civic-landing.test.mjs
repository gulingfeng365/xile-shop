import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {metro2AutoJourney,metro2Stops,installSilverMetro2Entrance,metro2Gate} from '../site/city2d-corridors.js';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {stops,transitPlatformKind} from '../site/city2d-transit.js';
import {pedestrianRoadPlace,civicMetroStreetLanding,civicMetroLandingClear} from '../site/city2d-streets.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function section(a,b){
 const start=code.indexOf(a),end=code.indexOf(b,start+1);
 assert.ok(start>=0&&end>start,a);
 return code.slice(start,end);
}
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(w,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,w,true);
const [silver,civic]=metro2Stops;
const old=installSilverMetro2Entrance(w,stops.get(silver),walkable);
const st=stops.get(civic),tile=w.at(st.i*width,originY(st.j)),key='metro-'+tile.key;
const door=tile.stops[key],safe=civicMetroStreetLanding(tile,walkable);
const seek=(x,y)=>Object.keys(tile.stops).find(k=>Math.hypot(x-tile.stops[k][0],y-tile.stops[k][1])<29);
const landBody=roadVehicleFootprint({...safe,angle:0,style:'sedan'});

function runtime(){
 const sections=section('function transitPlatformPoint(', 'function arrivedAtTransitPlatform(')+
   section('function metroLandingBodies()', 'function sampleAutomaticTrip(')+
   section('function startFootSegment(', 'function updateBridgeApproach(');
 const exit=section("  else if(k==='exit'){\n   const civic","  else if(residents[k])");
 return new Function('env',`
 const {metro2Stops,metro2Gate,width,originY,column,row,transitPlatformKind,civicMetroStreetLanding,
 civicMetroLandingClear,pedestrianVehicleBlocked,findFootPath,pedestrianRoadPlace,walkingConnectionDistance,seek}=env;
 const world=env.w,world63OwnerPlay=true,transportStops=env.stops,street={...env.w.at(...env.old).stops};
 const walkable=(u,v,i)=>i===0||!inMetro()?env.walkable(u,v):true,document={hidden:false},paused=()=>false;
 const tell=text=>state.notice=text,refresh=()=>{},destinations=()=>{},canvas={dataset:{}};
 const room={exit:[420,499]},journeyHud={hidden:true},journeyStatus={textContent:''};
 const scope={};
 const state={notice:'',entered:0,walkedInside:0,latest:null,receipt:null,boardRequests:0,finished:0};
 const society={visualReturnScope:()=>scope,tradeSnapshot:()=>({me:state.latest}),trafficTime:()=>10,boardingIssue:()=>false};
 
 const status={get textContent(){return state.notice}};
 const $=()=>status;
 const openTransit={boardMetro2:()=>{state.boardRequests++;return Promise.resolve({ok:true})}};
 const metro2SampleAtMotion=()=>null;
 const arrivedAtTransitPlatform=()=>false;
 const transitGuide={cancel:()=>{}};
 const localRoadBody=env.roadVehicleFootprint;
 const car=false,registeredParked=null,drivingRegistered=null,cars=[];
 const garage={parked:null};
 let x=env.safe.x,y=env.safe.y,roadBodies=[],nav='',path=[],watching=false,curbEgressPath=null;
 let officialHomeBuild=null,roomArt=null,locationId='street',metro=null,metro2Busy=false;
 const inMetro=()=>locationId.startsWith('metro-'),indoor=()=>inMetro(),near=()=>inMetro()?'exit':seek(x,y);
 let autoTrip=null;
 const cancelAutoTrip=()=>{autoTrip=null;state.cancelled=true};
 const subway=t=>{locationId='metro-'+t.key;metro=t.subway;state.entered++;x=420;y=470;};
 const route=(u,v,options)=>inMetro()?[[u,v]]:findFootPath([x,y],[u,v],{width:world.w,...options});
 world.syncFronts=()=>{};
 const companyList=[];
 const canPlanAtFeet=()=>!inMetro();
 const verifyBusConnector=(_a,from)=>{state.finished++;state.from=from;return {x:from.x+5,y:from.y};};
 const walkingStationDistance=()=>1;
 const startAutoWalk=p=>{state.next=p;return true};
 function interact(){const k='exit';if(false){} ${exit}}
`+sections+`
 return {state,gate:metroStreetGate,connect:metroStreetConnection,interact,location:()=>({x,y,locationId}),scope,
  pathTo:p=>startFootSegment(p),setBodies:b=>roadBodies=b,setFeet:p=>{x=p.x;y=p.y;locationId='street'},
  park:p=>garage.parked=p,reachExit:()=>{x=420;y=499;path=[]},tick:t=>updateAutomaticMetro(t)};
 `)( {w,old,safe,metro2Stops,metro2Gate,width,originY,column,row,stops,transitPlatformKind,walkable,
 civicMetroStreetLanding,civicMetroLandingClear,pedestrianVehicleBlocked,roadVehicleFootprint,findFootPath,pedestrianRoadPlace,walkingConnectionDistance,seek});
}

test('official map uses the one civic sidewalk point for both Metro 2 directions and keeps the other station',()=>{
 const g=runtime(),a=g.gate(silver),b=g.gate(civic);
 assert.deepEqual([a.x,a.y],old.slice(0,2));
 assert.deepEqual([b.x,b.y],[7894135,8350045]);assert.equal(b.id,key);assert.equal(b.civicLanding,true);assert.equal(seek(b.x,b.y),key);
 assert.equal(tile.stops[key],door);
 const busFoot={x:tile.x+300,y:tile.y+365};
 assert.equal(g.connect(busFoot,b),355);assert.equal(g.connect(b,busFoot),355);
 assert.equal(g.gate('未知站'),null);
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:w.w,walkable:(x,y)=>walkable(x,y)&&pedestrianRoadPlace(w.at(x,y),x,y)!=='road'});
 for(const [from,to,start,end] of [[silver,civic,a,b],[civic,silver,b,a]]){
  const q={from:{x:start.x+14,y:start.y},to:{x:end.x-8,y:end.y},modes:new Set(['地铁']),gate:g.gate,walk};
  const p=metro2AutoJourney(q);
  assert.deepEqual([p.from,p.to,p.gate.x,p.gate.y],[from,to,start.x,start.y]);
 }
});

test('busy civic mouth does not start boarding, enter the station or drop an in-station player onto the road; clear or replan from actual feet',()=>{
 const g=runtime(),gate=g.gate(civic),bodies=[landBody];
 const approach={state:'metro-approach',scope:g.scope,from:civic,to:silver,gate};
 g.setBodies(bodies);g.tick(approach);
 assert.equal(g.state.entered,0);assert.equal(g.state.boardRequests,0);assert.equal(approach.state,'metro-approach');
 g.setBodies([]);g.tick(approach);
 assert.equal(g.state.entered,1);assert.equal(approach.state,'metro-platform');assert.equal(g.state.boardRequests,0);
 g.reachExit();
 const exit={state:'metro-exit',to:civic,scope:g.scope,service:'signed-trip',exitGate:gate,destination:{x:gate.x+20,y:gate.y}};
 g.state.latest={metro2History:{id:'old-unrelated',to:civic}};
 g.tick(exit);assert.equal(g.location().locationId,key);assert.equal(g.state.finished,0);
 g.state.latest.metro2History.id=exit.service;
 g.park({x:gate.x,y:gate.y,heading:0});g.tick(exit);
 assert.equal(g.location().locationId,key);assert.equal(g.state.finished,0);
 g.park(null);g.tick(exit);
 assert.deepEqual(g.location(),{x:gate.x,y:gate.y,locationId:'street'});
 assert.deepEqual(g.state.from,{x:gate.x,y:gate.y});assert.equal(g.state.finished,1);assert.equal(exit.state,'last');
 const retry=runtime();retry.setBodies([]);
 retry.tick({...approach,state:'metro-approach',scope:retry.scope,gate:{...gate,x:gate.x-1}});
 assert.equal(retry.state.entered,0);assert.equal(retry.state.cancelled,true);
});

test('local real foot-route retry uses the civic crossing after temporary road blockage clears',()=>{
 const g=runtime(),p=g.gate(civic),from={x:tile.x+300,y:tile.y+365};
 g.setFeet(from);
 const barrier=roadVehicleFootprint({x:tile.x+420,y:tile.y+355,angle:Math.PI/2,style:'sedan'});
 g.setBodies([barrier]);assert.equal(g.pathTo(p),null);
 assert.deepEqual(g.location(),{...from,locationId:'street'});
 g.setBodies([]);
 const plan=g.pathTo(p);assert.ok(plan?.length);
 assert.deepEqual(plan.at(-1),[p.x,p.y]);assert.deepEqual(g.location(),{...from,locationId:'street'});
});
