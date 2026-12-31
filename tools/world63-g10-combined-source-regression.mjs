// Exact source-combination regression for R849 G10 candidate.
// No network, DB, user, world, account or production operations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const legal=source('development/society/legal.mjs');
const pocket=source('site/city2d-pocket.js');
const makePhone=s=>{const x=s.indexOf('export const mapPoliceReasons='),y=s.indexOf('export function installWorld63Phone',x);assert.ok(x>=0&&y>x);return new Function(s.slice(x,y).replace(/export /g,'')+'\nreturn normalizeMapPoliceDesk')()};
const makeLegal=s=>{const x=s.indexOf('function previousDispatches('),y=s.indexOf('function dispatchHistory(',x),k=s.match(/dispatchLease=(\d+);/);assert.ok(x>=0&&y>x&&k);return new Function('dispatchLease',s.slice(x,y)+'\nreturn previousDispatches')(Number(k[1]))};
const guard="if(!Array.isArray(items)||items.length>5||!call?.locationAttached||Object.hasOwn(call,'intakeRoute'))return [];";
const unguarded=guard.replace("||Object.hasOwn(call,'intakeRoute')","");
assert.equal(pocket.split(guard).length,2);
const oldPhone=makePhone(pocket.replace(guard,unguarded)),phone=makePhone(pocket),previous=makeLegal(legal);
test('combined desk intake/held review/own history: preserve privacy, no fabricated indoor dispatch history',()=>{
 const receipt={actor:'synthetic-officer',actorScope:[1,'synthetic-generation'],dispatchAt:120,until:1800120,departedAt:125,arrivedAt:130,interruptedAt:135,privateTrajectory:[1,2],location:{x:3,y:4},internalReceipt:'never-project'};
 const row={at:100,location:{room:'street',x:10,y:20},dispatchHistory:[receipt]},base={paused:false,atScene:false,revision:1};
 const call={at:100,reason:'请求协助',status:'review-assigned',locationAttached:true,assignedAt:110,reviewDeskConfirmed:false};
 const milestones=previous(row,200);assert.equal(milestones.length,1);assert.equal(milestones[0].status,'dispatch-interrupted');
 assert.ok(!JSON.stringify(milestones).includes('synthetic')&&!JSON.stringify(milestones).includes('private')&&!Object.hasOwn(milestones[0],'location'));
 assert.equal(previous({...row,intakeRoute:'station-desk'},200).length,0);
 const intake={...call,intakeRoute:'station-desk',previousDispatches:milestones};
 // Actual previous combined projection accepted this impossible state.
 assert.equal(oldPhone({...base,call:intake}).call.previousDispatches.length,1);
 const indoor=phone({...base,call:intake,reviewQueue:[{number:1,at:100,reason:'请求协助',mine:true,fieldDispatchAvailable:false,actor:'hidden'}]});
 assert.equal(indoor.call.intakeRoute,'station-desk');assert.equal(indoor.call.reviewDeskConfirmed,false);assert.ok(!Object.hasOwn(indoor.call,'previousDispatches'));
 assert.equal(indoor.queue[0].fieldDispatchAvailable,false);assert.ok(!Object.hasOwn(indoor.queue[0],'actor'));
 assert.equal(phone({...base,call:{...intake,status:'dispatch-assigned',dispatchAt:120}}),null);
 const valid=phone({...base,call:{...call,previousDispatches:[{...milestones[0],actor:'hidden',trajectory:[1,2],x:1,y:2}]}});
 assert.equal(valid.call.previousDispatches.length,1);
 assert.deepEqual(Object.keys(valid.call.previousDispatches[0]).sort(),Object.keys(milestones[0]).sort());
 assert.ok(!Object.hasOwn(phone({...base,call:{...intake,intakeRoute:'unassigned-location'}}).call,'previousDispatches'));
 assert.ok(!Object.hasOwn(phone({...base,call:{...call,previousDispatches:[{...milestones[0],arrivedAt:110}]}}).call,'previousDispatches'));
 assert.equal(phone({...base,call:{...call,reviewDeskConfirmed:true}}),null);
 assert.equal(phone({...base,call,reviewQueue:[{number:1,at:100,reason:'请求协助',fieldDispatchAvailable:true}]}),null);
});
// Only actual game-life and ordinary armor source sections. No weapon,
// combat action implementation, targeting, external data or authority.
const sceneSrc=source('development/society/player-scene-condition.mjs').replace(/^import .*;\n/gm,'').replace(/export /g,'');
const scene=new Function('viewFormalClinicReceipts',sceneSrc+'\nreturn {sceneCondition,sceneVitals,readWorld63LocationArmor}')(()=>[]);
const lifeSrc=source('development/society/world63-life-policy.mjs').replace(/export /g,'');
const life=new Function(lifeSrc+'\nreturn {world63NpcCombatPolicy,npcCombatRecoverMs,world63LifeSnapshot,world63LifeUnchanged}')();
const catalog=source('site/city2d-gear-catalog.js'),x=catalog.indexOf('const armor='),y=catalog.indexOf('export const defense=',x);
const armorTiers=new Function(catalog.slice(x,y).replace(/export /g,'')+'\nreturn armorTiers')();
const combat=source('development/society/world63-combat.mjs');
const cut=(a,b)=>{let i=combat.indexOf(a),j=combat.indexOf(b,i);assert.ok(i>=0&&j>i,a);return combat.slice(i,j).replace(/export /g,'')};
const medical=cut('function unavailable(actor)','export function applyWorld63CombatHit')+cut('function temporaryRecoveryDue','function world63ArmorSpec')+cut('function world63ArmorSpec','export function useWorld63Consumable');
const mod=new Function('sceneCondition','sceneVitals','readWorld63LocationArmor','world63NpcCombatPolicy','npcCombatRecoverMs','armorTiers','defense',medical+'\nreturn {equipWorld63Armor,unequipWorld63Armor,recoverWorld63Combatant,recoverWorld63NpcCombatant,progressWorld63CombatRescue}')(scene.sceneCondition,scene.sceneVitals,scene.readWorld63LocationArmor,life.world63NpcCombatPolicy,life.npcCombatRecoverMs,armorTiers,{});
test('combined legacy ordinary stow/recovery: no restored stowed item, no new identity or historical revival',()=>{
 const id='vest-lv1',base={cid:'synthetic-cid',generation:3,health:10,fitness:50,vitals:{natural:5,protection:{key:id,max:armorTiers[id].max,durability:0}},armory:{owned:[id]},combatInjuredAt:0,combatRecoverAt:20};
 const worn=mod.equipWorld63Armor(base,id);assert.ok(worn.ok);assert.equal(worn.actor.vitals.armor.torso.durability,0);
 const stowed=mod.unequipWorld63Armor(worn.actor,id);assert.ok(stowed.ok);assert.equal(stowed.actor.vitals.armor.torso,null);assert.equal(stowed.actor.vitals.armorReserve[id],0);
 const state={now:19,people:{fixture:stowed.actor},npcs:[{id:'only-old-id',generation:4,health:10,combatKnockdown:{until:20},vitals:{natural:0}}],streetCombat:{archived:{id:'archive',lifeStatus:'deceased',health:0,combatRecoverAt:20}}};
 const before=JSON.stringify(state);assert.equal(mod.progressWorld63CombatRescue(state),false);assert.equal(JSON.stringify(state),before);
 state.now=20;const lifeBefore=life.world63LifeSnapshot(state);assert.equal(mod.progressWorld63CombatRescue(state),true);assert.equal(state.people.fixture.health,100);assert.equal(state.npcs[0].health,100);
 assert.equal(state.people.fixture.vitals.armor.torso,null);assert.equal(scene.readWorld63LocationArmor(state.people.fixture,'torso').armor,null);assert.equal(state.people.fixture.vitals.armorReserve[id],0);
 const again=mod.equipWorld63Armor(state.people.fixture,id);assert.ok(again.ok);assert.equal(again.actor.vitals.armor.torso.durability,0);
 assert.ok(!Object.hasOwn(state.npcs[0],'cid'));assert.equal(state.npcs[0].id,'only-old-id');assert.equal(state.npcs[0].generation,4);
 assert.equal(state.streetCombat.archived.lifeStatus,'deceased');assert.equal(state.streetCombat.archived.health,0);
 assert.ok(life.world63LifeUnchanged(lifeBefore,state));assert.equal(mod.progressWorld63CombatRescue(state),false);
 assert.equal(mod.recoverWorld63Combatant({health:20,combatRecoverAt:0},20).applied,false);
 assert.equal(mod.recoverWorld63NpcCombatant({health:20,combatInjuredAt:-1,combatRecoverAt:10},20).applied,false);
});
