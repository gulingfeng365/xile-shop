// Validate full or partitioned missed-slot logs against the actual timetable.
// Historical candidate only. No local replay or authority to publish a timetable.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {build,candidate,loop} from './city2d-apricot-grid.mjs';
import {extraFleet} from './city2d-apricot-extra.mjs';
import {departures} from './city2d-apricot-rebook.mjs';
import {signalPeriod} from './city2d-bus-slot.mjs';
import {passed} from './city2d-apricot-replay.mjs';

export function report(plans,logs){
 if(!logs.length)throw Error('missing logs');
 const summaries=logs.map(rows=>rows.at(-1));
 const {count=1,singleTrip,adaptive,extra,dt}=summaries[0]??{};
 if(count!==logs.length||!Number.isSafeInteger(dt)||dt<1||dt>20||loop%dt||
    ![singleTrip,adaptive,extra].every(v=>typeof v==='boolean')||adaptive&&!singleTrip)
  throw Error('incomplete or invalid logs');
 const routes=(extra?extraFleet(plans):candidate(plans)).map(q=>singleTrip?departures(q,loop):q);
 const schedule=routes.flatMap(q=>q.windows.map(w=>({q,w})));
 const expected=routes.reduce((n,r)=>n+r.windows.length*loop/r.period,0);
 const stops=routes.reduce((n,r)=>n+2*(r.departures||1)*loop/r.period,0);
 const seen=new Set(),totals={dt,singleTrip,adaptive,extra,total:0,verified:0,hold:0,adjusted:0,byRoute:{}};
 for(const [i,meta] of summaries.entries()){
  const {part=1}=meta??{};
  if(!meta||!Number.isInteger(part)||part<1||part>count||seen.has(part)||
     (meta.count??1)!==count||meta.singleTrip!==singleTrip||meta.adaptive!==adaptive||
     meta.extra!==extra||meta.dt!==dt||meta.failed!==0)throw Error('mixed, repeated or unfinished run');
  seen.add(part);
  const subset=schedule.filter((_,k)=>k%count===part-1);
  if(meta.total!==subset.length||logs[i].length!==subset.length+1)throw Error('missing cases');
  let verified=0,adjusted=0;
  for(const [k,{q,w}] of subset.entries()){
   const row=logs[i][k];
   if(row.route!==q.name||row.vehicle!==q.service.route.key||row.junction!==w.key||row.from!==w.from)
    throw Error('wrong vehicle, junction or slot');
   const route=totals.byRoute[q.name]??={verified:0,hold:0};
   if(row.status==='verified'){
    if(!passed(row,routes.length)||row.dt!==dt||row.expected!==expected||row.dwells!==stops||
       !Number.isSafeInteger(row.delay)||row.delay<4000||row.delay>60000)
     throw Error('inconsistent replay');
    if(row.terminalDelay!==undefined){
     if(!adaptive||row.delay%10||!Number.isSafeInteger(row.terminalDelay)||row.terminalDelay<0||row.terminalDelay>60000)
      throw Error('bad recovery');
     adjusted++
    }else if(row.delay%signalPeriod)throw Error('unaligned rebooking');
    verified++
   }else if(row.status!=='hold'||row.delay!==undefined||row.terminalDelay!==undefined)throw Error('unverified case');
   route[row.status]++;totals[row.status]++;totals.total++
  }
  if(verified!==meta.replayed||subset.length-verified!==meta.idle||adjusted!==meta.adjusted)
   throw Error('summary mismatch');
  totals.adjusted+=adjusted
 }
 return totals
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const logs=process.argv.slice(2).map(path=>readFileSync(path,'utf8').trim().split(/\r?\n/).map(row=>JSON.parse(row)));
 console.log(JSON.stringify(report(build().plans,logs)))
}
