import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameProtectiveKit,readProtectiveKit} from '../development/society/protective-kit.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {applyWorld63SceneVitals} from '../development/society/world63-scene-vitals.mjs';
import {world63LifePolicy} from '../development/society/world63-life-policy.mjs';
import {bindWornProtection} from '../site/city2d-scene-condition.js';

const actor=()=>({cid:'character-fixture',generation:2,fitness:50,health:100,vitals:{natural:30,
 protectionSlots:{cid:'character-fixture',generation:2,slots:{
  helmet:{id:'helmet-grade-1',instanceId:'helmet-slot-fixture',durability:6},
  vest:{id:'vest-grade-2',instanceId:'vest-slot-fixture',durability:22}
 }}}});
const contact=(a,sequence=1,worldMs=10,load='light',clock={paused:false,rate:50,worldMs},options)=>applyWorld63SceneVitals(
 a,{kind:'contact',cid:a.cid,generation:a.generation,sequence,at:worldMs,load},clock,world63LifePolicy,options);

test('five distinct official game grade records per slot; no real model or protection standard',()=>{
 assert.equal(new Set(gameProtectiveKit.map(p=>p.id)).size,10);
 for(const slot of ['helmet','vest']){
  const rows=gameProtectiveKit.filter(p=>p.slot===slot);
  assert.deepEqual(rows.map(v=>v.grade),[1,2,3,4,5]);
  assert.deepEqual(rows.map(v=>v.capacity),[...rows.map(v=>v.capacity)].sort((a,b)=>a-b));
  assert.equal(new Set(rows.map(v=>v.capacity)).size,5);
 }
 assert.ok(Math.max(...gameProtectiveKit.filter(p=>p.slot==='helmet').map(p=>p.capacity))+
  Math.max(...gameProtectiveKit.filter(p=>p.slot==='vest').map(p=>p.capacity))+40<=140);
});

test('two owned slot records feed shield once, receive distinct wear, and rehydrate without any refill',()=>{
 const a=actor(),before=sceneCondition(a,0);
 assert.deepEqual(before.shield,{value:58,max:58});
 const one=contact(a);
 assert.equal(one.applied,true);
 assert.deepEqual(sceneCondition(one.actor,10).protectionSlots,[
  {slot:'helmet',grade:1,value:6,max:6},{slot:'vest',grade:2,value:14,max:22}]);
 assert.equal(a.vitals.protectionSlots.slots.vest.durability,22);
 const two=contact(one.actor,2,20,'heavy');
 assert.equal(two.applied,true);
 const refreshed=JSON.parse(JSON.stringify(two.actor)),shown=sceneCondition(refreshed,20);
 assert.deepEqual(shown.shield,{value:23,max:58});
 assert.deepEqual(shown.health,{value:100,max:100});
 assert.deepEqual(shown.protectionSlots,[
  {slot:'helmet',grade:1,value:0,max:6},{slot:'vest',grade:2,value:0,max:22}]);
 assert.equal(refreshed.vitals.protection,undefined);
 assert.equal(contact(refreshed,2,20,'heavy').reason,'stale-or-replayed');
 const third=contact(refreshed,3,30,'severe');
 const last=contact(third.actor,4,40,'severe');
 assert.equal(last.actor.health,1);
 assert.equal(last.actor.deceased,undefined);
 assert.equal(last.actor.cid,a.cid);
 assert.equal(last.actor.generation,a.generation);
});

test('foreign life, duplicate instance, grade-slot mismatch and mixed legacy all fail without awarding shield',()=>{
 const fixtures=Array.from({length:5},actor);
 fixtures[0].vitals.protectionSlots.generation=1;
 fixtures[1].vitals.protectionSlots.slots.vest.instanceId='helmet-slot-fixture';
 fixtures[2].vitals.protectionSlots.slots.vest.id='helmet-grade-2';
 fixtures[3].vitals.protection={key:'old-fixture',max:25,durability:25};
 fixtures[4].vitals.protectionSlots.slots.helmet.durability=9;
 for(const bad of fixtures){
  assert.equal(readProtectiveKit(bad).status,'invalid');
  assert.deepEqual(sceneCondition(bad,0).shield,{value:30,max:30});
  assert.equal(sceneCondition(bad,0).protectionSlots,undefined);
  const rejected=contact(bad);
  assert.equal(rejected.reason,'invalid-vitals');
  assert.equal(rejected.actor,bad);
 }
});

test('the existing official alternate rate is accepted only with explicit trusted cutover and valid clock',()=>{
 const a=actor(),clock={protocol:'world63-dual-phase-v1',motionMs:15,revision:5,rate:1.5,worldMs:10,paused:false};
 assert.equal(contact(a,1,10,'light',clock).reason,'clock-or-policy');
 assert.equal(contact(a,1,10,'light',{...clock,motionMs:undefined},{dualPhase:true}).reason,'clock-or-policy');
 assert.equal(contact(a,1,10,'light',clock,{dualPhase:true}).applied,true);
});

test('backpack distinguishes each exhausted slot and clears another account instead of using stale durability',()=>{
 const a=actor(),b=contact(contact(a).actor,2,20,'heavy').actor;
 const dom={hidden:true,textContent:''},binding=bindWornProtection(dom),scope='a'.repeat(64);
 const fresh={me:{sceneCondition:sceneCondition(JSON.parse(JSON.stringify(b)),20)}};
 binding.update(fresh,scope);
 assert.match(dom.textContent,/头盔 · 游戏等级 1 · 耐久 0\/6（已耗尽）/);
 assert.match(dom.textContent,/防弹衣 · 游戏等级 2 · 耐久 0\/22（已耗尽）/);
 binding.suspend(fresh);
 binding.update(fresh,scope);
 assert.equal(dom.hidden,true);
 binding.update({me:{sceneCondition:sceneCondition(b,20)}},scope);
 assert.match(dom.textContent,/游戏等级 2/);
 binding.update(fresh,null);
 assert.equal(dom.textContent,'');
});
