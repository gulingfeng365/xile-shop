// Original native player market only. The authenticated native packet and
// independent owner market/rights view must agree. Public map identity and
// C candidate geometry never create a legal listing or a usable area.
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {territories} from '../../site/city2d-territories.js';
import {homeTerm} from '../society/home-market.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {projectNativeHousingMarketView,choiceNativeHousingAuthority as H} from './xl-choice-01-native-housing.mjs';
import {nativeHousingMapAuthority as M} from './xl-choice-01-native-housing-map.mjs';
import {createChoiceReader,choiceReadAuthority as C} from './xl-choice-01-core.mjs';
export const playerHousingAuthority=Symbol('original native player market and independent rights owners');
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>!!a&&!!b&&['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a[k]===b[k]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pinEqual=(a,b)=>a?.world==='YD'&&b?.world==='YD'&&key(a.revision)&&sha(a.manifestDigest)&&sha(a.registryDigest)&&['world','revision','manifestDigest','registryDigest'].every(k=>a[k]===b[k]);
const districtCity=new Map(territories.filter(x=>x.tier==='district').map(x=>[x.id,x.parentId]));
const allUnits=new Set(catalogue.cities.flatMap(c=>c.listings.map(x=>x[0])));
const opFor=q=>['rent','租房','原租房','native-rent'].includes(q)?'rent':['buy','买房','原买房','native-buy'].includes(q)?'buy':null;
const marketValid=v=>v?.term===homeTerm&&nat(v.revision)&&Array.isArray(v.quotes)&&v.quotes.length<=allUnits.size&&v.quotes.every(q=>Array.isArray(q)&&q.length===3&&nat(q[0])&&allUnits.has(q[0])&&nat(q[1])&&q[1]>0&&nat(q[2])&&q[2]===q[1]*120)&&new Set(v.quotes.map(q=>q[0])).size===v.quotes.length;
function eligible(r,scope,cityMap){
 const p=r?.packet,role=r?.role,market=r?.originalMarket,rights=r?.rights,c=catalogue.cities[r?.city];
 if(r?.source!=='original-native-player-housing-read-v1'||r.authorized!==true||!same(r.scope,scope)||!key(r.ownerReceipt)||!key(r.version)||!key(r.actorId)||
   !nat(r.expiresAt)||r.expiresAt<=scope.worldMs||!c||cityMap?.city!==r.city||cityMap.cityId!==c.seat||!(scope.regionId===c.seat||districtCity.get(scope.regionId)===c.seat)||!pinEqual(r.mapPin,cityMap.pin)||
   !p?.me||p.now!==scope.worldMs||!nat(p.tick)||!marketValid(p.homeMarket)||p.homeMarket.revision!==(p.me.homeRevision??0)||
   market?.source!=='original-homeMarketView-owner-v1'||market.authorityVerified!==true||!same(market.scope,scope)||market.actorId!==r.actorId||market.tick!==p.tick||!key(market.receiptId)||!marketValid(market.view)||!eq(market.view,p.homeMarket)||
   rights?.authorityVerified!==true||!same(rights.scope,scope)||rights.actorId!==r.actorId||rights.city!==r.city||rights.tick!==p.tick||rights.marketReceipt!==market.receiptId||!key(rights.ownerReceipt)||
   !Array.isArray(rights.verifiedAvailableUnits)||!Array.isArray(rights.verifiedDeniedUnits)||!rights.verifiedAvailableUnits.every(nat)||!rights.verifiedDeniedUnits.every(nat)||
   new Set([...rights.verifiedAvailableUnits,...rights.verifiedDeniedUnits]).size!==rights.verifiedAvailableUnits.length+rights.verifiedDeniedUnits.length||
   role?.authorityVerified!==true||role.sessionVerified!==true||role.actorScope!==scope.actorScope)return false;
 const listed=new Set(c.listings.map(x=>x[0]));const quoted=new Set(market.view.quotes.map(q=>q[0]));if([...rights.verifiedAvailableUnits,...rights.verifiedDeniedUnits].some(x=>!listed.has(x))||rights.verifiedAvailableUnits.some(x=>!quoted.has(x)))return false;
 if(role.kind==='isolated-native-preview')return p.preview===true&&role.originalActorId===r.actorId&&rights.mode==='isolated-original-native';
 return role.kind==='formal-original-role'&&p.preview===false&&key(role.cid)&&nat(role.generation)&&role.generation>0&&p.me.cid===role.cid&&p.me.generation===role.generation&&rights.mode==='formal-rights-owner-reviewed';
}
function currentTerms(r){
 const p=r.packet,m=p.me,q=r.originalMarket,x=r.rights;
 // Never return this private owner frame. Only exact digest and safe
 // candidate fields leave the server, not wallet, title or lease details.
 return {scope:r.scope,city:r.city,actorId:r.actorId,ownerReceipt:r.ownerReceipt,version:r.version,expiresAt:r.expiresAt,mapPin:r.mapPin,role:r.role,
  state:{tick:p.tick,revision:p.homeMarket.revision,hasTitle:!!m.homeTitle,leaseUntil:m.lease?.until??null,hasLease:!!m.lease,incident:!!m.incident,custody:!!inCustody(m.armory?.case),suspended:m.suspended,
   account:p.account?{deposit:p.account.deposit,frozen:p.account.frozen}:null},
  market:{receiptId:q.receiptId,complete:q.complete===true,quotes:q.view.quotes,sale:q.view.sale},rights:{receiptId:x.ownerReceipt,marketReceipt:x.marketReceipt,mode:x.mode,complete:x.complete===true,
   available:[...x.verifiedAvailableUnits].sort((a,b)=>a-b),denied:[...x.verifiedDeniedUnits].sort((a,b)=>a-b)}};
}
export function createOriginalPlayerHousingReader({mapReader,readOwnerSnapshot}={},authority){
 if(authority!==playerHousingAuthority||typeof mapReader?.readCity!=='function'||typeof mapReader?.readCurrentPin!=='function'||typeof readOwnerSnapshot!=='function')throw Error('original native housing rights and A map readers required');
 async function collect({domain,scope,query,signal},target=null){
  const operation=opFor(query);if(domain!=='housing'||!operation||!key(scope?.actorScope)||signal?.aborted)return null;
  const cityId=districtCity.get(scope.regionId)??scope.regionId,city=catalogue.cities.findIndex(c=>c.seat===cityId);
  if(city<0)return null;
  const cityMap=await mapReader.readCity({city,signal},M);
  if(!cityMap||cityMap.sourceOnly!==true||cityMap.authorizesRights!==false||cityMap.authorizesBusiness!==false||!Array.isArray(cityMap.rows)||cityMap.rows.length!==30||signal?.aborted)return null;
  const oldCatalogue=new Map(catalogue.cities[city].listings.map(x=>[x[0],'road-'+x[1]]));
  if(cityMap.rows.some(x=>oldCatalogue.get(x.unit)!==x.doorId||x.districtId!==null&&(districtCity.get(x.districtId)!==cityId||!sha(x.buildingDigest)||!sha(x.entranceDigest)))||new Set(cityMap.rows.map(x=>x.unit)).size!==30)return null;
  const read=()=>readOwnerSnapshot({scope,query,operation,city,mapPin:cityMap.pin,signal});
  const r=await read();if(!eligible(r,scope,cityMap))return null;
  const before=structuredClone(currentTerms(r)),p=r.packet,me=p.me,market=r.originalMarket.view,rights=r.rights,mode=rights.mode;
  if(me.lease&&(!nat(me.lease.until)||!nat(me.lease.unit))||me.homeTitle&&!nat(me.homeTitle.unit))return null;
  const active=!!me.lease&&me.lease.until>p.tick,title=!!me.homeTitle;
  if((active||title)&&market.quotes.length)return null;
  const owner={authorityVerified:true,scope,actorId:r.actorId,mode};
  const base=projectNativeHousingMarketView({scope,view:market,owner,verifiedRights:rights,city,operation,expiresAt:r.expiresAt,tick:p.tick},H);
  if(!base.ok)return null;
  const map=new Map(cityMap.rows.map(x=>[x.unit,x])),available=new Set(rights.verifiedAvailableUnits),denied=new Set(rights.verifiedDeniedUnits);
  const district=scope.regionId!==cityId,options=[],intents=new Map();
  let complete=r.originalMarket.complete===true&&rights.complete===true&&(!district||cityMap.complete===true);
  const wallet=p.account,budgetKnown=nat(wallet?.deposit)&&[0,1,false,true].includes(wallet.frozen),frozen=wallet?.frozen===1||wallet?.frozen===true;
  const roleBlocked=me.suspended===true||!!me.incident||!!inCustody(me.armory?.case),roleKnown=me.suspended===false||me.suspended===true;
  for(const o of base.options){
   const unit=Number(o.id.split(':')[1]),geo=map.get(unit);
   if(!geo)return null;
   if(district&&geo.districtId!==scope.regionId){if(geo.districtId===null)complete=false;continue}
   if(!available.has(unit)&&!denied.has(unit))complete=false;
   if(target!==null&&target!==o.id)continue;
   let availability=o.availability,reason=o.reason;
   if(denied.has(unit)){availability='unavailable';reason='original-housing-rights-denied'}
   else if(roleBlocked){availability='unavailable';reason='original-housing-role-blocked'}
   else if(!roleKnown||!budgetKnown){availability='unknown';reason='original-housing-current-budget-unverified'}
   else if(frozen||wallet.deposit<o.metrics.totalCost){availability='unavailable';reason='original-housing-current-budget-unavailable'}
   else if(available.has(unit)){availability='available';reason='original-housing-native-price-and-rights-reviewed'}
   const quoteDigest=await hash([scope,query,r.version,r.ownerReceipt,r.originalMarket.receiptId,rights.ownerReceipt,cityMap.pin,geo,market.revision,unit,operation,o.metrics.totalCost,budgetKnown,frozen,availability,reason]);
   const version=await hash([o.version,quoteDigest]);
   options.push({...o,id:o.id,version,source:'original-native-player-housing-v1',availability,reason,confirmationPolicy:'original-native-housing',metrics:{...o.metrics,areaM2:null,bedCapacity:null}});
   if(availability==='available')intents.set(o.id,{id:o.id,version,quoteDigest,operation,unit,price:o.metrics.totalCost,revision:market.revision});
  }
  const latest=await read();if(signal?.aborted||!eligible(latest,scope,cityMap)||!eq(before,currentTerms(latest)))return null;
  const pin=await mapReader.readCurrentPin(M);if(signal?.aborted||!pinEqual(pin,cityMap.pin))return null;
  const scopeReason=title?'original-housing-existing-title':active?'original-housing-existing-lease':roleBlocked?'original-housing-role-blocked':base.options.length===0?'original-housing-no-current-native-quotes':district&&options.length===0?'original-housing-no-native-listing-in-district':null;
  return {authorized:true,scope,query,complete:target===null&&complete,version:await hash([r.version,r.originalMarket.receiptId,rights.ownerReceipt,cityMap.pin,query]),options,intents,scopeReason};
 }
 const reader=createChoiceReader({readSnapshot:collect,readCurrentOption:async q=>{const r=await collect(q,q.id);return r?{authorized:true,option:r.options.find(o=>o.id===q.id)}:null}},C);
 return Object.freeze({reader,async prepareOriginalIntent(q,auth){
  if(auth!==authority||!key(q?.id)||!key(q.version))return {ok:false,readyToConfirm:false};
  const r=await collect(q,q.id),x=r?.intents.get(q.id);
  if(!x||x.version!==q.version)return {ok:false,readyToConfirm:false};
  // A host still independently invokes original player-authorized revision
  // and price CAS. This is an exact read-only proposal, not a transaction.
  return {ok:true,readyToConfirm:true,review:{id:x.id,version:x.version,quoteDigest:x.quoteDigest,operation:x.operation},originalCommand:{type:'homeMarket',op:x.operation,unit:x.unit,price:x.price,revision:x.revision},requiresOriginalRoleScope:true,authorizesWrite:false};
 }});
}
