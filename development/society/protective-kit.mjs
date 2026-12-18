// Fictional game categories and abstract durability points only.
const slots=Object.freeze(['helmet','vest']);
const ratings=Object.freeze({helmet:Object.freeze([6,10,14,20,26]),vest:Object.freeze([12,22,34,46,62])});
const labels=Object.freeze({helmet:'头盔',vest:'防弹衣'});
const catalogue=Object.freeze(Object.fromEntries(slots.flatMap(slot=>ratings[slot].map((capacity,i)=>{
 const grade=i+1,id=slot+'-grade-'+grade;
 return [id,Object.freeze({id,slot,grade,capacity,name:labels[slot]+' · 游戏等级 '+grade})]
}))));
export const gameProtectiveKit=Object.freeze(Object.values(catalogue));
const own=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.hasOwn(o,k);
const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const assetId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{8,100}$/.test(id);
const invalid=Object.freeze({status:'invalid',worn:[]});
const absent=Object.freeze({status:'absent',worn:[]});

// A saved dual-slot state must belong to the same persisted role. This reader
// does not grant equipment or accept product hints from the browser.
export function readProtectiveKit(actor){
 const v=actor?.vitals;
 if(!own(v,'protectionSlots'))return absent;
 const record=v.protectionSlots;
 if(v.protection!=null||!record||!own(record,'slots')||
    typeof actor.cid!=='string'||!actor.cid||
    record.cid!==actor.cid||record.generation!==(actor.generation??1)||!count(record.generation,Number.MAX_SAFE_INTEGER)||record.generation===0)
  return invalid;
 const held=record.slots;
 if(!held||typeof held!=='object'||Array.isArray(held)||Object.keys(held).some(slot=>!slots.includes(slot)))return invalid;
 const worn=[],instances=new Set();
 for(const slot of slots){
  if(!own(held,slot))continue;
  const item=held[slot],spec=own(catalogue,item?.id)?catalogue[item.id]:null;
  if(!spec||spec.slot!==slot||!assetId(item.instanceId)||instances.has(item.instanceId)||!count(item.durability,spec.capacity))
   return invalid;
  instances.add(item.instanceId);
  worn.push({slot,grade:spec.grade,instanceId:item.instanceId,value:item.durability,max:spec.capacity})
 }
 return {status:'valid',worn}
}

// Given an already verified neutral game-contact event, subtract a finite
// amount from the equipped items in a fixed inventory order. No actual anatomy,
// protection standard, weapon mechanics, or vulnerability model.
export function wearProtectiveKit(record,view,amount){
 if(view?.status!=='valid'||!count(amount,100))return null;
 const slots={...record.slots};let spent=0;
 for(const slot of ['vest','helmet']){
  const worn=view.worn.find(p=>p.slot===slot);
  if(!worn)continue;
  const used=Math.min(worn.value,amount-spent);
  if(used){slots[slot]={...slots[slot],durability:worn.value-used};spent+=used}
 }
 return {spent,record:spent?{...record,slots}:record}
}
