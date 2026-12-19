// Isolation-only audit of the authored, surveyed Apricot 6 route.
// The duplicated terminal speed sample does not assert a brake, ticket or seat.
import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {compileApricotBus,apricotBusAt} from '../../site/city2d-physical-bus.js';
import {createTrafficClock} from '../../site/city2d-traffic-clock.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const r=compileApricotBus(w);if(!r)throw Error('unverified geometry');
const leg=r.legs[0];
const pace=(a,b)=>(b.length-a.length)/(b.travel-a.travel);
const intervals=leg.poses.slice(1).map((b,i)=>({a:leg.poses[i],b,u:pace(leg.poses[i],b)}));
const consecutive=(which,ms)=>{for(let i=1;i<intervals.length;i++){
 const s=intervals[i];if(!which(s.u))continue;
 let j=i;while(j+1<intervals.length&&which(intervals[j+1].u)&&intervals[j].b.travel-s.a.travel<ms)j++;
 if(intervals[j].b.travel-s.a.travel>=ms)return 9000+s.a.travel
}};
const tStraight=consecutive(u=>Math.abs(u-.18)<1e-5,1000),turn=consecutive(u=>u<.12,300),end=9000+leg.travel;
const base=1802480205842;
function sample(p,span){
 p=Math.round(p);
 const clock=createTrafficClock();assert.ok(clock.observe({protocol:'world63-dual-phase-v1',rate:1.5,paused:false,worldMs:base,motionMs:p,revision:3},200));
 const a=apricotBusAt(clock.phase(200),r),b=apricotBusAt(clock.phase(200+span),r);
 return {phase:p,span,kmh:(b.spin-a.spin)*8/span*150,tile:w.at(a.x,a.y).key,at:[a.x,a.y],to:[b.x,b.y],id:[a.route,a.cycle],stop:[a.atStop,b.atStop],next:[a.nextStop,b.nextStop],brake:[a.brake??null,b.brake??null]};
}
const qa={r:r.key,stops:r.stations.map(p=>[p.name,p.x,p.y]),length:leg.length,travel:leg.travel,straightShare:intervals.filter(x=>x.u>.17).reduce((n,x)=>n+x.b.length-x.a.length,0)/leg.length,end,
 dwell:sample(1000,1000),straight:sample(tStraight,1000),turn:sample(turn,300),endMoving:sample(end-20,18),endStill:sample(end+2,18),firstOwn:sample(9000,20)};
const within=(a,b,e=.01)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
test('Apricot 6 holds 27 km/h on the real straight, slows on the actual bend and stands only at station',t=>{
 assert.equal(qa.r,'apricot-north-bus:06');
 assert.deepEqual(qa.stops,[['杏花北苑',7898856,8364484],['杏花北苑西南站',7895496,8367364]]);
 assert.equal(qa.dwell.tile,241989896);
 assert.equal(qa.turn.tile,241989895);
 for(const x of [qa.dwell,qa.straight,qa.turn])assert.deepEqual(x.id,[qa.r,0]);
 within(qa.straightShare,.952634,1e-5);
 within(qa.dwell.kmh,0);
 within(qa.straight.kmh,27);
 within(qa.turn.kmh,15.93);
 t.diagnostic(JSON.stringify({distance:qa.length,straightShare:qa.straightShare,dwell:qa.dwell,straight:qa.straight,turn:qa.turn}));
});
test('current terminal boundary switches directly between cruise and dwell; no blanket approach speed appears in the last span',t=>{
 assert.deepEqual(qa.endMoving.id,[qa.r,0]);
 assert.deepEqual(qa.endStill.id,[qa.r,0]);
 assert.equal(qa.endStill.tile,242073208);
 within(qa.end,69954.669);
 assert.deepEqual(qa.endMoving.stop,[null,null]);
 assert.deepEqual(qa.endStill.stop,['杏花北苑西南站','杏花北苑西南站']);
 within(qa.endMoving.kmh,27);
 within(qa.endStill.kmh,0);
 within(qa.firstOwn.kmh,27);
 t.diagnostic(JSON.stringify({end:qa.end,endMoving:qa.endMoving,endStill:qa.endStill,departure:qa.firstOwn}));
});

