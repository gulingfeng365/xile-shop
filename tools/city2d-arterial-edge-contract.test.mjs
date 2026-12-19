import assert from 'node:assert/strict';
import test from 'node:test';
import {corridor} from '../site/city2d-corridors.js';
import {streetTop,blockKey} from '../site/city2d-grid.js';
import {corridorFlow} from '../site/city2d-boulevard.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {arterialEdgeLane} from './city2d-arterial-edge-lane.mjs';
import {inspectArterialPrefix,maximumLateralMargin} from './city2d-arterial-edge-contract.mjs';

assert.equal(process.env.CITY_NATIONAL,'1','Use national map');
const i=9397,j=11596,route='a11596/1/1/-1';
const tile={i,j,avenue:corridor(i,j),x:i*840,y:streetTop(j),key:blockKey(i,j),place:{city:0}};
assert.equal(tile.key,241552481);
const car=t=>corridorFlow(tile,t).find(c=>c.route===route);
const a=car(9274),b=car(10774),rules={roadLevel:0,onSameRoadSurface:true,held:false};
const clear=()=>inspectArterialPrefix(tile,a,b,1500,rules);

test('only a swept forward prefix, under the same runtime speed cap',()=>{
 const p=clear();
 assert.equal(p.status,'certified-prefix');
 assert.equal(p.route,route);
 assert.ok(p.fraction<.25&&p.upperDistance>47&&p.upperDistance<=.20*260);
 assert.ok(p.positiveLowerBound[0]>15.8&&p.positiveLowerBound[1]>.66);
 assert.ok(p.pose.x<a.x&&p.pose.x>b.x);
});
test('real prefix: synthetic same-layer obstacle blocks motion, another level does not',()=>{
 const p=arterialEdgeLane(tile,a,b)(clear().fraction*1.2);
 const obstacle={x:p.x,y:p.y,c:1,s:0,halfLength:2,halfWidth:2};
 assert.equal(stationaryRoadOverlap({...roadVehicleFootprint(a),level:0},obstacle),false);
 const blocked=level=>inspectArterialPrefix(tile,a,b,1500,{...rules,solids:[{...obstacle,level}]});
 assert.equal(blocked(0).status,'swept-obstacle');
 assert.equal(blocked(undefined).status,'swept-obstacle');
 assert.deepEqual(blocked(1),clear());
});
test('unproven layer or eligibility and existing braking never yield a replacement pose',()=>{
 const check=(from,to,r)=>inspectArterialPrefix(tile,from,to,1500,r);
 assert.deepEqual(check(a,b,{...rules,held:true}),{status:'retain-existing-stop'});
 assert.deepEqual(check(a,{...b,brake:true},rules),{status:'retain-existing-stop'});
 assert.deepEqual(check(a,b,{...rules,held:undefined}),{status:'not-applicable'});
 assert.deepEqual(check(a,b,{...rules,roadLevel:undefined}),{status:'not-applicable'});
 assert.deepEqual(check(a,b,{...rules,onSameRoadSurface:false}),{status:'not-applicable'});
 assert.deepEqual(check({...a,bus:true},b,rules),{status:'not-applicable'});
});
test('the authored lane later cannot fit that same body for ANY lateral-only shift',()=>{
 assert.ok(maximumLateralMargin(car(10200),tile)>1);
 assert.ok(maximumLateralMargin(car(10300),tile)<-.13);
 assert.ok(maximumLateralMargin(car(10774),tile)<-4.3);
 assert.deepEqual(inspectArterialPrefix(tile,car(10000),car(10180),180,rules),{status:'no-certified-arc'});
});
