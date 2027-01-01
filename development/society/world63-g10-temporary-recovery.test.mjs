import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverWorld63Combatant,recoverWorld63NpcCombatant,progressWorld63CombatRescue} from './world63-combat.mjs';
import {world63NpcCombatPolicy,world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {sceneCondition} from './player-scene-condition.mjs';
const due=world63NpcCombatPolicy.recoverMs;
const actor=(id,fields={})=>({cid:'fixture-'+id,id:'model-'+id,generation:2,health:1,fitness:50,vitals:{natural:0},...fields});
test('retained epoch-zero and legacy explicit knockdown deadline recover at original time',()=>{
 const state={now:due-1,people:{p:actor('player',{combatInjuredAt:0})},npcs:[actor('npc',{combatKnockdown:{until:due}})]};
 const before=structuredClone(state),life=world63LifeSnapshot(state);
 assert.equal(progressWorld63CombatRescue(state),false);assert.deepEqual(state,before);
 state.now=due;assert.equal(progressWorld63CombatRescue(state),true);
 for(const p of [state.people.p,state.npcs[0]]){
  assert.equal(p.health,100);assert.equal(sceneCondition(p,due).shield.value,30);
  assert.equal(p.combatKnockdown,undefined);assert.equal(p.combatInjuredAt,undefined);assert.equal(p.combatRecoverAt,undefined);
 }
 assert.equal(world63LifeUnchanged(life,state),true);assert.equal(progressWorld63CombatRescue(state),false);
});
test('malformed or absent clock cannot repair, legacy sentinel zero is not injury proof',()=>{
 for(const fields of [{combatRecoverAt:-1},{combatRecoverAt:0},{combatInjuredAt:'0',combatRecoverAt:1},{combatInjuredAt:10,combatRecoverAt:5}]){
  const p=actor('invalid',fields);assert.equal(recoverWorld63Combatant(p,due).applied,false);assert.equal(recoverWorld63NpcCombatant(p,due).applied,false);
 }
 const s={people:{p:actor('missing-clock',{combatKnockdown:{until:0}})}};
 assert.equal(progressWorld63CombatRescue(s),false);assert.equal(progressWorld63CombatRescue({...s,now:0}),true);
 const archive=actor('archived',{health:0,incident:{stage:'dead'},combatKnockdown:{until:due}});
 assert.equal(recoverWorld63NpcCombatant(archive,due).applied,false);
 const old={now:due,npcs:[{id:'legacy-id-only',health:1,combatRecoverAt:due}]};
 assert.equal(progressWorld63CombatRescue(old),true);assert.equal(Object.hasOwn(old.npcs[0],'cid'),false);
 assert.equal(old.npcs[0].id,'legacy-id-only');
});
