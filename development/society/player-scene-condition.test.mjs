import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneCondition,sceneInjury} from './player-scene-condition.mjs';
import {equipWorld63Armor,unequipWorld63Armor} from './world63-combat.mjs';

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

test('durability reports the same worn armor counted by the shield, including depleted slots',()=>{
 const legacy={health:83,vitals:{natural:12,protection:{key:'old-vest',max:12,durability:5}}};
 assert.deepEqual(sceneCondition(legacy,100).protection,{value:5,max:12});

 const helmet=equipWorld63Armor(legacy,'helmet-lv2');
 assert.equal(helmet.ok,true);
 assert.deepEqual(helmet.condition.protection,{value:21,max:28});
 assert.deepEqual(helmet.condition.shield,{value:33,max:58});
 const vested=equipWorld63Armor(helmet.actor,'vest-lv4').actor;
 const armed=equipWorld63Armor(vested,'riotshield').actor;
 assert.deepEqual(sceneCondition(armed,100).protection,{value:66,max:66});
 const spent={...armed,vitals:{...armed.vitals,armor:{
  head:{...armed.vitals.armor.head,durability:0},
  torso:{...armed.vitals.armor.torso,durability:0}
 },riotShield:{...armed.vitals.riotShield,durability:0}}};
 assert.deepEqual(sceneCondition(spent,100).protection,{value:0,max:66});
 assert.deepEqual(sceneCondition(spent,100).shield,{value:12,max:96});
 const withoutHelmet=unequipWorld63Armor(spent,'head').actor;
 assert.deepEqual(sceneCondition(withoutHelmet,100).protection,{value:0,max:50});
 const withoutVest=unequipWorld63Armor(withoutHelmet,'torso').actor;
 assert.deepEqual(sceneCondition(withoutVest,100).protection,{value:5,max:32});
 const legacyOnly=unequipWorld63Armor(withoutVest,'shield').actor;
 assert.deepEqual(sceneCondition(legacyOnly,100).protection,{value:5,max:12});
 assert.equal(legacy.vitals.protection.durability,5);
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

test('mixed armor honors the same per-slot precedence as actual damage',async()=>{
 const {resolveWorld63Damage}=await import('./world63-damage-rules.mjs');
 const head={key:'helmet-lv2',max:16,durability:4};
 const vest={key:'old-vest',max:12,durability:5};
 const actor={health:100,vitals:{natural:0,protection:vest,armor:{head}}};
 const read=(armor,protection=vest)=>sceneCondition({vitals:{natural:0,armor,protection}},0).protection;
 assert.deepEqual(read({head}),{value:9,max:28});
 assert.deepEqual(sceneCondition(actor,0).shield,{value:9,max:58});
 const hit=resolveWorld63Damage(actor,{weapon:'pistol',location:'chest',damage:5});
 assert.equal(hit.absorbed.armor,5);
 assert.deepEqual(sceneCondition(hit.actor,0).protection,{value:4,max:28});
 assert.equal(vest.durability,5);
 for(const torso of [null,{...vest,durability:-1}])
  assert.deepEqual(read({head,torso}),{value:4,max:16});
 assert.equal(read({torso:null}),undefined);
 assert.deepEqual(read({head},{...vest,slot:'head'}),{value:4,max:16});
 assert.deepEqual(read({head},{...vest,location:'thigh'}),{value:9,max:28});
 assert.equal(read({legs:null},{...vest,slot:'leg'}),undefined);
});

test('water rescue exposes only a committed flag for the current life and time',()=>{
 const rescue={cid:'self',generation:2,kind:'water',stage:'assisted-return',at:55};
 const sceneHazard={cid:'self',generation:2,processedAt:55,rescue};
 const p={cid:'self',generation:2,health:1,sceneHazard};
 assert.equal(sceneCondition(p,55).waterRescue,undefined);
 const projected=sceneCondition(p,55,true);
 assert.equal(projected.waterRescue,'assisted-return');
 assert.equal(projected.injury,'requires-care');
 for(const key of ['sceneHazard','cid','generation','at','rescue'])assert.equal(Object.hasOwn(projected,key),false);
 for(const [invalid,time] of [
  [p,54],[{...p,cid:'other'},55],[{...p,generation:3},55],
  [{...p,health:35},55],[{...p,lifeStatus:'deceased'},55],
  [{...p,sceneHazard:{...sceneHazard,generation:1}},55],
  [{...p,sceneHazard:{...sceneHazard,rescue:{...rescue,generation:1}}},55],
  [{...p,sceneHazard:{...sceneHazard,rescue:undefined},lakeExposure:{...rescue,rescue:'assisted-return'}},55],
 ])assert.equal(sceneCondition(invalid,time,true).waterRescue,undefined);
});
