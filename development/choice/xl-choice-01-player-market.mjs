// Existing native produce hall + rotating pushcart share one original
// seller/stock. Same exact native item and ONE portion only; no inferred
// crate size or consumer delivery, no transaction/quote issuance.
import {address,towns} from '../../site/city2d-jobs.js';
import {cartBay,cartIndex,counters} from '../../site/city2d-market.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {basketQuery} from './xl-choice-01-basket.mjs';
import {choiceDirectoryAuthority} from './xl-choice-01-public-directory.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
export const playerMarketAuthority=Symbol('original authenticated native market packet and presence owners');
const nat=x=>Number.isSafeInteger(x)&&x>=0,key=x=>typeof x==='string'&&x.length>0&&x.length<=180&&x===x.trim(),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>!!a&&!!b&&['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a[k]===b[k]);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const pinSame=(a,b)=>a?.ok===true&&b?.ok===true&&a.regionId===b.regionId&&a.registryDigest===b.registryDigest&&a.districtDigest===b.districtDigest;
const goods=new Set(counters.flatMap(c=>c.goods));
export function nativeMarketBasket(item,quantity=1,fulfillment='pickup'){
 if(!goods.has(item)||!nat(quantity)||quantity<1||quantity>20||!['pickup','delivery'].includes(fulfillment))return null;
 return {fulfillment,lines:[{sku:'native-market:'+item,specificationId:'native-market-original-portion:'+item,quantity}]};
}
// Native cart coordinates source and original hall marker remain distinct
// from private availability. A mismatch/missing source cannot create supply.
function nativeDistrict(city){const c=cartBay(city);return districtAtKm([c.x/pixelsPerKm,c.y/pixelsPerKm])}
const expectedCities=regionId=>towns.map((_,i)=>i).filter(i=>nativeDistrict(i)===regionId);
const packetValid=(r,scope,p)=>r?.authorized===true&&r.source==='original-authenticated-native-market-packet-v1'&&same(r.scope,scope)&&r.registryDigest===p.registryDigest&&r.districtDigest===p.districtDigest&&key(r.ownerReceipt)&&key(r.version)&&nat(r.expiresAt)&&r.expiresAt>scope.worldMs&&r.packet?.now===scope.worldMs&&nat(r.packet.tick)&&r.role?.sessionVerified===true&&r.role.authorityVerified===true&&r.role.actorScope===scope.actorScope&&
 (r.role.kind==='isolated-native-preview'?r.packet.preview===true&&key(r.role.originalActorId):r.role.kind==='formal-original-role'&&r.packet.preview===false&&key(r.role.cid)&&nat(r.role.generation)&&r.role.generation>0&&r.packet.me?.cid===r.role.cid&&r.packet.me?.generation===r.role.generation);
function validateRows(rows,city,tick){
 if(!Array.isArray(rows)||rows.length!==counters.length||new Set(rows.map(x=>x?.index)).size!==counters.length)return null;
 const out=[];
 for(const row of rows){
  if(row?.city!==city||!nat(row.index)||!counters[row.index]||row.label!==counters[row.index].label||!counters[row.index].goods.includes(row.item)||!nat(row.price)||row.price===0||typeof row.available!=='boolean'||(row.cart!==undefined&&typeof row.cart!=='boolean')||!!row.cart!==(row.available&&cartIndex(city,tick)===row.index))return null;
  out.push({city,index:row.index,item:row.item,price:row.price,available:row.available,cart:row.cart===true});
 }
 return out.sort((a,b)=>a.index-b.index);
}
const scopeFields=s=>Object.fromEntries(['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].filter(k=>s[k]!==undefined).map(k=>[k,s[k]]));
function roleTerms(r){return {scope:scopeFields(r.scope),ownerReceipt:r.ownerReceipt,version:r.version,expiry:r.expiresAt,complete:r.bazaarsScopeComplete===true,tick:r.packet.tick,paused:r.packet.paused,account:{deposit:r.packet.account?.deposit,frozen:r.packet.account?.frozen},role:{kind:r.role.kind,actorScope:r.role.actorScope,cid:r.role.cid,generation:r.role.generation,originalActorId:r.role.originalActorId},ownerRoleEligible:r.role.currentPurchaseEligible,worldMs:r.packet.now}}
function safePresence(p,r,scope){
 return p?.authorityVerified===true&&same(p.scope,scope)&&p.ownerReceipt===r.ownerReceipt&&key(p.proofId)&&key(p.room)&&[p.x,p.y].every(Number.isFinite)&&nat(p.vehicle)?{proofId:p.proofId,room:p.room,x:p.x,y:p.y,vehicle:p.vehicle}:null
}
function atMarket(p,row,tick){
 if(!p||p.vehicle!==0)return false;
 const c=counters[row.index],b=cartBay(row.city);
 return p.room===address(row.city,10).id+':1'&&Math.hypot(p.x-c.x,p.y-c.y)<=75||
  p.room==='street'&&row.cart&&cartIndex(row.city,tick)===row.index&&Math.hypot(p.x-b.x,p.y-b.y)<=86;
}
export function createOriginalPlayerMarketReader({directory,readOwnerSnapshot,readPresence,basket}={},authority){
 if(authority!==playerMarketAuthority||typeof directory?.readPublicReferences!=='function'||typeof directory?.readPublicPin!=='function'||typeof readOwnerSnapshot!=='function'||typeof readPresence!=='function')throw Error('original market and public map owners required');
 async function collect({domain,scope,query,signal},selected=null){
  if(domain!=='shopping'||signal?.aborted||!key(scope?.actorScope))return null;
  const q=await basketQuery(basket),line=q?.lines[0],item=line?.sku.slice('native-market:'.length),exact=await basketQuery(nativeMarketBasket(item,line?.quantity,q?.fulfillment));
  if(!q||q.queryKey!==query||!exact||q.queryKey!==exact.queryKey)return null;
  const pub=await directory.readPublicReferences({regionId:scope.regionId,signal},choiceDirectoryAuthority);
  if(pub?.ok!==true||pub.catalogueComplete!==true||pub.formalCompleteness!==false||pub.authorizesBusiness!==false||pub.regionId!==scope.regionId||!sha(pub.registryDigest)||!sha(pub.districtDigest)||!Array.isArray(pub.rows))return null;
  const cities=expectedCities(scope.regionId),markers=pub.rows.filter(x=>x.kind==='public-entrance'&&/^district-\d{1,2}-10$/.test(x.id));
  const sourceCities=markers.filter(x=>x.status==='source-record'&&sha(x.digest)).map(x=>Number(x.id.split('-')[1]));
  const mapComplete=markers.length===cities.length&&sourceCities.length===cities.length&&cities.every(x=>sourceCities.includes(x));
  const r=await readOwnerSnapshot({scope,query:q,cities,publicDirectory:pub,signal});
  if(!packetValid(r,scope,pub)||signal?.aborted)return null;
  const presence=async()=>safePresence(await readPresence({scope,ownerReceipt:r.ownerReceipt,signal}),r,scope);
  const pos=await presence(),terms=roleTerms(r),rows=[],options=[];let complete=r.bazaarsScopeComplete===true&&mapComplete;
  for(const city of cities){
   if(!sourceCities.includes(city)){complete=false;continue}
   const marker=markers.find(x=>x.id===address(city,10).id),offers=validateRows(r.packet.bazaars?.[city],city,r.packet.tick);
   if(!offers){complete=false;continue}
   rows.push([city,offers]);
   for(const row of offers){
    if(row.item!==item)continue;const id='market:'+city+':'+row.index;
    if(selected!==null&&id!==selected)continue;
    const single=q.fulfillment==='pickup'&&line.quantity===1,near=atMarket(pos,row,r.packet.tick),account=terms.account;
    const walletKnown=nat(account.deposit)&&[0,1,false,true].includes(account.frozen)&&[true,false].includes(terms.ownerRoleEligible)&&typeof terms.paused==='boolean';
    const buyerAble=walletKnown&&!account.frozen&&account.deposit>=row.price&&terms.ownerRoleEligible===true&&!terms.paused;
    const available=single&&row.available&&near&&buyerAble,knownDenied=single&&(!row.available||walletKnown&&!buyerAble);
    const reason=!single?(q.fulfillment==='delivery'?'original-counter-no-consumer-delivery':'no-original-bulk-or-consumer-delivery'):!row.available?'physical-stock-or-service-unavailable':walletKnown&&!buyerAble?'original-counter-buyer-condition-not-met':!near?'actual-market-counter-not-verified':!walletKnown?'original-counter-buyer-condition-not-met':'original-single-market-pickup';
    const version=await digest([terms,pub.registryDigest,pub.districtDigest,marker.digest,row,pos,q.queryKey]);
    options.push({id,version,source:'original-native-market-single-portion-v1',label:towns[city]+' · '+counters[row.index].label+'摊（原菜市场／同一街市车）',scope,updatedAt:scope.worldMs,expiresAt:r.expiresAt,
     availability:available?'available':knownDenied?'unavailable':'unknown',reason,fulfillment:q.fulfillment,
     orderLines:[{...line,name:item,specificationLabel:'原食材单份（未提供克重）',unitPrice:single?row.price:null,availableStock:null,...(single&&row.available?{stockAtLeastOne:true}:{})}],
     metrics:{goodsSubtotal:single?row.price:null,totalCost:single?row.price:null,deliveryFee:single?0:null,taxCost:single?0:null,mandatoryFees:single?0:null,metres:single&&near?0:null}});
   }
  }
  const fresh=await readOwnerSnapshot({scope,query:q,cities,publicDirectory:pub,signal});
  if(!packetValid(fresh,scope,pub)||JSON.stringify(roleTerms(fresh))!==JSON.stringify(terms)||cities.some(city=>JSON.stringify(validateRows(fresh.packet.bazaars?.[city],city,fresh.packet.tick))!==JSON.stringify(validateRows(r.packet.bazaars?.[city],city,r.packet.tick)))||
    JSON.stringify(await presence())!==JSON.stringify(pos)||signal?.aborted||!pinSame(pub,await directory.readPublicPin({regionId:scope.regionId,signal},choiceDirectoryAuthority)))return null;
  return {authorized:true,scope,query,scopeReason:'original-native-market-only',complete:selected===null&&complete,version:await digest([terms,pub.registryDigest,pub.districtDigest,rows,pos,q.queryKey]),options};
 }
 return Object.freeze({reader:createChoiceReader({readSnapshot:collect,readCurrentOption:async q=>{const data=await collect(q,q.id);return data?{authorized:true,option:data.options.find(x=>x.id===q.id)}:null}},choiceReadAuthority)});
}
