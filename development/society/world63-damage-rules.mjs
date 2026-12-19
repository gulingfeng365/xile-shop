// Pure hit-location resolver for the dual-bar Shield + HP model.
// Reads the same actor shapes as player-scene-condition.mjs. Never mutates
// the input, never writes death/inheritance, and never floors HP below 1.
import {sceneCondition,sceneInjury,sceneVitals} from './player-scene-condition.mjs';

const range=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const hpFloor=1,pistolDamage=55,highestNaturalShield=40;
const terminal=actor=>actor?.incident?.stage==='dead'||actor?.lifeStatus==='deceased'||actor?.deceased===true;
const slots=Object.freeze({head:'head',thigh:'legs',leg:'legs',legs:'legs',torso:'torso',chest:'torso',body:'torso'});
const weapons=Object.freeze({
 pistol:'pistol',fist:'fist',unarmed:'fist',
 rifle:'rifle',smg:'smg',shotgun:'shotgun',sniper:'sniper',lmg:'lmg',
 airgun:'airgun',launcher:'launcher',explosive:'explosive',melee:'melee',
 incendiary:'incendiary',flashbang:'flashbang',tank:'launcher'
});
const classDamage=Object.freeze({
 pistol:55,rifle:62,smg:48,shotgun:70,sniper:85,lmg:58,
 airgun:8,launcher:80,explosive:78,melee:22,incendiary:18,flashbang:6
});
const classPen=Object.freeze({
 pistol:0,rifle:.22,smg:.12,shotgun:.05,sniper:.35,lmg:.18,
 airgun:0,launcher:.28,explosive:.3,melee:0,incendiary:.04,flashbang:0,fist:0
});
const injuryRank=Object.freeze({none:0,minor:1,major:2,'requires-care':3});
const severityOf=injury=>injury==='minor'?'light':injury==='major'?'heavy':injury==='requires-care'?'incapacitated':injury==='none'?'none':null;

function validPiece(worn){
 return typeof worn?.key==='string'&&worn.key.length>0&&range(worn.max,1,100)&&range(worn.durability,0,worn.max)?worn:null;
}
function physiqueOf(actor){
 const n=actor?.physique??actor?.fitness;
 return range(n,0,100)?n:50;
}
// Smooth integer curve: fitness 0 -> 4, 50 -> 12, 100 -> 20. A full healthy
// natural shield (20-40) is not emptied by one unarmed strike.
export function world63FistShieldDamage(physique){
 const fitness=range(physique,0,100)?physique:50;
 return 4+Math.floor(fitness*16/100);
}
function armorSlot(location){
 return typeof location==='string'?slots[location]??null:null;
}
function weaponOf(strike){
 const raw=strike?.weapon??strike?.source??strike?.kind;
 return typeof raw==='string'?weapons[raw]??null:null;
}
function protectionSlot(worn){
 if(!worn||typeof worn!=='object')return null;
 const marked=worn.slot??worn.location;
 if(marked==null)return 'torso';
 return armorSlot(marked);
}

// Location armor wins. A legacy single `vitals.protection` without a slot is
// treated as torso covering, matching the existing worn-gear record. Old
// users missing both fields are unarmored at every location.
export function readWorld63LocationArmor(actor,location){
 const slot=armorSlot(location);
 if(!slot)return {ok:false,reason:'unknown-location',armor:null,slot:null,origin:null};
 const bag=actor?.vitals?.armor;
 if(bag!=null&&(typeof bag!=='object'||Array.isArray(bag)))return {ok:false,reason:'invalid-armor',armor:null,slot,origin:null};
 if(bag&&Object.hasOwn(bag,slot)){
  if(bag[slot]==null)return {ok:true,armor:null,slot,origin:null};
  const piece=validPiece(bag[slot]);
  return piece?{ok:true,armor:piece,slot,origin:'armor'}:{ok:false,reason:'invalid-armor',armor:null,slot,origin:null};
 }
 const worn=actor?.vitals?.protection;
 if(worn==null)return {ok:true,armor:null,slot,origin:null};
 const piece=validPiece(worn),cover=protectionSlot(worn);
 if(!piece||!cover)return {ok:false,reason:'invalid-armor',armor:null,slot,origin:null};
 return cover===slot?{ok:true,armor:piece,slot,origin:'protection'}:{ok:true,armor:null,slot,origin:null};
}

function strikeDamage(weapon,attacker,strike){
 if(Number.isSafeInteger(strike?.damage)&&strike.damage>=0&&strike.damage<=120)return strike.damage;
 if(weapon==='fist')return world63FistShieldDamage(physiqueOf(attacker));
 if(weapon==='pistol')return pistolDamage;
 return classDamage[weapon]??pistolDamage;
}
function writeArmor(vitals,found,durability){
 if(!found.armor)return vitals;
 const nextPiece={...found.armor,durability};
 if(found.origin==='armor')return {...vitals,armor:{...vitals.armor,[found.slot]:nextPiece}};
 return {...vitals,protection:nextPiece};
}
function reject(reason,actor){
 return {applied:false,reason,actor,injury:null,severity:null,lethalThreshold:false,requiresCare:false,
  incapacitated:false,fatalThreshold:false,escalated:false,absorbed:null,bars:null};
}

export function resolveWorld63Damage(target,strike,attacker){
 if(!target||typeof target!=='object')return reject('invalid-target',target);
 if(terminal(target)||target.health===0)return reject('unavailable-life',target);
 const weapon=weaponOf(strike),location=typeof strike?.location==='string'?strike.location:null,slot=armorSlot(location);
 if(!weapon)return reject('unknown-weapon',target);
 if(!slot)return reject('unknown-location',target);
 const {health,natural,naturalMax}=sceneVitals(target);
 const found=readWorld63LocationArmor(target,location);
 if(health===null||natural===null||!found.ok)return reject(found.ok?'invalid-vitals':found.reason,target);
 if(target.vitals?.protection!=null&&sceneVitals(target).protection===null&&found.origin!=='armor')
  return reject('invalid-armor',target);

 const priorInjury=sceneInjury(health)??'none';
 let damage=strikeDamage(weapon,attacker,strike);
 const riot=target?.vitals?.riotShield;
 const riotLive=riot&&typeof riot.key==='string'&&range(riot.max,1,100)&&range(riot.durability,1,riot.max)&&strike?.frontal===true;
 let riotAbsorbed=0,nextRiot=riot?.durability;
 if(riotLive){
  riotAbsorbed=Math.min(riot.durability,Math.ceil(damage*.55));
  damage-=riotAbsorbed;
  nextRiot=riot.durability-riotAbsorbed;
 }
 const armor=found.armor,armorLive=armor&&armor.durability>0?armor:null;
 let remaining=damage,armorAbsorbed=0,naturalAbsorbed=0,nextArmorDurability=armor?.durability,bled=0;
 if(armorLive){
  const pen=classPen[weapon]??0;
  bled=Math.floor(remaining*pen);
  const soak=remaining-bled;
  armorAbsorbed=Math.min(armorLive.durability,soak);
  remaining=soak-armorAbsorbed+bled;
  nextArmorDurability=armorLive.durability-armorAbsorbed;
 }
 naturalAbsorbed=Math.min(natural,remaining);
 remaining-=naturalAbsorbed;
 const nextNatural=natural-naturalAbsorbed;
 const firearmHead=slot==='head'&&!armorLive&&weapon!=='fist'&&weapon!=='melee'&&weapon!=='airgun'&&weapon!=='flashbang';
 const unarmoredHeadshot=firearmHead;
 let nextHealth=health,hpAbsorbed=0,uncapped=health;
 if(unarmoredHeadshot){
  nextHealth=hpFloor;
  hpAbsorbed=health-hpFloor;
  uncapped=health-Math.max(remaining,health);
 }else if(remaining>0){
  uncapped=health-remaining;
  nextHealth=Math.max(hpFloor,uncapped);
  hpAbsorbed=health-nextHealth;
 }
 const injury=sceneInjury(nextHealth);
 const lethalThreshold=nextHealth===hpFloor&&(unarmoredHeadshot||uncapped<hpFloor||health===hpFloor&&hpAbsorbed>0);
 const nextVitals=writeArmor({...target.vitals,natural:nextNatural,...(riot?{riotShield:{...riot,durability:nextRiot??riot.durability}}:{})},found,nextArmorDurability??0);
 const actor={...target,health:nextHealth,vitals:nextVitals};
 const locationArmor=found.armor?{key:found.armor.key,max:found.armor.max,durability:nextArmorDurability,slot}:{durability:0,max:0,slot};
 const shield={value:nextNatural+locationArmor.durability,max:naturalMax+locationArmor.max};
 return {
  applied:true,reason:null,actor,weapon,location,slot,damage,
  absorbed:{armor:armorAbsorbed,natural:naturalAbsorbed,health:hpAbsorbed},
  extraAbsorbed:{riot:riotAbsorbed,bleed:bled},
  injury,severity:severityOf(injury),priorInjury,escalated:(injuryRank[injury]??0)>(injuryRank[priorInjury]??0),
  lethalThreshold,fatalThreshold:lethalThreshold,requiresCare:injury==='requires-care',incapacitated:injury==='requires-care',
  bars:{health:{value:nextHealth,max:100},shield},
  armor:locationArmor,natural:{value:nextNatural,max:naturalMax},
  condition:sceneCondition(actor,0)
 };
}

export const world63DamageRules=Object.freeze({
 hpFloor,pistolDamage,highestNaturalShield,fistShieldDamage:world63FistShieldDamage,classDamage,classPen
});
