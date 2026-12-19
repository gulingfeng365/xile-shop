import {readProtectiveKit} from './protective-kit.mjs';
import {readWorld63CounterProof} from './world63-protection-counter.mjs';

// Isolated compatibility reader. Only an already authenticated latest server
// scope may call; never use client identity/slot flags, order quantity or
// last displayed kit as a proof. No issuing, inventory update or route.
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim();
const int=x=>Number.isSafeInteger(x)&&x>0;
const safeScope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const range=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const own=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.hasOwn(o,k);
const closed=state=>({state,verifiedShieldContribution:0,capacity:0,proofs:0,usableForWear:false});

export function inspectIsolatedSameRoleWornEvidence(world,active){
 const {uid,cid,generation,worldScope,epochKey,worldVersion}=active??{};
 const {state,version,epochKey:capturedEpoch}=world??{};
 if(![uid,cid,epochKey].every(key)||!int(generation)||!safeScope(worldScope)||!int(worldVersion)||
    state?.format!==2||epochKey!==capturedEpoch||version!==worldVersion) return closed('snapshot-unavailable');
 const actor=own(state.people,uid)?state.people[uid]:null;
 if(!actor||actor.cid!==cid||actor.generation!==generation||actor.suspended||
    actor.health===0||actor.lifeStatus==='deceased'||actor.deceased===true||actor.incident?.stage==='dead')
  return closed('role-changed');
 const kit=readProtectiveKit(actor);
 if(kit.status==='invalid'||actor.vitals?.protection!=null)return closed('worn-binding-unavailable');
 if(!kit.worn.length)return closed('not-worn');
 const custody=actor.vitals.protectionWear;
 if(!custody||custody.uid!==uid||custody.cid!==cid||custody.generation!==generation||
    custody.worldScope!==worldScope||!custody.items||typeof custody.items!=='object'||Array.isArray(custody.items))
  return closed('wear-custody-unavailable');
 let value=0,capacity=0,usable=true;
 for(const item of kit.worn){
  const held=readWorld63CounterProof({state,version,epochKey},{uid,cid,generation,worldScope,version,instance:item.instanceId});
  const fromSlot=actor.vitals.protectionSlots.slots[item.slot],historical=own(custody.items,item.instanceId)?custody.items[item.instanceId]:null;
  if(held?.source!=='world63-issued-protection-v1'||held.status!=='held'||held.instance!==item.instanceId||
     held.uid!==uid||held.cid!==cid||held.generation!==generation||held.worldScope!==worldScope||held.worldVersion!==version||
     held.id!==fromSlot?.id||historical?.id!==held.id||historical.issuerRevision!==held.issuerRevision||
     !range(held.durability,0,item.max)||!range(historical.remaining,0,item.max))
   return closed('issue-unavailable');
  // A lower live/worn/saved reading is safe to render as a read-only amount.
  // Do not reconcile custody, return a proof, or issue a write eligibility
  // token when the same persisted rows presently disagree.
  value+=Math.min(item.value,historical.remaining,held.durability);capacity+=item.max;
  if(historical.remaining!==item.value||held.durability<item.value)usable=false;
 }
 return {state:usable?'same-role-read':'wear-revision-unreconciled',verifiedShieldContribution:value,
  capacity,proofs:kit.worn.length,usableForWear:usable};
}
