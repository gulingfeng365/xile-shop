import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {outsideCrowd} from '../site/city2d-crowd.js';
import test from 'node:test';
import assert from 'node:assert/strict';
test('original four-lot streets keep both waiting passengers and six walking slots on clear pavements',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const map=region(simulate(0));
 map.at(coreX,coreY).stops=streetStops;
 expand(map,0,()=>{});
 let blocks=0,road=0,blocked=0,stationary=0;
 for(const tile of map.tiles.values()){
  if(!tile.key||tile.place||tile.lake||tile.avenue||tile.wilderness||!tile.lots.some(l=>!l.site&&l.use))continue;
  blocks++;
  const ranges=new Map();
  for(let t=0;t<1728;t+=tile.key===2?1:37){
   const people=outsideCrowd(tile,t*1000,9,false,true);
   for(const p of people){
    if(pedestrianRoadPlace(tile,p.x,p.y)==='road')road++;
    if(blocker('street',p.x,p.y,map,true))blocked++;
    const r=ranges.get(p.id)??{x:p.x,y:p.y,d:0};
    r.d=Math.max(r.d,Math.hypot(r.x-p.x,r.y-p.y));
    ranges.set(p.id,r);
   }
  }
  for(let slot=2;slot<10;slot++){
   const r=ranges.get(tile.key+'-'+slot);
   assert.ok(r,tile.key+'-'+slot);
   if(slot>=4&&r.d<25)stationary++;
  }
 }
 assert.ok(blocks>=363);
 assert.deepEqual({road,blocked,stationary},{road:0,blocked:0,stationary:0});
});
