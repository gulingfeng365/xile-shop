import {streetBusStandingPoint} from './city2d-traffic.js';
import {compiledPhysicalBusAt,physicalBusWork} from './city2d-physical-bus.js';
import {certifiedCityBusSpecs} from './city2d-city-bus-certified.js';

const hubDwell=9000;
const sharedVehicle='city-interline:qinghe-north:01';
export const qingheSpecs=Object.freeze(certifiedCityBusSpecs.filter(s=>/^清河北苑 [1-8] 路$/.test(s.name)));
const near=(s,x,y,margin)=>x>=s.bounds.west-margin&&x<=s.bounds.east+margin&&y>=s.bounds.north-margin&&y<=s.bounds.south+margin;
const samePose=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<.001&&
 Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<.001;
const validTime=t=>Number.isFinite(t)&&t>=0;

function schedule(routes){
 if(!routes.length)return null;
 const hub=routes[0].legs[0].poses[0];
 if(routes.some(r=>!samePose(r.legs[0].poses[0],hub)||!samePose(r.legs[1].poses.at(-1),hub)))return null;
 let period=0;
 const runs=routes.map(route=>{const entry={route,offset:period};period+=route.cycleMs;return entry});
 return {period,runs,key:new Map(runs.map(r=>[r.route.key,r]))}
}

// One actual bus serves the surveyed curbs one line at a time. No independent
// hashes that send multiple buses into an identical physical stop, and no
// render-dependent spawn phase. Both endpoint directions remain selectable.
export function interlinedCityBus({specs=qingheSpecs,work=physicalBusWork,now=()=>performance.now(),vehicleId=sharedVehicle}={}){
 let scope=null,revision=null,next=0,pending=null,routes=[],ready=null,rejected=false;
 function ensure(world){
  const stamp=world?.busGroundRevision?.()??0;
  if(world!==scope||stamp!==revision){
   scope=world;revision=stamp;next=0;pending=null;routes=[];ready=null;rejected=false
  }
 }
 const cycle=(table,t)=>{
  const n=Math.floor(t/table.period);
  return {n,base:n*table.period,phase:t-n*table.period};
 };
 function live(world,t,key){
  ensure(world);
  if(!ready||!validTime(t))return null;
  const {n,base,phase}=cycle(ready,t);
  const entry=ready.runs.find(r=>phase>=r.offset&&phase<r.offset+r.route.cycleMs);
  if(!entry||key&&key!==entry.route.key)return null;
  const segment=phase-entry.offset;
  const bus=compiledPhysicalBusAt(segment,entry.route);
  if(!bus)return null;
  const first=segment<hubDwell+entry.route.legs[0].travel;
  const arrivalPhase=base+entry.offset+(first?hubDwell+entry.route.legs[0].travel:entry.route.cycleMs);
  return {...bus,vehicleId,cycle:n,arrivalPhase,groundRevision:revision}
 }
 return {
  pump(world,{x,y,radius=1200,budgetMs=3,maxSteps=256}={}){
   ensure(world);
   if(!world||ready||rejected||!specs.some(s=>near(s,x,y,radius)))return 0;
   const deadline=now()+budgetMs;
   let steps=0;
   while(steps<maxSteps&&(steps===0||now()<deadline)){
    if(!pending)pending=work(world,specs[next]);
    const q=pending.next();steps++;
    if(q.done){
     if(!q.value){rejected=true;pending=null;break}
     routes.push(q.value);pending=null;next++;
     if(next===specs.length){ready=schedule(routes);if(!ready)rejected=true;break}
    }
   }
   return steps
  },
  state(world,x,y){
   ensure(world);
   if(!specs.some(s=>near(s,x,y,1200)))return 'out-of-area';
   return ready?'operating':rejected?'unavailable':'validating'
  },
  services(world){
   ensure(world);
   if(!ready)return [];
   return ready.runs.flatMap(({route})=>{
    const names=route.stations.map(p=>p.name),line={
     path:names,name:route.name,label:route.name,mode:'公交',route:route.key,color:route.color
    };
    return names.map((from,i)=>({from,to:names[1-i],line}))
   })
  },
  // Published simulation estimates select a preview, never a boarding receipt.
  preferSameStop(world,plan,{origin,destination,foot,walk,observation,current}={}){
   ensure(world);
   const table=ready,ground=revision,primary=plan?.legs?.[0];
   if(!table||plan?.kind!=='bus'||plan.legs?.length!==1||plan.accessProof||plan.longEgress||
      primary?.from!=='清河北苑'||primary.line?.mode!=='公交'||!table.key.has(primary.line.route)||
      !validTime(observation?.phase)||observation.world!==world||observation.ground!==ground||
      typeof current!=='function'||!current()||typeof foot!=='function'||typeof walk!=='function')return plan;
   const {phase}=observation;
   const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
   const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),boarding=foot(primary.from);
   if(![origin,destination,boarding].every(finite)||gap(origin,boarding)>=.15)return plan;
   function claim(leg){
    const entry=table.key.get(leg.line.route);
    if(entry?.route.stations[0]?.name!==primary.from||entry?.route.stations[1]?.name!==leg.to)return null;
    const curb=foot(leg.to);
    if(!finite(curb)||gap(curb,destination)>1700)return null;
    const {base}=cycle(table,phase),open=base+entry.offset;
    const due=phase<open+hubDwell?Math.max(phase,open):open+table.period;
    const car=live(world,due,leg.line.route),standing=car&&streetBusStandingPoint(car);
    if(table!==ready||revision!==ground||!car?.stopped||car.atStop!==leg.from||car.nextStop!==leg.to||
       !finite(standing)||gap(boarding,standing)>12||car.vehicleId!==vehicleId||
       car.groundRevision!==ground||!validTime(car.arrivalPhase)||car.arrivalPhase<=due)return null;
    const entrance=walk(boarding,standing);
    if(!Number.isFinite(entrance)||entrance<gap(boarding,standing)-1e-6||entrance>12)return null;
    const exit=walk(curb,destination);
    return Number.isFinite(exit)&&exit>=gap(curb,destination)-1e-6&&exit<=1700
     ?{leg,exit,arrival:car.arrivalPhase}:null
   }
   const main=claim(primary);
   if(!main)return plan;
   let best=main;
   for(const {route} of table.runs){
    if(route.key===primary.line.route)continue;
    const names=route.stations.map(q=>q.name);
    if(names[0]!==primary.from)continue;
    const next=claim({from:names[0],to:names[1],line:{
     path:names,name:route.name,label:route.name,mode:'公交',route:route.key,color:route.color
    }});
    if(next&&next.exit<=main.exit&&next.arrival<best.arrival)best=next;
   }
   if(best===main||!current()||table!==ready||(world?.busGroundRevision?.()??0)!==ground)return plan;
   return {...plan,...best.leg,legs:[best.leg]}
  },
  at:live,
  nextArrival(world,t,key,stop){
   ensure(world);
   const entry=ready?.key.get(key);
   if(!entry||!validTime(t))return null;
   const i=entry.route.stations.findIndex(p=>p.name===stop);
   if(i<0)return null;
   const {base}=cycle(ready,t);
   const arrival=base+entry.offset+(i?hubDwell+entry.route.legs[0].travel:0);
   return arrival+hubDwell>t?Math.max(t,arrival):arrival+ready.period
  },
  arrived(world,t,ride){
   ensure(world);
   if(!ready||!ready.key.has(ride?.key)||ride?.serviceRevision!==revision||
      !validTime(ride?.arrivalPhase)||!validTime(t)||t<ride.arrivalPhase)return null;
   const stop=ready.key.get(ride.key).route.stations.find(p=>p.name===ride.to);
   return stop?{x:stop.footX,y:stop.footY}:null
  },
  nearby(world,t,x,y,radius=1300){
   ensure(world);
   if(!specs.some(s=>near(s,x,y,radius)))return [];
   const bus=live(world,t);
   return bus&&Math.abs(bus.x-x)<=radius&&Math.abs(bus.y-y)<=radius?[bus]:[]
  }
 }
}
