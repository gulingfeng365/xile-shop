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
 const current=async q=>{const r=await collect(q,q.id);return r?{authorized:true,option:r.options.find(o=>o.id===q.id)}:null};
 const reader=createChoiceReader({readSnapshot:collect,readCurrentOption:current},C);
 return Object.freeze({reader,
  async readHousingSnapshot(q,auth){if(auth!==authority)return null;const r=await collect(q);if(!r)return null;const {intents,...out}=r;return out},
  readHousingOption:(q,auth)=>auth===authority?current(q):null,
  async prepareOriginalIntent(q,auth){
  if(auth!==authority||!key(q?.id)||!key(q.version))return {ok:false,readyToConfirm:false};
  const r=await collect(q,q.id),x=r?.intents.get(q.id);
  if(!x||x.version!==q.version)return {ok:false,readyToConfirm:false};
  // A host still independently invokes original player-authorized revision
  // and price CAS. This is an exact read-only proposal, not a transaction.
  return {ok:true,readyToConfirm:true,review:{id:x.id,version:x.version,quoteDigest:x.quoteDigest,operation:x.operation},originalCommand:{type:'homeMarket',op:x.operation,unit:x.unit,price:x.price,revision:x.revision},requiresOriginalRoleScope:true,authorizesWrite:false};
 }});
}

// Guard-relevant same-role nationwide native housing frame, never a new
// title/lease store. Independent original rights proofs are not inferred
// from a public building or even a current original native price.
const pick=(x,fields)=>Object.fromEntries(fields.filter(k=>x?.[k]!==undefined).map(k=>[k,x[k]]));
const contextFields=['epochId','worldVersion','worldMs','actorScope','motionMs','clockRevision'];
const contextSame=(a,b)=>!!a&&!!b&&contextFields.every(k=>a[k]===b[k]);
export async function projectOriginalNationalHousingFrame(frame,authority){
 if(authority!==playerHousingAuthority||frame?.source!=='original-authenticated-national-native-housing-frame-v1'||frame.authorized!==true||!key(frame.actorId)||!key(frame.context?.actorScope)||!key(frame.ownerReceipt)||!key(frame.version)||!nat(frame.expiresAt)||frame.expiresAt<=frame.context.worldMs||!Array.isArray(frame.rightsByCity)||frame.rightsByCity.length>63)return null;
 const p=frame.packet,me=p?.me,market=frame.originalMarket,role=frame.role,c=pick(frame.context,contextFields);
 if(!me||p.now!==c.worldMs||!nat(p.tick)||!marketValid(p.homeMarket)||p.homeMarket.revision!==(me.homeRevision??0)||market?.source!=='original-homeMarketView-owner-v1'||market.authorityVerified!==true||!contextSame(market.context,c)||market.actorId!==frame.actorId||market.tick!==p.tick||!key(market.receiptId)||!marketValid(market.view)||!eq(market.view,p.homeMarket)||role?.authorityVerified!==true||role.sessionVerified!==true||role.actorScope!==c.actorScope)return null;
 const mode=role.kind==='isolated-native-preview'&&p.preview===true&&role.originalActorId===frame.actorId?'isolated-original-native':role.kind==='formal-original-role'&&p.preview===false&&key(role.cid)&&nat(role.generation)&&role.generation>0&&me.cid===role.cid&&me.generation===role.generation?'formal-rights-owner-reviewed':null;
 if(!mode||me.lease&&(!nat(me.lease.until)||!nat(me.lease.unit))||me.homeTitle&&!nat(me.homeTitle.unit)||((me.lease?.until>p.tick||me.homeTitle)&&market.view.quotes.length))return null;
 const quoted=new Set(market.view.quotes.map(q=>q[0])),rightsByCity=[],seen=new Set();
 for(const x of frame.rightsByCity){
  const city=x?.city,listed=new Set(catalogue.cities[city]?.listings.map(r=>r[0])??[]);
  if(!listed.size||seen.has(city)||x.authorityVerified!==true||!contextSame(x.context,c)||x.actorId!==frame.actorId||x.tick!==p.tick||x.mode!==mode||x.marketReceipt!==market.receiptId||!key(x.ownerReceipt)||!Array.isArray(x.verifiedAvailableUnits)||!Array.isArray(x.verifiedDeniedUnits)||[...x.verifiedAvailableUnits,...x.verifiedDeniedUnits].some(u=>!listed.has(u))||x.verifiedAvailableUnits.some(u=>!quoted.has(u))||new Set([...x.verifiedAvailableUnits,...x.verifiedDeniedUnits]).size!==x.verifiedAvailableUnits.length+x.verifiedDeniedUnits.length)return null;
  seen.add(city);rightsByCity.push({...pick(x,['authorityVerified','actorId','city','tick','mode','marketReceipt','ownerReceipt','complete']),context:c,verifiedAvailableUnits:[...x.verifiedAvailableUnits].sort((a,b)=>a-b),verifiedDeniedUnits:[...x.verifiedDeniedUnits].sort((a,b)=>a-b)});
 }
 const view={quotes:market.view.quotes.map(q=>[...q]),revision:market.view.revision,term:market.view.term,sale:market.view.sale?pick(market.view.sale,['unit','serial','price']):null};
 const reduced=structuredClone({...pick(frame,['authorized','source','actorId','ownerReceipt','version','expiresAt']),context:c,
  packet:{...pick(p,['now','tick','preview']),homeMarket:view,account:pick(p.account,['deposit','frozen']),me:{...pick(me,['cid','generation','homeRevision','suspended']),lease:me.lease?pick(me.lease,['unit','until']):null,homeTitle:me.homeTitle?pick(me.homeTitle,['unit']):null,incident:!!me.incident,armory:{case:pick(me.armory?.case,['stage'])}}},
  role:pick(role,['kind','authorityVerified','sessionVerified','actorScope','originalActorId','cid','generation']),originalMarket:{...pick(market,['source','authorityVerified','actorId','tick','receiptId','complete']),context:c,view},rightsByCity:rightsByCity.sort((a,b)=>a.city-b.city)});
 return {frame:reduced,digest:await hash(reduced)};
}
