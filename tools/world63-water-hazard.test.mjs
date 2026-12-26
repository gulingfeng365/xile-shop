import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {world63LifePolicy} from '../development/society/world63-life-policy.mjs';
import {applyWorld63SceneVitals} from '../development/society/world63-scene-vitals.mjs';
import {
 applyWorld63WaterHazard,classifyLakeSample,classifyTrustedWater,needsWaterRescue,
 readWaterExposure,world63WaterHazardRules
} from '../development/society/world63-water-hazard.mjs';
import {parkLakeSurface} from '../site/city2d-geometry.js';

const minute=60_000;
const person={cid:'water-hazard-fixture',generation:2,health:100,fitness:50};
const clockAt=at=>({paused:false,rate:50,worldMs:at});
const trainedSwim=actor=>({actorCid:actor.cid,generation:actor.generation??1,trained:true,certifiedAt:0});

function proof(actor,fields){
 return {cid:actor.cid,generation:actor.generation??1,kind:'water',...fields};
}
function applyWater(actor,fields,clock=clockAt(fields.at),policy=world63LifePolicy){
 return applyWorld63WaterHazard(actor,proof(actor,fields),clock,policy);
}
function applyScene(actor,fields,clock=clockAt(fields.at),policy=world63LifePolicy){
 return applyWorld63SceneVitals(actor,proof(actor,fields),clock,policy);
}
function swim(actor,samples,apply=applyWater){
 return samples.reduce((current,sample)=>apply(current,sample).actor,actor);
}

test('untrained deep-lake exposure damages after five minutes; trained swimmers wait thirty',()=>{
 const untrained={...person,vitals:{natural:0}};
 const trained={...untrained,swimming:trainedSwim(untrained)};
 const five=[{sequence:1,from:0,at:2*minute,depth:'deep'},{sequence:2,from:2*minute,at:5*minute,depth:'deep'}];
 const afterUntrained=swim(untrained,five);
 const afterTrained=swim(trained,five);
 assert.equal(afterUntrained.health,88);
 assert.equal(afterTrained.health,100);
 assert.equal(afterUntrained.lakeExposure.exposure,0);
 assert.equal(afterTrained.lakeExposure.exposure,5*minute);
 const thirty=swim(trained,[
  {sequence:1,from:0,at:6*minute,depth:'deep',lake:true},
  {sequence:2,from:6*minute,at:12*minute,depth:'deep',lake:true},
  {sequence:3,from:12*minute,at:18*minute,depth:'deep',lake:true},
  {sequence:4,from:18*minute,at:24*minute,depth:'deep',lake:true},
  {sequence:5,from:24*minute,at:30*minute,depth:'deep',lake:true}
 ]);
 assert.equal(thirty.health,88);
 assert.equal(sceneCondition({...trained,swimming:{...trained.swimming,generation:1}},0).swimTrained,false);
 assert.equal(swim({...trained,swimming:{...trained.swimming,generation:1}},five).health,88);
});

test('leaving deep water, shore time and decorative ponds reset uninterrupted exposure',()=>{
 const start={...person,vitals:{natural:0}};
 const held=applyWater(start,{sequence:1,from:0,at:4*minute,depth:'deep'}).actor;
 assert.equal(held.lakeExposure.exposure,4*minute);
 assert.equal(held.health,100);
 const shore=applyWater(held,{sequence:2,from:4*minute,at:5*minute,depth:'shore'}).actor;
 assert.equal(shore.lakeExposure.exposure,0);
 const resumed=applyWater(shore,{sequence:3,from:5*minute,at:9*minute,depth:'deep'}).actor;
 assert.equal(resumed.health,100);
 assert.equal(resumed.lakeExposure.exposure,4*minute);
 const dry=applyWater(held,{sequence:2,from:4*minute,at:4*minute+1,depth:'dry'}).actor;
 assert.equal(applyWater(dry,{sequence:3,from:4*minute+1,at:8*minute+1,depth:'deep'}).actor.health,100);
 const pond=applyWater(held,{sequence:2,from:4*minute,at:5*minute,depth:'deep',pond:true,surface:'荷塘'}).actor;
 assert.equal(pond.health,100);
 assert.equal(pond.lakeExposure.exposure,0);
 assert.equal(pond.lakeExposure.zone,'decorative-pond');
});

test('replayed, overlapping and late water ticks do not apply damage twice',()=>{
 const start={...person,vitals:{natural:0}};
 const first=applyWater(start,{sequence:1,from:0,at:5*minute,depth:'deep'});
 assert.equal(first.applied,true);
 assert.equal(first.actor.health,88);
 for(const replay of [
  {sequence:1,from:0,at:5*minute,depth:'deep'},
  {sequence:2,from:4*minute,at:6*minute,depth:'deep'},
  {sequence:2,from:5*minute,at:12*minute,depth:'deep'}
 ]){
  const again=applyWater(first.actor,replay);
  assert.equal(again.applied,false);
  assert.equal(again.actor,first.actor);
  assert.equal(again.actor.health,88);
 }
 const sceneFirst=applyScene(start,{sequence:1,from:0,at:5*minute,depth:'deep'});
 const sceneReplay=applyScene(sceneFirst.actor,{sequence:1,from:0,at:5*minute,depth:'deep'});
 assert.equal(sceneReplay.reason,'stale-or-replayed');
 assert.equal(sceneReplay.actor.health,88);
});

test('water loss spends natural shield before HP, ignores worn gear, and floors HP at 1 with rescue',()=>{
 const geared={...person,health:20,vitals:{natural:5,protection:{key:'lake-coat-fixture',max:12,durability:12}}};
 const first=applyWater(geared,{sequence:1,from:0,at:5*minute,depth:'deep',lake:true});
 assert.equal(first.actor.vitals.natural,0);
 assert.equal(first.actor.health,13);
 assert.equal(first.actor.vitals.protection.durability,12);
 assert.equal(first.injury,'major');
 assert.equal(needsWaterRescue(first.actor),false);
 const second=applyWater(first.actor,{sequence:2,from:5*minute,at:10*minute,depth:'deep',lake:true});
 assert.equal(second.actor.health,1);
 assert.equal(second.injury,'requires-care');
 assert.equal(second.actor.deceased,undefined);
 assert.equal(second.actor.incident,undefined);
 assert.equal(second.actor.lifeStatus,undefined);
 assert.equal(needsWaterRescue(second.actor),true);
 assert.equal(second.rescue.stage,world63WaterHazardRules.rescueStage);
 assert.equal(second.actor.sceneHazard.rescue.stage,'assisted-return');
 assert.equal(second.actor.lakeExposure.rescue,'assisted-return');
 assert.equal(second.actor.waterRescue,undefined);
 const third=applyWater(second.actor,{sequence:3,from:10*minute,at:15*minute,depth:'deep',lake:true});
 assert.equal(third.actor.health,1);
 assert.equal(needsWaterRescue(third.actor),true);
 const recovered=applyScene(third.actor,{kind:'care',sequence:1,at:16*minute,care:'assisted-recovery'});
 assert.equal(recovered.actor.health,36);
 assert.equal(needsWaterRescue(recovered.actor),false);
 assert.equal(recovered.actor.waterRescue,undefined);
 assert.equal(recovered.actor.sceneHazard.rescue,undefined);
 assert.equal(recovered.actor.lakeExposure.rescue,null);
});

test('decorative ponds and non-lake water never trigger drowning even when labeled deep',()=>{
 const pondTile={lake:false,pond:true,water:[75,580,200,90],x:0,y:0};
 const lakeTile={lake:true,water:parkLakeSurface,x:0,y:0};
 assert.equal(classifyLakeSample(pondTile,176,706),'decorative-pond');
 assert.equal(classifyLakeSample(lakeTile,420,343),'deep-lake');
 assert.equal(classifyLakeSample(lakeTile,420,430),'shore');
 assert.equal(classifyTrustedWater({depth:'deep',surface:'pond'}),'decorative-pond');
 assert.equal(classifyTrustedWater({depth:'deep',lake:false,water:true}),'decorative-pond');
 const start={...person,health:40,vitals:{natural:0}};
 for(const sample of [
  {sequence:1,from:0,at:5*minute,depth:'deep',pond:true},
  {sequence:1,from:0,at:5*minute,depth:'deep',decorative:true},
  {sequence:1,from:0,at:5*minute,depth:'deep',surface:'荷塘'},
  {sequence:1,from:0,at:5*minute,depth:'deep',lake:false,water:true},
  {sequence:1,from:0,at:5*minute,depth:'deep',tile:pondTile,x:176,y:706}
 ]){
  const result=applyWater(start,sample);
  assert.equal(result.applied,true);
  assert.equal(result.zone,'decorative-pond');
  assert.equal(result.actor.health,40);
  assert.equal(result.actor.vitals.natural,0);
  assert.equal(needsWaterRescue(result.actor),false);
 }
 const lake=applyWater(start,{sequence:1,from:0,at:5*minute,depth:'deep',tile:lakeTile,x:420,y:343});
 assert.equal(lake.zone,'deep-lake');
 assert.equal(lake.actor.health,28);
 const claimedDeepOnShore=applyWater(start,{
  sequence:1,from:0,at:5*minute,depth:'deep',tile:lakeTile,x:420,y:430
 });
 assert.equal(claimedDeepOnShore.zone,'shore');
 assert.equal(claimedDeepOnShore.actor.health,40);
});

test('old records without water-exposure fields use safe defaults and do not invent catch-up harm',()=>{
 const legacy={cid:'legacy-water-fixture',health:100};
 assert.deepEqual(readWaterExposure(legacy),{
  cid:'legacy-water-fixture',generation:1,exposure:0,trained:false,sequence:0,at:0,rescue:null
 });
 const first=applyWorld63WaterHazard(legacy,{
  cid:legacy.cid,generation:1,kind:'water',sequence:1,from:0,at:4*minute,depth:'deep'
 },clockAt(4*minute),world63LifePolicy);
 assert.equal(first.applied,true);
 assert.equal(first.actor.health,100);
 assert.equal(first.actor.vitals.natural,30);
 assert.equal(first.actor.lakeExposure.exposure,4*minute);
 const malformed={...person,lakeExposure:{exposure:'soon',trained:'yes'},sceneHazard:{water:{exposure:-4}}};
 const safe=applyWater(malformed,{sequence:1,from:0,at:4*minute,depth:'deep'});
 assert.equal(safe.applied,true);
 assert.equal(safe.actor.health,100);
 assert.equal(safe.actor.lakeExposure.exposure,4*minute);
 const missingShield={cid:person.cid,generation:2};
 const defaults=applyWater(missingShield,{sequence:1,from:0,at:5*minute,depth:'deep'});
 assert.equal(defaults.actor.health,100);
 assert.equal(defaults.actor.vitals.natural,18);
 const priorLife={...person,sceneHazard:{cid:'other-life',generation:1,processedAt:90*minute,
  water:{sequence:9,at:90*minute,exposure:4*minute,trained:false}}};
 const fresh=applyWater(priorLife,{sequence:1,from:0,at:4*minute,depth:'deep'});
 assert.equal(fresh.applied,true);
 assert.equal(fresh.actor.lakeExposure.exposure,4*minute);
 assert.equal(fresh.actor.health,100);
});

test('scene-vitals water proofs keep the same drowning contract and reject paused or client-shaped clocks',()=>{
 const start={...person,vitals:{natural:0,protection:{key:'protective-layer',max:25,durability:25}}};
 const trained={...start,swimming:trainedSwim(start)};
 const splits=[{sequence:1,from:0,at:2*minute,depth:'deep'},{sequence:2,from:2*minute,at:5*minute,depth:'deep'}];
 assert.equal(swim(start,splits,applyScene).health,88);
 assert.equal(swim(trained,splits,applyScene).health,100);
 assert.equal(swim(start,splits,applyScene).vitals.protection.durability,25);
 const paused=applyScene(start,{sequence:1,from:0,at:5*minute,depth:'deep'},{paused:true,rate:50,worldMs:5*minute});
 assert.equal(paused.applied,false);
 assert.equal(paused.actor,start);
});

test('stale or unbound saved rescue marks cannot transfer to a new character life',()=>{
 const old={cid:person.cid,generation:1,at:50,rescue:'assisted-return'};
 assert.equal(needsWaterRescue({...person,lakeExposure:old}),false);
 assert.equal(needsWaterRescue({...person,sceneHazard:{...old,water:old}}),false);
 assert.equal(needsWaterRescue({...person,sceneHazard:{cid:person.cid,generation:2,
  rescue:{kind:'water',stage:'assisted-return',cid:person.cid,generation:1,at:50}}}),false);
 assert.equal(needsWaterRescue({...person,lakeExposure:{...old,generation:2}}),true);
});

test('dual-phase water intervals use world time and retain the nonlethal recovery flow',()=>{
 const dual={protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:4,worldMs:5*minute,motionMs:90};
 const p={sequence:1,from:0,at:dual.worldMs,depth:'deep'};
 const start={...person,health:9,vitals:{natural:2}};
 const result=applyScene(start,p,dual);
 assert.equal(result.applied,true);
 assert.equal(result.actor.health,1);
 assert.equal(result.actor.vitals.natural,0);
 assert.equal(needsWaterRescue(result.actor),true);
 assert.equal(applyScene(result.actor,p,dual).applied,false);
 const care=applyScene(result.actor,{kind:'care',care:'assisted-recovery',sequence:1,at:p.at+1},
  {...dual,worldMs:p.at+1,motionMs:91});
 assert.equal(care.actor.health,36);
 assert.equal(needsWaterRescue(care.actor),false);
 assert.equal(applyWater(start,p,{...dual,worldMs:p.at-1,motionMs:10*minute}).applied,false);
 const swimmer={...start,swimming:trainedSwim(start)};
 assert.equal(applyWater(swimmer,p,dual).actor.health,9);
 assert.equal(applyScene(start,{...p,kind:'care',care:'assisted-recovery'},dual).applied,false);
 assert.equal(applyScene(start,{...p,kind:'contact',load:'light'},dual).applied,false);
});
test('alternate rate needs an active admitted dual-phase shape and the trusted policy',()=>{
 const start={...person};
 const dual={protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:4,worldMs:5*minute,motionMs:90};
 const p={sequence:1,from:0,at:dual.worldMs,depth:'deep'};
 for(const change of [{protocol:null},{rate:2},{motionMs:undefined},{revision:null},{motionMs:-1},{revision:2.3},{paused:true}]){
  for(const fn of [applyWater,applyScene])assert.equal(fn(start,p,{...dual,...change}).actor,start);
 }
 assert.equal(applyWater(start,p,dual,{}).applied,false);
 assert.equal(applyScene(start,p,{...clockAt(p.at),rate:1.5}).applied,false);
});
