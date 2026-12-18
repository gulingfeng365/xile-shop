// Run: CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-registered-road-approach.mjs
// Official map closures, real map terrain/doors/title contract, and a local test role.
// Position progresses along the validated route; no browser, finance or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {parkingBays} from '../site/city2d-streets.js';
import {clearDriveHull,driveSurface,pickupDoorPoint,vehicleDoor} from '../site/city2d-drive-ground.js';
import {journeyGuide,findFootPath} from '../site/city2d-journey-guide.js';
import {nearestSeat} from '../site/city2d-nation.js';
import {motorway,verifiedRoadMouth,roadLabel} from '../site/city2d-highway.js';
import {models} from '../site/city2d-vehicles.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {stationaryRoadOverlap,roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const pick=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return source.slice(i,j)};
const domain=pick('let registeredRoadApproach=null;', 'function leaveRoad(){')+
 pick('function guideParkedCar(', 'function setCar(')+
 pick('function readyOfficialVehicleDoor(){', "$('vehicle').onclick=");
const guard=pick('if(indoor()||(!revoked&&paused())||bridgeRide)return;', '}else if(on){')+'   }\n';
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const spot={x:7843741,y:8346766,heading:0};
const feet={x:7843811,y:8346806};
const bay=world.at(spot.x,spot.y);
assert.equal(bay.key,241469105);
assert.ok(parkingBays(bay).some(b=>bay.x+b.x===spot.x&&bay.y+b.y===spot.y&&b.dir===1));
const boot=new Function('env',`
 const {assert,world,feet,spot,pickupDoorPoint,vehicleDoor,clearDriveHull,driveSurface,journeyGuide,findFootPath,
  nearestSeat,motorway,verifiedRoadMouth,roadLabel,models,activeDepotTitle,stationaryRoadOverlap,
  roadVehicleFootprint,pedestrianVehicleBlocked,blocker}=env;
 let {x,y}=feet,heading=0,bodyYaw=0,car=false,roadTrip=null,waypoint=null,autoTrip=null,path=[];
 let calls=[],messages=[],inputs=[],checks=[],roof=false,blocks=[],scope='f'.repeat(64);
 const titleSource={now:100,me:{caravan:{city:nearestSeat(spot.x,spot.y),model:0,purchased:5,insuredUntil:500,plate:'杏·77777'}}};
 const cars=[['海蓝轿车',0,0,0,'sedan']],cityNames=['喜乐城','云埠市','松泽市'];
 const registeredTitle=model=>activeDepotTitle(titleSource,()=>true,model);
 let registeredParked={...registeredTitle(),scope,spot};
 const garage={selected:0},world63OwnerPlay=true,national=true,document={hidden:false};
 const cycleRide=null,cab=null,passage=null,bridgeRide=null,silverRide=null,coastRide=null,roadWalkers=[];
 const indoor=()=>roof,paused=()=>false,canPlanAtFeet=()=>!indoor()&&!car;
 const society={visualReturnScope:()=>scope,canDrive:()=>true},localRegisteredPlate=()=>registeredTitle()?.plate;
 const canvas={dataset:{}},worldViewport={classList:{add(){}}},stopParking=()=>{},leaveRoad=()=>{},closePerspective=()=>{};
 const controls={};const $=name=>controls[name]??=( {replaceChildren(){}} );
 const stop=()=>{path=[]},cancelAutoTrip=()=>{autoTrip=null;return true},tell=text=>messages.push(text),column=x=>Math.floor(x/840);
 const clearRoad=(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a);
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const pickupGuard=()=>({halfWidth:models.sedan[1],walkable,clear:clearRoad});
 const localRoadBody=q=>roadVehicleFootprint(q);
 const paintFor=()=>0,openDestinationFinder=()=>inputs.push('finder');
 const setWaypoint=p=>{waypoint=p};
 const transitGuide=journeyGuide({
  atPlatform:(s)=>Math.hypot(x-s.point.x,y-s.point.y)<.15&&walkable(x,y),
  canWalk:canPlanAtFeet,currentPosition:()=>[x,y],
  startWalk:p=>{
   const edge=(a,b,c,d)=>{
    const n=Math.ceil(Math.hypot(c-a,d-b)/2);
    const own={...localRoadBody({...spot,style:'sedan',angle:spot.heading}),depotKey:'known-original'};
    return !pedestrianVehicleBlocked([own],a,b,c,d)&&Array.from({length:n+1},(_,j)=>n===0||
     walkable(a+(c-a)*j/n,b+(d-b)*j/n)).every(Boolean)
   };
   const initial=findFootPath([x,y],[p.x,p.y],{width:world.w,cell:2,maxNodes:3000,passable:walkable,edgePassable:edge});
   assert.ok(initial.length>1&&edge(...initial.at(-1),p.x,p.y));
   path=[...initial,[p.x,p.y]];inputs.push('foot-navigation');return path
  },
  walkActive:q=>q===path&&q.length,stopWalk:stop,setMarker:setWaypoint,clearMarker:q=>{if(q===waypoint)setWaypoint(null)},
  publish:q=>{if(!finishRegisteredRoadWalk(q)&&q)checks.push(q.state)}
 });
 function setCar(on,direction=0,revoked=false){
  if(!on){car=false;return}
  const roadBodies=blocks;
  ${guard}
  car=true;bodyYaw=heading;calls.push([x,y,drivingRegistered])
 }
 let drivingRegistered=null;
 ${domain}
 return {
  start:(id,finish)=>beginRoad(id,finish),door:readyOfficialVehicleDoor,use:useOfficialMapVehicleAction,
  advance(){const step=path.shift();if(!step)return false;[x,y]=step;transitGuide.tick();return true},
  finishWalk(){for(let i=0;i<120&&path.length;i++)this.advance();assert.equal(path.length,0)},
  path:()=>path,at:()=>({x,y}),waypoint:()=>waypoint,calls,inputs,messages,checks,
  changeScope:()=>{scope='0'.repeat(64)},
  unmapCar:()=>{registeredParked=null}, replaceCar:()=>{titleSource.me.caravan.plate='杏·77778';registeredParked={...registeredTitle(),spot,scope}},
  blockCar:()=>{blocks=[{...localRoadBody({...spot,style:'sedan',angle:spot.heading}),depotKey:'other'}]},
  road:()=>roadTrip,parking:()=>registeredParked
 };
`);
const env={assert,world,feet,spot,pickupDoorPoint,vehicleDoor,clearDriveHull,driveSurface,journeyGuide,findFootPath,
 nearestSeat,motorway,verifiedRoadMouth,roadLabel,models,activeDepotTitle,stationaryRoadOverlap,
 roadVehicleFootprint,pedestrianVehicleBlocked,blocker};
const id=[0,1,2,3].find(i=>motorway(spot.x,spot.y,i,{surveyOnly:true}));
assert.ok(Number.isInteger(id),'real cross-city published road diagram');
const trip=boot(env);
trip.start(id,()=>null);
assert.deepEqual(trip.at(),feet,'selecting a place does not move the character or vehicle');
assert.deepEqual(trip.parking().spot,spot);
assert.equal(trip.door(),false);trip.use();assert.deepEqual(trip.calls,[]);
assert.ok(trip.path().length>1);
trip.finishWalk();
assert.ok(trip.checks.includes('walking'));assert.equal(trip.door(),true);assert.deepEqual(trip.calls,[]);
assert.equal(trip.at().x,spot.x);assert.ok(trip.at().y>spot.y);
trip.use();
assert.equal(trip.calls.length,1);
assert.deepEqual(trip.calls[0].slice(0,2),[spot.x,spot.y]);
assert.equal(trip.calls[0][2],trip.parking().key);
assert.equal(trip.road(),null,'the original surveyed highway mouth still is not reachable from this bay');
assert.ok(trip.messages.some(t=>t.includes('公路')&&/未|还/.test(t)));
const absent=boot(env);absent.unmapCar();absent.start(id,()=>null);
assert.deepEqual(absent.path(),[]);assert.deepEqual(absent.calls,[]);
const changed=boot(env);changed.start(id,()=>null);changed.replaceCar();changed.finishWalk();
assert.equal(changed.door(),false);changed.use();assert.deepEqual(changed.calls,[]);
const wrongScope=boot(env);wrongScope.start(id,()=>null);wrongScope.finishWalk();wrongScope.changeScope();
assert.equal(wrongScope.door(),false);wrongScope.use();assert.deepEqual(wrongScope.calls,[]);
const blocked=boot(env);blocked.start(id,()=>null);blocked.finishWalk();blocked.blockCar();
blocked.use();assert.deepEqual(blocked.calls,[]);
console.log(JSON.stringify({feet,spot,positionAfterExplicitEntry:trip.at(),originalVehicleOnly:true,originalHighwayMouthGuard:true,wrongTitleAndScopeAndAbsenceAndBlockRejected:true}));
