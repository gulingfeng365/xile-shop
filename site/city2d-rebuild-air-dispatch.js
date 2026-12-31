// A rotation is a periodic offer, not an issued ticket. Commercial use
// requires the matching registered revision, signed host and an atomic
// reservation. All timestamps in the schedule use the motion clock.
import {rotationRows,rotationRevision,cycleMs,openAheadMs,closeAheadMs,dutyAheadMs} from './city2d-rebuild-air-rotations.js';
import {airways,airAirport,airRoute,airDestination} from './city2d-rebuild-air-airport.js';
import {immutable} from './city2d-rebuild-air-geometry.js';
import {jet} from './city2d-rebuild-air-plane.js';

export const airScheduleRevision=rotationRevision;
const schedule=[],fleet=[],patterns=new Map(),tailNumbers=new Map();
const validTime=n=>Number.isSafeInteger(n)&&n>=0;
for(const row of rotationRows){
  const [service,first,aMs,akm,other,bMs,bkm]=row;
  const line=airRoute(service),aircraftId='xla-'+service+'-1';
  if(!line||tailNumbers.has(aircraftId))throw Error('unknown aircraft assignment');
  const aircraft={aircraftId,service},legs=[];
  for(const [direction,from,boardOpenMs,duration,km] of [
    ['a',line.a,first,aMs,akm],['b',line.b,other,bMs,bkm]
  ]){
    const to=airDestination(service,from);
    const departMs=boardOpenMs+openAheadMs,arriveMs=departMs+duration;
    if(!validTime(boardOpenMs)||boardOpenMs>=cycleMs||!validTime(duration)||!duration||
      !validTime(arriveMs)||!(km>0&&Number.isFinite(km)))throw Error('invalid air rotation');
    const run=immutable({service,direction,aircraftId,from,to,capacity:jet.capacity,
      boardOpenMs,boardCloseMs:departMs-closeAheadMs,departMs,arriveMs,km});
    schedule.push(run);legs.push(run);patterns.set(service+'/'+direction,run);
  }
  fleet.push(immutable(aircraft));
  tailNumbers.set(aircraftId,legs.sort((a,b)=>a.boardOpenMs-b.boardOpenMs));
}
if(fleet.length!==airways.length||!(openAheadMs>dutyAheadMs&&dutyAheadMs>=closeAheadMs))
  throw Error('incomplete air supply');
const supply=immutable({revision:rotationRevision,cycleMs,capacity:jet.capacity,routes:airways,
  aircraft:fleet,runs:schedule});
export const airSupply=()=>supply;
export const dutyClose=run=>run.departMs-dutyAheadMs;

function expandRun(pattern,cycle){
  if(!pattern||!validTime(cycle))return null;
  const {service,direction,aircraftId,from,to,capacity,km}=pattern;
  const offset=cycle*cycleMs;
  const boardOpenMs=pattern.boardOpenMs+offset,boardCloseMs=pattern.boardCloseMs+offset;
  const departMs=pattern.departMs+offset,arriveMs=pattern.arriveMs+offset;
  if(!validTime(arriveMs))return null;
  const runId='air/'+service+'/'+cycle+'/'+direction;
  return {revision:rotationRevision,service,runId,aircraftId,from,to,capacity,
    boardOpenMs,boardCloseMs,departMs,arriveMs,km};
}
export function airRun(runId){
  if(typeof runId!=='string'||runId.length>160)return null;
  const m=/^air\/(XL[0-9]+)\/(0|[1-9][0-9]{0,9})\/([ab])$/.exec(runId);
  if(!m)return null;
  const run=expandRun(patterns.get(m[1]+'/'+m[3]),Number(m[2]));
  return run?.runId===runId?run:null;
}

// The upper bound is exclusive at the last boarding millisecond. A
// service can pass midnight or a cycle boundary without acquiring an
// extra aircraft, disappearing, or being sold twice.
export function nextAirRun(service,from,readyMs,duty=false){
  if(!validTime(readyMs)||typeof duty!=='boolean')return null;
  const route=airRoute(service),direction=route?.a===from?'a':route?.b===from?'b':null;
  if(!direction)return null;
  const pattern=patterns.get(service+'/'+direction);
  const last=duty?dutyClose(pattern):pattern.boardCloseMs;
  const cycle=Math.max(0,Math.floor((readyMs-last)/cycleMs)+1);
  return expandRun(pattern,cycle);
}

// An as-yet unopened epoch begins with parked aircraft, never with an
// assumed flight launched by a previous or unknown owner.
export function aircraftStatus(aircraftId,nowMs){
  const pair=tailNumbers.get(aircraftId);
  if(!pair||!validTime(nowMs))return null;
  let last=null,next=null;
  for(const p of pair){
    const cycle=Math.max(-1,Math.floor((nowMs-p.departMs)/cycleMs));
    const a=expandRun(p,cycle),b=expandRun(p,cycle+1);
    if(a&&(!last||last.departMs<a.departMs))last=a;
    if(b&&(!next||b.departMs<next.departMs))next=b;
  }
  if(last&&nowMs<last.arriveMs)return {aircraftId,run:last,elapsedMs:nowMs-last.departMs};
  const station=last?.to??next?.from,site=airAirport(station);
  if(!site||!next||next.from!==station)return null;
  return {aircraftId,station,next,availableMs:last?.arriveMs??0};
}
