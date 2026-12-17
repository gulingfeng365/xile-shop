import {interlinedCityBus} from './city2d-interlined-bus.js';
import {physicalBusWork} from './city2d-physical-bus.js';

const near=(spec,x,y,pad)=>x>=spec.bounds.west-pad&&x<=spec.bounds.east+pad&&
 y>=spec.bounds.north-pad&&y<=spec.bounds.south+pad;
const distance=(spec,x,y)=>Math.hypot(x-(spec.bounds.west+spec.bounds.east)/2,y-(spec.bounds.north+spec.bounds.south)/2);

// A station descriptor is a name for an existing physical curb, not a line
// or boarding entitlement. Never overwrite another registered stop.
export function registerRegionalStops(stops,specs){
 const inserted=[];
 for(const s of specs)for(const stop of s.stops){
  if(!stops.has(stop.name)){stops.set(stop.name,{...stop});inserted.push(stop.name)}
 }
 return inserted
}

// Prefer the first reviewed circuit per municipality. A second survey
// does not create a second bus or a second independent timetable.
export function regionalFirstRelease(specs,stops=new Map()){
 const usedCities=new Set(),usedKeys=new Set(),known=new Map(),primary=[],pending=[];
 for(const spec of specs){
  const city=spec.stops?.[0]?.city;
  if(!Number.isSafeInteger(city)||spec.stops.length!==2||spec.stops.some(p=>p.city!==city)||
    spec.stops[0].name===spec.stops[1].name||spec.stops.some(p=>typeof p.name!=='string'||
      !Number.isSafeInteger(p.i)||!Number.isSafeInteger(p.j)))continue;
  const conflicts=spec.stops.some(p=>{
   const prior=known.get(p.name)??stops.get(p.name);
   return prior&&(prior.i!==p.i||prior.j!==p.j);
  });
  if(conflicts||usedKeys.has(spec.key)||usedCities.has(city)){pending.push(spec);continue}
  primary.push(spec);usedCities.add(city);usedKeys.add(spec.key);
  for(const p of spec.stops)known.set(p.name,p);
 }
 return {primary,pending}
}

// Two adapters may share a municipality, but not their geometry, viewed
// vicinity, names, or local cache. Keep a gap beyond the 1,900u cache
// retention and the 500u visible approach. Both keep the shared clock.
export function regionalSeparatedRelease(initial,stops=new Map()){
 const primary=initial.primary.slice(),pending=[];
 const keys=new Set(primary.map(s=>s.key)),known=new Map(stops);
 for(const spec of primary)for(const stop of spec.stops)known.set(stop.name,stop);
 const finite=b=>b&&[b.west,b.east,b.north,b.south].every(Number.isFinite)&&b.east>b.west&&b.south>b.north;
 const separated=(a,b)=>finite(a)&&finite(b)&&Math.max(0,b.west-a.east,a.west-b.east,b.north-a.south,a.north-b.south)>=2400;
 for(const spec of initial.pending){
  const city=spec.stops?.[0]?.city;
  if(keys.has(spec.key)||!Number.isSafeInteger(city)||spec.stops.length!==2||spec.stops[0].name===spec.stops[1].name||
    spec.stops.some(p=>{const prior=known.get(p.name);return p.city!==city||typeof p.name!=='string'||
      !Number.isSafeInteger(p.i)||!Number.isSafeInteger(p.j)||prior&&(prior.i!==p.i||prior.j!==p.j)})||
    !primary.every(q=>separated(q.bounds,spec.bounds))){pending.push(spec);continue}
  primary.push(spec);keys.add(spec.key);
  for(const stop of spec.stops)known.set(stop.name,stop)
 }
 return {primary,pending}
}

function* regionalWork(world,spec){
 const route=yield* physicalBusWork(world,spec);
 return route?.stations?.every(p=>Math.hypot(p.footX-p.doorX,p.footY-p.doorY)<44)?route:null;
}

// One visible circuit and three off-camera planning candidates per map viewer.
// Its selected vehicle is still driven by the shared canonical time phase;
// selection and local geometry validation never advance the timetable.
export function regionalCityBuses({specs,make=interlinedCityBus}){
 let candidate=null,service=null,scene=null,revision,shortlist=[];
 const cache=new Map();
 const scope=world=>{
  const stamp=world?.busGroundRevision?.()??0;
  if(scene!==world||stamp!==revision){
   scene=world;revision=stamp;candidate=null;service=null;shortlist=[];cache.clear()
  }
 };
 const adapter=spec=>{
  if(!cache.has(spec.key)){
   const keep=new Set([candidate?.key,...shortlist.map(s=>s.key)]);
   while(cache.size>=4){
    const oldest=[...cache.keys()].find(key=>!keep.has(key));
    if(!oldest)break;
    cache.delete(oldest)
   }
   cache.set(spec.key,make({specs:[spec],vehicleId:spec.key+':vehicle',work:regionalWork}))
  }
  return cache.get(spec.key)
 };
 const center=s=>({x:(s.bounds.west+s.bounds.east)/2,y:(s.bounds.north+s.bounds.south)/2});
 const boxDistance=(s,p)=>Math.hypot(Math.max(0,s.bounds.west-p.x,p.x-s.bounds.east),
                                      Math.max(0,s.bounds.north-p.y,p.y-s.bounds.south));
 function select(world,x,y){
  scope(world);
  if(scene===world&&candidate&&near(candidate,x,y,1900))return;
  const chosen=world&&Number.isFinite(x)&&Number.isFinite(y)?specs.filter(s=>near(s,x,y,1200))
   .sort((a,b)=>distance(a,x,y)-distance(b,x,y)||(a.key<b.key?-1:a.key>b.key?1:0))[0]:null;
  if(scene===world&&chosen===candidate)return;
  scene=world;candidate=chosen;service=chosen?adapter(chosen):null;
 }
 const valid=world=>{scope(world);return service};
 return {
  pump(world,p){select(world,p.x,p.y);return service?.pump(world,p)??0},
  state(world,x,y){select(world,x,y);return service?.state(world,x,y)??'out-of-area'},
  planningServices(world,{from,to,accessUnits}={}){
   scope(world);
   if(!world||![from?.x,from?.y,to?.x,to?.y,accessUnits].every(Number.isFinite)||accessUnits<=0){
    shortlist=[];return []
   }
   shortlist=specs.filter(s=>boxDistance(s,from)<=Math.min(accessUnits,12000))
    .sort((a,b)=>boxDistance(a,from)+boxDistance(a,to)-boxDistance(b,from)-boxDistance(b,to)||
      distance(a,from.x,from.y)-distance(b,from.x,from.y)||a.key.localeCompare(b.key)).slice(0,3);
   return shortlist.flatMap(s=>cache.get(s.key)?.services(world)??[])
  },
  planningPending(world){
   scope(world);
   return shortlist.some(s=>{const {x,y}=center(s);return !cache.has(s.key)||cache.get(s.key).state(world,x,y)==='validating'})
  },
  pumpPlanning(world){
   scope(world);
   for(const s of shortlist){
    const at=center(s),a=adapter(s);
    if(a.state(world,at.x,at.y)!=='validating')continue;
    a.pump(world,{...at,budgetMs:3,maxSteps:128});
    return a.state(world,at.x,at.y)!=='validating'
   }
   return false
  },
  services(world){return valid(world)?service.services(world):[]},
  nearby(world,t,x,y){return valid(world)?service.nearby(world,t,x,y):[]},
  at(world,t,key){return valid(world)&&candidate.key===key?service.at(world,t,key):null},
  arrived(world,t,ride){return valid(world)&&candidate.key===ride?.key?service.arrived(world,t,ride):null},
  nextArrival(world,t,key,stop){return valid(world)&&candidate.key===key?service.nextArrival(world,t,key,stop):null},
 };
}
