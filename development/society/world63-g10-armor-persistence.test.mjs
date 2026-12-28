import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {armorTiers,defense} from '../../site/city2d-gear-catalog.js';
import {sceneCondition} from './player-scene-condition.mjs';
import {readState,writeState} from './storage.mjs';
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {equipWorld63Armor,unequipWorld63Armor,grantCatalogLoadout,
 recoverWorld63Combatant,recoverWorld63NpcCombatant,progressWorld63CombatRescue} from './world63-combat.mjs';

const head='helmet-lv1',altern='helmet-lv2',torso='vest-lv1',shield='riotshield';
const base=()=>({cid:'fixture-actor',generation:3,health:61,fitness:50,
 vitals:{natural:18},armory:{items:{},gear:{owned:{[head]:2,[altern]:1,[torso]:1,[shield]:1},worn:{}}}});
const clone=v=>JSON.parse(JSON.stringify(v));
const apply=(method,actor,id)=>{
 const answer=method(actor,id);
 assert.equal(answer.ok,true,answer.reason);
 return answer.actor;
};
const equip=(actor,id)=>apply(equipWorld63Armor,actor,id);
const stow=(actor,id)=>apply(unequipWorld63Armor,actor,id);
const meters=p=>sceneCondition(p,0,true);

test('repeated equip retains zero and neither creates shield nor heals health',()=>{
 let actor=equip(base(),head);
 assert.equal(actor.vitals.armor.head.durability,armorTiers[head].max);
 actor.vitals.armor.head.durability=0;
 const original=clone(actor);
 actor=equip(actor,head);
 assert.deepEqual(actor,original);
 assert.equal(meters(actor).shield.value,18);
 assert.equal(meters(actor).shieldDetails.head.value,0);
 assert.equal(actor.health,61);
});

test('stowed zero durability survives the real serialized database entity round trip',async t=>{
 const sqlite=new DatabaseSync(':memory:');
 t.after(()=>sqlite.close());
 sqlite.exec('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))');
 const db={prepare(sql){
  const stmt=sqlite.prepare(sql);
  return {first:async()=>stmt.get(),all:async()=>({results:stmt.all()}),bind:(...v)=>({run:()=>stmt.run(...v)})};
 }};
 let actor=equip(base(),head);
 actor.vitals.armor.head.durability=0;
 actor=stow(actor,head);
 assert.equal(actor.vitals.armor.head,undefined);
 assert.deepEqual(actor.vitals.armorReserve,{[head]:0});
 assert.equal(meters(actor).shieldDetails,undefined);
 for(const stmt of writeState(db,{people:{fixture:actor},npcs:[],now:100},1))stmt.run();
 const row=await readState(db);
 assert.equal(row.version,1);
 assert.equal(row.state.people.fixture.vitals.armorReserve[head],0);
 actor=equip(row.state.people.fixture,head);
 assert.equal(actor.vitals.armor.head.durability,0);
 assert.equal(actor.vitals.armorReserve,undefined);
 assert.equal(actor.health,61);
 assert.equal(actor.cid,'fixture-actor');
 assert.equal(actor.generation,3);
 assert.equal(actor.armory.gear.owned[head],2);
});

test('same-slot switching preserves each item exactly while other slots stay independent',()=>{
 let actor=equip(equip(equip(base(),head),torso),shield);
 actor.vitals.armor.head.durability=2;
 actor.vitals.armor.torso.durability=3;
 actor.vitals.riotShield.durability=0;
 actor=equip(actor,altern);
 assert.equal(actor.vitals.armorReserve[head],2);
 actor.vitals.armor.head.durability=4;
 actor=equip(actor,head);
 assert.equal(actor.vitals.armor.head.durability,2);
 assert.equal(actor.vitals.armorReserve[altern],4);
 assert.equal(actor.vitals.armor.torso.durability,3);
 actor=stow(actor,'shield');
 assert.equal(actor.vitals.armorReserve[shield],0);
 assert.equal(actor.vitals.riotShield,undefined);
 actor=equip(equip(actor,shield),altern);
 assert.equal(actor.vitals.riotShield.durability,0);
 assert.equal(actor.vitals.armor.head.durability,4);
 assert.equal(actor.vitals.armorReserve[head],2);
 assert.equal(actor.vitals.armorReserve[shield],undefined);
 const refused=unequipWorld63Armor(actor,head);
 assert.equal(refused.ok,false);
 assert.strictEqual(refused.actor,actor);
});

test('legacy multi-count loadout retains ownership count and does not gain spare durability',()=>{
 let actor=equip(base(),head);
 actor.vitals.armor.head.durability=0;
 actor=stow(actor,head);
 assert.equal(grantCatalogLoadout(actor.armory,head).ok,true);
 assert.equal(actor.armory.gear.owned[head],2);
 actor=equip(actor,head);
 assert.equal(actor.vitals.armor.head.durability,0);
 actor=stow(actor,head);
 delete actor.armory.gear.owned[head];
 assert.equal(grantCatalogLoadout(actor.armory,head).ok,true);
 assert.equal(actor.armory.gear.owned[head],1);
 actor=equip(actor,head);
 assert.equal(actor.vitals.armor.head.durability,0);
});

test('existing timed recovery repairs only worn gear, preserving the character and stowed wear',()=>{
 let actor=equip(equip(base(),head),shield);
 actor.vitals.armor.head.durability=0;
 actor.vitals.riotShield.durability=1;
 actor=stow(actor,head);
 actor.combatRecoverAt=600;
 actor.combatKnockdown={at:100,until:600,reason:'emergency-rescue'};
 const state={people:{fixture:actor},npcs:[],now:599};
 const life=world63LifeSnapshot(state);
 assert.equal(progressWorld63CombatRescue(state),false);
 assert.equal(actor.vitals.armorReserve[head],0);
 state.now=600;
 assert.equal(progressWorld63CombatRescue(state),true);
 assert.equal(actor.vitals.armorReserve[head],0);
 assert.equal(actor.vitals.riotShield.durability,defense[shield].max);
 assert.equal(actor.health,100);
 assert.equal(actor.combatKnockdown,undefined);
 assert.equal(world63LifeUnchanged(life,state),true);
 assert.equal(progressWorld63CombatRescue(state),false);
 const npc={...equip(actor,head),combatRecoverAt:700};
 assert.equal(npc.vitals.armor.head.durability,0);
 assert.equal(recoverWorld63NpcCombatant(npc,699).applied,false);
 assert.equal(recoverWorld63NpcCombatant(npc,700).actor.vitals.armor.head.durability,armorTiers[head].max);
 const archive={...npc,lifeStatus:'deceased'};
 assert.strictEqual(recoverWorld63Combatant(archive,800).actor,archive);
});

test('older saves without reserve continue; invalid saved durability does not refill',()=>{
 const legacy={cid:'before-upgrade',health:58,vitals:{natural:7,protection:{key:'old-vest',durability:2,max:5}}};
 const candidate=equip(legacy,head);
 assert.equal(candidate.vitals.armorReserve,undefined);
 assert.deepEqual(candidate.vitals.protection,legacy.vitals.protection);
 assert.equal(candidate.health,58);
 assert.equal(meters(candidate).shield.value,7+2+armorTiers[head].max);
 const bad={...candidate,vitals:{...candidate.vitals,armorReserve:{[altern]:'unknown'}}};
 assert.equal(equipWorld63Armor(bad,altern).ok,false);
 assert.equal(bad.vitals.armorReserve[altern],'unknown');
 const invalid={...candidate,vitals:{...candidate.vitals,armor:{head:{...candidate.vitals.armor.head,durability:-2}}}};
 assert.equal(unequipWorld63Armor(invalid,head).ok,false);
 assert.equal(equipWorld63Armor(invalid,head).ok,false);
});

// Legacy ordinary wearing records were active in sceneCondition, but
// re-equipping filled the catalog maximum and stow unmasked the old field.
test('known valid legacy ordinary armor retains zero and remains masked after explicit stow',()=>{
 const legacy={...base(),vitals:{natural:18,protection:{key:torso,max:armorTiers[torso].max,durability:0}}};
 const raw=clone(legacy.vitals.protection);
 let actor=equip(legacy,torso);
 assert.equal(actor.vitals.armor.torso.durability,0);
 assert.deepEqual(actor.vitals.protection,raw);
 actor=stow(actor,torso);
 assert.equal(actor.vitals.armor.torso,null);
 assert.equal(actor.vitals.armorReserve[torso],0);
 assert.equal(meters(actor).shieldDetails,undefined);
 assert.deepEqual(actor.vitals.protection,raw);
 actor=equip(clone(actor),torso);
 assert.equal(actor.vitals.armor.torso.durability,0);
 assert.deepEqual(actor.armory,legacy.armory);
 assert.equal(actor.health,legacy.health);
});
test('masked legacy ordinary armor never springs back or defaults to full without known reserve',()=>{
 const nextTorso='vest-lv2';
 const legacy={...base(),vitals:{natural:18,protection:{key:torso,max:armorTiers[torso].max,durability:2},
  armor:{torso:{key:nextTorso,max:armorTiers[nextTorso].max,durability:3}}}};
 const denied=equipWorld63Armor(legacy,torso);
 assert.equal(denied.ok,false);assert.strictEqual(denied.actor,legacy);
 const stowed=stow(legacy,nextTorso);
 assert.equal(stowed.vitals.armor.torso,null);assert.equal(stowed.vitals.armorReserve[nextTorso],3);
 assert.equal(meters(stowed).shieldDetails,undefined);
 assert.deepEqual(stowed.vitals.protection,legacy.vitals.protection);
 assert.equal(equipWorld63Armor(stowed,torso).ok,false);
 assert.equal(equip(stowed,nextTorso).vitals.armor.torso.durability,3);
 const unsupported={...legacy,vitals:{natural:18,protection:{key:torso,max:armorTiers[torso].max+1,durability:2}}};
 assert.equal(equipWorld63Armor(unsupported,torso).ok,false);
 assert.equal(unequipWorld63Armor(unsupported,torso).ok,false);
});
