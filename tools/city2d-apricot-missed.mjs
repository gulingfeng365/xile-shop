// Exhaustive one-missed-window experiment, one scenario at a time.
// CITY_NATIONAL=1 node tools/city2d-apricot-missed.mjs [stepMs] [--single-trip] [--recover] [--extra] [--part=1/4]
import {build,candidate,loop} from './city2d-apricot-grid.mjs';
import {extraFleet} from './city2d-apricot-extra.mjs';
import {recover} from './city2d-apricot-recover.mjs';
import {signalPeriod} from './city2d-bus-slot.mjs';
import {departures,rebook,requestSlot} from './city2d-apricot-rebook.mjs';
import {passed,replay} from './city2d-apricot-replay.mjs';

const {plans,all}=build(),adaptive=process.argv.includes('--recover'),singleTrip=adaptive||process.argv.includes('--single-trip');
const extra=process.argv.includes('--extra');
const routes=(extra?extraFleet(plans):candidate(plans)).map(q=>singleTrip?departures(q,loop):q),dt=Number(process.argv[2]??10);
if(!Number.isSafeInteger(dt)||dt<1||dt>20||loop%dt)throw Error('invalid replay step');
const parts=process.argv.slice(3).filter(a=>a.startsWith('--part'));
const match=/^--part=([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(parts[0]??'--part=1/1');
if(parts.length>1||!match||+match[1]>+match[2]||+match[2]>64)throw Error('invalid part');
const part=+match[1],count=+match[2];
let ordinal=0;
const summary={total:0,replayed:0,idle:0,failed:0,dt,singleTrip,adaptive,extra,adjusted:0,part,count};
for(const q of routes)for(const w of q.windows){
 if(ordinal++%count!==part-1)continue;
 const node=all.get(w.key),frame={at:w.from,bodies:[],orders:[],events:[]};
 const pedestrian={kind:'pedestrian',level:'surface',x:node.x,y:node.y,c:1,s:0,halfLength:8.25,halfWidth:8.25};
 if(!requestSlot(q,w,node,frame)||requestSlot(q,w,node,{...frame,bodies:[pedestrian]}))
  throw Error('unexpected grant decision '+w.key);
 const row={route:q.name,vehicle:q.service.route.key,junction:w.key,from:w.from};
 summary.total++;
 let moved;
 for(let delay=signalPeriod;delay<=60000&&!moved;delay+=signalPeriod){
  moved=rebook(routes,q,w,delay);
  if(!moved&&adaptive)moved=recover(routes,q,w,all,delay)
 }
 if(!moved){
  summary.idle++;console.log(JSON.stringify({...row,status:'hold'}));continue
 }
 const updated=moved.windows[q.windows.indexOf(w)];
 if(!requestSlot(moved,updated,node,{...frame,at:updated.from})||
    requestSlot(moved,updated,node,{...frame,at:updated.from,bodies:[pedestrian]}))
  throw Error('recheck failed '+w.key);
 if(moved.rebooked.segments){
  summary.adjusted++;
  row.terminalDelay=moved.rebooked.terminalDelay
 }
 const result=replay(routes.map(v=>v===q?moved:v),all,dt);
 const ok=passed(result,routes.length);
 summary.replayed++;
 if(!ok){summary.failed++;process.exitCode=1}
 console.log(JSON.stringify({...row,status:ok?'verified':'failed',delay:moved.rebooked.delay,...result}))
}
console.log(JSON.stringify(summary))
