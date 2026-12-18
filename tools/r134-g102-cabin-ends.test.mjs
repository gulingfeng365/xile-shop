import assert from 'node:assert/strict';
import test from 'node:test';
import {g102CabinEndYaw,g102CabinEndKey} from '../site/city2d-g102-cabin-ends.js';
import {transitCabinLocation} from '../site/city2d-rail-resume.js';

const pair=['喜乐西站','松泽湖站'];
function context([from,to]=pair){
 return {leg:{line:{name:'G102',mode:'高铁'},from,to},room:transitCabinLocation('高铁','G102',from,to)+':1',inside:true,windowSide:0,blocked:false,command:'row1'}
}
test('both legitimate room directions get the two opposite presentation-only row bearings',()=>{
 for(const direction of [pair,[...pair].reverse()]){
  const x=Object.freeze(context(direction));
  assert.equal(g102CabinEndYaw(x),0);assert.equal(g102CabinEndYaw({...x,command:'row8'}),180)
 }
});
test('does not accept another train, reverse room, window, exterior, paused controls or unknown end',()=>{
 const x=context(),other=context([...pair].reverse());
 for(const patch of [{room:other.room},{room:'street'},{inside:false},{windowSide:1},{blocked:true},{command:'locomotive'},
  {leg:{...x.leg,line:{name:'G101',mode:'高铁'}}}]){
  assert.equal(g102CabinEndYaw({...x,...patch}),null)
 }
});
test('Home/End only belongs to a valid focused rail view and respects text-entry and modifiers',()=>{
 assert.equal(g102CabinEndKey({code:'Home'},true),'row1');
 assert.equal(g102CabinEndKey({code:'End'},true),'row8');
 assert.equal(g102CabinEndKey({code:'Home'},false),null);
 for(const patch of [{repeat:true},{ctrlKey:true},{target:{tagName:'INPUT'}},{target:{isContentEditable:true}},{code:'KeyX'}])
  assert.equal(g102CabinEndKey({code:'Home',...patch},true),null)
});