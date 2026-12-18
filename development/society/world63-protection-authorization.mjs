import {gameProtectiveKit,readProtectiveKit} from './protective-kit.mjs';

const catalogue=new Map(gameProtectiveKit.map(item=>[item.id,item]));
const slotKeys=['helmet','vest'],keepMax=64;
const idOk=v=>typeof v==='string'&&/^[a-zA-Z0-9-]{8,100}$/.test(v);
const keyOk=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const scopeOk=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const revision=v=>Number.isSafeInteger(v)&&v>0;
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const durable=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const terminal=a=>a.health===0||a.incident?.stage==='dead'||a.lifeStatus==='deceased'||a.deceased===true;
const own=(v,k)=>object(v)&&Object.hasOwn(v,k);

function wearHistory(account,actor,worldScope){
 const prev=actor.vitals?.protectionWear;
 if(prev===undefined)return {uid:account,cid:actor.cid,generation:actor.generation,worldScope,items:{}};
 if(!object(prev)||prev.uid!==account||prev.cid!==actor.cid||prev.generation!==actor.generation||
    prev.worldScope!==worldScope||!object(prev.items))return null;
 const pairs=Object.entries(prev.items);
 if(pairs.length>keepMax||pairs.some(([instance,item])=>{
  const spec=catalogue.get(item?.id);
  return !idOk(instance)||!spec||!revision(item.issuerRevision)||!durable(item.remaining,spec.capacity)
 }))return null;
 return prev;
}

// This is a server-only planning interface, not a grant or HTTP route. The caller
// passes its authenticated current-role snapshot. The single configured reader
// must read the already issued instance from that same authoritative revision.
// The caller must commit only in the role+issuer compare-and-swap transaction
// (including the established request receipt). No raw player input is a proof.
export function buildWorld63ProtectionAuthorization({readIssuedProtection}={}){
 return async function plan(context,command){
  const invalid=reason=>({ok:false,changed:false,reason});
  const same=reason=>({ok:true,changed:false,reason});
  if(!object(command)||Object.keys(command).length!==5||!['op','slot','instance','ifVersion','request'].every(k=>own(command,k))||
     !['equip','unequip'].includes(command.op)||!slotKeys.includes(command.slot)||
     !idOk(command.instance)||typeof command.request!=='string'||!/^[-a-zA-Z0-9]{8,64}$/.test(command.request)||!revision(command.ifVersion))return invalid('invalid-command');
  const {verifiedUid,actor,worldScope,version}=context??{};
  if(!keyOk(verifiedUid)||!scopeOk(worldScope)||!revision(version)||!object(actor)||
     !keyOk(actor.cid)||!revision(actor.generation)||terminal(actor))return invalid('unverified-current-role');
  if(version!==command.ifVersion)return invalid('stale-snapshot');
  const kit=readProtectiveKit(actor),prev=wearHistory(verifiedUid,actor,worldScope);
  if(kit.status==='invalid'||(actor.vitals?.protection!=null)||!prev)return invalid('unverified-worn-state');
  const worn=kit.worn.find(row=>row.slot===command.slot);
  const saved=own(prev.items,command.instance)?prev.items[command.instance]:null;
  const slots={...actor.vitals?.protectionSlots?.slots};
  let next=prev,issuerGuard=null;

  if(command.op==='unequip'){
   // Removing protection is safe even if the issuer is temporarily unavailable.
   // Keep exact wear custody and never let an old button remove a replacement.
   if(!worn)return catalogue.get(saved?.id)?.slot===command.slot?same('already-stored'):invalid('not-worn');
   if(worn.instanceId!==command.instance)return invalid('worn-instance-changed');
   const item=slots[command.slot],spec=catalogue.get(item?.id);
   if(!saved||saved.id!==item.id||!spec)return invalid('missing-wear-custody');
   next={...prev,items:{...prev.items,[command.instance]:{...saved,remaining:Math.min(saved.remaining,worn.value)}}};
   delete slots[command.slot];
  }else{
   if(worn&&worn.instanceId!==command.instance)return invalid('slot-occupied');
   if(typeof readIssuedProtection!=='function')return invalid('issuer-unavailable');
   let proof;
   try{
    proof=await readIssuedProtection(Object.freeze({uid:verifiedUid,cid:actor.cid,generation:actor.generation,
     worldScope,version,instance:command.instance}));
   }catch{return invalid('issuer-unavailable')}
   const spec=catalogue.get(proof?.id);
   if(!spec||spec.slot!==command.slot||proof?.source!=='world63-issued-protection-v1'||
      proof.status!=='held'||proof.uid!==verifiedUid||proof.cid!==actor.cid||
      proof.generation!==actor.generation||proof.worldScope!==worldScope||
      proof.worldVersion!==version||proof.instance!==command.instance||
      !revision(proof.issuerRevision)||!durable(proof.durability,spec.capacity))
    return invalid('unverified-owned-instance');
   if(saved&&(saved.id!==proof.id||saved.issuerRevision>proof.issuerRevision))
    return invalid('stale-or-changed-instance');
   if(!saved&&Object.keys(prev.items).length>=keepMax)return invalid('retained-wear-full');
   const remaining=Math.min(proof.durability,saved?.remaining??spec.capacity,worn?.value??spec.capacity);
   if(worn&&saved?.issuerRevision===proof.issuerRevision&&worn.value===remaining&&saved.remaining===remaining)
    return same('already-worn');
   next={...prev,items:{...prev.items,[command.instance]:{id:proof.id,remaining,issuerRevision:proof.issuerRevision}}};
   slots[command.slot]={id:proof.id,instanceId:command.instance,durability:remaining};
   // Store only enough for a later server CAS; this is not a client receipt.
   issuerGuard=Object.freeze({instance:command.instance,id:proof.id,revision:proof.issuerRevision});
  }
  const actorAfter={...actor,vitals:{...actor.vitals,protectionSlots:{cid:actor.cid,generation:actor.generation,slots},
   protectionWear:next}};
  return {ok:true,changed:true,actor:actorAfter,guard:Object.freeze({
   uid:verifiedUid,cid:actor.cid,generation:actor.generation,worldScope,expectedVersion:version,
   request:command.request,issuer:issuerGuard
  })};
 };
}
