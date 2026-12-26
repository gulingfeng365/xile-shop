// Exhaustively exercise the station choices, using real owner commands on
// isolated accounts. Move the sandbox clock to each scheduled boundary.
import assert from 'node:assert/strict';
import {expressLines,railConnections,confirmedContinuation} from '../site/city2d-rail-express.js';
import {fixture,command} from './xl32-fixture.mjs';

import {timedConnections} from '../site/city2d-rail-timetable.js';
const mature=!process.argv.includes('--fresh');
const chunks=Number(process.env.XL32_CHUNKS??1),chunk=Number(process.env.XL32_CHUNK??0);
assert.ok(Number.isInteger(chunks)&&chunks>0&&chunks<=25&&Number.isInteger(chunk)&&chunk>=0&&chunk<chunks);
const scheduled=process.argv.includes('--timetable');
const stations=[...new Set(expressLines.flatMap(s=>s.path))];
assert.equal(stations.length,25,'run in the --network candidate');
const rail=(op,fields)=>command(op,{type:'railLife',...fields});
let pairs=0,connections=0,segments=0;
const origins=stations.filter((_,i)=>i%chunks===chunk);
for(const origin of origins){
 const routes=railConnections(origin);
 assert.equal(routes.size,24);
 // Each station pair starts with its own account and roster.
 for(const [terminal,plan] of routes){
  const {db,req,clock,gate,env}=await fixture(30,{mature});
  env.XL32_RAIL=scheduled?'timetable-v1':'isolated-v1';
  try{
   let at=origin,waiting=0;
   const start=clock.motionMs;
   const timing=scheduled&&timedConnections(plan.rides,start);
   for(const [i,ride] of plan.rides.entries()){
    const {legs}=ride;
    assert.equal(ride.origin,at);
    const train=scheduled&&timing.legs[i].train;
    if(scheduled){
     assert.ok(train);
     if(i)assert.ok(train.opens>=clock.motionMs);
     waiting+=train.depart-clock.motionMs;
     const delta=Math.max(0,train.opens-clock.motionMs);
     clock.motionMs+=delta;clock.worldMs+=Math.round(delta*clock.rate);
    }
    gate(at);
    const board=rail('board',{from:at,to:legs[0].to,line:legs[0].line.name,
      ...(train?{departureId:train.id}:{}),
      ...(scheduled||legs.length>1?{service:ride.service,terminal:ride.terminal}:{})});
    let r=await req(board);
    assert.equal(r.status,200,origin+' '+terminal+' '+r.error);
    const depart=train?train.depart:clock.motionMs;
    for(const leg of legs){
     const j=r.me.railJourney;
     assert.equal(j.line,leg.line.name);
     assert.equal(j.from,at);assert.equal(j.to,leg.to);
     assert.equal(j.departMotion,depart+leg.depart);
     assert.equal(j.arriveMotion,depart+leg.arrive);
     clock.worldMs+=Math.round((j.arriveMotion-clock.motionMs)*clock.rate);
     clock.motionMs=j.arriveMotion;
     const last=leg.to===ride.terminal;
     const operation=rail(last?'arrive':'onward',{journey:j.id,line:j.line});
     r=await req(operation);
     assert.equal(r.status,200,origin+' '+terminal+' '+r.error);
     assert.equal(r.balance,30);
     assert.equal(r.me.railHistory[0].id,j.id);
     if(last){
      assert.equal(r.me.railJourney,undefined);
      const replay=await req(operation);
      assert.equal(replay.replay,true);
      assert.equal(replay.me.railHistory[0].id,j.id);
     }else assert.ok(confirmedContinuation(j,r.me));
     at=r.me.railHistory[0].to;
     segments++;
    }
    assert.equal(at,ride.terminal);
   }
   assert.equal(at,terminal);
   assert.equal(clock.motionMs-start,plan.duration+waiting);
   if(scheduled)assert.equal(clock.motionMs,timing.arrival);
   pairs++;connections+=plan.rides.length-1;
  }finally{db.close()}
 }
 console.log(JSON.stringify({origin,pairs,connections,segments}));
}
assert.equal(pairs,origins.length*24);if(chunks===1)assert.equal(connections,306);
console.log('PASS',{pairs,connections,segments});
