import assert from 'node:assert/strict';
import test from 'node:test';
import {corridor} from '../site/city2d-corridors.js';
import {streetTop, blockKey} from '../site/city2d-grid.js';
import {corridorFlow} from '../site/city2d-boulevard.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';
import {certifiedArterialSample, paintedHullMargins} from './city2d-arterial-edge-hull.mjs';

assert.equal(process.env.CITY_NATIONAL,'1','Use national-map geometry');
const i=9397,j=11596,route='a11596/1/1/-1';
const tile={i,j,avenue:corridor(i,j),x:i*840,y:streetTop(j),key:blockKey(i,j),place:{city:0}};
assert.equal(tile.key,241552481);
const actor=t=>{
 const car=corridorFlow(tile,t).find(v=>v.route===route);
 assert.equal(car?.shape,'v-med');return car;
};
test('the same real car clears painted centre-lines along the certified prefix',()=>{
 const from=actor(9274),to=actor(10774);
 const motion=createAmbientMotion(),cfg={world:{at:()=>tile},footprint:roadVehicleFootprint};
 motion([from],9274,cfg);
 const [chord]=motion([to],10774,cfg);
 const safer=certifiedArterialSample(tile,from,to,1500);
 assert.equal(chord.route,route);
 assert.ok(paintedHullMargins(chord,tile)[0]<-7.9);
 assert.equal(safer?.route,route);
 assert.ok(safer?.upperDistance>47 && safer.upperDistance<=52);
 assert.ok(safer.pose.x<from.x);
 assert.ok(safer.centrelineLowerBound[0]>15.8 && safer.centrelineLowerBound[1]>.66);
});
test('from a clear hold point, guard rejects a forward interval; nominal route itself is invalid',()=>{
 const before=actor(10000),later=actor(10180);
 assert.ok(paintedHullMargins(before,tile).every(m=>m>0));
 assert.equal(certifiedArterialSample(tile,before,later,180),null);
 assert.ok(paintedHullMargins(actor(10200),tile)[0]<-1.3);
 assert.ok(paintedHullMargins(actor(11000),tile)[0]<-18);
 // This is geometry rejection, NOT a runtime stop/restart rule.
});
