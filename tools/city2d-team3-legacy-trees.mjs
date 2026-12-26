// CITY_NATIONAL=0 node tools/city2d-team3-legacy-trees.mjs [--check]
// Compare the two years before and after #507's xl32-legacy-road.patch.
// The snapshot covers the complete old main north-south street, not 63 cities.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {national,localLane} from '../site/city2d-grid.js';
import {expand,north,deep} from '../site/city2d-roam.js';
import {region,simulate,originY} from '../site/city2d-region.js';

assert.ok(!national,'CITY_NATIONAL=0');
const expected=new Map([
 [0,'2fe0e9533e2a6a63ffe297fc620e06a96d60d126405814d2dfa940ea047b8a1a'],
 [12,'3719cc6e4e46bc71d40f4d35f836c984682c42eb579121ba5a7da889a9429530']
]);
for(const [year,digest] of expected){
 const w=expand(region(simulate(0)),year,()=>{}),stamp=createHash('sha256');
 const stats={year,tiles:0,trees:0,trunksInLane:0,centreBlocked:0,doors:0,first:null};
 for(let j=-north;j<deep;j++){
  const t=w.at(420,originY(j));
  stats.tiles++;
  const trees=t.trees??[];
  stats.trees+=trees.length;
  const centre=t.boxes.find(([x,,width])=>x<=440&&x+width>=400);
  if(centre){stats.centreBlocked++;stats.first??=[j,centre]}
  for(const [u,v] of trees){
   if(Math.abs(u-420)>localLane+11||t.lake||t.place||t.avenue)continue;
   if(t.boxes.some(([x,y,a,b])=>x===u-11&&y===v-12&&a===22&&b===16))stats.trunksInLane++;
  }
  const doors=Object.entries(t.stops??{}).map(([k,[x,y,label]])=>[k,x,y,label]);
  stats.doors+=doors.length;
  stamp.update(JSON.stringify([t.key,t.lots.map(l=>[l.plotId,l.u,l.v,l.facing,l.use,l.name]),doors]));
 }
 console.log(stats);
 assert.equal(stats.tiles,11760);
 assert.equal(stamp.digest('hex'),digest,'plot coordinates, uses, facing or doors changed in year '+year);
 if(process.argv.includes('--check')){
  assert.equal(stats.trunksInLane,0);
  assert.equal(stats.centreBlocked,0);
 }
}
