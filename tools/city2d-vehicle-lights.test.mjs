import test from 'node:test';
import assert from 'node:assert/strict';
import {vehicleLights,beamFootprint} from '../site/city2d-vehicle-lights.js';
import {automobile,beams,models} from '../site/city2d-vehicles.js';
test('auto lights respond to scene darkness, not gear or brakes',()=>{
 assert.deepEqual(vehicleLights(0,{driving:true,reverse:true,brake:true}),{beam:'off',reversing:true,brake:true});
 assert.equal(vehicleLights(0,{driving:true,dark:true}).beam,'low');
 assert.equal(vehicleLights(1,{driving:true}).beam,'low');
 assert.equal(vehicleLights(2,{driving:true}).beam,'high');
 assert.deepEqual(vehicleLights(3,{driving:true,dark:true,reverse:true}),{beam:'off',reversing:true,brake:false});
 assert.deepEqual(vehicleLights(2,{reverse:true,brake:true}),{beam:'off',reversing:false,brake:false});
});
test('renderer paints farther narrower high beam from lamp edge and no beam for off',()=>{
 const [length,width]=models.sedan,low=beamFootprint('low',length,width),high=beamFootprint('high',length,width);
 assert.equal(high.start,low.start);assert.ok(high.end>low.end*1.6);assert.ok(high.spread<low.spread);
 const calls=[];
 const c=new Proxy({createLinearGradient:(...d)=>{calls.push(d);return {addColorStop(){}}}},{
  get:(o,k)=>o[k]??((...d)=>{if(k==='fill')calls.push('fill')})
 });
 beams(c,0,0,0,'sedan','off');assert.deepEqual(calls,[]);
 beams(c,0,0,0,'sedan','high');
 assert.deepEqual(calls,[[high.start,0,high.end,0],'fill','fill']);
});
test('car rear paints white reversing lamps and red braking in independent lens positions',()=>{
 const paints=[];
 const c=new Proxy({orbit:0,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{
  get:(o,k)=>o[k]??(k==='fill'?()=>paints.push(o.fillStyle):()=>{})
 });
 automobile(c,0,0,-Math.PI/2,'#2468b6',true,'compact',{reversing:true});
 assert.ok(paints.includes('#fff'));assert.ok(paints.includes('#ff432b'));
 paints.length=0;
 automobile(c,0,0,-Math.PI/2,'#2468b6',true,'compact',{reversing:false});
 assert.ok(!paints.includes('#fff'));assert.ok(paints.includes('#ff432b'));
});
