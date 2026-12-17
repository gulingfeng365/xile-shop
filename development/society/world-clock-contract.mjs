import {readWorldCalendar} from '../../site/city2d-world-calendar.js';

export const dualPhaseV1='world63-dual-phase-v1';
const natural=v=>Number.isSafeInteger(v)&&v>=0;

// Only an isolated deployment may consume the new wire version until timetable,
// transit guards and their clients are migrated together. A legacy packet does
// not prove physical motion time at an alternate rate.
export function admittedWorldClock(t,{dual=false}={}){
 if(!natural(t?.worldMs)||
    (Object.hasOwn(t,'paused')&&typeof t.paused!=='boolean')||
    (Object.hasOwn(t,'revision')&&!natural(t.revision)))throw Error('clock');
 const ver=Object.hasOwn(t,'protocol')||Object.hasOwn(t,'motionMs');
 if(ver){
  if(!dual||t.protocol!==dualPhaseV1||!natural(t.motionMs)||!natural(t.revision)||
     typeof t.paused!=='boolean'||(t.paused?t.rate!==0:![50,1.5].includes(t.rate)))throw Error('clock');
 }else if(![0,50].includes(t.rate)||(!t.paused&&t.rate!==50))throw Error('clock');
 const calendar=readWorldCalendar(t.calendar);
 return {worldMs:t.worldMs,paused:t.paused===true,rate:t.rate,revision:t.revision??null,
  ...(calendar?{calendar}:{}),...(ver?{protocol:dualPhaseV1,motionMs:t.motionMs}:{})};
}

export function trafficClockProjection(clock){
 const {worldMs,paused}=clock;
 return {worldMs,paused,...(clock.protocol===dualPhaseV1?{
  protocol:dualPhaseV1,motionMs:clock.motionMs,revision:clock.revision,rate:clock.rate
 }:{})};
}
