// Read-only internal linkage of verified initialized actors to verified existing
// housing. Model households/candidates never become legal residence, leases,
// property or money. Only existing canonical receipts/native rights prove occupancy.
import {housingTenureShardAuthority,housingTenureReadStatement,housingTenureSnapshotFromRows} from './world63-housing-tenure-shard.mjs';
export const initializedHouseholdHousingAuthority=Symbol('internal initialized household housing linkage');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const N=n=>Number.isSafeInteger(n)&&n>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=240;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]),kind=n=>n===1?'single-person':'multi-person',cid=x=>typeof x==='string'&&/^npc-cid-[a-f0-9]{64}$/.test(x),alive=x=>['active','injured','recovering','incapacitated'].includes(x);
const fail=code=>({ok:false,code,readOnly:true,writes:0,authorizesHousingRights:false,authorizesPayment:false});
const stable=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const JSONarr=x=>{try{const a=JSON.parse(x);return Array.isArray(a)?a:null}catch{return null}};
const fields=['epochId','epochAt','worldVersion','processedWorldMs','originDistrict','baselineCity'];
const stateOK=(s,q,ordinal)=>s?.ok===true&&s.contract==='formal-population-simulation-state-v1'&&same(s,q,pins)&&s.ordinal===ordinal&&cid(s.cid)&&s.generation===1&&N(s.worldVersion)&&N(s.processedWorldMs)&&s.rightsAuthority===false&&K(s.originDistrict)&&N(s.baselineCity)&&s.baselineCity<63&&H(s.stateHash)&&H(s.receiptId)&&s.simulationState?.rightsAuthority===false&&['initialized-synthetic-baseline','canonical-overlay-reserved'].includes(s.simulationState.status);
const modelOK=(s,h)=>s.simulationState.status==='initialized-synthetic-baseline'&&s.allowActivityPlanning===true&&h?.model===true&&h.actualHousehold===null&&h.actualHome===null&&K(h.modelReference)&&N(h.modelSize)&&h.modelSize>=1&&h.modelSize<=5&&N(h.position)&&h.position<h.modelSize;
const head=`WITH epoch AS (SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1), head AS (SELECT w.version,json_extract(w.body,'$.tick') tick,json_extract(w.body,'$.now') worldMs,e.epoch_id,e.epoch_at FROM society_world w CROSS JOIN epoch e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.epoch_id=?1 AND e.epoch_at=?2 AND w.version=?3 AND json_extract(w.body,'$.now')=?4)`;
const headSQL=head+' SELECT version,tick,worldMs FROM head';
const actualMemberSQL=head+` SELECT p.ordinal,p.cid,p.generation,p.revision,p.state_hash stateHash,json_extract(p.current_json,'$.lifeState') lifeState,json_extract(p.current_json,'$.household') household,json_extract(p.current_json,'$.homeId') homeId,json_extract(p.current_json,'$.ownership') ownership,h.source_digest sourceDigest,h.member_count memberCount,h.members_json membersJson,h.district,h.cohort,a.assignment_id assignmentId,a.home_id assignedHome,a.member_count assignedCount,a.members_json assignedMembers,r.geometry_sha registeredGeometrySha,r.verified_sleeping_places registeredBeds,r.district unitDistrict
 FROM head JOIN society_pop_members p ON p.epoch_id=head.epoch_id AND p.epoch_at=head.epoch_at AND p.ordinal=?5 AND p.cid=?6 AND p.generation=1 AND p.source_kind='generated-npc'
 JOIN world63_c38_alias_index alias ON alias.manifest_id=?7 AND alias.formal_ordinal=p.ordinal AND alias.formal_cid=p.cid AND alias.generation=p.generation
 LEFT JOIN world63_c38_initial_household_receipt_v1 h ON h.epoch_id=head.epoch_id AND h.epoch_at=head.epoch_at AND h.household_id=json_extract(p.current_json,'$.household') AND h.manifest_id=?7
 LEFT JOIN world63_residential_family_assignment_v1 a ON a.epoch_id=head.epoch_id AND a.epoch_at=head.epoch_at AND a.household_id=h.household_id
 LEFT JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=head.epoch_id AND r.epoch_at=head.epoch_at AND r.home_id=a.home_id
 WHERE p.world_version<=head.version AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations v WHERE v.manifest_id=?7)`;
const membersSQL=head+` SELECT p.ordinal,p.cid,p.generation,p.revision,p.state_hash stateHash,json_extract(p.current_json,'$.lifeState') lifeState,json_extract(p.current_json,'$.household') household,json_extract(p.current_json,'$.homeId') homeId,json_extract(p.current_json,'$.ownership') ownership,p.source_kind sourceKind,(alias.formal_cid IS NOT NULL) aliasPresent
 FROM head JOIN society_pop_members p ON p.epoch_id=head.epoch_id AND p.epoch_at=head.epoch_at AND json_extract(p.current_json,'$.household')=?5
 LEFT JOIN world63_c38_alias_index alias ON alias.manifest_id=?6 AND alias.formal_ordinal=p.ordinal AND alias.formal_cid=p.cid AND alias.generation=p.generation WHERE p.world_version<=head.version ORDER BY p.ordinal LIMIT 6`;
const nativeSQL=head+` SELECT e.kind,e.entity_id actor,head.tick,json_extract(e.body,'$.lease') lease,json_extract(e.body,'$.homeTitle') title,json_extract(e.body,'$.homeRevision') homeRevision FROM head JOIN society_entities e ON e.kind=?5 AND e.entity_id=?6 AND e.revision<=head.version AND json_valid(e.body)`;
const bindHead=s=>[s.epochId,s.epochAt,s.worldVersion,s.processedWorldMs];
const ident=r=>N(r?.ordinal)&&cid(r.cid)&&r.generation===1;
const identityTuple=x=>[x.ordinal,x.cid,x.generation];
const identities=xs=>JSON.stringify(xs.map(identityTuple).sort((a,b)=>a[0]-b[0]));
const readRows=async(db,sql,args)=>(await db.prepare(sql).bind(...args).all()).results;
const zero={actualNewLease:null,actualNewTitle:null,actualNewOccupancy:null,actualCharge:null,authorizesHousingRights:false,authorizesPayment:false};
function nativeExact(r,home,tick){
 if(!r||!home||!N(tick)||!home.nativeMarketListingExact||!N(home.legacyMarketUnit))return null;
 let lease,title;try{lease=r.lease===null?null:JSON.parse(r.lease);title=r.title===null?null:JSON.parse(r.title)}catch{return null}
 const address=x=>x&&x.home===home.homeId&&x.door===home.door&&x.floor===home.floor&&x.unit===home.legacyMarketUnit&&x.room===String(home.floor)+'01';
 // Expired old leases continue to be protected by the tenure shard; do not
 // reinterpret them as a vacant unit. Title serial must match current revision.
 if(lease&&title||title&&(!address(title)||!N(title.serial)||title.serial<1||title.serial!==r.homeRevision)||lease&&(!address(lease)||!N(lease.until)||lease.until<=tick))return null;
 return title?{kind:'owner',homeId:home.homeId,untilTick:null}:lease?{kind:'renter',homeId:home.homeId,untilTick:lease.until}:null;
}
export function createInitializedHouseholdHousingLink({readInitializedState,readVerifiedHousingCatalogue,readTenureIntent=null,readCanonicalNativeHousingBinding=null,readOriginalMarketQuote=null}={}){
 if(typeof readInitializedState!=='function'||typeof readVerifiedHousingCatalogue!=='function'||[readTenureIntent,readCanonicalNativeHousingBinding,readOriginalMarketQuote].some(x=>x!==null&&typeof x!=='function'))return null;
 return async function readInitializedHouseholdHousing(env,q,authority){
  if(authority!==initializedHouseholdHousingAuthority||!env?.XILE_DB?.prepare||!env?.XILE_DB?.batch||!q||!K(q.epochId)||!N(q.epochAt)||!pins.slice(2).every(k=>H(q[k]))||!Array.isArray(q.ordinals)||q.ordinals.length<1||q.ordinals.length>16||q.ordinals.some(x=>!N(x)||x<1||x>25000000)||new Set(q.ordinals).size!==q.ordinals.length)return fail('invalid-internal-scope');
  try{
   const db=env.XILE_DB,states=new Map();async function read(o){if(states.has(o))return states.get(o);if(states.size>=80)return null;const s=await readInitializedState(env,{...Object.fromEntries(pins.map(k=>[k,q[k]])),ordinal:o});const v=stateOK(s,q,o)?s:null;states.set(o,v);return v}
   const requested=[];for(const o of q.ordinals.slice().sort((a,b)=>a-b)){const s=await read(o);if(!s)return fail('initialized-state-required');requested.push(s)}
   const headState=requested[0];if(requested.some(s=>!same(s,headState,fields)))return fail('state-world-or-district-changed');
   const seen=new Set(),households=[],actorStatus=[];
   for(const s of requested){
    const mh=s.simulationState.household;
    if(modelOK(s,mh)){
     const id=mh.modelReference;if(seen.has(id))continue;seen.add(id);
     const first=s.ordinal-mh.position;let complete=true;const siblings=[];for(let i=0;i<mh.modelSize;i++){const t=await read(first+i),h=t?.simulationState?.household;if(!t||!same(t,s,fields)||!modelOK(t,h)||h.modelReference!==id||h.modelSize!==mh.modelSize||h.position!==i){complete=false;break}siblings.push(t)}
     households.push({reference:id,kind:kind(mh.modelSize),memberCount:mh.modelSize,basis:'initialized-model-household-not-canonical-family',complete,actualHouseholdId:null,actualHouseholdVerified:false,actualLifeMembers:null,knownHome:null,sourceDigest:null,cohort:null,primaryState:s,members:siblings});continue
    }
    const rows=await readRows(db,actualMemberSQL,[...bindHead(s),s.ordinal,s.cid,s.manifestId]),m=rows?.[0];
    if(rows?.length!==1||!m||!ident(m)||!alive(m.lifeState)||!K(m.household)||!H(m.sourceDigest)||!N(m.memberCount)||m.memberCount<1||m.memberCount>4||m.district!==s.originDistrict||!['first','append'].includes(m.cohort)){actorStatus.push({ordinal:s.ordinal,code:'canonical-current-household-unverified',...zero});continue}
    if(seen.has(m.household))continue;seen.add(m.household);
    const expected=JSONarr(m.membersJson),members=await readRows(db,membersSQL,[...bindHead(s),m.household,s.manifestId]);
    if(!expected||expected.length!==m.memberCount||members?.length!==m.memberCount||!expected.every(ident)||!members.every(x=>ident(x)&&alive(x.lifeState)&&x.household===m.household&&H(x.stateHash)&&x.sourceKind==='generated-npc'&&x.aliasPresent===1)||new Set(expected.map(x=>x.ordinal)).size!==expected.length||identities(expected)!==identities(members)||!members.some(x=>x.ordinal===s.ordinal&&x.cid===s.cid)){actorStatus.push({ordinal:s.ordinal,code:'canonical-household-changed-or-incomplete',...zero});continue}
    const homes=new Set(members.map(x=>x.homeId??null)),knownHome=homes.size===1?[...homes][0]:null,conflict=homes.size!==1||!knownHome&&members.some(x=>x.ownership!==null&&x.ownership!==undefined)||!!m.assignmentId&&(!knownHome||m.assignedHome!==knownHome);
    households.push({reference:m.household,kind:kind(m.memberCount),memberCount:m.memberCount,basis:'canonical-current-registered-household',complete:true,actualHouseholdId:m.household,actualHouseholdVerified:true,actualLifeMembers:members.length,knownHome,conflict,sourceDigest:m.sourceDigest,cohort:m.cohort,primaryState:s,members,canonical:m});
   }
   const geo=await readVerifiedHousingCatalogue(env,{...Object.fromEntries(pins.map(k=>[k,q[k]])),worldVersion:headState.worldVersion,processedWorldMs:headState.processedWorldMs,originDistrict:headState.originDistrict,baselineCity:headState.baselineCity,requiredHomeIds:households.map(x=>x.knownHome).filter(Boolean)});
   if(!geo||geo.verified!==true||geo.authorizesWrite!==false||!same(geo,headState,fields)||!Array.isArray(geo.homes)||geo.homes.length<1||geo.homes.length>1000||geo.homes.some(x=>x.district!==headState.originDistrict||x.currentLayoutPersisted!==true||x.liveGeometryVerified!==true))return fail('current-canonical-geometry-unverified');
   const ts=housingTenureReadStatement(db,{epochId:headState.epochId,epochAt:headState.epochAt,homes:geo.homes},housingTenureShardAuthority);
   if(!ts)return fail('verified-address-shard-required');
   // The world head and rights snapshot are one native D1 read transaction;
   // any concurrent world/geometry or rights revision must be re-read.
   const batch=await db.batch([db.prepare(headSQL).bind(...bindHead(headState)),ts]),headRow=batch?.[0]?.results?.[0];
   if(batch?.length!==2||batch.some(x=>x.success!==true)||batch[0].results.length!==1||headRow?.version!==headState.worldVersion||headRow.worldMs!==headState.processedWorldMs)return fail('world-versus-housing-snapshot-changed');
   const snapshot=await housingTenureSnapshotFromRows({epochId:headState.epochId,epochAt:headState.epochAt,homes:geo.homes},batch[1].results,housingTenureShardAuthority);
   if(!snapshot||snapshot.worldVersion!==headState.worldVersion||snapshot.tick!==headRow.tick)return fail('current-rights-unverified');
   const map=new Map(geo.homes.map(x=>[x.homeId,x])),rights=new Map(snapshot.items.map(x=>[x.homeId,x])),rawRights=new Map(batch[1].results.map(x=>[x.home,x])),used=new Set(),out=[];
   for(const h of households.sort((a,b)=>b.memberCount-a.memberCount||a.reference.localeCompare(b.reference))){
    const base={reference:h.reference,basis:h.basis,householdKind:h.kind,memberCount:h.memberCount,actualHouseholdVerified:h.actualHouseholdVerified,actualHouseholdId:h.actualHouseholdId,kinshipVerified:null,actualLifeMembers:h.actualLifeMembers,modelHouseholdComplete:h.actualHouseholdVerified?null:h.complete,currentTenure:null,actualHome:null,actualHouseholdOccupancyVerified:false,matchCandidate:null,modelIncomeIsFunds:false,...zero};
    const result=(code,fields={})=>out.push({...base,code,...fields});
    if(!h.complete){result('model-household-not-all-initialized');continue}
    if(h.conflict){result('canonical-existing-rights-conflict-preserved');continue}
    if(h.knownHome){
     const a=h.canonical,unit=rights.get(h.knownHome),raw=map.get(h.knownHome),members=JSONarr(a.assignedMembers);
     if(a.assignmentId&&a.assignedHome===h.knownHome&&a.assignedCount===h.memberCount&&members?.length===h.memberCount&&members.every(ident)&&identities(members)===identities(h.members)&&unit?.formalPublicOccupancy===true&&a.unitDistrict===headState.originDistrict&&a.registeredGeometrySha===unit.geometrySha&&N(a.registeredBeds)&&a.registeredBeds>=h.memberCount&&unit.verifiedBeds>=h.memberCount){result('existing-public-occupancy-verified',{currentTenure:'public-occupancy',actualHome:h.knownHome,actualHouseholdOccupancyVerified:true,actualBeds:Math.min(a.registeredBeds,unit.verifiedBeds)});continue}
     if(unit?.existingTypedRights>0){result('existing-typed-npc-right-reference-preserved-tenure-unverified',{existingTypedRights:unit.existingTypedRights,existingTypedReceiptBackedLeaseReferences:unit.existingTypedReceiptBackedLeaseReferences});continue}
     // Native market holdings are not inferred from model reference, CID,
     // historical household, registration or an unverified legacy entity ID.
     if(readCanonicalNativeHousingBinding&&raw?.nativeMarketListingExact){
      const p=await readCanonicalNativeHousingBinding(env,{state:h.primaryState,householdId:h.actualHouseholdId,homeId:h.knownHome,worldVersion:headState.worldVersion});
      if(p?.verified===true&&same(p,h.primaryState,['epochId','epochAt','cid','generation','worldVersion'])&&p.householdId===h.actualHouseholdId&&p.homeId===h.knownHome&&['people','npcs'].includes(p.entityKind)&&K(p.entityId)){
       const rows=await readRows(db,nativeSQL,[...bindHead(headState),p.entityKind,p.entityId]),r=rows?.length===1?rows[0]:null,holding=nativeExact(r,raw,headRow.tick);
       const observed=rawRights.get(h.knownHome),oneRight=holding&&observed?.nativeRights===1&&observed.typedRights===0&&observed.titles===(holding.kind==='owner'?1:0)&&observed.activeLeases===(holding.kind==='renter'?1:0)&&observed.otherLeases===0&&observed.births===0&&observed.publicAssignments===0&&observed.registeredCount===0&&observed.popResidents===h.memberCount&&observed.exactResidents===h.memberCount;
       if(holding&&oneRight&&unit?.verifiedBeds>=h.memberCount){result('existing-native-holder-right-verified',{currentTenure:holding.kind,actualHome:h.knownHome,actualHouseholdOccupancyVerified:h.memberCount===1,actualBeds:unit.verifiedBeds,leaseUntilTick:holding.untilTick,unresolvedTypedAddressReferences:observed.typedUnknownAddressRights,otherTypedAddressUncertainty:observed.typedUnknownAddressRights>0});continue}
      }
     }
     result('existing-home-reference-preserved-tenure-unverified');continue
    }
    // Candidate can be offered for planning only; neither a model preference
    // nor canonical intention grants tenancy. Existing owner/renter/birth/
    // expired/ambiguous/registered/occupied references never get reassigned.
    const intent=readTenureIntent?await readTenureIntent(env,{reference:h.reference,basis:h.basis,actualHouseholdVerified:h.actualHouseholdVerified,memberCount:h.memberCount,worldVersion:headState.worldVersion,originDistrict:headState.originDistrict}):null;
    if(!intent||intent.verified!==true||intent.reference!==h.reference||intent.memberCount!==h.memberCount||intent.worldVersion!==headState.worldVersion||!['rent','buy','public'].includes(intent.kind)||(!h.actualHouseholdVerified&&intent.designOnly!==true)){result('tenure-choice-unverified');continue}
    const options=snapshot.items.filter(x=>!used.has(x.homeId)&&x.verifiedBeds>=h.memberCount&&(intent.kind==='public'?x.publicInitialEligibilityNeedsSpecificLegalApproval===true:x.privateRentOrPurchaseNeedsOriginalTransaction===true)).sort((a,b)=>a.verifiedBeds-b.verifiedBeds||a.homeId.localeCompare(b.homeId));
    let picked=null,quote=null;for(const x of options){
     if(intent.kind!=='public'&&readOriginalMarketQuote){const r=await readOriginalMarketQuote(env,{homeId:x.homeId,district:x.district,worldVersion:headState.worldVersion,tick:headRow.tick,kind:intent.kind});if(r?.verified!==true||r.homeId!==x.homeId||r.worldVersion!==headState.worldVersion||r.tick!==headRow.tick||r.kind!==intent.kind||r.currency!=='联邦币'||!N(r.amount)||r.amount<1||intent.kind==='rent'&&(!N(r.termShifts)||r.termShifts<1))continue;quote={currency:r.currency,amount:r.amount,termShifts:r.termShifts??null}}
     picked=x;break
    }
    if(!picked){result('no-current-verified-unit-with-required-beds');continue}
    used.add(picked.homeId);
    result('existing-unit-matched-for-review-only',{matchCandidate:{homeId:picked.homeId,verifiedBeds:picked.verifiedBeds,district:picked.district,geometrySha:picked.geometrySha,requestedTenure:intent.kind,physicallyFits:true,tenureIntentIsModelOnly:!h.actualHouseholdVerified||intent.designOnly===true,quote:quote??null,quoteVerified:!!quote,nextOwner:intent.kind==='public'?'specific-signed-public-occupancy-owner':'original-market-transaction-owner',actualVacancy:null,actualOccupancy:null,reservation:false}});
   }
   // Read-only final fence: no candidate should survive a newer world write.
   const fin=await db.prepare(headSQL).bind(...bindHead(headState)).first();if(fin?.version!==headState.worldVersion||fin.tick!==headRow.tick||fin.worldMs!==headState.processedWorldMs)return fail('world-changed-before-housing-result');
   const value={ok:true,contract:'initialized-household-existing-housing-link-v1',epochId:headState.epochId,epochAt:headState.epochAt,worldVersion:headState.worldVersion,processedWorldMs:headState.processedWorldMs,originDistrict:headState.originDistrict,physicalShardDigest:snapshot.shardDigest,households:out,actorStatus,matchedReviewOnly:out.filter(x=>x.matchCandidate).length,currentPublicOccupancyVerified:out.filter(x=>x.currentTenure==='public-occupancy'&&x.actualHouseholdOccupancyVerified).length,currentNativeRenterHolders:out.filter(x=>x.currentTenure==='renter').length,currentNativeOwnerHolders:out.filter(x=>x.currentTenure==='owner').length,currentTypedReferenceHouseholds:out.filter(x=>x.existingTypedRights>0).length,currentVerifiedTypedRenterHolders:null,readOnly:true,writes:0,...zero};
   return {...value,linkDigest:await hash(value)};
  }catch{return fail('housing-link-read-unavailable')}
 }
}
