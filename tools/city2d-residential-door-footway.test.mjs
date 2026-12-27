import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
import {layouts} from '../site/city2d-jobs.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=()=>expand(region(simulate(0)),0,()=>{});
const old=[
 ['road-966293242',[7893660,8350176],[7893519,8350206,282,131]],
 ['road-966293246',[7894655,8350268],[7894354,8350206,280,131]],
 ['road-966293250',[7895340,8350176],[7895199,8350206,282,131]]
];
function checkEntrance(world,tile,lot){
 const p=tile.stops[lot.plotId],point=p.slice(0,2);
 assert.equal(world.at(...point),tile);
 assert.equal(blocker('street',...point,world,true),undefined);
 for(const [dx,dy] of [[0,0],[-4,0],[4,0],[0,-4],[0,4]])
  assert.equal(pedestrianRoadPlace(tile,point[0]+dx,point[1]+dy),null);
 // Pointer/entry and actual wall facade agree; no detached destination pin.
 const u=point[0]-tile.x,v=point[1]-tile.y;
 const d=lot.facing==='N'?lot.v-lot.footprint-v:lot.facing==='S'?v-lot.v:
  lot.facing==='E'?u-lot.u-lot.w/2:lot.u-lot.w/2-u;
 assert.ok(d>=20&&d<=30);
 if(['N','S'].includes(lot.facing))assert.equal(u,lot.u);
 else assert.equal(v,lot.v-lot.footprint/2);
 return point;
}
test('five real employees retain three home addresses, wall bounds and safe entry points',()=>{
 const w=map(),fresh=map();
 for(const [id,prior,box] of old){
  const t=w.at(...prior),l=t.lots.find(l=>l.plotId===id);
  assert.equal(l.use,'residential');
  assert.equal(pedestrianRoadPlace(t,...prior),'road','original traffic lane remains a road');
  const fixed=checkEntrance(w,t,l);
  assert.notDeepEqual(fixed,prior);
  assert.deepEqual(t.stops[id].slice(2),['杏花里','进入杏花里',box]);
  assert.ok(t.boxes.some(b=>JSON.stringify(b.slice(0,4))===JSON.stringify([box[0]-t.x,box[1]-t.y,box[2],box[3]])));
  assert.deepEqual(fresh.at(...fixed).stops[id],t.stops[id]);
  assert.equal(fresh.at(...fixed).lots.find(l=>l.plotId===id).facing,l.facing);
 }
});
test('the same generated geometry repairs fifteen known lane-facing houses across five cities, but leaves a safe address alone',()=>{
 const w=map(),orientations=new Set();let checked=0;
 for(const city of [0,1,3,5,12])for(const [i,j] of layouts[city].slice(0,3)){
  const t=w.at(i*width,originY(j)+10),l=t.lots.find(l=>l.use==='residential');
  checkEntrance(w,t,l);orientations.add(l.facing);checked++;
 }
 assert.equal(checked,15);assert.ok(orientations.size>1);
 const t=w.at(7893500,8346980);
 assert.deepEqual(t.stops['road-965959977'],[7894104,8347136,t.stops['road-965959977'][2],t.stops['road-965959977'][3],[7893974,8346972,260,141]]);
 assert.equal(t.lots.find(l=>l.plotId==='road-965959977').facing,'S');
});
