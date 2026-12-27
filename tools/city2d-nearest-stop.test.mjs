import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planVerifiedPublicTrip} from '../site/city2d-traffic-clock.js';

const modes=new Set(['公交']);
const leg=(from,to,route)=>({from,to,line:{path:[from,to],mode:'公交',route,label:route}});
const walk=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('auto-nav picks the closest valid stop in the destination direction, not a nearer reverse curb',()=>{
 const from={x:100,y:200};
 const destination={name:'东门',x:980,y:200};
 const stops={
  westNear:{x:70,y:200},
  eastBoard:{x:180,y:200},
  eastAlight:{x:900,y:200},
  westFar:{x:20,y:200}
 };
 const services=[
  leg('westNear','westFar','westbound'),
  leg('eastBoard','eastAlight','eastbound'),
  leg('eastAlight','eastBoard','eastbound')
 ];
 const plan=planVerifiedPublicTrip({
  from,destination,modes,services,floorPoint:n=>stops[n],verifiedWalking:walk
 });
 assert.equal(plan.kind,'bus');
 assert.equal(plan.from,'eastBoard');
 assert.equal(plan.to,'eastAlight');
 assert.equal(plan.line.route,'eastbound');
 assert.ok(walk(from,stops.westNear)<walk(from,stops.eastBoard));
});

test('after reaching the chosen curb the trip can enter waiting without a sub-metre snap',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(source,/Math\.hypot\(x-curb\.x,y-curb\.y\)<29&&arrivedAtTransitPlatform/);
 assert.match(source,/silverService\.wait\(autoTrip\.leg\)/);
 assert.match(source,/未能从当前位置走到最近的可乘车站/);
 assert.match(source,/const readyPlan=\['walk','bus','bus-partial','metro2','coast-ferry'\]\.includes\(plan\.kind\)/);
 assert.match(source,/if\(plan\.kind==='pending'&&pendingSlices<8\|\|checking&&!readyPlan\)/);
});
