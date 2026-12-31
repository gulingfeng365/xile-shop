import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {districtSites} from '../site/city2d-development.js';
import {onRoad} from '../site/city2d-streets.js';
import {avenues} from '../site/city2d-corridors.js';
import {spines} from '../site/city2d-network.js';
import {anchors} from '../site/city2d-grid.js';

test('street trees and their complete collision rectangles clear vehicle lanes',
 {skip:!districtSites.length&&'use CITY_NATIONAL=1'},()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const visited=new Set();
 let roots=0;
 function inspect(i,j){
  const tile=world.at(i*840,originY(j));
  if(!tile?.key||tile.lake||visited.has(tile.key))return;
  visited.add(tile.key);
  for(const [u,v] of tile.trees){
   roots++;
   assert.ok(tile.boxes.some(([x,y,w,h])=>x===u-11&&y===v-12&&w===22&&h===16),tile.key+' missing collider');
   for(const x of [u-11,u,u+11])for(const y of [v-12,v-4,v+4]){
    assert.equal(onRoad(tile,tile.x+x,tile.y+y),false,tile.key+' at '+u+','+v)
   }
  }
  for(const [x,y,w,h] of tile.boxes)if(w===22&&h===16)
   assert.ok(tile.trees.some(([u,v])=>u===x+11&&v===y+12),tile.key+' orphaned tree collision')
 }
 for(const {i,j} of districtSites)inspect(i,j);
 console.log('Construction blocks',visited.size,'trees',roots);
 assert.equal(visited.size,126);
 assert.equal(roots,1528,'keep all construction neighbourhood plantings');
 for(const {left,j} of avenues)for(let n=0;n<72;n++)inspect(left+n,j);
 for(const {i,top} of spines)for(let n=0;n<60;n++)inspect(i,top+n);
 for(const [u,v] of anchors)for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)inspect(u+i,v+j);
 console.log('Total blocks',visited.size,'trees',roots)
});
