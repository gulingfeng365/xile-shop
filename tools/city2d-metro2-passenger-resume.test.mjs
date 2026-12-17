import assert from 'node:assert/strict';
import {test} from 'node:test';
import {metro2BoundPassenger,metro2PassengerView,metro2Sample} from '../site/city2d-corridors.js';
import {readPublicClock} from '../site/city2d-world-calendar.js';
const run=metro2Sample(900001),scope='a'.repeat(64),protocol='world63-dual-phase-v1';
const ticket={id:run.id,from:run.from,to:run.to,depart:run.depart,until:run.until,generation:4,motionProtocol:protocol};
const live=(motionMs,paused=false)=>({
 visualReturnScope:scope,paused,trafficClock:{protocol,motionMs,worldMs:12345678999,revision:1,rate:paused?0:1.5,paused},
 me:{generation:4,metro2Journey:ticket}
});
const from=ticket.depart/50,until=ticket.until/50,read=p=>metro2PassengerView(ticket,scope,p,readPublicClock);
test('paused or resumed real service stays in its own running phase independent of calendar',()=>{
 const mid=live(from+1950,true);
 const r=read(mid);
 assert.equal(r.state,'aboard');assert.equal(r.physical.phase,from+1950);
 assert.equal(r.physical.paused,true);assert.equal(r.until,until);
 assert.equal(read(live(from-1500)).state,'aboard','the same actual train is still dwelling');
 assert.equal(read(live(until+20)).state,'aboard','a deadline is not arrival');
 for(const falseTicket of [{...ticket,id:'made-up'},{...ticket,from:ticket.to},{...ticket,generation:5},{...ticket,depart:ticket.depart+1,until:ticket.until+1}])assert.equal(metro2BoundPassenger(falseTicket,4),null);
 assert.equal(read({...mid,visualReturnScope:'b'.repeat(64)}),null);
 assert.equal(read({...mid,me:{...mid.me,generation:9}}),null);
 assert.equal(read({...mid,paused:false}),null);
});
test('authoritative history recovers a lost arrival reply; neither next service nor interim phase counts',()=>{
 const p=live(until+1),history={id:ticket.id,to:ticket.to};
 const arrived={...p,me:{generation:4,metro2History:history}};
 assert.equal(read(arrived).state,'arrived');
 assert.equal(read({...arrived,trafficClock:{...p.trafficClock,motionMs:until-1}}),null);
 for(const wrong of [{...history,id:ticket.id+1},{...history,to:ticket.from}]){
  assert.equal(read({...arrived,me:{...arrived.me,metro2History:wrong}}),null);
 }
 const later=metro2Sample((until+20000)*50);
 const newTrip={id:later.id,from:later.from,to:later.to,depart:later.depart,until:later.until,generation:4};
 assert.equal(read({...arrived,me:{...arrived.me,metro2Journey:newTrip}}),null);
});
