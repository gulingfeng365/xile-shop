// Read projection shared by the official scene and the trusted domain reducer.
import {viewFormalClinicReceipts} from './world63-formal-clinic.mjs';
const range=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const highestNaturalShield=40; // 20 + floor(100 / 5)
function validPiece(worn){
 return typeof worn?.key==='string'&&worn.key.length>0&&range(worn.max,1,100)&&range(worn.durability,0,worn.max)?worn:null;
}
const slots=Object.freeze({head:'head',thigh:'legs',leg:'legs',legs:'legs',torso:'torso',chest:'torso',body:'torso'});
export function armorSlot(location){
 return typeof location==='string'?slots[location]??null:null;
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

function stackedArmor(actor,parts){
 const pieces=[];
 for(const slot of ['head','torso','legs']){
  const {armor}=readWorld63LocationArmor(actor,slot);
  if(armor){
   pieces.push(armor);
   if(parts)parts[slot]={value:armor.durability,max:armor.max};
  }
 }
 const riot=validPiece(actor.vitals?.riotShield);
 if(riot){
  pieces.push(riot);
  if(parts)parts.riotShield={value:riot.durability,max:riot.max};
 }
 return pieces;
}
export function sceneVitals(actor,parts){
 const fitness=range(actor.fitness,0,100)?actor.fitness:50;
 const naturalMax=20+Math.floor(fitness/5),v=actor.vitals;
 const worn=v?.protection;
 const protection=validPiece(worn);
 // An absent value is the original healthy default. A malformed saved value
 // must not refill a meter or silently become a valid damage state.
 const health=actor.health===undefined?100:range(actor.health,0,100)?actor.health:null;
 const natural=v?.natural===undefined?naturalMax:range(v.natural,0,highestNaturalShield)?Math.min(v.natural,naturalMax):null;
 return {health,natural,naturalMax,protection,armorPieces:stackedArmor(actor,parts)};
}
// A persisted zero is not a fresh injury (it can belong to historical life
// data). Do not infer severity from an absent or malformed health value.
export function sceneInjury(health){
 if(!range(health,1,100))return null;
 return health===1?'requires-care':health<=40?'major':health<100?'minor':'none';
}
// A real later clinic visit can heal a character without modifying their
// historical water record. Do not turn that record into a fresh shore prompt
// when unrelated damage later brings the same character back to the HP floor.
function clinicSupersededWaterRescue(actor,rescueAt,worldMs){
 return viewFormalClinicReceipts(actor).some(receipt=>
  receipt.hospitalPresenceVerified===true&&receipt.careKind==='existing-hospital-care'&&
  receipt.settlement==='existing-society-receipt'&&
  range(receipt.worldMs,0,worldMs)&&receipt.worldMs>rescueAt&&
  range(receipt.healthBefore,1,100)&&range(receipt.healthAfter,Math.max(2,receipt.healthBefore),100));
}
export function sceneCondition(actor,worldMs,ownEquipment=false){
 const parts=ownEquipment===true?{}:null;
 const {health,natural,naturalMax,armorPieces:extra}=sceneVitals(actor,parts);
 const extraValue=extra.reduce((n,p)=>n+p.durability,0),extraMax=extra.reduce((n,p)=>n+p.max,0);
 const shield=natural===null?null:{value:Math.min(140,natural+extraValue),max:Math.min(140,naturalMax+extraMax)};
 const training=actor.swimming,currentLife=actor.generation??1;
 const swimTrained=typeof actor.cid==='string'&&actor.cid.length>0&&training?.actorCid===actor.cid&&
  training.generation===currentLife&&training.trained===true&&range(worldMs,0,Number.MAX_SAFE_INTEGER)&&range(training.certifiedAt,0,worldMs);
 const terminal=actor.incident?.stage==='dead'||actor.lifeStatus==='deceased'||actor.deceased===true;
 const injury=terminal?null:sceneInjury(actor.health);
 // Only present the committed, identity-bound server flag. Do not expose
 // internal timing, actor IDs, proof sequence, or raw hazard records.
 const hazard=actor.sceneHazard,rescue=hazard?.rescue;
 const waterRescue=ownEquipment===true&&!terminal&&health===1&&typeof actor.cid==='string'&&actor.cid.length>0&&
  range(currentLife,1,Number.MAX_SAFE_INTEGER)&&hazard?.cid===actor.cid&&hazard.generation===currentLife&&
  rescue?.kind==='water'&&rescue.stage==='assisted-return'&&rescue.cid===actor.cid&&
  rescue.generation===currentLife&&range(worldMs,0,Number.MAX_SAFE_INTEGER)&&range(rescue.at,0,worldMs)&&
  !clinicSupersededWaterRescue(actor,rescue.at,worldMs)
  ?'assisted-return':null;
 return {health:health===null?null:{value:health,max:100},shield,swimTrained,
  ...(injury&&injury!=='none'?{injury}:{}),
  ...(waterRescue?{waterRescue}:{}),
  ...(parts&&extra.length&&natural!==null?{shieldDetails:{base:{value:natural,max:naturalMax},...parts}}:{}),
  ...(extra.length?{protection:{value:extraValue,max:extraMax}}:{})};
}
