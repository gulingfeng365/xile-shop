// Pure equipment-panel model: owned-first lists, equipped slots, catalog tab.
import {catalogItem,catalogItems,itemsByCategory,WANTED_IMMUNITY_ID} from './city2d-gear-catalog.js';
import {isArmoredVehicle} from './city2d-gear-catalog.js';
import {weaponConfiscated} from './city2d-law.js';

const ownedCount=(armory,id)=>Number(armory?.gear?.owned?.[id]||0);
const wornProjection=actor=>actor?.wornArmor??actor?.vitals;

// The public owner snapshot explicitly lists what is worn and separately
// reports the active shield detail. Neither local inventory nor the
// catalog's default may fill an unverified durability value.
export function armorPanelState(actor,spec){
 const slot=spec?.id==='riotshield'?'riotShield':spec?.kind==='armor'?spec.slot:null;
 const worn=wornProjection(actor);
 const record=slot==='riotShield'?worn?.riotShield:
  slot==='head'||slot==='torso'?worn?.armor?.[slot]:null;
 if(!record||record.key!==spec.id)return {worn:false,durability:null};
 const bar=actor?.sceneCondition?.shieldDetails?.[slot];
 const durability=Number.isSafeInteger(bar?.max)&&bar.max>=1&&bar.max<=100&&
  Number.isSafeInteger(bar.value)&&bar.value>=0&&bar.value<=bar.max
  ?{value:bar.value,max:bar.max}:null;
 return {worn:true,durability};
}

export function equippedSlots(armory,actor){
 const slots=[];
 const held=armory?.selected&&armory?.items?.[armory.selected]&&catalogItem(armory.selected)?.kind!=='vehicle'
  ?armory.selected:null;
 slots.push({
  slot:'weapon',
  id:held,
  name:held?(catalogItem(held)?.name||held):'空手',
   action:held?'卸下':'空手',
  equipped:!!held
 });
 const helmet=wornProjection(actor)?.armor?.head;
 slots.push({
  slot:'helmet',
  id:helmet?.key||null,
  name:helmet?.key?(catalogItem(helmet.key)?.name||helmet.key):'未戴头盔',
  action:'卸下',
  equipped:!!helmet?.key
 });
 const vest=wornProjection(actor)?.armor?.torso;
 slots.push({
  slot:'vest',
  id:vest?.key||null,
  name:vest?.key?(catalogItem(vest.key)?.name||vest.key):'未穿防弹衣',
  action:'卸下',
  equipped:!!vest?.key
 });
 const badge=armory?.gear?.worn?.immunity===WANTED_IMMUNITY_ID;
 slots.push({
  slot:'badge',
  id:badge?WANTED_IMMUNITY_ID:null,
  name:badge?'免通缉徽章':'未佩戴徽章',
  action:'卸下',
  equipped:badge
 });
 return slots;
}

function ownsItem(armory,actor,spec){
 if(!spec)return false;
 if(spec.kind==='ammo')return Number(armory?.ammoByType?.[spec.ammo]||0)>0||ownedCount(armory,spec.id)>0;
 if(armory?.items?.[spec.id])return true;
 if(ownedCount(armory,spec.id)>0)return true;
 if(armorPanelState(actor,spec).worn)return true;
 return false;
}

export function ownedEquipmentCards(armory,actor){
 const cards=[];
 for(const spec of Object.values(catalogItems)){
  if(spec.id==='superwalk'||spec.id==='fists')continue;
  if(!ownsItem(armory,actor,spec))continue;
  const vehicle=isArmoredVehicle(spec.id);
  const seized=weaponConfiscated(spec,armory);
  const armor=spec.kind==='armor'||spec.id==='riotshield';
  const state=armorPanelState(actor,spec);
  const worn=spec.kind==='immunity'?armory?.gear?.worn?.immunity===spec.id
   :armor?state.worn:armory?.selected===spec.id;
  cards.push({
   id:spec.id,
   name:spec.name,
   subtitle:spec.kind==='ammo'
    ?(spec.ammo+' ×'+Number(armory?.ammoByType?.[spec.ammo]||0))
    :(spec.ammo||spec.category||''),
   status:seized?'已扣押':worn?'已装备':vehicle?'已拥有 · 载具':'已拥有',
   ...(state.durability?{durability:state.durability}:{}),
   action:seized?'已扣押':vehicle?'去停靠点取车':worn?(spec.kind==='ammo'?'领取':'卸下'):(spec.kind==='consumable'?'使用':'装备'),
   vehicle,
   seized,
   tab:spec.kind==='ammo'?'ammo':vehicle?'vehicle':spec.kind==='armor'||spec.kind==='immunity'||spec.id==='riotshield'?'armor':'weapon'
  });
 }
 return cards;
}

export function catalogEquipmentCards(armory,actor,{ownedOnly=true}={}){
 if(ownedOnly)return ownedEquipmentCards(armory,actor);
 const cards=[];
 for(const spec of Object.values(catalogItems)){
  if(spec.id==='superwalk'||spec.id==='fists')continue;
  const owned=ownsItem(armory,actor,spec);
  const armor=spec.kind==='armor'||spec.id==='riotshield';
  const state=armorPanelState(actor,spec);
  cards.push({
   id:spec.id,
   name:spec.name,
   subtitle:spec.ammo||spec.category||'',
   status:owned?((armor?state.worn:armory?.selected===spec.id||armory?.gear?.worn?.immunity===spec.id)?'已装备':'已拥有'):'未拥有',
   action:owned?(isArmoredVehicle(spec.id)?'去停靠点取车':state.worn?'卸下':'装备'):'领取',
   ...(state.durability?{durability:state.durability}:{}),
   owned,
   tab:spec.kind==='ammo'?'ammo':isArmoredVehicle(spec.id)?'vehicle':spec.kind==='armor'||spec.kind==='immunity'||spec.id==='riotshield'?'armor':'weapon'
  });
 }
 return cards;
}

export function catalogHasUnowned(armory,actor){
 return Object.values(catalogItems).some(spec=>spec.id!=='superwalk'&&spec.id!=='fists'&&!ownsItem(armory,actor,spec));
}
export function filterEquipmentTab(cards,tab='weapon'){
 if(!tab||tab==='all')return cards;
 return cards.filter(card=>card.tab===tab);
}

export {itemsByCategory};
