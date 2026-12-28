// Read-only player comparison of the existing original enterprise food
// counter. No order/quote issuance, physical delivery or multi-line writer.
import {enterpriseFoodOffer} from '../commerce/household-shopping.mjs';
import {byDoor,developmentEntrance} from '../../site/city2d-development.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {basketQuery,projectPhysicalBasketQuotes,choiceBasketAuthority} from './xl-choice-01-basket.mjs';
import {choiceDirectoryAuthority} from './xl-choice-01-public-directory.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
export const playerCounterBasketAuthority=Symbol('original player counter and public map read owners');
export const originalCounterSku='enterprise-food:1';
export const originalCounterSpecification='original-enterprise-food:1:single-serving';
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>!!a&&!!b&&['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a[k]===b[k]);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const pinSame=(a,b)=>a?.ok===true&&b?.ok===true&&a.regionId===b.regionId&&a.registryDigest===b.registryDigest&&a.districtDigest===b.districtDigest;
const publicValid=(p,scope)=>p?.ok===true&&p.regionId===scope.regionId&&p.catalogueComplete===true&&p.formalCompleteness===false&&p.authorizesBusiness===false&&sha(p.registryDigest)&&sha(p.districtDigest)&&Array.isArray(p.rows);
function ownerEligible(r,scope,p){
 if(r?.authorized!==true||r.source!=='original-world-society-player-read-v1'||!same(r.scope,scope)||r.registryDigest!==p.registryDigest||r.districtDigest!==p.districtDigest||!key(r.ownerReceipt)||
    !nat(r.city)||r.city>=63||!key(r.originId)||!key(r.version)||!nat(r.expiresAt)||r.expiresAt<=scope.worldMs||r.packet?.now!==scope.worldMs||
    !Array.isArray(r.candidates)||r.candidates.length>4096||new Set(r.candidates.map(c=>c?.id)).size!==r.candidates.length||
    r.role?.authorityVerified!==true||r.role.actorScope!==scope.actorScope||r.role.sessionVerified!==true)return false;
 // Original sandbox legacy player lacks formal CID by design. Do not
 // invent one or treat preview as formal. The real formal path requires
 // exact original role/generation from the current authenticated packet.
 if(r.role.kind==='isolated-native-preview')return r.packet.preview===true&&key(r.role.originalActorId);
 return r.role.kind==='formal-original-role'&&r.packet.preview===false&&key(r.role.cid)&&nat(r.role.generation)&&r.role.generation>0&&r.packet.me?.cid===r.role.cid&&r.packet.me?.generation===r.role.generation;
}
function proofTerms(k){return k?{authorityVerified:k.authorityVerified,scope:publicScope(k.scope),ownerReceipt:k.ownerReceipt,proofId:k.proofId,registryDigest:k.registryDigest,districtDigest:k.districtDigest,doorId:k.doorId,originId:k.originId,fulfillment:k.fulfillment,currentCounterVerified:k.currentCounterVerified,room:k.room,vehicle:k.vehicle,currentTraversalVerified:k.currentTraversalVerified,routeMetres:k.routeMetres,arrivalWorldMs:k.arrivalWorldMs,hoursVerified:k.hoursVerified,opensAt:k.opensAt,closesAt:k.closesAt}:null}
function pickupKnown(p,r,scope,publicPin,id){
 if(p?.authorityVerified!==true||!same(p.scope,scope)||p.ownerReceipt!==r.ownerReceipt||!key(p.proofId)||p.registryDigest!==publicPin.registryDigest||p.districtDigest!==publicPin.districtDigest||p.doorId!==id||p.originId!==r.originId||p.fulfillment!=='pickup'||typeof p.routeMetres!=='number'||!Number.isFinite(p.routeMetres)||p.routeMetres<0||!nat(p.arrivalWorldMs)||p.arrivalWorldMs<scope.worldMs)return false;
 if(p.routeMetres===0)return id===r.originId&&p.currentCounterVerified===true&&p.room===id+':1'&&p.vehicle===0&&p.arrivalWorldMs===scope.worldMs;
 return p.currentTraversalVerified===true&&p.hoursVerified===true&&nat(p.opensAt)&&nat(p.closesAt)&&p.opensAt<=p.arrivalWorldMs&&p.arrivalWorldMs<p.closesAt;
}
function quoteTerms(r,c){
 const d=r.packet.development?.[c.id],e=r.packet.enterprises?.[c.id];
 return {id:c.id,kind:c.kind,publicKind:c.publicKind,recordDigest:c.recordDigest,development:d?{kind:d.kind,phase:d.phase}:null,enterprise:e?{kind:e.kind,open:e.open,stock:e.stock,price:e.price,number:e.number}:null};
}
// Owner completeness is necessary but not sufficient. Check all original
// registered food counters visible in the authenticated packet against their
// actual source district, not a truncated caller-selected list. Unknown
// source location or missing current public address cannot establish a minimum.
function registeredCoverage(r,p,scope){
 const listed=new Map(r.candidates.map(c=>[c.id,c]));
 const records=new Map(p.rows.filter(x=>x.kind==='development-site'&&x.status==='source-record').map(x=>[x.id,x]));
 const stores=[];let complete=r.businessScopeComplete===true;
 for(const [id,e] of Object.entries(r.packet.enterprises??{})){
  if(e?.kind!==1)continue;
  const site=byDoor.get(id),entrance=developmentEntrance(id),row=records.get(id);
  const district=entrance?districtAtKm([entrance.x/pixelsPerKm,entrance.y/pixelsPerKm]):null;
  if(!district&&!site){complete=false;stores.push([id,null]);continue}
  if(!row&&district!==scope.regionId&&district!==null)continue;
  if(!row&&district===null&&site?.city!==r.city)continue;
  stores.push([id,district,e.kind,e.open,e.stock,e.price,e.number,r.packet.development?.[id]?.kind,r.packet.development?.[id]?.phase]);
  const c=listed.get(id);
  if(district!==scope.regionId||!row||c?.kind!=='enterprise-food'||c.publicKind!==row.kind||c.recordDigest!==row.digest)complete=false;
 }
 return {complete,stores:stores.sort((a,b)=>a[0].localeCompare(b[0]))};
}
const publicScope=s=>Object.fromEntries(['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].filter(k=>s?.[k]!==undefined).map(k=>[k,s[k]]));
const ownerTerms=r=>({scope:publicScope(r.scope),ownerReceipt:r.ownerReceipt,city:r.city,originId:r.originId,version:r.version,expiresAt:r.expiresAt,role:{kind:r.role.kind,actorScope:r.role.actorScope,sessionVerified:r.role.sessionVerified,authorityVerified:r.role.authorityVerified,cid:r.role.cid,generation:r.role.generation,originalActorId:r.role.originalActorId},complete:r.businessScopeComplete===true,
 account:r.packet?.account?{deposit:r.packet.account.deposit,frozen:r.packet.account.frozen}:null,energy:r.packet?.me?.energy,candidates:r.candidates.map(c=>quoteTerms(r,c))});
export function createOriginalPlayerCounterBasketReader({directory,readOwnerSnapshot,readPickupProof,basket}={},authority){
 if(authority!==playerCounterBasketAuthority||typeof directory?.readPublicReferences!=='function'||typeof directory?.readPublicPin!=='function'||typeof readOwnerSnapshot!=='function'||typeof readPickupProof!=='function')throw Error('original player and public registry read owners required');
 async function collect({domain,scope,query,signal},targetId=null){
  if(domain!=='shopping'||!key(scope?.actorScope)||signal?.aborted)return null;
  const q=await basketQuery(basket);if(!q||q.queryKey!==query||q.fulfillment==='virtual-inventory')return null;
  const publicDirectory=await directory.readPublicReferences({regionId:scope.regionId,signal},choiceDirectoryAuthority);
  if(!publicValid(publicDirectory,scope)||signal?.aborted)return null;
  const read=()=>readOwnerSnapshot({scope,query:q,publicDirectory,signal});
  const r=await read();if(!ownerEligible(r,scope,publicDirectory))return null;
  const original=ownerTerms(r),coverage=registeredCoverage(r,publicDirectory,scope),capable=q.lines.length===1&&q.lines[0].sku===originalCounterSku&&q.lines[0].specificationId===originalCounterSpecification&&q.lines[0].quantity===1;
  const offers=[],terms=[],origins=new Map();
  for(const c of r.candidates){
   if(signal?.aborted||!key(c.id)||!['enterprise-food','candidate-only'].includes(c.kind)||!key(c.publicKind)||!sha(c.recordDigest)||
      !publicDirectory.rows.some(x=>x.id===c.id&&x.kind===c.publicKind&&x.status==='source-record'&&x.digest===c.recordDigest)||c.kind==='enterprise-food'&&c.publicKind!=='development-site')return null;
   if(targetId!==null&&c.id!==targetId)continue;
   const raw=quoteTerms(r,c),e=raw.enterprise,d=raw.development;
   // The public directory provides address identity only. The original
   // authorized Worker packet provides exact registered trading status.
   const currentStore=c.kind==='enterprise-food'&&d?.kind===1&&d.phase==='open'&&e?.kind===1;
   const sold=currentStore?enterpriseFoodOffer(c.id,r.packet.enterprises):null;
   const knownClosed=c.kind==='enterprise-food'&&d?.kind===1&&!!e&&e.kind===1&&(d.phase!=='open'||e.open===false);
   const needsPickup=q.fulfillment==='pickup'&&capable&&!!sold;
   let evidence=null;if(needsPickup)evidence=await readPickupProof({scope,doorId:c.id,ownerReceipt:r.ownerReceipt,registryDigest:publicDirectory.registryDigest,districtDigest:publicDirectory.districtDigest,signal});
   const pickup=needsPickup&&pickupKnown(evidence,r,scope,publicDirectory,c.id);
   const wallet=r.packet.account,energy=r.packet.me?.energy;
   const budgetKnown=nat(wallet?.deposit)&&[0,1,false,true].includes(wallet.frozen)&&typeof energy==='number'&&Number.isFinite(energy);
   const buyerAble=budgetKnown&&!(wallet.frozen===1||wallet.frozen===true)&&wallet.deposit>=(sold?.price??Infinity)&&energy<100;
   const singleTerms=capable&&q.fulfillment==='pickup'&&!!sold; // only actual original one-serving no-extra-fee command
   const stockLine=sold?{sku:originalCounterSku,specificationId:originalCounterSpecification,specificationLabel:'原简餐单份（未提供克重）',name:sold.name,unitPrice:sold.price,availableStock:sold.stock,quantityLimit:1}:null;
   const ev=proofTerms(evidence);terms.push({id:c.id,evidence:ev});
   const version=await hash([publicDirectory.registryDigest,publicDirectory.districtDigest,original.ownerReceipt,original.version,raw,ev,singleTerms,budgetKnown,buyerAble,q.queryKey]);
   offers.push({authorityVerified:true,scope,offerId:c.id,sellerId:c.id,sellerName:'原柜台 '+c.id,version,queryKey:q.queryKey,fulfillment:q.fulfillment,updatedAt:scope.worldMs,expiresAt:r.expiresAt,
    open:sold?true:knownClosed?false:null,fulfillmentVerified:singleTerms&&pickup?(budgetKnown?buyerAble:null):null,linesComplete:!!sold,lines:stockLine?[stockLine]:[],deliveryFee:singleTerms?0:null,taxCost:singleTerms?0:null,mandatoryFees:singleTerms?0:null,
    metres:pickup?evidence.routeMetres:null});
   origins.set(c.id,{currentStore,sold:!!sold,budgetKnown,buyerAble,pickup,singleTerms,knownClosed});
  }
  // Recheck same private current packet and whole public pin before exposure.
  // Never use a cached or old catalogue to validate a newly selected option.
  if(signal?.aborted)return null;const fresh=await read();if(!ownerEligible(fresh,scope,publicDirectory)||!eq(ownerTerms(fresh),original)||!eq(registeredCoverage(fresh,publicDirectory,scope),coverage))return null;
  for(const {id,evidence} of terms)if(evidence!==null){if(signal?.aborted)return null;const p=await readPickupProof({scope,doorId:id,ownerReceipt:r.ownerReceipt,registryDigest:publicDirectory.registryDigest,districtDigest:publicDirectory.districtDigest,signal});if(!eq(proofTerms(p),evidence))return null}
  const current=await directory.readPublicPin({regionId:scope.regionId,signal},choiceDirectoryAuthority);
  if(signal?.aborted||!pinSame(publicDirectory,current))return null;
  const projection=await projectPhysicalBasketQuotes({scope,query:q,snapshot:{authorityVerified:true,scope,queryKey:q.queryKey,currency:'联邦币',version:await hash([r.version,publicDirectory.registryDigest,publicDirectory.districtDigest]),complete:targetId===null&&coverage.complete&&publicDirectory.catalogueComplete,offers}},choiceBasketAuthority);
  if(!projection.ok)return null;
  const rows=projection.options.map(o=>{
   const p=origins.get(o.id);
   if(!capable)return {...o,availability:'unknown',reason:'original-counter-single-serving-only',metrics:{...o.metrics,goodsSubtotal:null,totalCost:null,deliveryFee:null,taxCost:null,mandatoryFees:null}};
   if(q.fulfillment==='delivery')return {...o,availability:'unknown',reason:'original-counter-no-consumer-delivery',metrics:{...o.metrics,goodsSubtotal:null,totalCost:null,deliveryFee:null,taxCost:null,mandatoryFees:null}};
   if(!p.sold&&!p.knownClosed)return {...o,availability:'unknown',reason:'original-counter-public-identity-only'};
   if(p.sold&&p.budgetKnown&&!p.buyerAble)return {...o,availability:'unavailable',reason:'original-counter-buyer-condition-not-met'};
   return o;
  });
  return {authorized:true,scope,query:q.queryKey,complete:projection.complete,version:await hash([r.version,publicDirectory.registryDigest,publicDirectory.districtDigest]),options:rows};
 }
 const reader=createChoiceReader({readSnapshot:collect,readCurrentOption:async q=>{const r=await collect(q,q.id);return r?{authorized:true,option:r.options.find(o=>o.id===q.id)}:null}},choiceReadAuthority);
 return Object.freeze({reader});
}
