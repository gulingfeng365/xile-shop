import {sceneCondition} from './player-scene-condition.mjs';
import {readProtectiveKit} from './protective-kit.mjs';
import {readWorld63CounterProof} from './world63-protection-counter.mjs';

const slots=Object.freeze(['helmet','vest']),key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const own=(x,k)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.hasOwn(x,k);
const opaque=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);

// Explicit isolated migration read, default closed. No allocation, re-issue,
// move, repair or legacy mirroring: the user can continue to own an archived
// thing even when we cannot prove it qualifies as a shield bonus today.
export function readExistingProtectionHud(world,active,{enabled=false,worldMs}={}){
 const {uid,cid,generation,worldScope,epochKey,worldVersion}=active??{};
 if(enabled!==true||![uid,cid,epochKey].every(key)||!opaque(worldScope)||!int(generation,1)||
    !int(worldVersion,1)||!int(worldMs)||world?.state?.format!==2||world.version!==worldVersion||world.epochKey!==epochKey)
  return null;
 const actor=own(world.state.people,uid)?world.state.people[uid]:null;
 if(!actor||actor.cid!==cid||actor.generation!==generation||actor.suspended||
    actor.health===0||actor.deceased===true||actor.lifeStatus==='deceased'||actor.incident?.stage==='dead')return null;
 const {protection,protectionSlots,...vitals}=actor.vitals??{};
 const base=sceneCondition({...actor,vitals},worldMs);
 const slotStatus={helmet:'unknown',vest:'unknown'};
 if(!own(actor.vitals,'protectionSlots')){
  if(protection===undefined)slotStatus.helmet=slotStatus.vest='not-worn';
  return {sceneCondition:base,slots:slotStatus,legacy:protection===undefined?'none':'unknown'};
 }
 const worn=protectionSlots?.slots,history=actor.vitals.protectionWear;
 if(!worn||typeof worn!=='object'||Array.isArray(worn)||Object.keys(worn).some(k=>!slots.includes(k))||
    protectionSlots.cid!==cid||protectionSlots.generation!==generation||
    history?.uid!==uid||history.cid!==cid||history.generation!==generation||history.worldScope!==worldScope)
  return {sceneCondition:base,slots:slotStatus,legacy:protection===undefined?'none':'unknown'};
 if(worn.helmet?.instanceId&&worn.helmet.instanceId===worn.vest?.instanceId)
  return {sceneCondition:base,slots:slotStatus,legacy:protection===undefined?'none':'unknown'};
 let max=0,value=0;
 for(const slot of slots){
  if(!own(worn,slot)){slotStatus[slot]='not-worn';continue;}
  const raw=worn[slot],single=readProtectiveKit({...actor,vitals:{...vitals,protectionSlots:{cid,generation,slots:{[slot]:raw}}}});
  const row=single.status==='valid'?single.worn[0]:null;
  if(!row)continue;
  const held=readWorld63CounterProof(world,{uid,cid,generation,worldScope,version:worldVersion,instance:row.instanceId});
  const saved=own(history.items,row.instanceId)?history.items[row.instanceId]:null;
  if(held?.source!=='world63-issued-protection-v1'||held.status!=='held'||
     held.uid!==uid||held.cid!==cid||held.generation!==generation||held.worldScope!==worldScope||
     held.worldVersion!==worldVersion||held.id!==raw.id||held.instance!==row.instanceId||saved?.id!==held.id||
     saved.issuerRevision!==held.issuerRevision||saved.remaining!==row.value||!int(held.durability,row.value,row.max))
   continue;
  slotStatus[slot]='verified';max+=row.max;value+=row.value;
 }
 if(max&&base.shield)return {sceneCondition:{...base,shield:{value:base.shield.value+value,max:base.shield.max+max},
  protection:{value,max}},slots:slotStatus,legacy:protection===undefined?'none':'unknown'};
 return {sceneCondition:base,slots:slotStatus,legacy:protection===undefined?'none':'unknown'};
}
