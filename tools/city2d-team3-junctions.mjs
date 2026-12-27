// CITY_NATIONAL=1 node tools/city2d-team3-junctions.mjs [--check] [--all]
// Run before and after the optional, separately reviewed junctions.patch.
// Do not clear junctions set by works, or sample a neighbouring tile through
// the generator while it is still constructing the original one.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {national,localLane} from '../site/city2d-grid.js';
import {expand} from '../site/city2d-roam.js';
import {wards} from '../site/city2d-atlas.js';
import {corridor} from '../site/city2d-corridors.js';
import {planRoads} from '../site/city2d-network.js';
import {originY,region,simulate,width} from '../site/city2d-region.js';
import {countryClass,onRoad,roadCenter,throughLane} from '../site/city2d-streets.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';

assert.ok(national,'CITY_NATIONAL=1');
const check=process.argv.includes('--check');
const audited=[
 [9397,11584,-1],[9402,11582,1],[9432,11584,-1],[9437,11582,1],[9467,11584,-1],
 [9402,11597,-1],[9407,11595,1],[9437,11597,-1],[9442,11595,1],
 [8317,10885,-1],[8347,10885,1],[8352,10885,-1],[8357,10883,1],
 [8342,10901,-1],[8347,10899,1],[8377,10901,-1],[8382,10899,1]
];
const survey=[],all=process.argv.includes('--all');
for(const area of wards)for(let i=area.i-6;i<area.i+6;i++)for(let j=area.j-6;j<area.j+6;j++){
 // planRoads only selects local closures inside an urban area. A real
 // civic site, a canal collector or a construction record may override it.
 const plan=planRoads(i,j,{area},corridor(i,j));
 if(plan?.closed)survey.push([i,j]);
}
assert.equal(wards.length,1890);
assert.equal(survey.length,8086);
for(const year of [0,12]){
 const world=expand(region(simulate(0)),year,()=>{}),digest=createHash('sha256');
 const block=(i,j)=>world.at(i*width,originY(j));
 const missing=[],failed=[];
 const stats={year,pairs:0,plots:0,doors:0,positions:0};
 function checkEnd(i,j){
  const tile=block(i,j),d=tile.network?.closed;
  if(!d)return;
  if(block(i,j+d)?.network?.closed!==-d)missing.push([i,j,d]);
  else if(d===1)stats.pairs++;
  const x=tile.x+420,y=tile.y+tile.dy+280;
  assert.ok(!onRoad(tile,x,y+d*104)&&onRoad(tile,x,y-d*104),i+','+j);
 }
 if(all&&year===0){
  // Also include the actual occupied plots that supersede the street plan.
  const ids=new Set(),towers=Array(63).fill(0);
  let tiles=0;
  for(const ward of wards){
   for(let i=ward.i-6;i<ward.i+6;i++)for(let j=ward.j-6;j<ward.j+6;j++){
    checkEnd(i,j);
    tiles++;
    for(const lot of block(i,j).towers??[]){
     assert.ok(lot.tower.floors>=12&&lot.tower.floors<=36);
     assert.ok(!ids.has(lot.plotId),lot.plotId);
     ids.add(lot.plotId);
     towers[ward.city]++;
    }
   }
   if(ward.n===29)console.log('surveyed',ward.city,tiles,towers[ward.city],stats.pairs,missing.length);
  }
  assert.equal(tiles,272160);
  assert.ok(towers.every(n=>n>0));
  console.log('tiles',tiles,'towers',ids.size,'cities',towers.length);
 }else for(const [i,j] of survey)checkEnd(i,j);
 // The old ten-city map used negative rows. Sample the same three road
 // surfaces inside the national map, where the northern boundary is row 0.
 const surfaces=new Set();
 for(let j=-25;j<=25;j++){
  const t=world.at(8095130,8401240+j*720);
  if(!t.rural)continue;
  surfaces.add(countryClass(Math.round(t.y/720)));
  for(const u of [1,419,839])for(const sign of [-1,1]){
   const v=throughLane(t,u,sign);
   assert.equal(v,t.dy+280+sign*localLane/2);
   assert.ok(onRoad(t,t.x+u,t.y+v));
  }
 }
 assert.deepEqual(surfaces,new Set(['collector','gravel','access']));
 // The 17 surveyed seams must retain the same properties, plots, doors
 // and stop coordinates. Test a compact car on both lanes, across the seam.
 for(const [i,j,d] of audited){
  const tile=block(i,j),other=block(i,j+d);
  for(const t of [tile,other]){
   const lots=t.lots.map(l=>[l.plotId,l.u,l.v,l.w,l.footprint,l.facing,l.use,l.name]);
   const doors=Object.entries(t.stops??{}).map(([id,[x,y,name]])=>[id,x,y,name]);
   stats.plots+=lots.length;
   stats.doors+=doors.length;
   digest.update(JSON.stringify([t.key,t.fourLane,t.busCourt,lots,doors]));
  }
  assert.ok(other.avenue||Number.isInteger(other.place?.n)&&!other.place?.area);
  for(const direction of [-1,1]){
   let first;
   const seam=tile.y+(d>0?560+tile.dy:0),cy=tile.y+tile.dy+280;
   for(let y=cy;d*(y-seam)<=100;y+=2*d){
    const t=world.at(tile.x+420,y),v=y-t.y;
    const x=t.x+(t.avenue?420:roadCenter(t,v))-direction*localLane/2;
    const paved=onRoad(t,x,y),clear=clearDriveHull(world,models.compact,x,y,direction*Math.PI/2);
    if(!first&&(!paved||!clear))first={i,j,d,direction,x,y,paved,clear};
    stats.positions++;
   }
   if(first)failed.push(first);
  }
 }
 stats.digest=digest.digest('hex');
 console.log(JSON.stringify({...stats,missing:missing.length,failed:failed.length,first:failed[0]}));
 assert.equal(stats.digest,'adee18711125e3bc94eca7ae2c252aa5538d252654d9feb7d079bf807015f753',
  'plots, stops or building entrances on the audited links changed');
 assert.equal(stats.pairs,4033);
 if(check){
  assert.deepEqual(missing,[]);
  assert.deepEqual(failed,[]);
 }else{
  assert.deepEqual(missing,audited);
  assert.equal(failed.length,2*audited.length);
 }
}
