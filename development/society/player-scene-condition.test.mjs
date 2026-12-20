import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneCondition,sceneInjury} from './player-scene-condition.mjs';

test('ability belongs to the current character and time; stats remain read-only',()=>{
 const actor={cid:'life-2',generation:2,health:100};
 const swim={actorCid:'life-2',generation:2,trained:true,certifiedAt:50};
 assert.deepEqual(sceneCondition(actor,0),{health:{value:100,max:100},shield:{value:30,max:30},swimTrained:false});
 assert.equal(sceneCondition({...actor,swimming:swim},30).swimTrained,false);
 assert.equal(sceneCondition({...actor,swimming:swim},50).swimTrained,true);
 assert.equal(sceneCondition({...actor,cid:'life-3',swimming:swim},50).swimTrained,false);
 assert.equal(sceneCondition({...actor,generation:3,swimming:swim},50).swimTrained,false);
 assert.deepEqual(actor,{cid:'life-2',generation:2,health:100});
});

test('missing meters read as healthy; malformed meters do not self-repair; ageing clamps valid shield',()=>{
 assert.deepEqual(sceneCondition({},0),{health:{value:100,max:100},shield:{value:30,max:30},swimTrained:false});
 assert.equal(sceneCondition({health:-20,vitals:{natural:99}},0).health,null);
 assert.equal(sceneCondition({health:-20,vitals:{natural:99}},0).shield,null);
 assert.deepEqual(sceneCondition({fitness:10,vitals:{natural:30}},0).shield,{value:22,max:22});
 assert.deepEqual(sceneCondition({vitals:{natural:15,protection:{key:'vest',max:12,durability:0}}},0).shield,{value:15,max:42});
 assert.deepEqual(sceneCondition({vitals:{natural:15,protection:{max:12,durability:8}}},0).shield,{value:15,max:30});
});

test('only a current, valid reduced health projects the ordinary injury band',()=>{
 for(const [health,band] of [[1,'requires-care'],[2,'major'],[40,'major'],[41,'minor'],[99,'minor'],[100,'none']]){
  assert.equal(sceneInjury(health),band);
  assert.equal(sceneCondition({health},0).injury,band==='none'?undefined:band);
 }
 for(const health of [undefined,0,-1,101,1.5,NaN,"1",null])assert.equal(sceneCondition({health},0).injury,undefined);
 for(const terminal of [{incident:{stage:'dead'}},{deceased:true},{lifeStatus:'deceased'}])
  assert.equal(sceneCondition({health:1,...terminal},0).injury,undefined);
});

test('water rescue exposes only a committed flag for the current life and time',()=>{
 const rescue={cid:'self',generation:2,kind:'water',stage:'assisted-return',at:55};
 const sceneHazard={cid:'self',generation:2,processedAt:55,rescue};
 const p={cid:'self',generation:2,health:1,sceneHazard};
 const projected=sceneCondition(p,55);
 assert.equal(projected.waterRescue,'assisted-return');
 assert.equal(projected.injury,'requires-care');
 for(const key of ['sceneHazard','cid','generation','at','rescue'])assert.equal(Object.hasOwn(projected,key),false);
 for(const [invalid,time] of [
  [p,54],[{...p,cid:'other'},55],[{...p,generation:3},55],
  [{...p,health:35},55],[{...p,lifeStatus:'deceased'},55],
  [{...p,sceneHazard:{...sceneHazard,generation:1}},55],
  [{...p,sceneHazard:{...sceneHazard,rescue:{...rescue,generation:1}}},55],
  [{...p,sceneHazard:{...sceneHazard,rescue:undefined},lakeExposure:{...rescue,rescue:'assisted-return'}},55],
 ])assert.equal(sceneCondition(invalid,time).waterRescue,undefined);
});
