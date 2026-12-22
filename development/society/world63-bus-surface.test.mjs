import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneSurface} from './world63-bus-surface.mjs';

const actor={uid:'u',cid:'c',generation:2};
const f={actor,epoch:{id:'x',at:3},expectedVersion:2,clock:{revision:1,motionMs:4,worldMs:5,paused:false}};
const body=id=>({id,x:42,y:15,c:1,s:0,halfLength:3,halfWidth:4,level:'surface'});
const source=k=>({...k,version:7,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},
 vehicles:[body('a')],parked:[body('b')],closures:[body('c')],
 pedestrians:[{...body('d'),actor},{...body('e'),actor:{...actor,generation:1}}],
 occupiedSeats:k.vehicleId?['v-city:1']:[]});
test('scene projects all layers, filters only the current actor and detaches mutable input',async()=>{
 let data;
 const read=sceneSurface(k=>{
  assert.ok(Object.isFrozen(k));assert.equal(k.actor,undefined);
  return data=source(k)
 });
 const s=await read(f,'bus');
 assert.deepEqual(s.bodies.map(b=>b.kind),['car','car','pedestrian','closure']);
 assert.equal(s.bodies.some(b=>b.actor||b.id),false);
 data.vehicles[0].x=0;data.occupiedSeats.pop();
 assert.equal(s.bodies[0].x,42);assert.deepEqual(s.occupiedSeats,['v-city:1']);
 assert.equal((await read({...f,actor:undefined},'bus')).bodies.length,5);
 assert.deepEqual((await read(f,null)).occupiedSeats,[])
});
for(const field of ['worldMs','motionMs','epoch','revision','worldVersion','vehicleId']){
 test('reject mismatched '+field,async()=>{
  const read=sceneSurface(k=>({...source(k),[field]:0}));
  assert.equal(await read(f,'bus'),null)
 })
}
for(const group of ['vehicles','parked','pedestrians','closures','seats']){
 test('missing '+group+' is not an empty road or an empty bus',async()=>{
  const read=sceneSurface(k=>{const s=source(k);delete s.coverage[group];return s});
  assert.equal(await read(f,'bus'),null)
 })
}
test('reject ambiguous occupants, invalid geometry, missing lists and invented availability',async()=>{
 for(const patch of [{vehicles:null},{closures:[body('a')]},{parked:[{...body('p'),c:0}]},
  {vehicles:[{...body('v'),halfLength:-1}]},{availableSeats:[]},{occupiedSeats:['a','a']},
  {pedestrians:[{...body('p'),actor},{...body('q'),actor}]},{version:-1}]){
  assert.equal(await sceneSurface(k=>({...source(k),...patch}))(f,'bus'),null)
 }
 assert.equal(await sceneSurface(()=>{throw Error('offline')})(f,'bus'),null)
});
