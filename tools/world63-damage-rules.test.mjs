import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneCondition,sceneInjury,sceneVitals} from '../development/society/player-scene-condition.mjs';
import {
 resolveWorld63Damage,readWorld63LocationArmor,world63FistShieldDamage,world63DamageRules
} from '../development/society/world63-damage-rules.mjs';

const healthy={cid:'damage-fixture',generation:2,health:100,fitness:50};
const helmet={key:'fixture-helmet',max:24,durability:24};
const thickHelmet={key:'fixture-thick-helmet',max:60,durability:60};
const greaves={key:'fixture-greaves',max:18,durability:18};
const vest={key:'fixture-vest',max:12,durability:12};

function freeze(value){
 return JSON.parse(JSON.stringify(value));
}
function hit(target,strike,attacker){
 const before=freeze(target);
 const result=resolveWorld63Damage(target,strike,attacker);
 assert.deepEqual(target,before,'resolver must stay pure');
 return result;
}
function bars(actor){
 const view=sceneVitals(actor);
 return {
  health:view.health,
  natural:view.natural,
  shield:view.natural+(view.protection?.durability??0)
 };
}

const table=[
 {
  name:'unarmored pistol thigh shot depletes Shield, deducts HP, and leaves a light injury',
  target:healthy,
  strike:{weapon:'pistol',location:'thigh'},
  expect:result=>{
   assert.equal(result.applied,true);
   assert.equal(result.actor.vitals.natural,0);
   assert.equal(result.bars.shield.value,0);
   assert.ok(result.actor.health<100);
   assert.equal(result.injury,'minor');
   assert.equal(result.severity,'light');
   assert.equal(result.lethalThreshold,false);
   assert.equal(result.actor.health,75);
   assert.deepEqual(result.absorbed,{armor:0,natural:30,health:25});
  }
 },
 {
  name:'follow-up pistol hit on an already-injured target escalates to heavy injury',
  target:{...healthy,health:75,vitals:{natural:0}},
  strike:{weapon:'pistol',location:'thigh'},
  expect:result=>{
   assert.equal(result.applied,true);
   assert.equal(result.priorInjury,'minor');
   assert.equal(result.injury,'major');
   assert.equal(result.severity,'heavy');
   assert.equal(result.escalated,true);
   assert.equal(result.actor.health,20);
   assert.equal(result.lethalThreshold,false);
  }
 },
 {
  name:'further hit on a heavily injured target floors HP at 1 and signals incapacitated care',
  target:{...healthy,health:20,vitals:{natural:0}},
  strike:{weapon:'pistol',location:'thigh'},
  expect:result=>{
   assert.equal(result.actor.health,1);
   assert.equal(result.injury,'requires-care');
   assert.equal(result.severity,'incapacitated');
   assert.equal(result.requiresCare,true);
   assert.equal(result.incapacitated,true);
   assert.equal(result.lethalThreshold,true);
   assert.equal(result.fatalThreshold,true);
   assert.equal(result.actor.deceased,undefined);
   assert.equal(result.actor.incident,undefined);
   assert.equal(result.actor.lifeStatus,undefined);
  }
 },
 {
  name:'unarmored pistol headshot depletes Shield and floors HP with a fatal-threshold flag',
  target:healthy,
  strike:{weapon:'pistol',location:'head'},
  expect:result=>{
   assert.equal(result.applied,true);
   assert.equal(result.actor.vitals.natural,0);
   assert.equal(result.bars.shield.value,0);
   assert.equal(result.actor.health,1);
   assert.equal(result.injury,'requires-care');
   assert.equal(result.severity,'incapacitated');
   assert.equal(result.lethalThreshold,true);
   assert.equal(result.fatalThreshold,true);
   assert.equal(result.requiresCare,true);
   assert.equal(sceneInjury(result.actor.health),'requires-care');
  }
 },
 {
  name:'armored headshot spends helmet durability before Shield or HP and reduces overflow',
  target:{...healthy,vitals:{natural:30,armor:{head:helmet}}},
  strike:{weapon:'pistol',location:'head'},
  expect:result=>{
   assert.equal(result.absorbed.armor,24);
   assert.equal(result.actor.vitals.armor.head.durability,0);
   assert.equal(result.absorbed.natural,30);
   assert.equal(result.actor.vitals.natural,0);
   assert.equal(result.absorbed.health,1);
   assert.equal(result.actor.health,99);
   assert.equal(result.injury,'minor');
   assert.equal(result.lethalThreshold,false);
   assert.ok(result.actor.health>1);
  }
 },
 {
  name:'thick head armor can prevent Shield and HP overflow entirely',
  target:{...healthy,vitals:{natural:30,armor:{head:thickHelmet}}},
  strike:{weapon:'pistol',location:'head'},
  expect:result=>{
   assert.equal(result.absorbed.armor,55);
   assert.equal(result.actor.vitals.armor.head.durability,5);
   assert.equal(result.absorbed.natural,0);
   assert.equal(result.actor.vitals.natural,30);
   assert.equal(result.absorbed.health,0);
   assert.equal(result.actor.health,100);
   assert.equal(result.injury,'none');
   assert.equal(result.lethalThreshold,false);
  }
 },
 {
  name:'armored thigh shot spends leg armor durability before natural Shield',
  target:{...healthy,vitals:{natural:30,armor:{legs:greaves}}},
  strike:{weapon:'pistol',location:'thigh'},
  expect:result=>{
   assert.equal(result.absorbed.armor,18);
   assert.equal(result.actor.vitals.armor.legs.durability,0);
   assert.equal(result.absorbed.natural,30);
   assert.equal(result.actor.vitals.natural,0);
   assert.equal(result.absorbed.health,7);
   assert.equal(result.actor.health,93);
   assert.equal(result.injury,'minor');
  }
 },
 {
  name:'legacy torso vest does not cover a thigh or head hit',
  target:{...healthy,vitals:{natural:30,protection:vest}},
  strike:{weapon:'pistol',location:'thigh'},
  expect:result=>{
   assert.equal(result.absorbed.armor,0);
   assert.equal(result.actor.vitals.protection.durability,12);
   assert.equal(result.actor.vitals.natural,0);
   assert.equal(result.injury,'minor');
  }
 },
 {
  name:'low-physique fist removes little Shield and does not injure a healthy target',
  target:healthy,
  strike:{weapon:'fist',location:'torso'},
  attacker:{fitness:10},
  expect:result=>{
   assert.equal(result.damage,world63FistShieldDamage(10));
   assert.ok(result.damage<world63FistShieldDamage(100));
   assert.ok(result.damage<world63DamageRules.pistolDamage);
   assert.equal(result.absorbed.natural,result.damage);
   assert.equal(result.absorbed.health,0);
   assert.equal(result.actor.health,100);
   assert.equal(result.actor.vitals.natural,30-result.damage);
   assert.equal(result.injury,'none');
  }
 },
 {
  name:'high-physique fist removes more Shield than a low-physique fist and still stays below pistol damage',
  target:healthy,
  strike:{weapon:'unarmed',location:'torso'},
  attacker:{physique:100},
  expect:result=>{
   const low=world63FistShieldDamage(10),high=world63FistShieldDamage(100);
   assert.equal(result.damage,high);
   assert.ok(high>low);
   assert.ok(high<30);
   assert.equal(result.actor.vitals.natural,30-high);
   assert.equal(result.actor.health,100);
   assert.equal(result.injury,'none');
  }
 },
 {
  name:'old-user records missing health, fitness, shield and armor use healthy defaults',
  target:{cid:'legacy-user'},
  strike:{weapon:'pistol',location:'thigh'},
  expect:result=>{
   assert.equal(result.applied,true);
   assert.deepEqual(bars({cid:'legacy-user'}),{health:100,natural:30,shield:30});
   assert.equal(result.actor.health,75);
   assert.equal(result.actor.vitals.natural,0);
   assert.equal(result.injury,'minor');
   assert.equal(result.severity,'light');
   assert.equal(sceneCondition(result.actor,0).shield.value,0);
  }
 }
];

for(const row of table){
 test(row.name,()=>row.expect(hit(row.target,row.strike,row.attacker)));
}

test('fist Shield deduction scales smoothly and monotonically with attacker physique',()=>{
 const samples=[0,10,25,50,75,90,100].map(fitness=>({fitness,damage:world63FistShieldDamage(fitness)}));
 for(let i=1;i<samples.length;i++)assert.ok(samples[i].damage>=samples[i-1].damage);
 assert.equal(world63FistShieldDamage(0),4);
 assert.equal(world63FistShieldDamage(50),12);
 assert.equal(world63FistShieldDamage(100),20);
 assert.equal(world63FistShieldDamage(undefined),12);
 const low=hit(healthy,{weapon:'fist',location:'head'},{fitness:10});
 const high=hit(healthy,{weapon:'fist',location:'head'},{fitness:100});
 assert.ok(high.absorbed.natural>low.absorbed.natural);
 assert.equal(low.actor.health,100);
 assert.equal(high.actor.health,100);
});

test('a chained unarmored thigh then follow-up hit matches the light-to-heavy injury path',()=>{
 const first=hit(healthy,{weapon:'pistol',location:'thigh'});
 assert.equal(first.severity,'light');
 const second=hit(first.actor,{weapon:'pistol',location:'thigh'});
 assert.equal(second.severity,'heavy');
 const third=hit(second.actor,{weapon:'pistol',location:'thigh'});
 assert.equal(third.actor.health,1);
 assert.equal(third.lethalThreshold,true);
 assert.equal(third.requiresCare,true);
});

test('location armor lookup prefers vitals.armor and keeps old protection records readable',()=>{
 assert.deepEqual(readWorld63LocationArmor(healthy,'head'),{ok:true,armor:null,slot:'head',origin:null});
 assert.equal(readWorld63LocationArmor({vitals:{armor:{head:helmet}}},'head').origin,'armor');
 assert.equal(readWorld63LocationArmor({vitals:{protection:{...vest,slot:'head'}}},'head').origin,'protection');
 assert.equal(readWorld63LocationArmor({vitals:{protection:vest}},'torso').origin,'protection');
 assert.equal(readWorld63LocationArmor({vitals:{protection:vest}},'thigh').armor,null);
 const slotted=hit({...healthy,vitals:{natural:30,protection:{...helmet,slot:'head'}}},{weapon:'pistol',location:'head'});
 assert.equal(slotted.absorbed.armor,24);
 assert.equal(slotted.actor.vitals.protection.durability,0);
 assert.equal(slotted.lethalThreshold,false);
});

test('malformed vitals, unknown strikes, and historical terminal records are rejected without mutation',()=>{
 const malformed={...healthy,health:-4,vitals:{natural:99}};
 for(const [target,strike,reason] of [
  [malformed,{weapon:'pistol',location:'thigh'},'invalid-vitals'],
  [{...healthy,vitals:{armor:{head:{key:'bad',max:12,durability:13}}}},{weapon:'pistol',location:'head'},'invalid-armor'],
  [healthy,{weapon:'laser',location:'thigh'},'unknown-weapon'],
  [healthy,{weapon:'pistol',location:'wing'},'unknown-location'],
  [{...healthy,health:0,incident:{stage:'dead'}},{weapon:'pistol',location:'head'},'unavailable-life'],
  [{...healthy,deceased:true},{weapon:'fist',location:'torso'},'unavailable-life']
 ]){
  const result=hit(target,strike);
  assert.equal(result.applied,false);
  assert.equal(result.reason,reason);
  assert.equal(result.actor,target);
 }
});

test('HP never drops below the development floor and a lethal overflow stays readable for later hooks',()=>{
 const floored=hit({...healthy,health:8,vitals:{natural:0}},{weapon:'pistol',location:'thigh'});
 assert.equal(floored.actor.health,world63DamageRules.hpFloor);
 assert.equal(floored.lethalThreshold,true);
 assert.equal(floored.requiresCare,true);
 const again=hit(floored.actor,{weapon:'pistol',location:'head'});
 assert.equal(again.actor.health,1);
 assert.equal(again.lethalThreshold,true);
 assert.equal(again.actor.cid,healthy.cid);
 assert.equal(again.actor.generation,healthy.generation);
});

test('depleted location armor no longer blocks an unarmored-style headshot floor',()=>{
 const spent=hit({...healthy,vitals:{natural:30,armor:{head:{...helmet,durability:0}}}},{weapon:'pistol',location:'head'});
 assert.equal(spent.absorbed.armor,0);
 assert.equal(spent.actor.health,1);
 assert.equal(spent.fatalThreshold,true);
});
