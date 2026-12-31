// Candidate private game fuel-business read seam. No transaction or fuel vendor
// is installed. The future original society owner must commit voluntary sales
// with its existing state CAS + society_receipts + bank triggers in one batch.
import {currentWorldHead} from './world63-family-mobility-decision-core.mjs';
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readRegisteredVehicleKey,vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
export const vehicleFuelBusinessAuthority=Symbol('private scoped original fuel commerce evidence');
const domain='world63-fuel-retail-v1';
export const gameFuelCommodities=Object.freeze({petrol:'vehicle-fuel:petrol',diesel:'vehicle-fuel:diesel'});
const token=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const positive=v=>nat(v)&&v>0;
const shape=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const eq=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]);
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),v=>v.toString(16).padStart(2,'0')).join('');
const scopeKeys=['epochId','epochAt','manifestId','householdId','worldVersion','worldMs','uid','cid','generation','ordinal','memberRevision','stateHash','topologyHash','sourceKind'];
const vendorKeys=['firmKey','owner','city','stationId','sku','tariffReceipt','tariffRevision','unitPrice','stockUnits','expiresWorldMs','firmRevision'];
const deny=reason=>Object.freeze({ready:false,reason,readOnly:true,authorizesRefuel:false,authorizesPurchase:false,actualFuelConsumptionVerified:false,writes:0});
function inputScope(q){
 return q?.sourceKind==='player'&&['epochId','manifestId','householdId','uid','cid'].every(k=>token(q[k]))&&
 ['epochAt','worldVersion','worldMs','generation','ordinal','memberRevision'].every(k=>positive(q[k]))&&q.worldMs>=q.epochAt&&hex(q.stateHash)&&hex(q.topologyHash);
}
async function currentActor(env,q){
 if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||!inputScope(q)||!env.XILE_DB?.prepare)return null;
 const db=env.XILE_DB;
 if(!await currentWorldHead(db,q))return null;
 const family=await readFamily(db,q),m=family?.members.find(v=>v.ordinal===q.ordinal);
 if(!m||m.sourceKind!=='player'||m.sourceKey!==q.uid||m.cid!==q.cid||m.generation!==q.generation||
  m.revision!==q.memberRevision||m.stateHash!==q.stateHash||m.lifeState!=='active'||m.age<18)return null;
 const topology=await readFormalSceneTopology(env,q,formalMotionContextAuthority);
 if(!topology?.map||topology.topologyHash!==q.topologyHash)return null;
 return {db,family,m};
}
async function stillCurrent(env,q,ctx){
 return env.XILE_DB===ctx.db&&await currentWorldHead(ctx.db,q)&&sameFamilySnapshot(ctx.db,ctx.family,await readFamily(ctx.db,q))&&
  (await readFormalSceneTopology(env,q,formalMotionContextAuthority))?.topologyHash===q.topologyHash;
}
async function rawVendor(db,q,firmKey){
 const row=await read(db,"SELECT e.body,e.revision FROM society_entities e JOIN users u ON u.id=json_extract(e.body,'$.owner') WHERE e.kind='firms' AND e.entity_id=? AND e.revision<=?",String(firmKey),q.worldVersion);
 const f=parse(row?.body),v=f?.fuelRetail;
 if(!f||f.open!==true||f.sealed||!token(f.owner)||!nat(f.city)||f.city>=63||!positive(row.revision)||
   !shape(v,['domain','stationId','sku','tariffReceipt','tariffRevision','unitPrice','stockUnits','expiresWorldMs'])||
   v.domain!==domain||!token(v.stationId)||!Object.values(gameFuelCommodities).includes(v.sku)||
   !token(v.tariffReceipt)||!positive(v.tariffRevision)||!positive(v.unitPrice)||!nat(v.stockUnits)||
   !positive(v.expiresWorldMs)||v.expiresWorldMs<=q.worldMs||!nat(v.unitPrice*1000))return null;
 return Object.freeze({firmKey,owner:f.owner,city:f.city,stationId:v.stationId,sku:v.sku,tariffReceipt:v.tariffReceipt,
    tariffRevision:v.tariffRevision,unitPrice:v.unitPrice,stockUnits:v.stockUnits,expiresWorldMs:v.expiresWorldMs,firmRevision:row.revision});
}
const quoteHash=(q,v)=>hash([domain,scopeKeys.map(k=>q[k]),vendorKeys.map(k=>v[k]),'whole-1000ml-unit']);
function vendorAuthorized(p,q,v){
 return p?.verified===true&&p.active===true&&p.stationVerified===true&&p.tariffApproved===true&&p.source===domain&&
  eq(p.scope,q,scopeKeys)&&eq(p.vendor,v,vendorKeys)&&token(p.authorizationReceipt);
}
const commandKeys=['type','epochId','epochAt','cid','generation','householdId','vehicleId','stationId','firmKey','sku','quantity','unitPrice','tariffReceipt','tariffRevision','quoteDigest','expectedVersion','request'];
function parsedCommit(row,q,requestId){
 const c=parse(row?.command);
 if(!shape(c,commandKeys)||c.type!=='vehicleFuelRefuel'||c.epochId!==q.epochId||c.epochAt!==q.epochAt||c.cid!==q.cid||
  c.generation!==q.generation||c.householdId!==q.householdId||c.request!==requestId||!vehicleInstanceId(c.vehicleId)||
  !token(c.stationId)||!nat(c.firmKey)||!Object.values(gameFuelCommodities).includes(c.sku)||!positive(c.quantity)||!positive(c.unitPrice)||
  !token(c.tariffReceipt)||!positive(c.tariffRevision)||!hex(c.quoteDigest)||!positive(c.expectedVersion)||
  !nat(c.quantity*c.unitPrice)||row.delta!==-c.quantity*c.unitPrice||row.version!==c.expectedVersion+1||
  row.version>q.worldVersion||!nat(row.world_ms)||row.world_ms<q.epochAt||row.world_ms>q.worldMs)return null;
 return c;
}
export function createVehicleFuelBusinessReader(owners,authority){
 // No implicit vendor or legacy product mapping, and no caller supplied
 // capability or public page to create an authority.
 if(authority!==vehicleFuelBusinessAuthority||typeof owners?.readApprovedVendor!=='function'||typeof owners?.readAtomicFuelSettlement!=='function')return null;
 const {readApprovedVendor,readAtomicFuelSettlement}=owners;
 async function price(env,q,{firmKey,sku}={}){
  try{
   const caller=q;
   q=Object.freeze({...q});
   const ctx=await currentActor(env,q);
   if(!ctx||!nat(firmKey)||!Object.values(gameFuelCommodities).includes(sku))return deny('fuel-price-scope-unavailable');
   const v=await rawVendor(ctx.db,q,firmKey);
   if(!v||v.sku!==sku)return deny('formal-fuel-vendor-or-tariff-unavailable');
   const p=await readApprovedVendor(env,{scope:q,vendor:v});
   if(!vendorAuthorized(p,q,v))return deny('formal-fuel-vendor-authorization-unavailable');
   const authorizationReceipt=p.authorizationReceipt;
   const proofDigest=await quoteHash(q,v);
   const again=await readApprovedVendor(env,{scope:q,vendor:v});
   const approvalStillValid=vendorAuthorized(again,q,v)&&authorizationReceipt===again.authorizationReceipt;
   const final=await rawVendor(ctx.db,q,firmKey);
   if(!eq(final,v,vendorKeys)||!approvalStillValid||
      !await stillCurrent(env,q,ctx)||!eq(caller,q,scopeKeys))return deny('fuel-vendor-or-tariff-changed');
   return Object.freeze({...deny('voluntary-refuel-settlement-owner-unavailable'),priceVerified:true,catalogueOnly:true,sku,
    unitMilliLitres:1000,unitPrice:v.unitPrice,rateMilliCoinsPerLitre:v.unitPrice*1000,stockUnits:v.stockUnits,available:v.stockUnits>0,
    tariffRevision:v.tariffRevision,proofDigest,validUntilWorldMs:v.expiresWorldMs});
  }catch{return deny('fuel-price-unavailable')}
 }
 async function receipt(env,q,requestId){
  try{
   const caller=q;
   q=Object.freeze({...q});
   const ctx=await currentActor(env,q);
   if(!ctx||!token(requestId))return deny('fuel-receipt-scope-unavailable');
   const {db}=ctx;
   const readReceipt=()=>read(db,'SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?',q.uid,requestId);
   const row=await readReceipt(),c=parsedCommit(row,q,requestId);
   if(!c)return deny('typed-fuel-bank-receipt-unavailable');
   const title=await readRegisteredVehicleKey(db,{ok:true,actor:{uid:q.uid,cid:q.cid,generation:q.generation},epoch:{id:q.epochId,at:q.epochAt},
     clock:{worldMs:q.worldMs,paused:false},expectedVersion:q.worldVersion});
   if(title?.tenure!=='owned'||title.vehicleInstanceId!==c.vehicleId)return deny('current-vehicle-title-unavailable');
   const commitDigest=await hash([q.uid,row.command,row.delta,row.version,row.world_ms]);
   const input=Object.freeze({scope:q,command:Object.freeze(c),postedVersion:row.version,postedWorldMs:row.world_ms,commitDigest});
   // NOT a substitute for the original actual atomic settlement owner.
   // The owner must prove same-batch immutable inventory decrement,
   // vendor cash credit (incl original tax if applicable), and actual
   // vehicle fuel-unit increase, not infer those from the bank debit alone.
   const check=p=>p?.verified===true&&p.source===domain&&p.atomic===true&&p.voluntary===true&&p.authorizationAtCommitVerified===true&&
    p.commitDigest===commitDigest&&p.quoteDigest===c.quoteDigest&&p.tariffReceipt===c.tariffReceipt&&
    p.stockUnitsDebited===c.quantity&&p.fuelUnitsAdded===c.quantity&&nat(p.vendorNetCredit)&&nat(p.taxCredit)&&
    p.vendorNetCredit+p.taxCredit===-row.delta&&p.postedVersion===row.version&&p.postedWorldMs===row.world_ms&&
    p.vehicleId===c.vehicleId&&p.requestId===requestId&&p.firmKey===c.firmKey&&p.stationId===c.stationId&&p.sku===c.sku;
   const p=await readAtomicFuelSettlement(env,input);
   if(!check(p))return deny('atomic-fuel-owner-receipt-unavailable');
   const {vendorNetCredit,taxCredit}=p;
   const again=await readAtomicFuelSettlement(env,input);
   if(!check(again)||again.vendorNetCredit!==vendorNetCredit||again.taxCredit!==taxCredit)return deny('fuel-receipt-changed');
   const final=await readReceipt();
   if(JSON.stringify(final)!==JSON.stringify(row)||!await stillCurrent(env,q,ctx)||!eq(caller,q,scopeKeys))return deny('fuel-receipt-changed');
   // This verifies voluntary units received and paid; not units consumed.
   return Object.freeze({...deny('received-fuel-not-consumption'),receiptVerified:true,receivedUnits:c.quantity,
    unitMilliLitres:1000,paid:-row.delta,sku:c.sku,postedVersion:row.version,postedWorldMs:row.world_ms,evidenceDigest:commitDigest});
  }catch{return deny('fuel-receipt-unavailable')}
 }
 return Object.freeze({price,receipt});
}
