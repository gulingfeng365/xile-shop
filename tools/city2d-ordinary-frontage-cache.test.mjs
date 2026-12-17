import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {roomTile}=await import('../site/city2d-routine.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {apartment}=await import('../site/city2d-atlas.js');

const samples=[
 {id:'road-1096601895',side:'east',old:[8403990,9476440],next:[8404141,9476348]},
 {id:'road-277338719',side:'west',old:[4844915,2396840],next:[4844759,2396748]},
 {id:'road-890730573',side:'north',old:[8932356.5,7697160],next:[8932356.5,7696842]}
];

test('old outside save addresses rebuild the same three doors after a real LRU unload and reversed reload',()=>{
 const street=new Map(),evicted=new Set(),adds=new Map();
 const world=expand(region(simulate(0)),0,(tile,add)=>{
  for(const [id,stop] of Object.entries(tile.stops)){
   if(add){street.set(id,stop);adds.set(id,(adds.get(id)||0)+1)}
   else{street.delete(id);evicted.add(id)}
  }
 });
 const rental=apartment(0);
 function rentSnapshot(){
  const tile=world.at(rental.i*width,originY(rental.j));
  assert.equal(tile.lots.find(l=>l.plotId===rental.id).frontage,undefined);
  return structuredClone(tile.stops[rental.id])
 }
 function snapshot(tile,id){
  const lot=world.venues.get(id),stop=street.get(id);
  assert.equal(lot,tile.lots.find(l=>l.plotId===id));
  assert.equal(stop,tile.stops[id]);
  return structuredClone({lot,stop,boxes:tile.boxes,
   rest:Object.fromEntries(Object.entries(tile.stops).filter(([key])=>key!==id))})
 }
 const leaseDoor=rentSnapshot(),initial=new Map();
 for(const sample of samples){
  const tile=world.at(...sample.old); // an actual prior resident save at the former south door
  assert.equal(tile,world.at(...sample.next));
  assert.equal(tile,roomTile(world,sample.id+':1'));
  assert.deepEqual(street.get(sample.id).slice(0,2),sample.next);
  assert.equal(world.venues.get(sample.id).frontage.side,sample.side);
  initial.set(sample.id,{tile,values:snapshot(tile,sample.id)})
 }
 // The ordinary 256-entry LRU must actually evict the registered tiles;
 // reusing a warmed map or merely re-creating a renderer would not prove it.
 for(let n=0;n<270;n++)assert.ok(world.at((9600+n)*width,originY(11580)));
 for(const sample of samples){
  assert.ok(evicted.has(sample.id));
  assert.equal(street.has(sample.id),false);
  assert.equal(world.venues.has(sample.id),false);
  assert.equal(roomTile(world,sample.id+':1'),undefined);
 }
 for(const sample of [...samples].reverse()){
  const rebuilt=world.at(...sample.old),prior=initial.get(sample.id);
  assert.notEqual(rebuilt,prior.tile);
  assert.deepEqual(snapshot(rebuilt,sample.id),prior.values);
  assert.equal(adds.get(sample.id),2);
  assert.equal(roomTile(world,sample.id+':1'),rebuilt);
  assert.equal(blocker('street',...sample.next,world,true),undefined);
 }
 assert.deepEqual(rentSnapshot(),leaseDoor)
});
