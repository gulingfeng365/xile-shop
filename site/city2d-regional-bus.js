import {destinationSearchTerm} from './city2d-destination-search.js';
import {interlinedCityBus} from './city2d-interlined-bus.js';
import {compiledPhysicalBusAt,physicalBusWork,surveyBusBerth} from './city2d-physical-bus.js';
import {blocker} from './city2d-geometry.js';
import {transitSize} from './city2d-vehicles.js';
import {roadVehicleFootprint,streetBusStandingPoint,visibleStreetBusBoarding} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r849-transport-qa-v1';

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
// Spatial buckets cover the whole envelope, not only its centre. A
// missing or exceptionally large rectangle falls back to a full scan.
function envelopeIndex(specs,padding){
 const bins=new Map(),wide=[];
 function keys({bounds:b}){
  if(!b||![b.west,b.east,b.north,b.south].every(Number.isSafeInteger)||b.east<=b.west||b.south<=b.north||
    b.east-b.west>250000||b.south-b.north>250000)return null;
  const result=[];
  for(let i=Math.floor((b.west-padding)/16000);i<=Math.floor((b.east+padding)/16000);i++)
   for(let j=Math.floor((b.north-padding)/16000);j<=Math.floor((b.south+padding)/16000);j++)result.push(i+','+j);
  return result;
 }
 function insert(s){
  const cells=keys(s);
  if(!cells){wide.push(s);return}
  for(const k of cells){
   if(!bins.has(k))bins.set(k,[]);
   bins.get(k).push(s);
  }
 }
 for(const s of specs)insert(s);
 return {insert,around(s){
  const cells=keys(s);
  return cells?[...new Set(wide.concat(...cells.map(k=>bins.get(k)??[])))]:specs;
 },at(x,y){return wide.concat(bins.get(Math.floor(x/16000)+','+Math.floor(y/16000))??[])}};
}
export function regionalSeparatedRelease(initial,stops=new Map()){
 const primary=initial.primary.slice(),pending=[];
 const index=envelopeIndex(primary,2400);
 const keys=new Set(primary.map(s=>s.key)),known=new Map(stops);
 for(const spec of primary)for(const stop of spec.stops)known.set(stop.name,stop);
 const finite=b=>b&&[b.west,b.east,b.north,b.south].every(Number.isFinite)&&b.east>b.west&&b.south>b.north;
 const separated=(a,b)=>finite(a)&&finite(b)&&Math.max(0,b.west-a.east,a.west-b.east,b.north-a.south,a.north-b.south)>=2400;
 for(const spec of initial.pending){
  const city=spec.stops?.[0]?.city;
  if(keys.has(spec.key)||!Number.isSafeInteger(city)||spec.stops.length!==2||spec.stops[0].name===spec.stops[1].name||
    spec.stops.some(p=>{const prior=known.get(p.name);return p.city!==city||typeof p.name!=='string'||
      !Number.isSafeInteger(p.i)||!Number.isSafeInteger(p.j)||prior&&(prior.i!==p.i||prior.j!==p.j)})||
    !index.around(spec).every(q=>separated(q.bounds,spec.bounds))){pending.push(spec);continue}
  index.insert(spec);primary.push(spec);keys.add(spec.key);
  for(const stop of spec.stops)known.set(stop.name,stop)
 }
 return {primary,pending}
}

function boardableRegionalPoint(world,bus){
 const p=streetBusStandingPoint(bus);
 if(!p||!bus.stopped||!bus.atStop)return null;
 const body={...roadVehicleFootprint(bus),kind:'bus',route:bus.route};
 return visibleStreetBusBoarding(bus,bus,p.x,p.y,{
  walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:[body]
 })?p:null;
}
// For a tighter release envelope use the entire body, not its center.
const envelopePad=Math.hypot(...transitSize['公交'].slice(0,2).map(n=>n/2))+8;
function* regionalWork(world,spec){
 const route=yield* physicalBusWork(world,spec);
 if(!route)return null;
 if(spec.surveyedEnvelope){
  // Center positions interpolate between poses. The bounding square also
  // contains every possible chassis rotation between these samples.
  const {west,east,north,south}=spec.bounds;
  let checked=0;
  for(const leg of route.legs)for(const p of leg.poses){
   if(p.x-envelopePad<west||p.x+envelopePad>east||p.y-envelopePad<north||p.y+envelopePad>south)return null;
   if(++checked%128===0)yield;
  }
 }
 // A turn/road certificate alone does not prove the last step to the door.
 for(const phase of [1,9001+route.legs[0].travel]){
  if(!boardableRegionalPoint(world,compiledPhysicalBusAt(phase,route)))return null;
 }
 return route;
}

// Nearby buses may be visible together on separate roads.
// Its selected vehicle is still driven by the shared canonical time phase;
// selection and local geometry validation never advance the timetable.
export function regionalCityBuses({specs,make=interlinedCityBus,cityName=()=>null}){
 let local=[],scene=null,revision,shortlist=[],finder=null;
 const vicinity=envelopeIndex(specs,1200);
 const runs=s=>s.runs??[s];
 const serves=(s,key)=>s&&(s.key===key||s.runs?.some(r=>r.key===key));
 const cache=new Map(),byStop=new Map(),byExactFinder=new Map();
 for(const spec of specs){
  const city=cityName(spec.stops[0]?.city);
  if(!city)continue;
  // Some signs already contain their city. Keep the exact printed
  // spelling, and do not silently bind a shared name to the first bus.
  const labels=new Set(runs(spec).flatMap(r=>[r.name,...r.stops.flatMap(p=>[p.name,p.name+(p.name.endsWith('站')?'牌':'站牌')])]));
  for(const label of labels)for(const query of [destinationSearchTerm(label),destinationSearchTerm(city+label)]){
   if(!query)continue;
   if(!byExactFinder.has(query))byExactFinder.set(query,spec);
   else if(byExactFinder.get(query)!==spec)byExactFinder.set(query,null);
  }
 }
 for(const spec of specs)for(const stop of new Set(runs(spec).flatMap(r=>r.stops))){
  if(!byStop.has(stop.name))byStop.set(stop.name,[]);
  byStop.get(stop.name).push(spec);
 }
 const scope=world=>{
  const stamp=world?.busGroundRevision?.()??0;
  if(scene!==world||stamp!==revision){
   scene=world;revision=stamp;local=[];shortlist=[];cache.clear()
  }
 };
 const adapter=spec=>{
  if(!cache.has(spec.key)){
   const keep=new Set([...local.map(s=>s.key),finder?.key,...shortlist.map(s=>s.key)]);
   while(cache.size>=18){
    const oldest=[...cache.keys()].find(key=>!keep.has(key));
    if(!oldest)break;
    cache.delete(oldest)
   }
   cache.set(spec.key,make({specs:runs(spec),vehicleId:spec.key+':vehicle',work:regionalWork}))
  }
  return cache.get(spec.key)
 };
 const center=s=>{
  const b=(s.runs?.[0]??s).bounds;
  return {x:(b.west+b.east)/2,y:(b.north+b.south)/2};
 };
 const boxDistance=(s,p)=>Math.hypot(Math.max(0,s.bounds.west-p.x,p.x-s.bounds.east),
                                      Math.max(0,s.bounds.north-p.y,p.y-s.bounds.south));
 function select(world,x,y){
  scope(world);
  local=world&&Number.isFinite(x)&&Number.isFinite(y)?vicinity.at(x,y)
   .filter(s=>near(s,x,y,1200)).sort((a,b)=>distance(a,x,y)-distance(b,x,y)||a.key.localeCompare(b.key)):[];
  for(const s of local)adapter(s);
 }
 function current(world,key){
  scope(world);
  const s=local.find(s=>serves(s,key));
  return s&&cache.get(s.key);
 }
 function finderStatus(world){
  scope(world);
  if(!world||!finder)return null;
  const {x,y}=center(finder),a=cache.get(finder.key);
  const state=a?.state(world,x,y)??'validating';
  return state==='operating'?'ready':state;
 }
 function platform(world,stop,key){
  scope(world);
  const choices=byStop.get(stop);
  if(!choices)return undefined;
  for(const group of choices)for(const spec of runs(group)){
   if(key&&key!==spec.key)continue;
   const a=cache.get(group.key),phase=a?.nextArrival(world,0,spec.key,stop);
   if(!Number.isFinite(phase))continue;
   const bus=a.at(world,phase+1,spec.key);
   if(bus?.atStop!==stop)continue;
   const p=boardableRegionalPoint(world,bus);
   if(p)return {...p,id:'regional:'+spec.key+':'+stop};
  }
  return null
 }
 return {
  pump(world,p){
   select(world,p.x,p.y);
   for(const s of local){
    const a=cache.get(s.key);
    if(a.state(world,p.x,p.y)==='validating')return a.pump(world,p);
   }
   return 0
  },
  state(world,x,y){
   select(world,x,y);
   const states=local.map(s=>cache.get(s.key).state(world,x,y));
   return ['validating','operating','unavailable'].find(v=>states.includes(v))??'out-of-area';
  },
  requestFinder(world,query){
   scope(world);
   finder=byExactFinder.get(destinationSearchTerm(query))??null;
   return finderStatus(world)
  },
  finderStatus,
  pumpFinder(world){
   if(finderStatus(world)!=='validating')return false;
   const at=center(finder),a=adapter(finder);
   a.pump(world,{...at,budgetMs:3,maxSteps:128});
   return finderStatus(world)!=='validating'
  },
  finderServices(world){
   return finderStatus(world)==='ready'?cache.get(finder.key).services(world):[]
  },
  approachService(world,leg){
   scope(world);
   if(!world||leg?.line?.mode!=='公交'||leg.from===leg.to)return null;
   const spec=byStop.get(leg.from)?.find(s=>runs(s).some(r=>r.key===leg.line.route&&r.stops.some(p=>p.name===leg.from)&&r.stops.some(p=>p.name===leg.to)));
   if(!spec)return null;
   const a=adapter(spec),at=center(spec);
   if(a.state(world,at.x,at.y)==='validating'){
    a.pump(world,{...at,budgetMs:3,maxSteps:128});
    return 'validating';
   }
   return a.services(world).find(l=>l.from===leg.from&&l.to===leg.to&&l.line.route===leg.line.route&&
    l.line.name===leg.line.name)??null;
  },
  planningServices(world,{from,to,accessUnits}={}){
   scope(world);
   if(!world||![from?.x,from?.y,to?.x,to?.y,accessUnits].every(Number.isFinite)||accessUnits<=0){
    shortlist=[];return []
   }
   const ranked=specs.map(s=>({s,a:boxDistance(s,from),b:boxDistance(s,to)}))
    .filter(q=>Math.min(q.a,q.b)<=accessUnits)
    .sort((u,v)=>u.a+u.b-v.a-v.b||distance(u.s,from.x,from.y)-distance(v.s,from.x,from.y)||
     u.s.key.localeCompare(v.s.key));
   // Keep the original corridor order, reserving up to two places at
   // each end before filling the remaining survey budget.
   if(ranked.length<=16)shortlist=ranked.map(q=>q.s);
   else{
    const keep=new Set();
    for(const side of ['a','b']){
     const local=ranked.filter(q=>q[side]<=accessUnits).sort((u,v)=>u[side]-v[side]);
     for(const q of local.slice(0,2))keep.add(q);
    }
    for(const q of ranked){
     if(keep.size===16)break;
     keep.add(q);
    }
    shortlist=ranked.filter(q=>keep.has(q)).map(q=>q.s);
   }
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
  services(world){scope(world);return local.flatMap(s=>cache.get(s.key).services(world))},
  nearby(world,t,x,y){scope(world);return local.flatMap(s=>cache.get(s.key).nearby(world,t,x,y))},
  at(world,t,key){return current(world,key)?.at(world,t,key)??null},
  platform,
  arrived(world,t,ride){
   if(!current(world,ride?.key)?.arrived(world,t,ride))return null;
   const p=platform(world,ride.to,ride.key);
   return p?{x:p.x,y:p.y}:null
  },
  nextArrival(world,t,key,stop){return current(world,key)?.nextArrival(world,t,key,stop)??null},
 };
}

// A name in the transport directory is not permission to board. Resolve
// the physical waiting spot once per station, then join the original legs.
export function* surveyStopNetwork(world,lines,stops){
 const revision=world.busGroundRevision?.()??0;
 const nodes=new Map(),links=[],rejected=new Set();
 for(const line of lines){
  if(line.mode!=='公交'||line.path.length<2)continue;
  const path=[];
  for(const name of line.path){
   if(!nodes.has(name)&&!rejected.has(name)){
    yield;
    if(revision!==(world.busGroundRevision?.()??0))return null;
    const s=stops.get(name);
    const pose=s&&Number.isInteger(s.i)&&Number.isInteger(s.j)&&surveyBusBerth(world,s);
    const p=pose&&boardableRegionalPoint(world,{...pose,route:'survey',atStop:name,bus:true,stopped:true});
    if(p)nodes.set(name,{name,i:s.i,j:s.j,x:p.x,y:p.y,pose,lines:[]});
    else rejected.add(name);
   }
   path.push(nodes.get(name));
  }
  if(path.some(p=>!p))continue;
  for(const p of path)p.lines.push(line.name);
  links.push({line,path});
 }
 return {revision,nodes,links,rejected};
}
// Extend only ordinary district loops. Each accepted group keeps one bus,
// a single timetable and a common physical home curb. Recheck the entire
// enlarged area against every other bus before admitting each new leg.
export function interlineDistricts(release,extras,adjacent=false){
 const primary=release.primary.slice(),pending=release.pending.slice();
 const keys=new Set(primary.flatMap(s=>s.runs??[s]).map(s=>s.key)),hubs=new Map(),index=envelopeIndex(primary,2400);
 const home=p=>[p.city,p.i,p.j,p.name].join(':');
 const eligible=s=>s.key.startsWith('city-physical-bus:')&&s.surveyedEnvelope&&
  s.stops.every(p=>!p.busCurb&&!p.surveyedFoot&&!p.village&&(p.heading??-1)===-1);
 for(const [i,s] of primary.entries())if(eligible(s))hubs.set(home(s.stops[0]),i);
 for(const s of extras){
  if(!eligible(s)||keys.has(s.key))continue;
  const id=home(s.stops[0]),i=hubs.get(id),prior=primary[i],b=s.bounds,a=prior?.bounds;
  const bounds=a?{west:Math.min(a.west,b.west),east:Math.max(a.east,b.east),
   north:Math.min(a.north,b.north),south:Math.max(a.south,b.south)}:b;
  if(index.around({bounds}).some(q=>{
   if(q.key===prior?.key)return false;
   const p=q.bounds;
   // Both rectangles already include the rotating chassis plus 8 units
   // on every side. Keep the full legacy margin for unsurveyed traffic.
   const gap=adjacent&&q.surveyedEnvelope?0:2400;
   return Math.max(p.west-bounds.east,bounds.west-p.east,p.north-bounds.south,bounds.north-p.south)<gap;
  })){pending.push(s);continue}
  const group=prior?{...prior,bounds,runs:[...(prior.runs??[prior]),s]}:s;
  if(prior)primary[i]=group;
  else{hubs.set(id,primary.length);primary.push(group)}
  index.insert(group);keys.add(s.key);
 }
 return {primary,pending};
}
