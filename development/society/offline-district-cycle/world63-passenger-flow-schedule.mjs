// Isolated, trip-fed timetable replay. No seat, presence, fare or timetable
// writes. Keep the crosstown lookup outside the serialized checkpoint.
import {createPassengerFlow,advancePassengerFlow,crossPassengerService,
  busPassengerCall,metroPassengerCall} from './world63-passenger-flow.mjs';
import {metro2Name,metro2Stops,metro2SampleAtMotion} from '../../../site/city2d-corridors.js';

const valid = n => Number.isSafeInteger(n) && n >= 0;
const check = (ok,msg) => { if (!ok) throw new RangeError(msg); };
const text = s => typeof s === 'string' && s.length <= 512 && s.trim() !== '';
const localMinute = (ms,offset) => ((Math.floor((ms+offset)/60000)+480)%1440+1440)%1440;
const worldAt = (clock,phase) => clock.startMs + Math.ceil((phase-clock.motionMs)*clock.worldMsPerMotionMs);

// Find the first eligible door sample. The corridor adapter's sample fields
// are legacy schedule ticks (50 per motion ms), NOT the world clock rate.
function metroNext(phase) {
  const sample = metro2SampleAtMotion(phase);
  if (sample.docked && sample.doors >= .6) return phase;
  const due = sample.docked && phase < (sample.due+sample.depart)/100 ?
    sample.due/50 : sample.until/50;
  const next = metro2SampleAtMotion(due);
  let lo = due, hi = Math.floor((next.due+next.depart)/100);
  while (lo < hi) {
    const mid = Math.floor((lo+hi)/2);
    if (metro2SampleAtMotion(mid).doors >= .6) hi = mid;
    else lo = mid + 1;
  }
  check(lo >= phase && metro2SampleAtMotion(lo).doors >= .6, 'metro door phase');
  return lo;
}

function busNext(cross,service,index,phase) {
  const time = cross.next(phase,service.legRoutes[index],service.stops[index]);
  check(Number.isFinite(time) && time >= phase, 'missing timetable');
  return time;
}

// startMs is absolute world time, paired with the independent motion phase.
// Apply to one uninterrupted clock segment. For synthetic 1:1 runs supply
// 1 explicitly. Do not reinterpret the display calendar as a vehicle clock.
export function createPassengerSchedule({cross,lines=[],metro,population,startMs,
  motionMs,worldMsPerMotionMs,calendarOffsetMs=0}) {
  check(valid(startMs) && valid(motionMs) && Number.isSafeInteger(calendarOffsetMs) &&
    Number.isFinite(worldMsPerMotionMs) && worldMsPerMotionMs >= 1, 'schedule clock');
  const services = [], cursors = [];
  for (const {entry,direction,capacity} of lines) {
    const s = crossPassengerService(entry,direction,{capacity,vehicleIds:[]});
    for (const [index,key] of s.legRoutes.entries()) {
      const leg = cross.service(key);
      check(leg?.from === s.stops[index] && leg.to === s.stops[index+1], 'timetable anchor');
      cursors.push({kind:'bus',service:services.length,index,phase:busNext(cross,s,index,motionMs)});
    }
    services.push(s);
  }
  if (metro) {
    check(text(metro.vehicleId),'metro fleet');
    cursors.push({kind:'metro',service:services.length,phase:metroNext(motionMs)});
    for (const d of [1,-1]) {
      services.push({key:metro2Name+'/'+d,mode:'地铁',route:metro2Name,
        stops:d===1?[...metro2Stops]:[...metro2Stops].reverse(),
        capacity:metro.capacity,vehicleIds:[metro.vehicleId]});
    }
  }
  check(services.length>0,'no services');
  const flow = createPassengerFlow({population,services,nowMs:startMs,
    travelMinute:localMinute(startMs,calendarOffsetMs)});
  return {version:1,clock:{startMs,motionMs,worldMsPerMotionMs,calendarOffsetMs},
    cursors,terminals:[],flow,visits:0,boundary:[],skipped:{active:0,busy:0,population:0}};
}

function terminalCall(cross,s,record) {
  const {ride,phase} = record;
  const terminal = cross.arrived({},phase,ride);
  check(terminal,'missing terminus');
  const bus = cross.nearby({},phase,terminal.x,terminal.y)
    .find(v=>v.vehicleId===ride.vehicleId && v.route===ride.key+'#rest');
  return busPassengerCall({...s,vehicleIds:[ride.vehicleId]},bus,{terminal});
}

// Each cursor owns a directed platform, not a bus. The timetable decides
// both the run id and the next visit. Keep the final alight-only curb pending
// between calls, because the normal route pose disappears at that boundary.
function collectCalls(state,cross,nowMs,at) {
  const {clock,flow} = state;
  const pending = [];
  function terminal(record) {
    const time = worldAt(clock,record.phase);
    if (time > nowMs) {pending.push(record);return}
    const call = terminalCall(cross,flow.services[record.service],record);
    check(call,'terminal identity');
    at(time).calls.push(call);
  }
  for (const record of state.terminals) terminal(record);
  const cursors = state.cursors.map(cursor=>{
    const {kind,service,index} = cursor;
    const s = flow.services[service];
    let phase = cursor.phase;
    while (worldAt(clock,phase)<=nowMs) {
      const tick = at(worldAt(clock,phase));
      const previous = phase;
      if (kind==='metro') {
        const sample = metro2SampleAtMotion(phase);
        const route = sample.from===s.stops[0]?s:flow.services[service+1];
        const call = metroPassengerCall(route,sample,{vehicleId:route.vehicleIds[0]});
        check(call,'metro timetable');
        tick.calls.push(call);
        phase = metroNext(sample.until/50);
      } else {
        const key = s.legRoutes[index];
        const bus = cross.at({},phase,key);
        const call = bus && busPassengerCall({...s,vehicleIds:[bus.vehicleId]},bus);
        check(call && call.stop===s.stops[index] && bus.arrivalPhase>phase,'bus timetable');
        tick.calls.push(call);
        if (index===s.legRoutes.length-1) {
          const ride = {key,from:bus.atStop,to:bus.nextStop,arrivalPhase:bus.arrivalPhase,
            cycle:bus.cycle,vehicleId:bus.vehicleId,serviceRevision:bus.groundRevision};
          terminal({service,phase:bus.arrivalPhase,ride});
        }
        phase = busNext(cross,s,index,bus.arrivalPhase);
      }
      check(Number.isFinite(phase) && phase>previous,'nonadvancing timetable');
    }
    return {...cursor,phase};
  });
  pending.sort((a,b)=>a.service-b.service);
  return {cursors,terminals:pending};
}

// Expand the admissible vehicle list from observed poses only. Retire each
// finished run immediately; do not accumulate a day of empty #rest vehicles.
function roster(services,vehicles) {
  const running = new Map();
  for (const v of vehicles) {
    if (!running.has(v.service)) running.set(v.service,new Set());
    running.get(v.service).add(v.vehicleId);
  }
  return services.map(s=>s.mode!=='公交'?s:{...s,vehicleIds:[...(running.get(s.key)??[])]});
}

function arrivalsAt(flow,requests,busy,skipped,receipts) {
  if (!requests.length) return [];
  const active = new Set();
  for (const p of flow.waiting) if (p.cid!=null) active.add(p.cid);
  for (const v of flow.vehicles) for (const p of v.riders) if (p.cid!=null) active.add(p.cid);
  const accepted = [];
  let free = flow.population-flow.entered+flow.completed;
  for (const input of requests) {
    const {id,cid=null,count=1,service,from,to} = input;
    const route = flow.services.find(s=>s.key===service);
    const i = route?.stops.indexOf(from);
    check(text(id) && route && i>=0 && route.stops.indexOf(to)>i && valid(count) &&
      count>0 && count<=25_000_000 && (cid===null || count===1 && (text(cid)||valid(cid))), 'scheduled trip');
    const value = JSON.stringify([cid,count,service,from,to]);
    if (receipts.has(id)) {
      check(receipts.get(id)===value,'conflicting boundary trip');
      continue;
    }
    receipts.set(id,value);
    if (cid!=null && active.has(cid)) {skipped.active++;continue}
    if (cid!=null && busy.has(cid)) {skipped.busy++;continue}
    if (count>free) {skipped.population+=count;continue}
    if (cid!=null) active.add(cid);
    free-=count;
    accepted.push({id,cid,count,service,from,to});
  }
  return accepted;
}

// A trip key is (absolute atMs, id). Supply an ordered, complete input
// stream up to nowMs. Older replayed frames are below the time watermark.
// At the open edge only the latest instant needs per-request deduplication.
// A changed catchment applies at the beginning of the interval; an existing
// rider is never evicted due to migration. Busy or still-travelling people
// must present a fresh departure after their current journey actually ends.
export function advancePassengerSchedule(state,{cross,nowMs,arrivals=[],busyCids=[],
  population=state.flow.population},observer) {
  const start = state.flow.nowMs;
  check(state.version===1 && valid(nowMs) && nowMs>=start && valid(population) &&
    population<=25_000_000, 'schedule boundary');
  const timeline = new Map();
  function at(t) {
    check(valid(t) && t>=start && t<=nowMs,'schedule timestamp');
    if (!timeline.has(t)) timeline.set(t,{calls:[],requests:[]});
    return timeline.get(t);
  }
  for (const trip of arrivals) {
    check(valid(trip.atMs) && trip.atMs<=nowMs,'arrival time');
    if (trip.atMs>=start) at(trip.atMs).requests.push(trip);
  }
  const next = collectCalls(state,cross,nowMs,at);
  at(nowMs);
  let flow = {...state.flow,population}, visits = state.visits, boundary = [];
  const busy = new Set(busyCids), skipped = {...state.skipped};
  for (const t of [...timeline.keys()].sort((a,b)=>a-b)) {
    const {calls,requests} = timeline.get(t);
    const receipts = new Map(t===start?state.boundary:[]);
    const accepted = arrivalsAt(flow,observer?requests.filter(observer.allow):requests,busy,skipped,receipts);
    if (t===nowMs) boundary = [...receipts];
    // The order is stable even when an earlier checkpoint contained a
    // pending terminal record, with alighting before boarding in each call.
    calls.sort((a,b)=>a.vehicleId<b.vehicleId?-1:a.vehicleId>b.vehicleId?1:0);
    visits+=calls.length;
    const services = roster(flow.services,[...flow.vehicles,...calls]);
    const prior={...flow,services};
    flow = advancePassengerFlow(prior,{nowMs:t,arrivals:accepted,calls,
      travelMinute:localMinute(t,state.clock.calendarOffsetMs)});
    if(observer&&flow!==prior)observer.observe(t,accepted,flow.events);
    const vehicles = flow.vehicles.filter(v=>v.nextStop!==null);
    flow = {...flow,vehicles,services:roster(services,vehicles),receipts:[]};
  }
  return {...state,...next,flow,visits,boundary,skipped};
}
