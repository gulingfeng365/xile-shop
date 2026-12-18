// Server-unwired isolation probe. A single synthetic household borrows the
// existing civic-51 job schedule, never civic-51's identity, home or wallet.
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {address} from '../site/city2d-jobs.js';
import {identity,routinePhase} from '../site/city2d-routine.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {parseFleetPlate,permitted} from '../site/city2d-fleet.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {compileApricotBus,compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {clockedCivicFeeder} from '../site/city2d-apricot-civic-bus.js';
import {xuelinBus,xuelinCivicBusRegistry} from '../site/city2d-xuelin-bus.js';
import {roadVehicleFootprint,streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {longWalkingConnection} from '../site/city2d-traffic-clock.js';
const homeId='road-966626542',workerTemplate=identity('civic-51');
const speed=32; // The existing national verified-NPC commute pace.
const homePos=[7901218,8353240];
const point=(x,y)=>({x,y});
const same=(a,b)=>a.x===b.x&&a.y===b.y&&a.heading===b.heading;

function eligiblePickup(world,person,snapshot,parked){
 if(!person?.actor||!person.scope||!person.cid||!snapshot?.me||!parked||
    parked.actor!==person.actor||parked.scope!==person.scope||snapshot.me.cid!==person.cid)return null;
 const title=activeDepotTitle(snapshot,n=>permitted(n,snapshot.me,snapshot.firms?.[snapshot.me.firm]));
 const unit=snapshot.me.caravan?.vehicleInstanceId;
 if(!title?.plate||parseFleetPlate(title.plate)?.city!==title.city||typeof unit!=='string'||!unit||
    parked.title_key!==JSON.stringify([title.key,unit,person.cid])||parked.occupied!==1)return null;
 const bay=chooseRegisteredDepotBay(world,title);
 return bay.ok&&parked.bay_key===bay.pickup.key&&same(parked,bay.pickup)?{bay:bay.pickup.key}:null;
}

export function isolatedHouseholdCommute(){
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const lot=world.at(...homePos);
 const job=address(0,10),workTile=world.at(job.i*width,originY(job.j));
 const home=lot.lots.find(l=>l.plotId===homeId&&l.use==='residential')&&lot.stops[homeId];
 const work=workTile.stops[job.id];
 const short=compileApricotBus(world),civic=clockedCivicFeeder(short,compilePhysicalBus(world,civicFeeder),civicFeederPhasePolicy);
 const local=xuelinCivicBusRegistry(),stops=xuelinBus.stops.map(s=>s.name);
 for(let i=0;civic&&i<1200&&local.finderState(world,civic,stops[0])==='validating';i++)
  local.pump(world,civic,{finderStop:stops[0],ms:5,maxSteps:256});
 const route=local.services(world).find(l=>l.from===stops[0]&&l.to===stops[1]); 
 const platform=name=>{
  const p=local.nextArrival(world,0,xuelinBus.key,name);
  const at=local.at(world,p,xuelinBus.key);
  return at?.atStop===name&&Number.isFinite(at.footX)&&Number.isFinite(at.footY)?point(at.footX,at.footY):null;
 };
 const stopAt=route&&local.nextArrival(world,0,route.line.route,route.from);
 const firstBus=route&&local.at(world,stopAt,route.line.route);
 const on=firstBus&&streetBusStandingPoint(firstBus),off=route&&platform(route.to);
 const geometry=world.busGroundRevision?.();
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const roadway=(x,y)=>{
  const type=pedestrianRoadPlace(world.at(x,y),x,y);return type==='road'?1:type==='zebra'?.18:0
 };
 const walk=(from,to)=>longWalkingConnection(from,to,{width:world.w,walkable,roadway});
 const first=home&&on&&walk(point(...home),on),last=work&&off&&walk(off,point(...work));
 // Choice only, not a travel authorization or an attendance record.
 return ({worldMs,roadPhase,rate,person,snapshot,parked,wantsCar=false})=>{
  if(![worldMs,roadPhase,rate].every(Number.isFinite)||worldMs<0||roadPhase<0||rate<=0||
     !workerTemplate||routinePhase(workerTemplate,worldMs).index!==0)return {state:'not-commuting'};
  const shiftAt=worldMs+routinePhase(workerTemplate,worldMs).remainingMs;
  if(wantsCar){
   const pickup=snapshot?.now===worldMs&&eligiblePickup(world,person,snapshot,parked);
   if(pickup)return {state:'car-available',pickup,shiftAt};
  }
  if(!first||!last||!route||world.busGroundRevision?.()!==geometry)return {state:'unproven-connection',shiftAt};
  const waitAt=roadPhase+Math.ceil(first.distance*1000/speed/rate);
  const boards=local.nextArrival(world,waitAt,route.line.route,route.from);
  const bus=local.at(world,boards,route.line.route);
  if(!bus||bus.atStop!==route.from||bus.nextStop!==route.to||
     !visibleStreetBusBoarding(bus,bus,on.x,on.y,{walkable,bodies:[{...roadVehicleFootprint(bus),kind:'bus',route:bus.route}]}))
   return {state:'unproven-boarding',shiftAt};
  const ride=local.at(world,(boards+bus.arrivalPhase)/2,route.line.route);
  const drop=local.arrived(world,bus.arrivalPhase,{key:route.line.route,to:route.to,
   serviceRevision:bus.groundRevision,arrivalPhase:bus.arrivalPhase});
  if(!ride||ride.stopped||ride.vehicleId!==bus.vehicleId||ride.cycle!==bus.cycle||
     !drop||drop.x!==off.x||drop.y!==off.y)return {state:'unproven-arrival',shiftAt};
  const arrival=worldMs+Math.ceil((bus.arrivalPhase-roadPhase)*rate+last.distance*1000/speed);
  if(arrival>shiftAt)return {state:'too-late-for-shift',shiftAt};
  return {state:'bus-and-walk',home:homeId,work:job.id,route:route.line.route,from:route.from,to:route.to,
   walkToUnits:first.distance,walkAfterUnits:last.distance,waitAt,boards,alights:bus.arrivalPhase,
   shiftAt,arrival};
 };
}
