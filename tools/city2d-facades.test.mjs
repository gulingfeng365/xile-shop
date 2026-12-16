import test from 'node:test';
import assert from 'node:assert/strict';
import {buildingSolid} from '../site/city2d-perspective.js';
import {footprint,homes,facadeHeight} from '../site/city2d-orbit.js';
import {groundPitch,heightFactor} from '../site/city2d-projection.js';
import {metre,coreX,coreY} from '../site/city2d-grid.js';
import {storeyMetres} from '../site/city2d-towers.js';
import {schools} from '../site/city2d-schools.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
const rise=heightFactor(groundPitch);
function check(tile,lot){
 const solid=buildingSolid(tile,lot);
 assert.equal(solid.x+solid.width/2,tile.x+lot.u);
 assert.equal(solid.y+solid.depth,tile.y+lot.v);
 assert.equal(solid.depth,footprint(lot));
 assert.ok(solid.width>0&&solid.height>0&&solid.depth>0);
 if(!lot.tower)assert.ok(Math.abs(solid.height*rise-facadeHeight(lot))<.01);
 return solid
}
test('Original street keeps the same fronts and origin across both cameras',()=>{
 for(const lot of homes){
  const s=check({x:coreX,y:coreY},lot);
  assert.equal(s.levels,({school:3,home:1,shop:1,bank:2,bus:1})[lot.plotId])
 }
});
test('Offices and apartments have physical storeys through floor 36',()=>{
 for(const use of ['office','residential'])for(let floors=12;floors<=36;floors++){
  const lot={u:160,v:303,w:228,h:150,use,tower:{floors}};
  const s=check({x:0,y:0},lot);
  assert.equal(s.levels,floors);
  assert.ok(Math.abs(s.height/metre-floors*storeyMetres(lot))<.001)
 }
});
test('All campus blocks use the same building coordinates, depth and elevation',{skip:!schools.length},()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 for(const q of schools){
  const tile=map.at(q.i*840,originY(q.j));
  for(const lot of tile.lots)if(lot.use)check(tile,lot)
 }
});
