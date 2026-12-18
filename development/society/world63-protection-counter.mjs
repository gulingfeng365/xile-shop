import {gameProtectiveKit,readProtectiveKit} from './protective-kit.mjs';

const specs=new Map(gameProtectiveKit.map(item=>[item.id,item]));
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>obj(x)&&Object.hasOwn(x,k);
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const scope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const amount=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const live=a=>obj(a)&&key(a.cid)&&amount(a.generation,1,Number.MAX_SAFE_INTEGER)&&!a.suspended&&
 a.incident?.stage!=='dead'&&a.lifeStatus!=='deceased'&&a.deceased!==true&&a.health!==0;
const validInstance=(instance,firm)=>typeof instance==='string'&&/^[a-z0-9-]{12,80}$/.test(instance)&&
 instance.startsWith('kit-'+firm+'-')&&instance.length>String(firm).length+8;
const fail=reason=>({ok:false,reason});
const slotsOf=t=>t?.vitals?.protectionSlots?.slots;
const userState=(s,uid)=>own(s.people,uid)?s.people[uid]:null;
const pool=(s,firm)=>own(s.privateProtectionCounters,firm)?s.privateProtectionCounters[firm]:null;
const sameHolder=(row,uid,actor,worldScope)=>row?.uid===uid&&row.cid===actor.cid&&
 row.generation===actor.generation&&row.worldScope===worldScope;
const readItem=(box,instance)=>own(box?.stock,instance)?box.stock[instance]:null;
const guardId=v=>typeof v==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(v);
const okStock=(item,spec)=>spec&&amount(item.remaining,0,spec.capacity)&&amount(item.revision,1,Number.MAX_SAFE_INTEGER-1);
const heldBy=actor=>actor.vitals?.privateProtectionCustody??{};
const matching=(hold,item,firm,uid,actor,worldScope)=>hold?.firm===firm&&hold.id===item.id&&
 hold.issuerRevision===item.revision&&sameHolder(item.holder,uid,actor,worldScope);

// Private official snapshot, never from a client body. The official adapter
// must obtain uid and worldScope from the same session and authoritative state,
// and use its existing vetted cabinet presence. This does NOT create cabinet
// stock or accounts. Only explicitly configured, finite stock can be used.
export function planWorld63ProtectionCounter({state,version,verifiedUid,worldScope,epochKey,verifiedPresence}={},request){
 if(!obj(request)||Object.keys(request).length!==4||!['op','firm','instance','request'].every(k=>own(request,k))||
    !['borrow','return'].includes(request.op)||!amount(request.firm,0,9999)||
    !validInstance(request.instance,request.firm)||!guardId(request.request))return fail('invalid-request');
 if(!obj(state)||state.format!==2||!key(verifiedUid)||!scope(worldScope)||!key(epochKey)||
    !amount(version,1,Number.MAX_SAFE_INTEGER-1))return fail('unverified-snapshot');
 const actor=userState(state,verifiedUid);
 if(!live(actor))return fail('native-role-required');
 const {firm,instance}=request,host=state.firms?.[firm];
 if(!host||host.city!==Math.floor(firm/12)||host.sector!==firm%12||
    verifiedPresence?.room!=='district-'+host.city+'-'+host.sector+':1'||
    !Number.isFinite(verifiedPresence.x)||!Number.isFinite(verifiedPresence.y)||
    Math.hypot(verifiedPresence.x-166,verifiedPresence.y-236)>65)return fail('cabinet-unverified');
 const box=pool(state,firm),item=readItem(box,instance),spec=specs.get(item?.id);
 if(box?.kind!=='world63-protection-counter-v1'||box.epochKey!==epochKey||(box.enabled!==true&&(request.op==='borrow'||box.enabled!==false))||
    !okStock(item,spec))return fail('no-verified-stock');
 const kit=readProtectiveKit(actor),custody=heldBy(actor);
 if(kit.status==='invalid'||actor.vitals?.protection!=null||!obj(custody))return fail('invalid-actor-protection');
 const nextCustody={...custody},nextSlots={...slotsOf(actor)},nextItem={...item,revision:item.revision+1};
 let nextWear=actor.vitals?.protectionWear;

 if(request.op==='borrow'){
  if(!host.open||host.sealed)return fail('cabinet-closed');
  if(item.holder!==null)return fail('already-held');
  if(own(custody,instance)||Object.values(custody).some(q=>!specs.has(q?.id)||specs.get(q.id).slot===spec.slot))
   return fail('slot-already-in-custody');
  nextItem.holder={uid:verifiedUid,cid:actor.cid,generation:actor.generation,worldScope};
  nextCustody[instance]={firm,id:item.id,issuerRevision:nextItem.revision};
 }else{
  if(!matching(own(custody,instance)?custody[instance]:null,item,firm,verifiedUid,actor,worldScope))
   return fail('unverified-holder');
  const worn=kit.worn.find(row=>row.instanceId===instance);
  if(worn){
   nextItem.remaining=Math.min(nextItem.remaining,worn.value);
   delete nextSlots[worn.slot];
  }
  // A previously packed, scuffed issue also stays scuffed in the cabinet.
  const wear=nextWear;
  if(wear!==undefined){
   if(wear?.uid!==verifiedUid||wear.cid!==actor.cid||wear.generation!==actor.generation||
      wear.worldScope!==worldScope||!obj(wear.items))return fail('unverified-wear-history');
   const record=own(wear.items,instance)?wear.items[instance]:null;
   if(record){
    if(record.id!==item.id||!amount(record.issuerRevision,1,item.revision)||!amount(record.remaining,0,spec.capacity))
     return fail('unverified-wear-history');
    nextItem.remaining=Math.min(nextItem.remaining,record.remaining);
    nextWear={...wear,items:{...wear.items,[instance]:{...record,remaining:nextItem.remaining}}};
   }
  }
  nextItem.holder=null;
  delete nextCustody[instance];
 }
 const vitals={...actor.vitals,privateProtectionCustody:nextCustody,...(nextWear?{protectionWear:nextWear}:{})};
 if(kit.status==='valid')vitals.protectionSlots={cid:actor.cid,generation:actor.generation,slots:nextSlots};
 const people={...state.people,[verifiedUid]:{...actor,vitals}};
 // NEVER attach this to firms[]; that array is intentionally projected to all
 // players. The existing head stores this separate private namespace intact.
 const privateProtectionCounters={...state.privateProtectionCounters,[firm]:{...box,
  stock:{...box.stock,[instance]:nextItem}}};
 return {ok:true,state:{...state,people,privateProtectionCounters},receipt:{
  actor:verifiedUid,request:request.request,command:JSON.stringify({type:'world63ProtectionCounter',op:request.op,firm,instance,request:request.request}),delta:0,version:version+1
 }};
}

// Reader for buildWorld63ProtectionAuthorization. Bind its state, epoch and
// version as server-owned closure values from the same mutation snapshot.
export function readWorld63CounterProof({state,version,epochKey}={},asked){
 const {uid,cid,generation,worldScope,instance,version:requestedVersion}=asked??{};
 if(!obj(state)||state.format!==2||!key(uid)||!key(epochKey)||!scope(worldScope)||
    !amount(version,1,Number.MAX_SAFE_INTEGER-1)||version!==requestedVersion)return null;
 const actor=userState(state,uid);
 if(!live(actor)||actor.cid!==cid||actor.generation!==generation)return null;
 const custody=heldBy(actor),hold=own(custody,instance)?custody[instance]:null,firm=hold?.firm;
 if(!amount(firm,0,9999)||!validInstance(instance,firm))return null;
 const box=pool(state,firm),item=readItem(box,instance),spec=specs.get(item?.id);
 if(box?.kind!=='world63-protection-counter-v1'||box.epochKey!==epochKey||box.enabled!==true||
    !okStock(item,spec)||!matching(hold,item,firm,uid,actor,worldScope))return null;
 return {source:'world63-issued-protection-v1',status:'held',uid,cid,generation,worldScope,
  worldVersion:version,instance,id:item.id,issuerRevision:item.revision,durability:item.remaining};
}
