// Read-only geometry and continuity for an accepted trip. The transport
// owner still controls admission, seats, ticketing, clocks and arrivals.
import {blockKey,coreI,coreJ,metre} from './city2d-grid.js';
export {originalTerminal,originalTerminalGate} from './city2d-rebuild-transit-station.js';
import {expectRevision,requirePin,routeMetres,verifyLot} from './city2d-map-contract.js';
import {fromFloor} from './city2d-rebuild-block.js';
import {floorClear} from './city2d-rebuild-physics.js';
import {blocker} from './city2d-geometry.js';
import {width,originY} from './city2d-region.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
import {serviceFloor} from './city2d-rebuild-services.js';
import {lines,stops,officialCivilCharter,metro2ArrivalConfirmed} from './city2d-transit.js';
import {terminals,hasOrdinaryRail} from './city2d-hubs.js';
import {aircraft,flightPlan} from './city2d-aviation.js';
import {pavement,metro2Gate,metro2Name,metro2Stops,metro2Run,metro2JourneyDuration,metro2Sample,metro2SampleAtMotion} from './city2d-corridors.js';
import {railwayRestorablePassage,railwayReceiptConfirms,railwayElapsed,railMotionProtocol} from './city2d-rail-resume.js';
import {busSeatScope} from './city2d-bus-continuation.js';
import {silverRightRunAt,silverRightBus,apricotBus,apricotBusAt,compiledPhysicalBusAt} from './city2d-physical-bus.js';
import {streetBusStandingPoint} from './city2d-traffic.js';
import {restoreBoardedRide} from './city2d-bus-ride-resume.js';

const point=p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite);
const same=(p,q)=>point(p) && point(q) && p[0]===q[0] && p[1]===q[1];
const text=s=>typeof s==='string' && s.trim()===s && s.length>0;
const natural=n=>Number.isSafeInteger(n) && n>=0;
const finite=n=>Number.isFinite(n) && n>=0;
const match=(a,b,keys)=>!!a && !!b && keys.every(k=>a[k]===b[k]);
const lineIndex=new Map(lines.map(l=>[l.name,l]));
const hubs=new Map(terminals.map(t=>[t.name,t]));
const rail=l=>l?.mode==='高铁'||l?.mode==='普通铁路';
const serviceIdentity=['vehicleId','seatId','leaseId','ticketId'];
const pending=reason=>({status:'pending',reason,retained:true});
const unique=points=>points.filter((p,i)=>!i||!same(p,points[i-1]));
const publicLine=l=>l ? {id:l.route??l.name,name:l.name,mode:l.mode,path:[...l.path],
  seconds:l.seconds??null,km:l.km??null,operating:null} : null;

function stopAt(name) {
  const s=stops.get(name);
  if (!s) return null;
  const key=s.i===coreI && s.j===coreJ ? 0 : blockKey(s.i,s.j);
  return {id:name,name,city:s.city??null,i:s.i,j:s.j,key,terminal:hubs.get(name)?.mode??null};
}

// Ground-floor gate to the exact street marker used by pedestrian routing.
// Separate ordinary-rail and express gates share the same hall. Transfer
// through a terminal uses the ticket hall, not the aircraft boarding gate.
function hall(stop,mode,lot) {
  const id='metro-'+stop.key;
  if (!lot || lot.id!==id || lot.source?.terminalMode && lot.source.terminalMode!==stop.terminal ||
      lot.spec?.type!==(stop.terminal==='航空'?'airport':'terminal')) return null;
  if (mode==='普通铁路' && !hasOrdinaryRail(stop.name)) return null;
  if (mode!=='地铁' && mode!=='普通铁路' && mode!==stop.terminal) return null;
  verifyLot(lot);
  const floor=serviceFloor(lot.spec,1);
  const kind=mode==='地铁'?'ticketing':mode==='航空'?'checkin':'platform';
  const room=floor.rooms.find(r=>r.kind===kind);
  if (!room) return null;
  const [x,y]=room.point;
  const target=[x,y+(mode==='普通铁路'?3*metre:0)];
  const path=[floor.entry,floor.corridor,[x,floor.corridor[1]],room.door,target];
  if (!path.every((p,i)=>!i || floorClear(lot.spec,floor,path[i-1],p))) return null;
  const access=unique([[...lot.point],[...lot.threshold],...path.map(p=>fromFloor(lot,p))]);
  return {name:stop.name,id,mode,level:1,room:id+':1',local:target,
    checkpoint:mode==='普通铁路'?'ordinaryRail':mode==='地铁'?'transfer':'service',
    street:access[0],point:access.at(-1),access};
}

// Protected old subway and tram cells retain their original interaction
// markers. A sign may be slightly over the asphalt. The walker must remain
// on a clear footway within the original 29-unit interaction radius.
export function originalTransitPlatform(world,{id,name,mode,i,j}) {
  const tile=world.at(i*width+300,originY(j)+200);
  const marker=tile?.stops?.[id];
  const source=mode==='地铁'?(tile?.subway??tile?.avenue?.station):tile?.avenue?.station;
  if (source?.name!==name||!marker||marker[0]==null||marker[1]==null||
      id!==(mode==='地铁'?'metro-':'tram-')+tile.key) return null;
  const [x,y]=marker;
  // Some old district gates were left in a six-lane bypass. Use the same
  // avenue's surveyed north pavement as a new access point, keeping the old
  // marker available for migration and requiring a new interaction there.
  if (mode==='地铁' && tile.avenue && !tile.avenue.tram && pedestrianRoadPlace(tile,x,y)==='road') {
    const v=tile.y+pavement(false,-1);
    if (pedestrianRoadPlace(tile,x,v)===null && !blocker('street',x,v,world,true))
      return {id,name,point:[x,v],marker:[x,y],relocated:true};
    return null;
  }
  for (let n=0;n<29;n++) for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]) {
    const u=x+dx*n,v=y+dy*n;
    if (world.at(u,v)?.key!==tile.key || pedestrianRoadPlace(tile,u,v)!==null) continue;
    let valid=true;
    for (let k=0;k<=n;k++) {
      if (blocker('street',x+dx*k,y+dy*k,world,true)) { valid=false;break; }
    }
    if (valid) return {id,name,point:[u,v],marker:[x,y]};
  }
  return null;
}

function stopPlatform(stop,mode,lookup,pin) {
  const id=(mode==='地铁'?'metro-':'tram-')+stop.key;
  const p=lookup?.({name:stop.name,id,mode,i:stop.i,j:stop.j},pin);
  if (!p || p.name!==stop.name || p.id!==id || !point(p.point)) return null;
  if (p.pin) expectRevision(p.pin,pin);
  if (mode==='地铁') {
    // Legacy metro halls remain separate from the street. Translate their
    // actual A exit and gate into the walk distance, keeping the room ID.
    const room=id+':1',exit=[420,499],local=[metro2Gate.x,metro2Gate.y];
    for (let y=local[1];y<=exit[1];y++) if (blocker(room,local[0],y,null,true)) return null;
    const access=[exit,[420,470],local].map(([x,y])=>[p.point[0]+x-exit[0],p.point[1]+y-exit[1]]);
    return {id,name:stop.name,mode,street:access[0],point:access.at(-1),access,
      checkpoint:'service',level:1,room,local,relocated:p.relocated===true};
  }
  const access=p.access??[p.point];
  if (!Array.isArray(access) || !access.every(point) || !same(access.at(-1),p.point)) return null;
  return {id,name:stop.name,mode,street:[...access[0]],point:[...p.point],
    access:access.map(q=>[...q]),checkpoint:null};
}

// Use the original compiled bus for its two door apertures and the traffic
// renderer for the actual waiting points. Regional dispatchers supply the
// original interlined sampler instead of assuming native cycle times.
export function bindRebuildBus({pin,route,at,clearDoor}) {
  requirePin(pin);
  if (!route?.key||!Array.isArray(route.stations)||route.stations.length!==2||
      typeof clearDoor!=='function') return null;
  const {key,name}=route;
  const silver=key===silverRightBus.key,apricot=key===apricotBus.key;
  if (!at && silver) at=t=>silverRightRunAt(t,route);
  if (!at && apricot) at=t=>apricotBusAt(t,route);
  if (typeof at!=='function' || route.legs?.length!==2) return null;
  const dwell=(route.cycleMs-route.legs[0].travel-route.legs[1].travel)/2;
  if (!(dwell>0)) return null;
  const stations=[];
  for (const [i,s] of route.stations.entries()) {
    const phase=dwell/2+(i?dwell+route.legs[0].travel:0);
    const bus=compiledPhysicalBusAt(phase,route);
    if (!bus?.stopped||bus.atStop!==s.name||bus.route!==key) return null;
    const p=streetBusStandingPoint(bus),door=[bus.doorX,bus.doorY];
    if (!p||!point(door)||!point([p.x,p.y])||clearDoor([p.x,p.y],door,pin)!==true) return null;
    const id=(silver?'silver-right:':apricot?'apricot-six:':'regional:'+key+':')+s.name;
    stations.push({id,name:s.name,point:[p.x,p.y],door});
  }
  return {pin:Object.freeze({...pin}),key,name,stations,at};
}

// Bind a currently validated regional dispatcher. Its shared vehicle, route
// ordering, layovers, cycle and departure phase must come from that owner.
export function bindRegionalTransitBus({pin,dispatcher,world,line}) {
  requirePin(pin);
  if (!dispatcher||!world||line?.mode!=='公交'||!text(line.route)||line.path?.length!==2) return null;
  const key=line.route,stations=[],revision=world.busGroundRevision?.();
  const valid=()=>world.busGroundRevision?.()===revision;
  const at=t=>valid()?dispatcher.at(world,t,key):null;
  for (const name of line.path) {
    const due=dispatcher.nextArrival(world,0,key,name);
    if (!finite(due)) return null;
    const v=at(due+1),p=dispatcher.platform(world,name,key);
    if (!p||!text(p.id)||!v?.stopped||v.alightOnly||v.route!==key||v.atStop!==name||
        !text(v.vehicleId)||!Number.isSafeInteger(v.cycle)||!finite(v.arrivalPhase)) return null;
    const standing=streetBusStandingPoint(v);
    if (!standing||standing.x!==p.x||standing.y!==p.y) return null;
    stations.push({id:p.id,name,point:[p.x,p.y],door:[v.doorX,v.doorY]});
  }
  return {pin:Object.freeze({...pin}),key,name:line.name,stations,at,valid};
}

// A signed map edge is not a bus. Register only a physically compiled route
// with both surveyed curbs, its original key and its actual clock sampler.
function busSource(binding,pin) {
  expectRevision(binding.pin,pin);
  const {key,name,stations,at,valid}=binding;
  if (!text(key)||!text(name)||typeof at!=='function'||!Array.isArray(stations)||
      stations.length!==2||stations[0].name===stations[1].name) throw Error('invalid physical bus route');
  const entries=new Map();
  for (const s of stations) {
    if (!text(s.name)||!text(s.id)||!point(s.point)||!point(s.door)||
        Math.hypot(s.point[0]-s.door[0],s.point[1]-s.door[1])>=44) throw Error('unverified bus stop');
    entries.set(s.name,{name:s.name,id:s.id,mode:'公交',street:[...s.point],point:[...s.point],
      door:[...s.door],access:[[...s.point]],checkpoint:null});
  }
  const line={name,route:key,mode:'公交',path:[...entries.keys()]};
  return {line,at,station:name=>{
    if (valid && !valid()) return null;
    const p=entries.get(name);
    return p ? structuredClone(p) : null;
  }};
}

function walkingLink(previous,next,route) {
  if (!Array.isArray(route?.points)||!route.points.length||!route.points.every(point)||
      !same(route.points[0],previous.street)||!same(route.points.at(-1),next.street)||
      !finite(route.distanceM)||Math.abs(routeMetres(route.points)-route.distanceM)>1e-6||
      !Array.isArray(route.streets)||!route.streets.every(text)) return null;
  const points=unique([...previous.access.toReversed(),...route.points,...next.access]).map(p=>[...p]);
  return {from:previous,to:next,points,distanceM:routeMetres(points),
    outdoorM:route.distanceM,streets:[...route.streets]};
}

// Require the same accepted service in the current owner's snapshot. Original
// aliases such as a military plane or a scheduled XL line never become a
// paid civil charter. A timetable or a past deadline cannot prove arrival.
function approvedTrip(saved,live,buses) {
  const role=saved?.me,me=live?.me;
  if (!text(role?.cid)||!natural(role.generation)||!match(role,me,['cid','generation'])||
      busSeatScope(saved.scope,live.scope)!=='same'||live.error||me.ride||me.tram||me.incident) return null;
  const activeFlight=me.flight && me.flight.until>live.now;
  const kinds=q=>[q.me.railJourney,q.me.metro2Journey,q.busRide,
    q.me.flight && q.me.flight.until>live.now].filter(Boolean).length;
  if (kinds(saved)!==1||kinds(live)>1) return null;
  const old=role.railJourney;
  if (old) {
    const l=lineIndex.get(old.line);
    if (!rail(l)||!railwayRestorablePassage(old,l,me,live.scope)) return null;
    const {line,id,from,to,departMotion,arriveMotion}=old;
    const trip={line,from,to,run:{id,departMotion,arriveMotion}};
    const current=me.railJourney;
    if (!current) {
      const receipt=me.railHistory?.[0];
      if (kinds(live)!==0 || !match(old,receipt,['id','generation','line','from','to','departedAt'])||
          !railwayReceiptConfirms(old,receipt)||!natural(receipt.arrivedAt)||!natural(old.departedAt)||
          receipt.arrivedAt<=old.departedAt) return null;
      return {...trip,status:'arrived'};
    }
    if (!railwayRestorablePassage(current,l,me,live.scope)||
        !match(old,current,['id','line','from','to','route','departedAt','until','departMotion',
          'arriveMotion','timing','worldScope','cid',...serviceIdentity])) return null;
    const elapsed=railwayElapsed(current,live.motionMs);
    if (elapsed===null) return null;
    return {...trip,status:elapsed>=arriveMotion-departMotion?'awaiting-exit':'riding',
      elapsedMs:elapsed,vehicleId:current.vehicleId??null,seatId:current.seatId??null};
  }
  const metro=role.metro2Journey;
  if (metro) {
    const duration=metro2JourneyDuration(metro);
    if (!duration || !text(metro.id) || metro.generation!==me.generation ||
        metro.motionProtocol!=null && metro.motionProtocol!==railMotionProtocol) return null;
    if (duration===metro2Run && !match(metro,metro2Sample(metro.depart),['id','from','to','depart','until'])) return null;
    const {id,from,to,depart,until}=metro;
    const trip={line:metro2Name,from,to,run:{id,depart,until}};
    if (!me.metro2Journey) return kinds(live)===0 && metro2ArrivalConfirmed(metro,me,role.cid)
      ? {...trip,status:'arrived'} : null;
    if (!match(metro,me.metro2Journey,['id','from','to','depart','until','generation','motionProtocol',...serviceIdentity])||
        !finite(live.motionMs)) return null;
    // Persisted metro ticks retain the historical 50:1 time domain.
    return {...trip,status:live.motionMs*50>=until?'awaiting-exit':'riding',
      vehicleId:metro.vehicleId??null,seatId:metro.seatId??null};
  }
  const ride=saved.busRide;
  if (ride) {
    const r=live.busRide,b=buses.get(ride.key);
    if (!b||!restoreBoardedRide(ride,saved.scope)||!restoreBoardedRide(r,live.scope)||
        !match(ride,r,['key','from','to','cycle','boardedPhase','arrivalPhase','serviceRevision',...serviceIdentity])||
        !finite(r.boardedPhase)||!finite(r.arrivalPhase)||!finite(live.motionMs)||
        live.motionMs<r.boardedPhase || r.routeGroundNeedsProof) return null;
    const start=b.at(r.boardedPhase);
    if (!start?.stopped || start.alightOnly || start.route!==r.key || start.atStop!==r.from ||
        start.nextStop!==r.to || start.arrivalPhase!==r.arrivalPhase || !Number.isSafeInteger(start.cycle) ||
        r.vehicleId!=null && r.vehicleId!==start.vehicleId || r.cycle!=null && r.cycle!==start.cycle ||
        r.serviceRevision!=null && r.serviceRevision!==start.groundRevision ||
        !same([start.doorX,start.doorY],b.station(r.from)?.door)) return null;
    const arrival=live.motionMs>=r.arrivalPhase;
    if (!arrival) {
      const vehicle=b.at(live.motionMs);
      if (!match(start,vehicle,['route','cycle','vehicleId','nextStop','groundRevision'])) return null;
    }
    return {status:arrival?'awaiting-exit':'riding',line:r.key,from:r.from,to:r.to,
      run:{cycle:start.cycle,boardedPhase:r.boardedPhase,arrivalPhase:r.arrivalPhase},
      vehicleId:start.vehicleId??null,seatId:r.seatId??null};
  }
  if (activeFlight && match(role.flight,me.flight,['origin','destination','model','until','dispatchedAt',...serviceIdentity])) {
    const {origin,destination,model,until}=me.flight;
    const leg=officialCivilCharter(live,{origin,destination,model});
    if (leg) return {status:'riding',line:leg.line.name,from:leg.from,to:leg.to,
      run:{origin,destination,model,until},vehicleId:me.flight.vehicleId??null,seatId:me.flight.seatId??null};
  }
  return null;
}

// lot(id,pin) and platform({name,mode,id,i,j},pin) are current public
// geometry readers. walk(from,to,pin) returns the routing owner's verified
// polyline. readAccepted(pin) must read an authenticated snapshot independently
// of saved. Never pass saved coordinates, clocks or a cached result as proof.
export function createRebuildTransit({pin,currentPin=()=>pin,lot,platform,walk,buses=[],readAccepted}) {
  const fixed=Object.freeze({...requirePin(pin)});
  const check=()=>expectRevision(currentPin(),fixed);
  const read=fn=>(...args)=>{ check();try { return fn(...args); } finally { check(); } };
  const physical=new Map();
  check();
  for (const b of buses) {
    if (physical.has(b.key)||lineIndex.has(b.key)) throw Error('duplicate bus route');
    physical.set(b.key,busSource(b,fixed));
  }
  const lookup=key=>physical.get(key)?.line??lineIndex.get(key);
  const station=read(name=>{
    const normal=stopAt(name);
    if (normal) return normal;
    for (const b of physical.values()) {
      const stop=b.station(name);
      if (stop) return {id:name,name,point:stop.street,curbId:stop.id};
    }
    return null;
  });
  const line=read(key=>publicLine(lookup(key)));
  const endpoint=(l,name)=>{
    if (l.mode==='公交') return physical.get(l.route)?.station(name)??null;
    const s=stopAt(name);
    if (!s) return null;
    if (s.terminal) return hall(s,l.mode,lot?.('metro-'+s.key,fixed));
    if (l.mode==='地铁'||l.mode==='有轨电车') return stopPlatform(s,l.mode,platform,fixed);
    return null;
  };
  const resolve=read(leg=>{
    if (!leg||!text(leg.from)||!text(leg.to)||leg.from===leg.to) return null;
    const {from,to}=leg;
    const key=typeof leg.line==='string'?leg.line:leg.line?.route??leg.line?.name;
    let l=lookup(key);
    if (key===aircraft[0].name) {
      const plan=flightPlan(hubs.get(from)?.city,hubs.get(to)?.city,0);
      if (!plan||plan.from!==from||plan.to!==to) return null;
      l={...plan.line,path:[from,to]};
    } else if (l?.mode==='航空') return null;
    if (!l||leg.line?.mode && l.mode!==leg.line.mode||leg.mode && leg.mode!==l.mode||
        !l.path.includes(from)||!l.path.includes(to)) return null;
    if (key===metro2Name && (!metro2Stops.includes(from)||!metro2Stops.includes(to))) return null;
    const boarding=endpoint(l,from),alighting=endpoint(l,to);
    return boarding && alighting ? {line:publicLine(l),from,to,boarding,alighting} : null;
  });
  const sample=read((key,motionMs)=>{
    if (!finite(motionMs)) return null;
    if (key===metro2Name) return metro2SampleAtMotion(motionMs);
    const v=physical.get(key)?.at(motionMs);
    if (!v||v.route!==key||!Number.isSafeInteger(v.cycle)||!point([v.x,v.y])) return null;
    return {route:key,cycle:v.cycle,vehicleId:v.vehicleId??null,point:[v.x,v.y],
      atStop:v.atStop??null,nextStop:v.nextStop,stopped:v.stopped===true,arrivalPhase:v.arrivalPhase??null};
  });
  async function transfer(previous,next) {
    check();
    try {
      const a=resolve(previous)?.alighting,b=resolve(next)?.boarding;
      if (!a||!b) return null;
      if (a.room && a.room===b.room && same(a.street,b.street)) {
        // Retrace only to the nearest common indoor waypoint. No street
        // crossing and no fictitious trip back through the outer entrance.
        let i=0;
        while (same(a.access[i+1],b.access[i+1])) i++;
        const points=unique([...a.access.slice(i).reverse(),...b.access.slice(i)]);
        return {from:a,to:b,points,distanceM:routeMetres(points),outdoorM:0,streets:[]};
      }
      if (!walk) return null;
      const path=await walk([...a.street],[...b.street],fixed);
      if (path?.pin) expectRevision(path.pin,fixed);
      return walkingLink(a,b,path);
    } finally { check(); }
  }
  async function resume(saved) {
    check();
    try {
      if (!readAccepted) return pending('missing-owner');
      let live;
      try { live=await readAccepted(fixed); }
      catch { return pending('owner-unavailable'); }
      check();
      if (live?.pin) expectRevision(live.pin,fixed);
      const accepted=approvedTrip(saved,live,physical);
      if (!accepted) return pending('unconfirmed-trip');
      const leg=resolve(accepted);
      if (!leg) return pending('missing-platform');
      return {...accepted,...leg,retained:true};
    } finally { check(); }
  }
  check();
  return Object.freeze({station,line,resolve,sample,transfer,resume});
}
