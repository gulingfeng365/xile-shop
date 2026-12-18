import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {silverRightBus,compilePhysicalBus,silverRightRunAt,silverRightNextArrival} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint,inspectableRoadVehicle,roadVehicleContact} from '../site/city2d-traffic.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus),atPhase=9001+route.legs[0].travel;
const bus=silverRightRunAt(atPhase,route,silverRightBus.key);
assert.equal(bus.atStop,'大学路');assert.equal(bus.nextStop,'银杏路');
const point=streetBusStandingPoint(bus);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
assert.ok(visibleStreetBusBoarding(bus,bus,point.x,point.y,{walkable}));

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const candidate=map.includes('function streetSilverWalkProof(');
const extract=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return map.slice(i,j)};
const inspection=(candidate?extract('function streetSilverWalkProof(','function localRoadBody('):extract('function openStreetInspection(','function localRoadBody('));
const actionEntry=extract('function streetInspection(){','function streetInspectionAction(');
const projection=extract('  const addRoadBody=(v,ambient=false)=>{','  const room=roomKey()');
const adapter=candidate?extract('function guideToTransitStop(','const openTransit=transport('):'';
const line={name:'银杏 1 路',label:'银杏路公交',route:silverRightBus.key,mode:'公交'};
const other=streetBusStandingPoint(silverRightRunAt(1,route,silverRightBus.key));
const stations=new Map([[bus.atStop,{name:bus.atStop,i:column(point.x),j:row(point.y)}],
 [bus.nextStop,{name:bus.nextStop,i:column(other.x),j:row(other.y)}]]);
const services=[{from:bus.atStop,to:bus.nextStop,line},{from:bus.nextStop,to:bus.atStop,line}];
const foot=Array.from({length:24},(_,i)=>i/24*2*Math.PI).map(angle=>({x:point.x+Math.cos(angle)*48,y:point.y+Math.sin(angle)*48}))
 .find(f=>walkable(f.x,f.y)&&
   !Object.values(world.at(f.x,f.y).stops).some(([x,y])=>Math.hypot(x-f.x,y-f.y)<29)&&
   inspectableRoadVehicle([{...roadVehicleFootprint(bus),level:'surface'}],f.x,f.y)&&
   Number.isFinite(walkingConnectionDistance(f,point,{width:world.w,walkable})));
assert(foot,'real adjacent approaches must have a legal path and a visible body');
const view=new Function('env',`
 const {world,bus,point,other,foot,stations,services,line,walkable,inspectableRoadVehicle,roadVehicleFootprint,roadVehicleContact,
  atPhase,silverRightRunAt,route,roadPaused=false,atPlatform=false,wrongVehicle=false,walkableStop=true}=env;
 const {x,y}=atPlatform?point:foot;
 const world63OwnerPlay=true,document={hidden:false},colors=[],paintNames=[];
 const catalog={},roadModels={},roadBodies=[],visibleRoadScenes=[],renderedBuses=new Map();
 let scope='same-member-role',certified=true,updated=0,walks=[],ordinary=[],waits=0,tells=[],plans=[];
 const fakeBoard=()=>{throw Error('must never authorize payment or boarding')};
 const sameBus=silverRightRunAt(atPhase,route,bus.route);
 assertInstance(sameBus.vehicleId);
 function assertInstance(o){if(!o)throw Error('real sampled vehicle needs exact ID')}
 renderedBuses.set(bus.route,sameBus);
 const $nodes=new Map();
 const $=id=>{if(!$nodes.has(id))$nodes.set(id,{replaceChildren(...children){this.children=children},removeAttribute(){}});return $nodes.get(id)};
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const stop=()=>{},clearInput=()=>{},paused=()=>modal.open,indoor=()=>false,tell=s=>tells.push(s),canPlanAtFeet=()=>true;
 const localRoadBody=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
 const silverService={services:()=>certified?services:[],serves:q=>certified&&services.includes(q),wait:q=>{waits++;return true}};
 const transportStops=stations,silverLine=line,silverTraffic=(key,t)=>certified?silverRightRunAt(t,route,key):null;
 const transitPlatformPoint=(station,mode)=>walkableStop&&mode==='公交'?(station?.name===bus.atStop?point:other):null;
 const arrivedAtTransitPlatform=station=>atPlatform&&station?.name===bus.atStop;
 const transitGuide={start:(s,m,p,opts)=>{if(opts?.onArrival)fakeBoard();walks.push({s,m,p});return true}};
 const car=null,cab=null,passage=null,bridgeRide=null,trainRide=null,path=[],blocker=()=>false;
 const guideWalkingDestination=(...a)=>ordinary.push(a);
 const openTransportDesk=()=>plans.push('finder');
 const button=(label,run)=>({label,run});
 const society={roadClockPaused:()=>roadPaused,visualReturnScope:()=>scope,
  live:()=>true,sessionRejected:()=>false,boardingIssue:()=>null,trafficTime:()=>atPhase};
 let busWait=null,autoTrip=null;
 ${projection}
 addRoadBody({...sameBus,vehicleId:wrongVehicle?'other-visible-route-instance':sameBus.vehicleId},true);
 ${actionEntry}
 const hit=streetInspection();
 if(!hit)throw Error('actual projected body not inspectable through streetInspection');
 ${adapter}
 ${inspection}
 openStreetInspection(hit);
 return {get label(){return $('rides').children[0]?.label},click:()=>$('rides').children[0].run(),
  rollover:()=>{scope='changed-role'},stopService:()=>{certified=false},clearVisible:()=>renderedBuses.clear(),
  walks,ordinary,plans,tells,get waits(){return waits}};
`);
const params={world,bus,point,other,foot,stations,services,line,walkable,inspectableRoadVehicle,roadVehicleFootprint,roadVehicleContact,atPhase,silverRightRunAt,route};
const yes=view(params);
if(!candidate){
 assert.equal(yes.label,'导航到可乘站牌');
 yes.click();assert.equal(yes.ordinary.length,1);assert.equal(yes.walks.length,0);
 console.log('R134 visible-bus entry reproduces only ordinary walking, not the station-approach gate.');
}else{
 assert.equal(yes.label,'步行导航到出发站');yes.click();
 assert.equal(yes.walks.length,1);assert.equal(yes.walks[0].s.name,'大学路');assert.equal(yes.walks[0].m,'公交');
 assert.deepEqual(yes.walks[0].p,point);assert.equal(yes.waits,0);assert.equal(yes.ordinary.length,0);
 for(const change of ['rollover','stopService','clearVisible']){
  const q=view(params);q[change]();q.click();
  assert.equal(q.walks.length,0);assert.equal(q.waits,0);assert.equal(q.ordinary.length,0);assert.match(q.tells[0],/未能继续核对/);
 }
 for(const flag of ['wrongVehicle','roadPaused','walkableStop']){
  const opt=flag==='walkableStop'?false:true,q=view({...params,[flag]:opt});
  assert.notEqual(q.label,'步行导航到出发站');q.click();assert.equal(q.walks.length,0);assert.equal(q.waits,0);
 }
 const here=view({...params,atPlatform:true});assert.equal(here.label,'在本站候车');here.click();assert.equal(here.waits,1);assert.equal(here.walks.length,0);
 console.log(JSON.stringify({stop:yes.walks[0].s.name,mode:yes.walks[0].m,vehicleId:bus.vehicleId,feet:foot,berth:point,waiting:false,charges:0,ui:'actual source event in Node with simulated session; not browser'}));
}
