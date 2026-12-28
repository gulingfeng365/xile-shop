// Read-only, bounded housing tenure classification. No assets, lease, title,
// initial residence, wallet or authorization is granted by this module.
// All inputs originate from the independent verified geometry catalogue; a
// public use decision is still required before the existing signed owner.
export const housingTenureShardAuthority=Symbol('internal housing tenure shard reader');
const K=['main','satellite','town','village','hamlet','dispersed'],N=n=>Number.isSafeInteger(n)&&n>=0,H=/^[a-f0-9]{64}$/;
const stable=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}'):JSON.stringify(x);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const address=x=>x&&/^road-\d+$/.test(x.door)&&N(x.floor)&&x.floor>=1&&x.floor<=999&&x.floorKey===x.door+':'+x.floor&&x.homeId===x.door+'#'+(x.floor*100+1)&&['floor','building'].includes(x.exclusiveScope)&&!(x.exclusiveScope==='building'&&x.floor!==1)&&typeof x.district==='string'&&K.includes(x.settlementClass)&&H.test(x.geometrySha)&&N(x.actualIndependentBeds)&&x.actualIndependentBeds<=128&&x.liveGeometryVerified===true&&x.currentLayoutPersisted===true&&(x.legacyMarketUnit===null||N(x.legacyMarketUnit)&&x.legacyMarketUnit<1890)&&typeof x.nativeMarketListingExact==='boolean'&&(!x.nativeMarketListingExact||x.legacyMarketUnit!==null);
const rowMatch=(ref,door,floor,home,key,whole)=>`(${ref} IN (${door},${home},${key}) OR (${whole}=1 AND (substr(${ref},1,length(${door})+1) IN (${door}||'#',${door}||':'))) OR (substr(${ref},1,length(${door})+1)=${door}||'#' AND (CAST(substr(${ref},length(${door})+2) AS INTEGER)/100=${floor} OR substr(${ref},length(${door})+2) NOT GLOB '[0-9]*' OR substr(${ref},length(${door})+2) GLOB '*[^0-9]*')))`;
export const tenureShardSQL=`WITH
 epoch AS (SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1),
 head AS (SELECT w.version,json_extract(w.body,'$.tick') tick,e.epoch_id,e.epoch_at FROM society_world w CROSS JOIN epoch e WHERE w.singleton=1 AND json_valid(w.body) AND json_extract(w.body,'$.format')=2 AND e.epoch_id=?1 AND e.epoch_at=?2),
 h AS MATERIALIZED(SELECT json_extract(value,'$.homeId') home,json_extract(value,'$.door') door,json_extract(value,'$.floor') floor,json_extract(value,'$.floorKey') floorKey,json_extract(value,'$.legacyMarketUnit') unit,json_extract(value,'$.nativeMarketListingExact') marketExact,json_extract(value,'$.exclusiveScope')='building' whole FROM json_each(?3)),
 rights AS MATERIALIZED(SELECT j.key kind,j.value v FROM society_entities e CROSS JOIN head CROSS JOIN json_each(json_object('birth',json_extract(e.body,'$.birthHome'),'lease',json_extract(e.body,'$.lease'),'title',json_extract(e.body,'$.homeTitle'))) j WHERE e.kind IN ('people','npcs') AND json_valid(e.body) AND j.type='object'),
 native_hits AS MATERIALIZED(SELECT h.home,r.kind,r.v FROM h JOIN rights r ON ${rowMatch("json_extract(r.v,'$.home')","h.door","h.floor","h.home","h.floorKey","h.whole")} OR ((json_extract(r.v,'$.door')=h.door OR json_extract(r.v,'$.unit')=h.unit) AND (h.whole=1 OR json_type(r.v,'$.floor') IS NOT 'integer' OR json_extract(r.v,'$.floor')=h.floor))),
 native AS(SELECT nh.home,count(*) nativeRights,sum(nh.kind='title') titles,sum(nh.kind='lease' AND COALESCE(json_extract(nh.v,'$.until')>head.tick,0)) activeLeases,sum(nh.kind='lease' AND NOT COALESCE(json_extract(nh.v,'$.until')>head.tick,0)) otherLeases,sum(nh.kind='birth') births FROM native_hits nh CROSS JOIN head GROUP BY nh.home),
 pop_hits AS MATERIALIZED(SELECT h.home,json_extract(p.current_json,'$.homeId') actualHome,json_extract(p.current_json,'$.household') household FROM h CROSS JOIN head JOIN society_pop_members p ON p.epoch_id=head.epoch_id AND p.epoch_at=head.epoch_at AND ${rowMatch("json_extract(p.current_json,'$.homeId')","h.door","h.floor","h.home","h.floorKey","h.whole")}),
 pop AS(SELECT home,count(*) popResidents,sum(actualHome=home) exactResidents FROM pop_hits GROUP BY home),
 registered AS MATERIALIZED(SELECT h.home,count(*) registeredCount,sum(r.home_id=h.home) exactRegistration FROM h CROSS JOIN head JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=head.epoch_id AND r.epoch_at=head.epoch_at AND ${rowMatch("r.home_id","h.door","h.floor","h.home","h.floorKey","h.whole")} GROUP BY h.home),
 assigned AS MATERIALIZED(SELECT h.home,count(*) publicAssignments,sum(a.home_id=h.home) exactAssignments,sum(CASE WHEN a.home_id=h.home THEN a.member_count ELSE 0 END) assignedMembers,sum(CASE WHEN a.home_id=h.home THEN (SELECT count(*) FROM pop_hits p WHERE p.home=h.home AND p.actualHome=h.home AND p.household=a.household_id) ELSE 0 END) assignedMatchedResidents FROM h CROSS JOIN head JOIN world63_residential_family_assignment_v1 a ON a.epoch_id=head.epoch_id AND a.epoch_at=head.epoch_at AND ${rowMatch("a.home_id","h.door","h.floor","h.home","h.floorKey","h.whole")} GROUP BY h.home)
 SELECT h.home,head.version,head.tick,COALESCE(n.nativeRights,0) nativeRights,COALESCE(n.titles,0) titles,COALESCE(n.activeLeases,0) activeLeases,COALESCE(n.otherLeases,0) otherLeases,COALESCE(n.births,0) births,
 COALESCE(p.popResidents,0) popResidents,COALESCE(p.exactResidents,0) exactResidents,COALESCE(r.registeredCount,0) registeredCount,COALESCE(r.exactRegistration,0) exactRegistration,COALESCE(a.publicAssignments,0) publicAssignments,COALESCE(a.exactAssignments,0) exactAssignments,COALESCE(a.assignedMembers,0) assignedMembers,COALESCE(a.assignedMatchedResidents,0) assignedMatchedResidents,
 CASE WHEN h.marketExact=1 AND EXISTS(SELECT 1 FROM society_entities e WHERE e.kind='firms' AND e.entity_id=CAST(CAST(h.unit/30 AS INTEGER)*12+9 AS TEXT) AND e.revision<=head.version AND json_extract(e.body,'$.open')=1 AND NOT COALESCE(json_extract(e.body,'$.sealed'),0)) THEN 1 ELSE 0 END marketProviderOpen
 FROM h CROSS JOIN head LEFT JOIN native n USING(home) LEFT JOIN pop p USING(home) LEFT JOIN registered r USING(home) LEFT JOIN assigned a USING(home) ORDER BY h.home`;
const flags=['nativeRights','titles','activeLeases','otherLeases','births','popResidents','exactResidents','registeredCount','exactRegistration','publicAssignments','exactAssignments','assignedMembers','assignedMatchedResidents','marketProviderOpen'];
export function classifyVerifiedHousingTenure(home,row){
 if(!address(home)||!row||row.home!==home.homeId||!flags.every(k=>N(row[k]))||row.nativeRights!==row.titles+row.activeLeases+row.otherLeases+row.births||row.marketProviderOpen>1||row.exactResidents>row.popResidents||row.exactRegistration>row.registeredCount||row.exactAssignments>row.publicAssignments)return null;
 let tenure='physical-unallocated-unverified-legal-use';
 const protectedNative=row.nativeRights>0;
 if(row.titles>1||row.activeLeases>1||row.publicAssignments>1||row.publicAssignments>0&&(protectedNative||row.exactAssignments!==1||row.exactRegistration!==1||row.registeredCount!==1||row.assignedMembers<1||row.assignedMembers!==row.assignedMatchedResidents||row.popResidents!==row.assignedMatchedResidents)||row.titles&&row.activeLeases||protectedNative&&row.popResidents)tenure='conflicting-or-ambiguous-existing-rights';
 else if(row.publicAssignments)tenure='verified-existing-public-occupancy';
 else if(row.titles)tenure='preserve-existing-title';
 else if(row.activeLeases)tenure='preserve-existing-active-lease';
 else if(row.otherLeases)tenure='preserve-unresolved-or-expired-lease';
 else if(row.births)tenure='preserve-birth-residence';
 else if(row.popResidents)tenure='preserve-existing-pop-residence-without-verified-tenure';
 else if(row.registeredCount)tenure='preserve-existing-physical-registration';
 else if(home.nativeMarketListingExact)tenure=row.marketProviderOpen?'native-market-quote-possible':'native-market-provider-unavailable';
 const vacantRights=!protectedNative&&!row.popResidents&&!row.registeredCount&&!row.publicAssignments;
 return {homeId:home.homeId,door:home.door,floorKey:home.floorKey,exclusiveScope:home.exclusiveScope,district:home.district,settlementClass:home.settlementClass,geometrySha:home.geometrySha,verifiedBeds:home.actualIndependentBeds,tenure,existingNativeRights:row.nativeRights,existingPopResidents:row.popResidents,formalPublicOccupancy:tenure==='verified-existing-public-occupancy',privateRentOrPurchaseNeedsOriginalTransaction:tenure==='native-market-quote-possible',publicInitialEligibilityNeedsSpecificLegalApproval:vacantRights&&!home.nativeMarketListingExact&&home.actualIndependentBeds>0,actualPrivateRentalListing:null,actualNewLease:null,actualNewTitle:null,actualNewAssignment:null,authorizesWrite:false};
}
function orderedHousingTenureAddresses(request){
 if(!request||typeof request.epochId!=='string'||!N(request.epochAt)||!Array.isArray(request.homes)||request.homes.length<1||request.homes.length>1000||!request.homes.every(address))return null;
 const homes=request.homes.slice().sort((a,b)=>a.homeId.localeCompare(b.homeId)),doors=new Map(),seen=new Set();for(const h of homes){if(seen.has(h.floorKey))return null;seen.add(h.floorKey);const d=doors.get(h.door);if(d&&(d==='building'||h.exclusiveScope==='building'))return null;doors.set(h.door,h.exclusiveScope)}return homes;
}
export function housingTenureReadStatement(db,request,authority){
 if(authority!==housingTenureShardAuthority||!db?.prepare)return null;const homes=orderedHousingTenureAddresses(request);return homes?db.prepare(tenureShardSQL).bind(request.epochId,request.epochAt,JSON.stringify(homes)):null;
}
export async function housingTenureSnapshotFromRows(request,rows,authority){
 if(authority!==housingTenureShardAuthority||!Array.isArray(rows))return null;const homes=orderedHousingTenureAddresses(request);if(!homes||rows.length!==homes.length||!rows.every(r=>N(r.version)&&N(r.tick)&&r.version===rows[0].version&&r.tick===rows[0].tick))return null;
 const items=[],byHome=new Map(rows.map(r=>[r.home,r]));if(byHome.size!==rows.length)return null;for(const h of homes){const x=classifyVerifiedHousingTenure(h,byHome.get(h.homeId));if(!x)return null;items.push(x)}
 const snapshot={epochId:request.epochId,epochAt:request.epochAt,worldVersion:rows[0].version,tick:rows[0].tick,items};return {...snapshot,shardDigest:await digest(snapshot),physicalUnits:items.length,formalPublicOccupancies:items.filter(x=>x.formalPublicOccupancy).length,newAssignments:0,newLeases:0,newTitles:0,authorizesWrite:false,purpose:'verified-current-tenure-and-physical-capacity-read-only'};
}
export async function readHousingTenureShard(db,request,authority){
 try{const s=housingTenureReadStatement(db,request,authority);if(!s)return null;return await housingTenureSnapshotFromRows(request,(await s.all()).results,authority)}catch{return null}
}

// Produce a resumable *proposal* against one exact read snapshot. It does
// not create a tenant, landlord, price, public lease, title or move-in.
// A signed public-use batch must recheck the same scoped addresses; ordinary
// paid leasing or purchase must use the original market transaction owner.
export async function planHousingTenureShard(snapshot,households,quotaFor,authority){
 if(authority!==housingTenureShardAuthority||!snapshot||!H.test(snapshot.shardDigest)||snapshot.authorizesWrite!==false||!Array.isArray(snapshot.items)||snapshot.items.length>1000||!Array.isArray(households)||households.length>1000||typeof quotaFor!=='function')return null;
 const seen=new Set(),used=new Set(),planned=[],blocked=[],buckets=new Map(),quotaCache=new Map(),charges=new Map();
 const allowed=h=>h&&typeof h.householdId==='string'&&h.householdId.length<=128&&H.test(h.sourceDigest)&&N(h.memberCount)&&h.memberCount>=1&&h.memberCount<=4&&h.sourceClosed===true&&h.currentLifecycleVerified===true&&h.noCurrentHousingConflict===true&&typeof h.district==='string'&&K.includes(h.settlementClass)&&['first','append'].includes(h.cohort)&&['public','rent','buy','unknown'].includes(h.tenureIntent);
 if(new Set(households.map(x=>x?.householdId)).size!==households.length)return null;
 for(const x of snapshot.items){if(!x||typeof x.homeId!=='string'||seen.has(x.homeId)||x.authorizesWrite!==false||!N(x.verifiedBeds)||!H.test(x.geometrySha))return null;seen.add(x.homeId);const mode=x.publicInitialEligibilityNeedsSpecificLegalApproval===true?'public':x.privateRentOrPurchaseNeedsOriginalTransaction===true?'market':null;if(!mode||!x.verifiedBeds)continue;const k=[x.district,x.settlementClass,mode].join('|');if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(x)}
 for(const list of buckets.values())list.sort((a,b)=>a.verifiedBeds-b.verifiedBeds||a.homeId.localeCompare(b.homeId));
 for(const h of households.slice().sort((a,b)=>(b?.memberCount??0)-(a?.memberCount??0)||String(a?.householdId).localeCompare(String(b?.householdId)))){
  if(!allowed(h)){blocked.push({householdId:h?.householdId??null,reason:'closed-source-or-current-unhoused-lifecycle-unverified'});continue}
  if(h.tenureIntent==='unknown'){blocked.push({householdId:h.householdId,reason:'tenure-choice-unknown-no-forced-purchase-or-lease'});continue}
  const qk=[h.district,h.settlementClass,h.cohort,h.memberCount].join('|');
  if(!quotaCache.has(qk))quotaCache.set(qk,await quotaFor(h.district,h.settlementClass,h.cohort,h.memberCount));
  const q=quotaCache.get(qk),charged=charges.get(qk)??0;
  if(!q||!N(q.limit)||!N(q.used)||q.used+charged>=q.limit){blocked.push({householdId:h.householdId,reason:'whole-household-district-class-quota'});continue}
  const mode=h.tenureIntent==='public'?'public':'market',key=[h.district,h.settlementClass,mode].join('|'),x=(buckets.get(key)??[]).find(x=>!used.has(x.homeId)&&x.verifiedBeds>=h.memberCount);
  if(!x){blocked.push({householdId:h.householdId,reason:'no-verified-legal-path-and-bed-capacity'});continue}
  used.add(x.homeId);charges.set(qk,charged+1);
  planned.push({householdId:h.householdId,sourceDigest:h.sourceDigest,homeId:x.homeId,geometrySha:x.geometrySha,memberCount:h.memberCount,district:h.district,settlementClass:h.settlementClass,cohort:h.cohort,requestedTenure:h.tenureIntent,
   nextOwner:h.tenureIntent==='public'?'specific-signed-public-occupancy-owner':'existing-market-transaction-owner',actualLease:null,actualTitle:null,actualCharge:null,actualOccupancy:null,modelIncomeIsFunds:false});
 }
 const core={snapshotDigest:snapshot.shardDigest,epochId:snapshot.epochId,epochAt:snapshot.epochAt,worldVersion:snapshot.worldVersion,planned,blocked};
 return {...core,proposalDigest:await digest(core),people:planned.reduce((n,x)=>n+x.memberCount,0),households:planned.length,singlePersonHouseholds:planned.filter(x=>x.memberCount===1).length,publicProposals:planned.filter(x=>x.requestedTenure==='public').length,rentalProposals:planned.filter(x=>x.requestedTenure==='rent').length,purchaseProposals:planned.filter(x=>x.requestedTenure==='buy').length,formalAssignments:0,formalLeases:0,formalTitles:0,authorizesWrite:false};
}
