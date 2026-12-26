// Endurance run in the staged sandbox. Run with a positive duration in seconds.
// Advance both clocks from a monotonic reference. Do not accelerate dwell time.
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {fixture,command} from './xl32-fixture.mjs';
import {expressPlan,expressLines,expressJourney,confirmedContinuation} from '../site/city2d-rail-express.js';
const duration=Number(process.argv[2]);
const network=process.argv.includes('--network');
if(network)assert.equal(expressLines.length,3);
assert.ok(Number.isSafeInteger(duration)&&duration>0&&duration<=21600);
const {req,db,env,gate,clock}=await fixture(30,{mature:true});
const scheduled=process.argv.includes('--timetable');
import {expressDeparture} from '../site/city2d-rail-timetable.js';
env.XL32_RAIL=scheduled?'timetable-v1':'isolated-v1';
const start=performance.now(),base=clock.motionMs,world=clock.worldMs;
const elapsed=()=>Math.floor(performance.now()-start);
const send=async a=>{
 const ms=elapsed();
 clock.motionMs=base+ms;clock.worldMs=world+Math.round(ms*clock.rate);
 const r=await req(a);
 assert.equal(r.status,200,r.error);
 return r;
};
const rail=(op,fields)=>command(op,{type:'railLife',...fields});
let runs=0,segments=0,reads=0;
try{
 while(elapsed()<duration*1000){
  // The fixture simulates entry at a real gate for each independent test.
  const {path:stops,forward,reverse}=expressLines[network?[1,2,0][Math.floor(runs/2)%3]:0];
  const path=runs%2?[...stops].reverse():stops;
  const plan=expressPlan(path[0],path.at(-1),runs%2?reverse:forward),first=plan.legs[0];
  const train=scheduled&&expressDeparture(plan.service,plan.origin,base+elapsed()+1000);
  if(train){
   const delay=train.opens-base-elapsed();
   if(delay>0)await wait(Math.min(delay+100,duration*1000-elapsed()));
   if(elapsed()>=duration*1000)break;
  }
  gate(plan.origin);
  let r=await send(rail('board',{from:first.from,to:first.to,line:first.line.name,terminal:plan.terminal,service:plan.service,...(train?{departureId:train.id}:{})}));
  if(train)assert.equal(r.me.railJourney.departMotion,train.depart);
  for(const [i,leg] of plan.legs.entries()){
   const j=r.me.railJourney;
   assert.equal(expressJourney(j,2).index,i);
   const due=Math.min(duration*1000,j.arriveMotion-base);
   // The response can cross the deadline after sampling the request clock.
   // Re-read until the actual sampled timestamp has reached the boundary.
   while(clock.motionMs<base+due){
    await wait(Math.max(0,Math.min(5000,due-elapsed())));
    const saved=await send();reads++;
    assert.equal(saved.me.railJourney.id,j.id);
    assert.equal(saved.balance,30);
   }
   if(clock.motionMs<j.arriveMotion)break;
   const last=leg.to===plan.terminal;
   const a=rail(last?'arrive':'onward',{line:j.line,journey:j.id});
   r=await send(a);
   assert.equal((await send(a)).replay,true);
   assert.equal(r.me.railHistory[0].to,leg.to);
   segments++;
   if(!last)assert.ok(confirmedContinuation(j,r.me));
   else{assert.equal(r.me.railJourney,undefined);runs++}
   console.log(JSON.stringify({ms:elapsed(),runs,segments,reads,service:plan.service,station:leg.to}));
  }
 }
 console.log('PASS',{runs,segments,reads,ms:elapsed()});
}finally{db.close()}
