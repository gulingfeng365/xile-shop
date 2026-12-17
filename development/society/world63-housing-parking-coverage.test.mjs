import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {parkingBays} from '../../site/city2d-streets.js';
import {sunnyMallId} from '../../site/city2d-enterprise.js';

const world=()=>{assert.equal(process.env.CITY_NATIONAL,'1');const w=region(simulate(0));expand(w,0,()=>{});return w};
test('national leases resolve exact doorway IDs; same-block public markings are not a private lot',()=>{
 const w=world(),doorIds=new Set(),publicMarks=new Set();let covered=0;
 for(let unit=0;unit<wards.length;unit++){
  const a=apartment(unit),tile=w.at(a.i*width,originY(a.j));
  const door=tile.stops[a.id];assert.ok(Array.isArray(door)&&door.slice(0,2).every(Number.isFinite));
  assert.ok(!doorIds.has(a.id));doorIds.add(a.id);
  const bays=parkingBays(tile);if(bays.length)covered++;
  for(const p of bays){
   assert.equal(Object.hasOwn(p,'owner'),false);assert.equal(Object.hasOwn(p,'occupied'),false);
   publicMarks.add([tile.x+p.x,tile.y+p.y,p.dir].join(':'))
  }
 }
 assert.deepEqual([doorIds.size,covered,publicMarks.size],[1890,229,252])
});
test('official mall keeps its own doorway, but only neighboring blocks have markings',()=>{
 const w=world(),x=7842040,y=8347160,center=w.at(x,y),i=column(x),j=row(y);
 assert.deepEqual(center.stops[sunnyMallId].slice(0,3),[x,y,'晴日商场']);
 assert.equal(parkingBays(center).length,0);
 const neighbors=[];
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
  const tile=w.at((i+dx)*width,originY(j+dy));
  for(const p of parkingBays(tile))neighbors.push([tile.x+p.x,tile.y+p.y,p.dir])
 }
 assert.deepEqual(neighbors,[[7842885,8346594,-1],[7842901,8347326,1],[7843022.5,8347326,1]])
});
