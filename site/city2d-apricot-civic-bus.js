import {civicFeeder} from './city2d-apricot-civic-geometry.js';
import {compiledPhysicalBusAt,physicalBusWork} from './city2d-physical-bus.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
import {streetBusStandingPoint} from './city2d-traffic.js';
export {civicFeeder};
const stopMs=9000;

// Integer repetitions of the existing short schedule, no drift when rounds
// repeat. Extra time is spent parked at the non-shared city hall stop.
export function clockedCivicFeeder(short,long,policy){
 if(!short||!long||short.key===long.key||long.key!==civicFeeder.key||!policy)return null;
 if(Math.abs(short.cycleMs-policy.shortMs)>.01||Math.abs(long.cycleMs-policy.baseCivicMs)>.01||
  !Number.isFinite(policy.offset)||policy.offset<0||!Number.isSafeInteger(policy.multiple)||policy.multiple<1)return null;
 const period=short.cycleMs*policy.multiple,hold=period-long.cycleMs;
 if(hold<0||policy.offset>=period)return null;
 return {period,hold,offset:policy.offset,route:long};
}
export function civicFeederAt(phase,compiled){
 if(!compiled||!Number.isFinite(phase)||phase<0)return null;
 const {period,hold,offset,route}=compiled;
 const shifted=phase+offset,cycle=Math.floor(shifted/period),q=shifted-cycle*period;
 const pose=compiledPhysicalBusAt(Math.max(0,q-hold),route);
 if(!pose)return null;
 pose.cycle=cycle;
 if(q<hold){
  // Unload on arrival, then close for the layover. Neither is a departure.
  pose.stopped=q<stopMs;pose.atStop=null;pose.doorX=undefined;pose.doorY=undefined;
 }
 const opens=cycle*period-offset+hold;
 pose.arrivalPhase=pose.nextStop===route.stations[1].name?
  opens+stopMs+route.legs[0].travel: (cycle+1)*period-offset;
 return pose;
}

// Read the exact right-hand stopping geometry from the certified vehicle
// pattern. It is a waiting/landing point, not entitlement to a seat.
export function civicFeederStandingPoint(compiled,name){
 if(compiled?.route?.key!==civicFeeder.key)return null;
 const index=compiled.route.stations.findIndex(s=>s.name===name);
 if(index!==0&&index!==1)return null;
 const t=compiled.hold-compiled.offset+1+(index?stopMs+compiled.route.legs[0].travel:0);
 const pose=civicFeederAt(t<0?t+compiled.period:t,compiled);
 return pose?.atStop===name?streetBusStandingPoint(pose):null;
}

// Shared A-door-to-right-bus-door approach on the real civic block. The
// cement forecourt bends around two lamp/lot corners, then uses the north
// crosswalk. No boarding authority, path proposal from other starts, or
// navigation fallback across an unmarked lane is granted here.
export function civicMetro2FootTransfer(world,compiled,at,goal){
 const stop=civicFeeder.stops[0],standing=civicFeederStandingPoint(compiled,stop.name);
 if(!standing||![at?.x,at?.y,goal?.x,goal?.y].every(Number.isFinite)||
    Math.hypot(standing.x-goal.x,standing.y-goal.y)>.01)return null;
 const tile=world?.at(at.x,at.y),gate=tile?.stops?.['metro-'+tile.key];
 if(tile?.subway?.name!==stop.name||tile?.subway?.i!==stop.i||tile?.subway?.j!==stop.j||
    gate?.[0]!==tile.x+640||gate?.[1]!==tile.y+366||Math.hypot(at.x-gate[0],at.y-gate[1])>=.15)return null;
 const points=[[640,366],[640,364],[498,364],[498,346],[486,346],[486,352],[354,352],
  [354,346],[342,346],[342,364],[300,364]].map(([u,v])=>[tile.x+u,tile.y+v]);
 points.push([standing.x,standing.y]);
 const place=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
 let distance=0,zebra=false;
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[u,v]=points[i],length=Math.hypot(u-a,v-b),n=Math.max(1,Math.ceil(length/2));
  for(let k=0;k<=n;k++){
   const x=a+(u-a)*k/n,y=b+(v-b)*k/n,surface=place(x,y);
   if(blocker('street',x,y,world,true)||surface==='road'&&
      ![[-6,0],[6,0],[0,6],[0,-6]].some(([dx,dy])=>place(x+dx,y+dy)==='zebra'))return null;
   if(surface==='zebra')zebra=true
  }
  distance+=length
 }
 return zebra?{points,distance}:null;
}

// Lease only a few ms of the renderer schedule per pump. Until its exact
// current map passes geometry, no vehicle or line is declared available.
export function civicFeederRegistry(policy){
 let worldRef,work,compiled,finish=false;
 return {
  reset(){worldRef=null;work=null;compiled=null;finish=false},
  pump(world,short,ms=4){
   if(worldRef!==world){this.reset();worldRef=world}
   if(finish||!world||!short||!policy)return;
   work??=physicalBusWork(world,civicFeeder);
   const until=performance.now()+ms;
   do{
    const part=work.next();
    if(part.done){finish=true;compiled=clockedCivicFeeder(short,part.value,policy);work=null;return}
   }while(performance.now()<until);
  },
  settled(world){return worldRef===world&&finish},
  compiled(world){return worldRef===world?compiled:null},
  at(world,t){return civicFeederAt(t,this.compiled(world))}
 }
}
