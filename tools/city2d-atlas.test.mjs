import test from 'node:test';
import assert from 'node:assert/strict';
import {wards,villages,residentsAt} from '../site/city2d-atlas.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {lines} from '../site/city2d-transit.js';
test('ward and village doors remain accessible throughout the three regions',()=>{
 const world=expand(region(simulate(0)),0,()=>{}),homes=new Set(),workers=new Set();
 let doors=0,blocks=0;
 assert.equal(new Set([...wards,...villages].map(x=>x.name)).size,210);
 for(const area of [...wards,...villages]){
  const radius=area.village?2:6,end=area.village?3:6;
  assert.ok(lines.some(l=>l.path.includes(area.name)));
  for(let i=area.i-radius;i<area.i+end;i++)for(let j=area.j-radius;j<area.j+end;j++){
   const tile=world.at(i*width,originY(j));
   if(!tile.place?.area)continue;
   blocks++;
   for(const p of residentsAt(area,i,j,0))homes.add(p.id);
   for(const p of residentsAt(area,i,j,12))workers.add(p.id);
   for(const [key,[x,y]] of Object.entries(tile.stops)){
    const u=x-tile.x,v=y-tile.y;
    if(key.startsWith('road-'))doors++;
    assert.ok(!tile.boxes.some(([a,b,w,h])=>u>=a-8&&u<=a+w+8&&v>=b-8&&v<=b+h+8),key)
   }
  }
 }
 const commuters=[...workers].filter(k=>homes.has(k)).length;
 assert.ok(doors>30000&&commuters>100000);
 console.log({doors,blocks,commuters})
})
import {apartment} from '../site/city2d-atlas.js';
test('every rental is an actual walkable residential building',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 for(const index of wards.keys()){
  const {i,j,id}=apartment(index),tile=world.at(i*width,originY(j));
  assert.equal(world.venues.get(id)?.use,'residential',id);
  assert.ok(tile.stops[id])
 }
})
