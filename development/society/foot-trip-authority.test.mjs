import assert from 'node:assert/strict';
import test from 'node:test';
import {beginFootTrip,materializeFootTrip} from './foot-trip-authority.mjs';
const c0={uid:'account-1',generation:3,mapRevision:9,clock:{worldMs:100_000_000,rate:50,paused:false,revision:6}};
const at=(dt,more={})=>({...c0,...more,clock:{...c0.clock,worldMs:c0.clock.worldMs+dt,...more.clock}});
const anchor={uid:c0.uid,generation:3,mapRevision:9,at:c0.clock.worldMs,room:'street',position:[100,100],motion:'stationary'};
const start=(duration=500)=>beginFootTrip({anchor,c:c0,destination:[100+duration,100],plan:({from,to})=>[from,to]}).trip;
const verified=()=> 'clear';
const nochange=(t,next)=>{assert.equal(t.checkedAt,next.checkedAt);assert.deepEqual(t.position,next.position)};
test('server identity, generation, stationary anchor and planned start/end all required',()=>{
 const opts={anchor,c:c0,destination:[200,100],plan:({from,to})=>[from,to]};
 assert.equal(beginFootTrip(opts).ok,true);
 assert.equal(beginFootTrip({...opts,anchor:null}).code,'server-anchor-unavailable');
 assert.equal(beginFootTrip({...opts,anchor:{...anchor,motion:'walking'}}).code,'server-anchor-unavailable');
 assert.equal(beginFootTrip({...opts,anchor:{...anchor,generation:2}}).code,'server-anchor-unavailable');
 assert.equal(beginFootTrip({...opts,anchor:{...anchor,uid:'unrelated'}}).code,'server-anchor-unavailable');
 assert.equal(beginFootTrip({...opts,plan:()=>[[180,100],[200,100]]}).code,'no-verified-route');
 assert.equal(beginFootTrip({...opts,destination:[3000,100]}).code,'route-limit');
});
test('40 real offline seconds progress by 1440 units, bounded 30s work per read',()=>{
 const t=start(2200);
 const first=materializeFootTrip(t,at(2_000_000),verified);
 assert.equal(first.ticks,300);assert.ok(Math.abs(first.trip.position[0]-1180)<1e-8);
 const next=materializeFootTrip(first.trip,at(2_000_000),verified);
 assert.equal(next.ticks,100);assert.ok(Math.abs(next.trip.position[0]-1540)<1e-8);
 assert.equal(materializeFootTrip(next.trip,at(2_000_000),verified).ticks,0);
});
test('short movement proves swept corner segments and fractional historical windows',()=>{
 const t=beginFootTrip({anchor,c:c0,destination:[101,140],plan:()=>[[100,100],[101,100],[101,140]]}).trip;
 let seen=[];
 const a=materializeFootTrip(t,at(5000),e=>{seen.push(e);return 'clear'});
 assert.deepEqual(a.trip.position,[101,102.6]);assert.equal(seen.length,2);
 assert.deepEqual([seen[0].from,seen[0].to,seen[1].from,seen[1].to],[[100,100],[101,100],[101,100],[101,102.6]]);
 assert.equal(seen[0].startWorldMs,c0.clock.worldMs);
 assert.equal(seen[1].endWorldMs,c0.clock.worldMs+5000);
});
test('unobserved clearance cannot be inferred from current state; obstacles consume clock without motion',()=>{
 const t=start();
 let p=materializeFootTrip(t,at(5000),()=>undefined);
 nochange(t,p.trip);assert.equal(p.trip.reason,'clearance-unverified');
 p=materializeFootTrip(p.trip,at(15000),()=> 'blocked');
 assert.equal(p.trip.checkedAt,c0.clock.worldMs+15000);assert.deepEqual(p.trip.position,t.position);
 const until=materializeFootTrip(p.trip,at(20000),verified);
 assert.deepEqual(until.trip.position,[103.6,100]);
});
test('pause, revoked generation, clock rollback and map revision fail safely',()=>{
 const t=start();
 assert.equal(materializeFootTrip(t,at(0,{clock:{paused:true,rate:0}}),verified).trip,t);
 assert.equal(materializeFootTrip(t,at(-1),verified).code,'clock-regression');
 assert.equal(materializeFootTrip(t,at(10000,{generation:4}),verified).code,'identity-or-clock-mismatch');
 assert.equal(materializeFootTrip(t,at(10000,{mapRevision:10}),verified).trip.reason,'revision-changed');
 assert.equal(materializeFootTrip(t,at(10000,{clock:{revision:7}}),verified).trip.reason,'revision-changed');
});
test('arrival projection is terminal and never moves more than destination',()=>{
 const t=start(4);
 const p=materializeFootTrip(t,at(15_000),verified);
 assert.equal(p.trip.phase,'arrived');assert.deepEqual(p.trip.position,[104,100]);
 assert.equal(materializeFootTrip(p.trip,at(50_000),verified).trip,p.trip);
});
