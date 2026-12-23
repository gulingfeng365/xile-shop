// CITY_NATIONAL=1 node tools/verify-bus-through-reload.mjs [--realtime]
// A local motion/restore check only. Never contacts a Worker or issues a seat.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {setTimeout as wait} from 'node:timers/promises';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {persistBoardedRide,readBoardedRide,restoreBoardedRide,boardedBusShouldAlight} from '../site/city2d-bus-ride-resume.js';

const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=src.indexOf('function continueCityBus('),end=src.indexOf('if(world63OwnerPlay)for(',start);
assert.ok(start>=0&&end>start);
const advance=runInNewContext(src.slice(start,end)+'\ncontinueCityBus');
const realtime=process.argv.includes('--realtime');
const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 return {city,number,hub:id+'站',name:id+'路'}
}).filter(e=>!realtime||e.number===1);
const net=crosstown({list},new Map()),world={busGroundRevision:()=>7};
const scope='a'.repeat(64);
const pose=(key,t)=>net.at(world,t,key);
const active=new Set();
const stats={cities:new Set(list.map(e=>e.city)).size,runs:0,reloads:0,transitions:0,frames:0,arrivals:0};
for(const e of net.book.list){
 const h=e.legs.length/2;
 for(const offset of [0,h]){
  const first=e.legs[offset];
  let count=h;
  while(realtime&&net.journey(first.key,e.legs[offset+count-1].to).seconds>2480)count--;
  const stop=e.legs[offset+count-1].to;
  const begin=net.next(7200000,first.key,first.from);
  const bus=pose(first.key,begin);
  assert.ok(bus.stopped&&bus.atStop===first.from);
  const line={...net.service(first.key).line,throughVehicle:bus.vehicleId,throughTo:stop};
  const ride={...first,line,arrivalPhase:bus.arrivalPhase,lastPhase:begin,wallAt:0,serviceRevision:7,scope,runAfterRide:true};
  const legs=e.legs.slice(offset,offset+count).map(l=>net.service(l.key));
  const destination={name:stop,...net.point(e.stops[offset+count+(offset?1:0)])};
  active.add({e,offset,count,ride,begin,index:0,reloaded:-1,legs,destination});
  stats.runs++;
 }
}
function reload(ride,{destination,legs,index}){
 const items=new Map(),storage={setItem:(k,v)=>items.set(k,v),getItem:k=>items.get(k)};
 assert.equal(persistBoardedRide(storage,scope,ride,{scope,index,destination,legs}),true);
 assert.equal(readBoardedRide(storage,'b'.repeat(64)),null);
 const saved=readBoardedRide(storage,scope);
 assert.equal(saved.autoTrip?.index,index);
 assert.equal(saved.autoTrip.destination.name,destination.name);
 const next=restoreBoardedRide(saved,scope);
 assert.equal(next.line.throughVehicle,ride.line.throughVehicle);
 assert.equal(next.runAfterRide,true);
 assert.equal(next.arrivalPhase,ride.arrivalPhase);
 stats.reloads++;
 return next
}
function tick(run,elapsed){
 let {ride,index,e,offset,count,begin}=run;
 const t=begin+elapsed;
 if(run.reloaded!==index&&t>=ride.arrivalPhase-25000){
  run.ride=ride=reload(ride,run);
  run.reloaded=index;
 }
 if(t>=ride.arrivalPhase){
  advance(ride,t,net.book,pose);
  if(index===count-1){
   assert.equal(ride.to,ride.line.throughTo);
   const proof=net.arrived(world,t,ride);
   assert.ok(proof);
   assert.equal(boardedBusShouldAlight({ride,phase:ride.arrivalPhase-1,proof}),false);
   assert.equal(boardedBusShouldAlight({ride,phase:t,proof}),true);
   assert.equal(net.arrived(world,t,{...ride,serviceRevision:8}),null);
   active.delete(run);
   stats.arrivals++;
   return
  }
  run.index++;
  assert.equal(ride.key,e.legs[offset+run.index].key);
  stats.transitions++;
 }
 const bus=pose(ride.key,t);
 assert.equal(bus?.vehicleId,ride.line.throughVehicle);
 assert.equal(bus.arrivalPhase,ride.arrivalPhase);
 assert.equal(boardedBusShouldAlight({ride,phase:t,bus}),false);
 ride.lastPhase=t;
 ride.wallAt=elapsed;
 stats.frames++;
}
const began=performance.now();
let elapsed=0,nextLog=60000;
while(active.size){
 for(const r of active)tick(r,elapsed);
 if(realtime){
  await wait(40);
  elapsed=performance.now()-began;
  if(elapsed>=nextLog){
   console.log(JSON.stringify({...stats,elapsed,remaining:active.size}));
   nextLog+=60000
  }
 }else elapsed+=15000;
}
assert.equal(stats.arrivals,stats.runs);
assert.equal(stats.transitions+stats.arrivals,stats.reloads);
console.log(JSON.stringify({...stats,elapsed,done:true}));
