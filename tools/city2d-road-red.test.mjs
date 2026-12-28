import test from 'node:test';
import assert from 'node:assert/strict';
import {ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {national,coreI,coreJ} from '../site/city2d-grid.js';
for(const axis of [0,1])for(const d of [-1,1])test('stop before paint, protect exit, clear committed tail '+axis+'/'+d,()=>{
 const node={x:0,y:0,bars:[190,190],widths:[144,144],signal:true};
 const tile={dy:160,streetSection:()=>({mix:0})};
 const guard=n=>ordinaryApproachGuard(new Map([[tile,{node,lights:[n,n]}]]));
 const actor={axis,d,route:(axis?'v':'h')+'125/-859/'+d};
 const body=(front,lane=36)=>({x:axis?-lane*d:(front-43)*d,y:axis?(front-43)*d:lane*d,
  halfLength:43,halfWidth:18,c:axis?0:d,s:axis?d:0,level:'surface'});
 for(const red of [0,1]){
  assert.equal(guard(red)(actor,body(-200),body(-193)),false);
  assert.equal(guard(red)(actor,body(-193),body(-189)),false);
  assert.equal(guard(red)(actor,body(-184),body(-148)),true);
  assert.equal(guard(red).admit(actor,body(-140),[],[],false),false)
 }
 const green=guard(2);
 assert.equal(green(actor,body(-202),body(-180)),true);
 assert.equal(green(actor,body(-202),body(-180),[body(230,108)]),false);
 assert.equal(green(actor,body(-202),body(-180),[],[{to:body(239)}]),false);
 assert.equal(green(actor,body(-202),body(-180),[body(490)]),true)
});
test('Silver Avenue final traffic crosses under staggered clocks',{skip:!national},async()=>{
 const {run}=await import('./city2d-road-junction.mjs');
 const r=run(coreI+1,coreJ-1,12,60,1800000000000,135);
 assert.ok(r.signal&&r.entry>=12&&r.exit>=12,JSON.stringify(r));
 for(const k of ['red','busRed','insideSpawn','lost','stall'])assert.equal(r[k],0,JSON.stringify(r))
})
