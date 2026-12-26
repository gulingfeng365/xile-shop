import test from 'node:test';
import assert from 'node:assert/strict';
import {
 applyWorld63CombatHit,previewWorld63NpcHit,combatFeedbackLine,commitWorld63CombatHit,
 equipWorld63Armor,progressWorld63CombatRescue
} from '../development/society/world63-combat.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {combatRecoverWorldMs,world63LifeSnapshot,world63LifeUnchanged} from '../development/society/world63-life-policy.mjs';

const at=500;
const gear=['helmet-lv2','vest-lv3','riotshield'];
function equipped(){
 return gear.reduce((p,id)=>equipWorld63Armor(p,id).actor,{cid:'self',generation:3,health:100,fitness:50});
}

test('armor alone is real shield contact and remaining bars retain other slots',()=>{
 const p=equipped();
 const hit=previewWorld63NpcHit(p,{weapon:'fist',location:'torso',frontal:true,damage:10,at});
 assert.equal(hit.feedback.shieldLost,10);
 assert.equal(hit.theoretical.extraAbsorbed.riot,6);
 assert.equal(hit.theoretical.absorbed.armor,4);
 assert.equal(combatFeedbackLine(hit.theoretical),'护盾 -10');
 const loss=commitWorld63CombatHit(p,at,hit.theoretical);
 assert.equal(loss.damage,10);
 assert.equal(loss.health,0);
 assert.equal(loss.shield,10);
 assert.equal(p.vitals.armor.head.durability,16);
 assert.equal(p.vitals.armor.torso.durability,20);
 assert.equal(p.vitals.riotShield.durability,14);
 assert.equal(p.vitals.natural,30);
 assert.deepEqual(hit.feedback.bars.shield,{value:80,max:90});
 assert.deepEqual(hit.feedback.bars.shield,sceneCondition(p,at).shield);
});

test('no rejected contact can bypass armor, start recovery or alter a historical record',()=>{
 for(const p of [{health:0},{health:0,deceased:true},{health:4,vitals:{natural:80}},
  {health:2,vitals:{armor:{head:{key:'invalid',max:10,durability:-1}}}},
  {health:30,lifeStatus:'deceased'},{health:100,incident:{stage:'dead'}},equipped()]){
  const before=structuredClone(p);
  const hit=previewWorld63NpcHit(p,{weapon:'pistol',location:'head',at,damage:p.cid?0:55});
  assert.equal(hit.mutate,false);
  assert.equal(commitWorld63CombatHit(p,at,hit.theoretical).damage,0);
  assert.deepEqual(p,before);
 }
});

test('all gear combinations honor location, direction, HP floor, identity and shield accounting',()=>{
 for(let mask=0;mask<8;mask++)for(const frontal of [true,false])
 for(const location of ['head','chest','thigh'])for(const weapon of ['fist','melee','pistol','rifle','airgun']){
  const p=gear.reduce((actor,id,i)=>mask&(1<<i)?equipWorld63Armor(actor,id).actor:actor,
   {cid:'unit',generation:3,health:32,fitness:50});
  const before=sceneCondition(p,at);
  const hit=applyWorld63CombatHit(p,{weapon,location,frontal,at});
  assert.equal(hit.applied,true);
  const loss=commitWorld63CombatHit(p,at,hit);
  assert.equal(before.shield.value-sceneCondition(p,at).shield.value,loss.shield);
  assert.equal(32-p.health,loss.health);
  assert.equal(loss.damage,loss.health+loss.shield);
  assert.ok(p.health>=1);
  assert.equal(p.deceased,undefined);
  assert.equal(p.generation,3);
  if(!frontal)assert.equal(hit.extraAbsorbed.riot,0);
  if(location==='thigh')assert.equal(hit.absorbed.armor,0);
 }
});

test('downed player and NPC recover on time without replacing or reviving past identities',()=>{
 const a={cid:'a',health:2},n={cid:'n',health:2};
 const past={cid:'past',health:0,deceased:true,combatRecoverAt:1};
 const state={people:{a},npcs:[n,past],now:at};
 const snapshot=world63LifeSnapshot(state);
 for(const p of [a,n]){
  const hit=applyWorld63CombatHit(p,{weapon:'pistol',location:'head',at});
  commitWorld63CombatHit(p,at,hit);
  assert.equal(p.health,1);
 }
 state.now+=combatRecoverWorldMs-1;
 assert.equal(progressWorld63CombatRescue(state),false);
 state.now++;
 assert.equal(progressWorld63CombatRescue(state),true);
 assert.equal(a.health,100);
 assert.equal(n.health,100);
 assert.equal(past.health,0);
 assert.equal(world63LifeUnchanged(snapshot,state),true);
});
