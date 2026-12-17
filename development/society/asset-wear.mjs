// Non-graphic game wear. Internal event planner; no browser endpoint, clock,
// payment, or user lookup here. Commit condition, version, event receipt and
// any payable to the workshop together, inside the authoritative world CAS.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(x);
const n=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const safe=v=>n(v,0,Number.MAX_SAFE_INTEGER);
const sources={
 vehicle:['motion','encounter','environment','workshop'],
 gear:['equipment','encounter','environment','workshop'],
 object:['motion','encounter','environment','equipment','workshop'],
};
function conditionKey(type){return type==='vehicle'?'condition':'durability'}
function valueCap(type,record){return type==='vehicle'?100:record.maxDurability}
export function assetCondition(record,type){
 if(!record||!Object.hasOwn(sources,type))return null;
 const points=record[conditionKey(type)],max=valueCap(type,record);
 if(!n(max,1,10_000)||!n(points,0,max))return null;
 return {points,max,unusable:points===0};
}
// Sale and re-registration can replace a plate, so the canonical instance is
// independently minted by authority and required. Never infer it from a plate,
// model, request payload or SKU. This explicit opt-in leaves legacy cars alone.
function binding(record,type){
 const v=assetCondition(record,type);
 if(!v||!id(record.wearKey)||!safe(record.wearRevision)||
   !(record.wearWorldMs===null||safe(record.wearWorldMs)))return null;
 return {...v,key:record.wearKey,revision:record.wearRevision,worldMs:record.wearWorldMs};
}
function eventBody(e){
 if(!e||!id(e.eventId)||!safe(e.worldMs)||!id(e.actorCid)||!id(e.scope)||
   !id(e.assetId)||!safe(e.expectedRevision)||!Object.hasOwn(sources,e.assetKind)||
   !sources[e.assetKind].includes(e.source)||!['wear','repair'].includes(e.kind)||
   !n(e.points,1,10_000))return null;
 const {eventId,worldMs,actorCid,scope,source,kind,assetKind,assetId,expectedRevision,points}=e;
 const b={eventId,worldMs,actorCid,scope,source,kind,assetKind,assetId,expectedRevision,points};
 if(kind==='repair'){
  if(source!=='workshop'||!id(e.quoteId)||!id(e.settlementId))return null;
  return {...b,quoteId:e.quoteId,settlementId:e.settlementId};
 }
 if(source==='workshop'||e.quoteId!==undefined||e.settlementId!==undefined)return null;
 return b;
}
function cleanQuote(q,e,b){
 if(!q||e.quoteId!==q.quoteId||e.settlementId!==q.settlementId||e.assetId!==q.assetId||
   e.assetKind!==q.assetKind||e.scope!==q.scope||e.actorCid!==q.actorCid||b.revision!==q.expectedRevision||
   q.points!==e.points||!safe(q.validFrom)||!safe(q.validThrough)||
   e.worldMs<q.validFrom||e.worldMs>q.validThrough||
   !id(q.payerUid)||!id(q.workshopAccount)||q.payerUid===q.workshopAccount||!n(q.amount,1,Number.MAX_SAFE_INTEGER))return null;
 return {settlementId:q.settlementId,quoteId:q.quoteId,payerUid:q.payerUid,
  workshopAccount:q.workshopAccount,amount:q.amount};
}
const reject=(reason,record)=>({ok:false,reason,record});

// The transaction adapter supplies persisted receipt by scope+eventId and
// whether this settlement reference was used. It must reserve those unique
// keys, compare record revision, and perform the existing financial write
// before exposing any success. Exact retry returns no second update/debit.
export function planAssetWear(record,event,{clock,receipt=null,quote=null,settlementUsed=false}={}){
 const e=eventBody(event);
 if(!e)return reject('invalid-event',record);
 const fingerprint=JSON.stringify(e);
 const b=binding(record,e.assetKind);
 if(!b||b.key!==e.assetId)return reject('asset-not-bound',record);
 if(receipt){
  if(receipt.fingerprint!==fingerprint)return reject('event-id-conflict',record);
  return {ok:true,replay:true,record,receipt,debit:null};
 }
 if(clock?.paused!==false||clock.rate!==50||!safe(clock.worldMs)||!safe(clock.revision)||
   e.worldMs>clock.worldMs)return reject('world-clock-required',record);
 if(e.expectedRevision!==b.revision)return reject('stale-asset-revision',record);
 if(b.worldMs!==null&&e.worldMs<b.worldMs)return reject('late-asset-event',record);
 if(!safe(b.revision+1))return reject('revision-overflow',record);
 let debit=null,amount;
 if(e.kind==='wear')amount=-Math.min(e.points,b.points);
 else{
  if(settlementUsed)return reject('settlement-used',record);
  debit=cleanQuote(quote,e,b);
  if(!debit)return reject('repair-quote-required',record);
  if(e.points>b.max-b.points)return reject('repair-points-exceed-gap',record);
  amount=e.points;
 }
 const updated={...record,[conditionKey(e.assetKind)]:b.points+amount,
   wearRevision:b.revision+1,wearWorldMs:e.worldMs};
 return {ok:true,replay:false,record:updated,debit,receipt:{
  scope:e.scope,eventId:e.eventId,fingerprint,assetId:e.assetId,assetKind:e.assetKind,
  before:b.points,after:b.points+amount,beforeRevision:b.revision,afterRevision:updated.wearRevision,
  worldMs:e.worldMs,worldRevision:clock.revision,settlementId:debit?.settlementId??null}};
}

// The assignment and the stable instance resolution belong to the active
// server transaction, not the model author or anyone sending browser input.
export function initializeAssetWear(record,type,assetId){
 if(!assetCondition(record,type)||!id(assetId)||
    (record.wearKey!==undefined||record.wearRevision!==undefined||record.wearWorldMs!==undefined))
   throw new TypeError('invalid or already bound game asset');
 return {...record,wearKey:assetId,wearRevision:0,wearWorldMs:null};
}
