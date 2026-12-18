import assert from 'node:assert/strict';
import test from 'node:test';
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';

test('ordinary visible missed sample survives once without reviving during transition',()=>{
 const world={},vehicle={route:'regular-route',x:120,y:50,angle:0};
 const options={world,continuityScope:'same-scene',footprint:v=>({...v,c:1,s:0,halfLength:20,halfWidth:10}),isGapVisible:()=>true};
 const run=({next=1016,over={},car={}}={})=>{
  const animate=createAmbientMotion();
  assert.equal(animate([{...vehicle,...car}],1000,options).length,1);
  const held=animate([],next,{...options,...over});
  assert.equal(animate([],next+16,options).length,0);
  return held;
 };
 assert.deepEqual(run(),[{...vehicle,visualGap:true}]);
 assert.deepEqual(run({next:1000}),[]);
 assert.deepEqual(run({next:1200}),[]);
 assert.deepEqual(run({over:{world:{}}}),[]);
 assert.deepEqual(run({over:{continuityScope:'new-scene'}}),[]);
 assert.deepEqual(run({over:{continuityScope:null}}),[]);
 assert.deepEqual(run({over:{isGapVisible:()=>false}}),[]);
 assert.deepEqual(run({car:{brake:true}}),[]);
 assert.deepEqual(run({car:{bus:true}}),[]);
});
