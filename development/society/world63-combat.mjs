// Live Shield + HP combat wiring. Uses the PR #45 hit-location resolver,
// floors HP at 1, and never writes death, inheritance or character deletion.
import {sceneCondition,sceneVitals,readWorld63LocationArmor} from './player-scene-condition.mjs';
import {resolveWorld63Damage,world63FistShieldDamage} from './world63-damage-rules.mjs';
import {catalogItem,weaponClassOf,armorTiers,defense,support,ammoTypeOf,reserveAmmo,addAmmoReserve,spendAmmoReserve,AMMO_BULLET} from '../../site/city2d-gear-catalog.js';
import {seconds} from '../../site/city2d-armory.js';
import {magazineSize,resolveThrowLanding} from '../../site/city2d-combat-controls.js';
import {grantCombatVehicle,mountedCannonState,sanitizeHandheldVehicles} from '../../site/city2d-combat-vehicles.js';
import {combatRecoverWorldMs,npcCombatRecoverMs,npcTakesActualCombatDamage,world63NpcCombatPolicy} from './world63-life-policy.mjs';

const locations=new Set(['head','torso','chest','body','thigh','leg','legs','arm','arms','hand']);
const rescueMs=combatRecoverWorldMs;

export function combatWeaponClass(model){
 return weaponClassOf(model)||'pistol';
}
export function combatLocation(raw){
 if(raw==='arm'||raw==='arms'||raw==='hand')return 'torso';
 return locations.has(raw)?raw:'torso';
}

function unavailable(actor){
 return actor?.incident?.stage==='dead'||actor?.lifeStatus==='deceased'||actor?.deceased===true;
}

export function applyWorld63CombatHit(target,strike,attacker){
 const actor=target;
 const weapon=combatWeaponClass(strike?.weapon??strike?.model??strike?.class);
 const location=combatLocation(strike?.location);
 const resolved=resolveWorld63Damage(actor,{
  weapon,location,damage:strike?.damage,frontal:strike?.frontal===true
 },attacker);
 if(!resolved.applied)return resolved;
 const next=resolved.actor;
 if(resolved.requiresCare||resolved.lethalThreshold){
  next.combatKnockdown={at:strike?.at??0,until:(strike?.at??0)+rescueMs,reason:'emergency-rescue'};
  next.health=Math.max(1,next.health);
  delete next.incident;
  delete next.deceased;
  delete next.lifeStatus;
 }
 return {...resolved,actor:next,condition:sceneCondition(next,0),weaponClass:weapon,location};
}

export function hitLocationLabel(location){
 if(location==='head')return '头部';
 if(location==='thigh'||location==='leg'||location==='legs')return '大腿';
 if(location==='arm'||location==='arms'||location==='hand')return '手臂';
 return '躯干';
}
export function npcHitFeedbackLabel(result){
 if(!result?.applied)return '未命中';
 if(result.lethalThreshold||result.fatalThreshold||result.injury==='requires-care')return '倒地';
 if(result.injury==='major')return '重伤';
 if(result.injury==='minor')return '轻伤';
 return '擦伤';
}
export function combatFeedbackLine(result){
 const loc=hitLocationLabel(result?.location||result?.feedback?.location);
 const shield=result?.absorbed?shieldSpent(result):result?.feedback?.shieldLost??result?.shield??0;
 const label=npcHitFeedbackLabel(result?.theoretical||result);
 if((result?.lethalThreshold||result?.injury==='requires-care'||label==='倒地'))return '倒地 · '+loc;
 if(shield>0&&(result?.actor?.health??result?.health??100)>=100)return '护盾 -'+Math.round(shield);
 return label+' · '+loc;
}

function shieldSpent(hit){
 return (hit.absorbed?.natural??0)+(hit.absorbed?.armor??0)+(hit.extraAbsorbed?.riot??0);
}

// Called only with a trusted combat result. Never bypass a rejected hit
// with raw HP subtraction. Armor-only hits count as contact too.
export function commitWorld63CombatHit(person,now,hit,policy=world63NpcCombatPolicy){
 if(!hit?.applied||unavailable(person)||!Number.isSafeInteger(now))
  return {damage:0,health:0,shield:0,knockdown:false};
 const health=hit.absorbed.health,shield=shieldSpent(hit);
 person.health=hit.actor.health;
 person.vitals=hit.actor.vitals;
 if(hit.actor.combatKnockdown)person.combatKnockdown=hit.actor.combatKnockdown;
 person.lastGameHit=now;
 markWorld63CombatInjury(person,now,policy);
 return {damage:health+shield,health,shield,knockdown:hit.requiresCare||hit.lethalThreshold,injury:hit.injury,bars:hit.condition};
}

// Pure theoretical NPC outcome. Callers decide whether to write vitals.
export function previewWorld63NpcHit(target,strike,attacker,policy=world63NpcCombatPolicy){
 const before={health:target?.health??100,natural:target?.vitals?.natural,shield:sceneCondition(target??{},0).shield};
 const theoretical=applyWorld63CombatHit(target,strike,attacker);
 const applied=npcTakesActualCombatDamage(policy);
 return {
  applied:theoretical.applied===true,
  mutate:applied&&theoretical.applied===true,
  policy,
  theoretical,
  feedback:{
   location:theoretical.location||combatLocation(strike?.location),
   weapon:theoretical.weaponClass||combatWeaponClass(strike?.weapon??strike?.model),
   injury:theoretical.injury,
   severity:theoretical.severity,
   label:npcHitFeedbackLabel(theoretical),
   lethal:!!(theoretical.lethalThreshold||theoretical.fatalThreshold),
   healthLost:theoretical.absorbed?.health??0,
   shieldLost:shieldSpent(theoretical),
   bars:theoretical.bars,
   bloodless:true
  },
  actor:applied?theoretical.actor:target,
  before
 };
}

export function markWorld63CombatInjury(actor,now,policy=world63NpcCombatPolicy){
 if(!actor||!Number.isSafeInteger(now))return actor;
 actor.combatInjuredAt=now;
 actor.combatRecoverAt=now+npcCombatRecoverMs(policy);
 if(actor.combatKnockdown)actor.combatKnockdown.until=actor.combatRecoverAt;
 return actor;
}

// Old temporary recovery records may carry either the explicit recovery
// deadline or the existing knockdown deadline. These are the same clock
// contract for every retained character, not new evidence of injury.
function temporaryRecoveryDue(actor,now,policy){
 if(!Number.isSafeInteger(now)||now<0)return null;
 const injury=actor.combatInjuredAt;
 if(injury!=null&&(!Number.isSafeInteger(injury)||injury<0))return null;
 const due=actor.combatRecoverAt??actor.combatKnockdown?.until??
  (injury!=null?injury+npcCombatRecoverMs(policy):null);
 // A lone zero deadline may be a legacy sentinel, not proof of an injury.
 if(!Number.isSafeInteger(due)||due<0||due===0&&injury==null&&actor.combatKnockdown?.until!==0||
  injury!=null&&due<injury||now<due)return null;
 return due;
}
function hasTemporaryRecovery(actor){
 return actor?.combatKnockdown!=null||actor?.combatInjuredAt!=null||
  actor?.combatRecoverAt!=null&&actor.combatRecoverAt!==0;
}

export function recoverWorld63Combatant(actor,now,policy=world63NpcCombatPolicy){
 if(!actor||typeof actor!=='object'||unavailable(actor))return {applied:false,actor};
 const due=temporaryRecoveryDue(actor,now,policy);
 if(due===null)return {applied:false,actor};
 const {naturalMax}=sceneVitals({...actor,health:100});
 const vitals={...actor.vitals,natural:naturalMax};
 if(vitals.armor)vitals.armor=restoreArmorBag(vitals.armor);
 if(vitals.protection&&Number.isSafeInteger(vitals.protection.max))
  vitals.protection={...vitals.protection,durability:vitals.protection.max};
 if(vitals.riotShield&&Number.isSafeInteger(vitals.riotShield.max))
  vitals.riotShield={...vitals.riotShield,durability:vitals.riotShield.max};
 const next={...actor,health:100,vitals};
 delete next.combatKnockdown;
 delete next.combatInjuredAt;
 delete next.combatRecoverAt;
 delete next.incident;
 return {applied:true,actor:next,condition:sceneCondition(next,0),message:'10秒后已恢复满护盾与生命，角色保留。'};
}

function restoreArmorBag(armor){
 if(!armor||typeof armor!=='object')return armor;
 const next={...armor};
 for(const slot of Object.keys(next)){
  const piece=next[slot];
  if(piece&&Number.isSafeInteger(piece.max))next[slot]={...piece,durability:piece.max};
 }
 return next;
}

export function markWorld63NpcCombatInjury(npc,now,policy=world63NpcCombatPolicy){
 return markWorld63CombatInjury(npc,now,policy);
}

export function recoverWorld63NpcCombatant(npc,now,policy=world63NpcCombatPolicy){
 if(!npc||typeof npc!=='object'||unavailable(npc))return {applied:false,actor:npc};
 const due=temporaryRecoveryDue(npc,now,policy);
 if(due===null)return {applied:false,actor:npc};
 const {naturalMax}=sceneVitals({...npc,health:100});
 const vitals={...npc.vitals,natural:naturalMax};
 if(vitals.armor)vitals.armor=restoreArmorBag(vitals.armor);
 if(vitals.protection&&Number.isSafeInteger(vitals.protection.max))
  vitals.protection={...vitals.protection,durability:vitals.protection.max};
 if(vitals.riotShield&&Number.isSafeInteger(vitals.riotShield.max))
  vitals.riotShield={...vitals.riotShield,durability:vitals.riotShield.max};
 const next={...npc,health:100,vitals};
 delete next.combatKnockdown;
 delete next.combatInjuredAt;
 delete next.combatRecoverAt;
 delete next.knockedOutUntil;
 delete next.incident;
 delete next.deceased;
 delete next.lifeStatus;
 return {applied:true,actor:next,condition:sceneCondition(next,0),
  message:'10秒后该街坊已恢复满护盾与生命，身份不变。'};
}

export function progressWorld63CombatRescue(state,policy=world63NpcCombatPolicy){
 if(!state||typeof state!=='object'||!Number.isSafeInteger(state.now)||state.now<0)return false;
 let changed=false;
 const now=state.now;
 for(const person of Object.values(state.people??{})){
  if(!hasTemporaryRecovery(person))continue;
  const recovered=recoverWorld63Combatant(person,now,policy);
  if(!recovered.applied)continue;
  Object.assign(person,recovered.actor);
  delete person.combatKnockdown;
  delete person.combatInjuredAt;
  delete person.combatRecoverAt;
  delete person.incident;
  changed=true;
 }
 for(const person of Object.values(state.people??{})){
  for(const unit of person?.armory?.case?.units||[]){
   if(!hasTemporaryRecovery(unit))continue;
   const recovered=recoverWorld63NpcCombatant(unit,now,policy);
   if(!recovered.applied)continue;
   Object.assign(unit,recovered.actor);
   delete unit.combatKnockdown;
   delete unit.combatInjuredAt;
   delete unit.combatRecoverAt;
   changed=true;
  }
 }
 for(const npc of state.npcs??[]){
  if(!hasTemporaryRecovery(npc))continue;
  const recovered=recoverWorld63NpcCombatant(npc,now,policy);
  if(!recovered.applied)continue;
  // The reducer already retains existing identity fields. Recovery must
  // not derive a new formal CID or ID from a different legacy field.
  Object.assign(npc,recovered.actor);
  delete npc.combatKnockdown;
  delete npc.combatInjuredAt;
  delete npc.combatRecoverAt;
  delete npc.knockedOutUntil;
  delete npc.incident;
  delete npc.deceased;
  delete npc.lifeStatus;
  changed=true;
 }
 for(const [id,npc] of Object.entries(state.streetCombat??{})){
  if(!hasTemporaryRecovery(npc))continue;
  const recovered=recoverWorld63NpcCombatant(npc,now,policy);
  if(!recovered.applied)continue;
  state.streetCombat[id]={...recovered.actor,id};
  delete state.streetCombat[id].combatKnockdown;
  delete state.streetCombat[id].combatInjuredAt;
  delete state.streetCombat[id].combatRecoverAt;
  delete state.streetCombat[id].knockedOutUntil;
  changed=true;
 }
 return changed;
}

// Private persisted durability for one existing loadout per catalog ID.
// Only actively worn protection is eligible for the existing rescue repair.
function world63ArmorSpec(id){
 if(id==='riotshield')return defense.riotshield;
 return typeof id==='string'&&Object.hasOwn(armorTiers,id)?armorTiers[id]:null;
}
const validDurability=value=>Number.isSafeInteger(value)&&value>=0;
function armorRecord(item,durability=item.max){
 return {key:item.id,max:item.max,durability:Math.min(item.max,durability),slot:item.slot,level:item.level};
}
function reserveFrom(vitals){
 const reserve=vitals.armorReserve;
 return reserve===undefined?{}:reserve&&typeof reserve==='object'&&!Array.isArray(reserve)?{...reserve}:null;
}
function persistReserve(vitals,reserve){
 if(Object.keys(reserve).length)vitals.armorReserve=reserve;
 else delete vitals.armorReserve;
}
function stashWorn(reserve,current,slot){
 const prior=world63ArmorSpec(current?.key);
 if(!prior||prior.slot!==slot)return true; // no new interpretation of custom legacy gear
 if(!validDurability(current.durability))return false;
 reserve[prior.id]=Math.min(prior.max,current.durability);
 return true;
}

// Preserve the original location reader's explicit-slot precedence. Only
// a recognized, already active legacy item with compatible saved max may
// move through the existing reserve. Raw legacy fields remain untouched.
function legacyAwareArmorSlot(actor,vitals,slot){
 if(slot==='shield')return {current:vitals.riotShield,legacyKey:null,maskLegacy:false};
 const raw=actor.vitals?.protection,spec=world63ArmorSpec(raw?.key);
 const scoped=readWorld63LocationArmor({vitals:{protection:raw}},slot);
 const oldPiece=scoped.ok&&scoped.origin==='protection'?scoped.armor:null;
 const recognized=spec?.slot===slot&&slot!=='shield';
 const maskLegacy=!!oldPiece||recognized;
 if(Object.hasOwn(vitals.armor,slot))return {current:vitals.armor[slot],legacyKey:recognized?spec.id:null,maskLegacy};
 if(!recognized)return {current:undefined,legacyKey:null,maskLegacy};
 const active=readWorld63LocationArmor(actor,slot);
 if(!oldPiece||!active.ok||active.origin!=='protection'||active.armor!==oldPiece||oldPiece.max!==spec.max)
  return {invalid:true,legacyKey:spec.id,maskLegacy};
 return {current:oldPiece,legacyKey:spec.id,maskLegacy};
}

export function equipWorld63Armor(actor,itemId){
 const item=world63ArmorSpec(itemId);
 if(!actor||!item)return {ok:false,reason:'unknown-armor',actor};
 const vitals={...actor.vitals,armor:{...actor.vitals?.armor}};
 const reserve=reserveFrom(vitals);
 if(!reserve)return {ok:false,reason:'invalid-armor-reserve',actor};
 const slotState=legacyAwareArmorSlot(actor,vitals,item.slot);
 if(slotState.invalid||slotState.current?.key!==item.id&&slotState.legacyKey===item.id&&!Object.hasOwn(reserve,item.id))
  return {ok:false,reason:'invalid-legacy-armor',actor};
 const current=slotState.current;
 const durability=current?.key===item.id?current.durability:Object.hasOwn(reserve,item.id)?reserve[item.id]:item.max;
 if(!validDurability(durability)||(current?.key!==item.id&&!stashWorn(reserve,current,item.slot)))
  return {ok:false,reason:'invalid-armor-durability',actor};
 if(item.slot==='shield')vitals.riotShield=armorRecord(item,durability);
 else vitals.armor[item.slot]=armorRecord(item,durability);
 delete reserve[item.id];
 persistReserve(vitals,reserve);
 const next={...actor,vitals};
 return {ok:true,actor:next,condition:sceneCondition(next,0)};
}

export function unequipWorld63Armor(actor,itemId){
 if(!actor)return {ok:false,reason:'unknown-armor',actor};
 const item=world63ArmorSpec(itemId);
 const slot=item?.slot??(['head','torso','shield'].includes(itemId)?itemId:null);
 if(!slot)return {ok:false,reason:'unknown-armor',actor};
 const vitals={...actor.vitals,armor:{...actor.vitals?.armor}};
 const slotState=legacyAwareArmorSlot(actor,vitals,slot);
 if(slotState.invalid)return {ok:false,reason:'invalid-legacy-armor',actor};
 const current=slotState.current;
 if(item&&current?.key&&current.key!==item.id)return {ok:false,reason:'not-worn',actor};
 if(!current)return {ok:true,actor,condition:sceneCondition(actor,0)};
 const reserve=reserveFrom(vitals);
 if(!reserve)return {ok:false,reason:'invalid-armor-reserve',actor};
 if(!stashWorn(reserve,current,slot))return {ok:false,reason:'invalid-armor-durability',actor};
 if(slot==='shield')delete vitals.riotShield;
 // An explicitly empty slot suppresses the historical fallback. Retaining
 // that old record must not make it spring back into the shield after stow.
 else if(slotState.maskLegacy)vitals.armor[slot]=null;
 else delete vitals.armor[slot];
 persistReserve(vitals,reserve);
 const next={...actor,vitals};
 return {ok:true,actor:next,condition:sceneCondition(next,0)};
}

export function useWorld63Consumable(actor,itemId){
 const item=support[itemId]||defense[itemId];
 if(!actor||!item||item.kind!=='consumable')return {ok:false,reason:'unknown-item',actor};
 const {health,natural,naturalMax}=sceneVitals(actor);
 if(health===null||natural===null)return {ok:false,reason:'invalid-vitals',actor};
 let nextHealth=health,nextNatural=natural,energy=actor.energy??70;
 if(item.restore==='hp'){
  nextHealth=Math.min(100,Math.max(1,health)+(item.amount||0));
  if(item.stamina)energy=Math.min(100,energy+item.stamina);
 }
 if(item.restore==='shield')nextNatural=Math.min(naturalMax,natural+(item.amount||0));
 const next={...actor,health:nextHealth,energy,vitals:{...actor.vitals,natural:nextNatural}};
 if(item.speed)next.adrenalineUntil=(actor.adrenalineUntil??0);
 return {ok:true,actor:next,condition:sceneCondition(next,0),item};
}

export function grantCatalogLoadout(armory,itemId){
 const item=catalogItem(itemId);
 if(!armory||!item)return {ok:false,reason:'unknown-item'};
 sanitizeHandheldVehicles(armory);
 armory.items??={};
 armory.ammoByType??={};
 if(item.kind==='ammo'){
  if(!Number.isSafeInteger(reserveAmmo(armory,item.ammo)+item.pack))return {ok:false,reason:'capacity'};
  // The typed round count is the stock. A permanent "owned pack" marker
  // would survive consumption and make an empty inventory look full.
  addAmmoReserve(armory,item.ammo,item.pack);
  return {ok:true,item};
 }
 if(item.kind==='vehicle')return grantCombatVehicle(armory,item);
 if(item.kind==='firearm'||item.kind==='throwable'||item.kind==='melee'){
  const separate=item.kind==='firearm'&&item.explosive===true;
  if(separate)reconcileLauncher(armory,item.id);
  if(!separate||!armory.items[item.id])
   armory.items[item.id]={model:item.id,finish:0,trim:false,ammo:item.ammo,rounds:item.kind==='firearm'?separate?0:magazineSize(item.id):1};
  if(item.kind==='firearm'&&item.ammo&&!separate){
   addAmmoReserve(armory,item.ammo,Math.max(0,90-reserveAmmo(armory,item.ammo)));
  }
 }
 armory.gear??={owned:{},worn:{}};
 const owned=armory.gear.owned[item.id];
 // The existing armor model is one active loadout per catalog ID. Keep any
 // already-recorded count rather than turning re-equipping into a new grant.
 if(!world63ArmorSpec(item.id)||!Number.isSafeInteger(owned)||owned<1)armory.gear.owned[item.id]=1;
 return {ok:true,item};
}

export function oldSaveCompatible(actor){
 const view=sceneCondition(actor??{},0);
 return view.health?.max===100&&view.shield?.max>=20&&(actor?.health===undefined||actor.health>=0);
}

// Some early catalog records used the five-round launcher default. Only an
// exact, already-owned match can be split. Never turn a mismatch into stock.
export function reconcileLauncher(armory,model){
 const spec=catalogItem(model),item=armory?.items?.[model];
 if(!item||item.model!==model||spec?.class!=='launcher')return;
 if(item.rounds==null&&item.ammo==null){
  item.rounds=0;item.ammo=spec.ammo;return;
 }
 const size=magazineSize(model);
 if(item.ammo!==spec.ammo||!Number.isSafeInteger(item.rounds)||item.rounds<=size||item.rounds>5)return;
 const surplus=item.rounds-size,stock=reserveAmmo(armory,spec.ammo);
 if(stock<0||!Number.isSafeInteger(stock+surplus))return;
 addAmmoReserve(armory,spec.ammo,surplus);
 item.rounds=size;
}
export function reloadWorld63Magazine(armory,model){
 reconcileLauncher(armory,model);
 const spec=catalogItem(model);
 const item=spec?.kind==='vehicle'?mountedCannonState(armory,model)?.record:armory?.items?.[model];
 if(!item)return {ok:false,reason:'no-item'};
 if(spec&&spec.kind!=='firearm'&&!spec.cannon||spec?.cannon&&!(item.durability>0))
  return {ok:false,reason:'unavailable'};
 const ammoType=ammoTypeOf(model)||item.ammo||AMMO_BULLET;
 const size=magazineSize(model);
 if(spec?.explosive&&(!Number.isSafeInteger(item.rounds)||item.rounds<0||item.rounds>size||
    item.model!==model||item.ammo!==ammoType))return {ok:false,reason:'wrong-ammo'};
 const need=Math.max(0,size-(item.rounds??0));
 const reserve=reserveAmmo(armory,ammoType);
 if(need<=0)return {ok:true,loaded:0,item,ammo:reserve,ammoType};
 if(reserve<=0)return {ok:false,reason:'no-ammo',item,ammo:0,ammoType};
 const loaded=Math.min(need,reserve);
 const spent=spendAmmoReserve(armory,ammoType,loaded);
 if(!spent.ok)return {ok:false,reason:'no-ammo',item,ammo:reserve,ammoType};
 item.rounds=(item.rounds??0)+loaded;
 item.ammo=ammoType;
 return {ok:true,loaded,item,ammo:spent.ammo,ammoType};
}

export function resolveWorld63Throw({from,crosshair,fitness,seed,model}){
 const landing=resolveThrowLanding({from,crosshair,fitness,seed});
 const spec=catalogItem(model);
 return {...landing,model,kind:spec?.class||'explosive',buildingsIntact:true,explosive:!!spec?.explosive||spec?.class==='explosive'||spec?.class==='incendiary'};
}

export {world63FistShieldDamage,magazineSize,resolveThrowLanding};
