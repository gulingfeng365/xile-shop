// Loopback-only supply join for the cd41 checkout experiment. Nothing here
// registers a production service, price, customer, coach, or seat.
import {readPublicClock} from '../../site/city2d-world-calendar.js';
import {g102Rows,isG102CabinLeg} from '../../site/city2d-g102-cabin.js';

const demo='isolated-g102-test-v1';
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const atom=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,63}$/.test(v);
const seatable=new Set(g102Rows.flatMap(r=>r.seats.map(s=>String(r.number)+s.letter)));
const record=(row,id)=>row?.scope===demo&&row?.id===id&&atom(row.revision);
const blocked=reason=>Object.freeze({code:'not-on-sale',reason,row:null});

// Sources are separately registered by the isolated test authority. The
// existing cabin geometry only rejects impossible labels; it never supplies
// stock. World calendar values must not be interpreted as a running clock.
export function resolveIsolatedG102Supply({id,connections,sample,schedule,manifest,policy}={}){
 if(!atom(id))return blocked('schedule-unverified');
 const clock=readPublicClock(sample);
 if(!clock||clock.epoch!=='world63-dual-phase-v1'||clock.paused)
  return blocked('clock-unverified');
 if(!record(schedule,id)||schedule.motionRevision!==clock.revision||
    !natural(schedule.departMotion)||!natural(schedule.arriveMotion)||!atom(schedule.serviceCoach))
  return blocked('schedule-unverified');
 const {line,from,to,departMotion,arriveMotion,serviceCoach}=schedule;
 const catalogue=connections?.find(l=>l?.name===line&&l.mode==='高铁');
 if(!catalogue||!isG102CabinLeg({line:catalogue,from,to})||!natural(catalogue.seconds*1000)||
    arriveMotion-departMotion!==catalogue.seconds*1000)
  return blocked('schedule-unverified');
 if(clock.phase>=departMotion)return blocked('departure-passed');
 const belongs=row=>record(row,id)&&row.revision===schedule.revision&&row.line===line&&row.from===from&&row.to===to;
 if(!belongs(manifest)||manifest.serviceCoach!==serviceCoach||!Array.isArray(manifest.seats)||
    manifest.seats.length>seatable.size||new Set(manifest.seats).size!==manifest.seats.length||
    !manifest.seats.every(v=>seatable.has(v)))
  return blocked('inventory-unverified');
 if(!manifest.seats.length)return blocked('inventory-empty');
 if(!belongs(policy)||!atom(policy.fareRule)||!Number.isSafeInteger(policy.fare)||policy.fare<=0||policy.currency!=='联邦币')
  return blocked('fare-policy-unverified');
 const row=Object.freeze({id,revision:schedule.revision,line,from,to,departMotion,arriveMotion,
  fare:policy.fare,fareRule:policy.fareRule,seats:Object.freeze([...manifest.seats])});
 return Object.freeze({code:'isolated-supply-available',row});
}
export const isolatedG102SupplyTag=demo;
