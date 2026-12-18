// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-finder-current-silver-stop.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {silverRightBus,compilePhysicalBus,silverRightRunAt,silverRightNextArrival} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {planVerifiedPublicTrip,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {destinationAccess,usableDestination,unboardedTripCaption} from '../site/city2d-destination-search.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus),atPhase=9001+route.legs[0].travel;
const bus=silverRightRunAt(atPhase,route,silverRightBus.key);
assert.equal(bus.atStop,'大学路');assert.equal(bus.nextStop,'银杏路');
const point=streetBusStandingPoint(bus);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
assert.ok(visibleStreetBusBoarding(bus,bus,point.x,point.y,{walkable}));
const phase=atPhase+18_000; // The same known vehicle is away; no vehicle can be boarded at this curb yet.
assert.equal(silverRightRunAt(phase,route,silverRightBus.key).stopped,false);
assert.notEqual(silverRightRunAt(phase,route,silverRightBus.key).atStop,bus.atStop);
assert.ok(silverRightNextArrival(phase,route,bus.atStop)>phase);
const line={name:'银杏 1 路',label:'银杏路公交',route:silverRightBus.key,mode:'公交'};
const services=[{from:bus.atStop,to:bus.nextStop,line},{from:bus.nextStop,to:bus.atStop,line}];
const stations=new Map([[bus.atStop,{name:bus.atStop}],[bus.nextStop,{name:bus.nextStop}]]);
const other=streetBusStandingPoint(silverRightRunAt(1,route,silverRightBus.key));
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const extract=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return map.slice(i,j)};
const core=extract('function arrivedAtTransitPlatform(', 'const journeyHud=')+
 extract('function resolveMapAccess(', 'function openCivicRoute(')+
 (map.includes('function currentFinderBusStop(')?extract('function currentFinderBusStop(', 'const destinationShortcutIds='):'')+
 extract(' const select=entry=>{',' let shownMatches=');
const nearby=extract('for(const {entry,distance} of close){','if(!shortcuts.childElementCount)');
const setup=new Function('env',`
 const {services,stations,phase,route,bus,point,other,world,silverRightBus,silverRightNextArrival,
  available,checked,where,auto,badClock,walkable,column,row,destinationAccess,usableDestination,
  planVerifiedPublicTrip,walkingConnectionDistance,unboardedTripCaption}=env;
 let {x,y}=where;
 const document={hidden:false,querySelector:()=>checked?{}:null,createElement:()=>({textContent:''})};
 const world63OwnerPlay=true,car=null,cab=null,passage=null,bridgeRide=null,cycleRide=null,silverRide=null;
 const indoor=()=>false,inMetro=()=>false,inDetention=()=>false,blockIndoorFinderRoute=()=>false,nearestSeat=()=>0;
 const canPlanAtFeet=()=>true;
 const count={textContent:''},intro={textContent:''},
  $=id=>id==='tripIntro'?intro:{checked:id==='autoPublicTrip'&&auto};
 const transportStops=stations,silverService={services:()=>available?services:[]};
 const getSilverRightRoute=()=>available?route:null;
 const society={live:()=>true,sessionRejected:()=>false,boardingIssue:()=>badClock?'missing clock':null,trafficTime:()=>phase};
 const transitPlatformPoint=(station)=>station?.name===bus.atStop?point:station?.name===bus.nextStop?other:null;
 const starts=[],button=(title,click)=>({title,click,dataset:{},append(){}}),shortcuts={append(){}};
 const destinationDistanceLabel=()=>'',metresFor=d=>d/24;
 const selectFormalDestination=(name,p)=>{
  const plan=planVerifiedPublicTrip({from:{x,y},destination:{x:p[0],y:p[1]},services:available?services:[],
   floorPoint:id=>transitPlatformPoint(stations.get(id)),modes:new Set(checked?['公交']:[]),
   verifiedWalking:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable})});
  starts.push({name,p,caption:unboardedTripCaption(name,plan.kind,checked)});
 };
 ${core}
 return {intro,starts,choose:select,closeClick(entry){
  const close=[{entry,distance:0}];
  let action;
  const button=(title,click)=>action={title,click,dataset:{},append(){}};
  ${nearby}
  action.click()
 }};
`);
const params={services,stations,phase,route,bus,point,other,world,silverRightBus,silverRightNextArrival,
 available:true,checked:true,where:point,auto:true,badClock:false,walkable,column,row,destinationAccess,
 usableDestination,planVerifiedPublicTrip,walkingConnectionDistance,unboardedTripCaption};
const entry={key:'bus:大学路',busSide:'大学路',name:'大学路站牌',city:0,point:()=>[point.x,point.y]};
for(const action of ['choose','closeClick']){
 const view=setup(params);
 view[action](entry);
 assert.equal(view.starts.length,0,'the already-at-stop lookup must not start a zero-length walk: '+JSON.stringify(view.starts));
 assert.match(view.intro.textContent,/大学路站的实际候车点.*银杏 1 路.*「银杏路」.*等实车停稳开门/);
}
const standing=setup({...params,phase:atPhase});standing.choose(entry);
assert.equal(standing.starts.length,0);assert.match(standing.intro.textContent,/仍须等实车停稳开门/);
for(const cfg of [{where:{x:point.x+100,y:point.y}},{badClock:true},{checked:false},{available:false},{auto:false}]){
 const view=setup({...params,...cfg});
 view.choose(entry);assert.equal(view.starts.length,1);assert.equal(view.intro.textContent,'');
}
const elsewhere=setup(params);elsewhere.choose({...entry,key:'bus:银杏路',busSide:'银杏路'});
assert.equal(elsewhere.starts.length,1);
console.log(JSON.stringify({stop:bus.atStop,vehicle:bus.vehicleId,movingWhileLookup:true,onlyVerifiedDirections:true,
 noNewBoarding:true,searchAndNearbyPass:true,realWebsite:false}));
