// R850 source-only callback adapter for #762 formal MATERIALIZED NPC day plans.
// No HTTP, cron, writes, physical occupancy, employment, movement or payment
// authority. Compact modeled activities are never substituted for canonical
// member/household/assignment evidence.
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {openVerifiedResidentialGeometryCatalogue,residentialRegistrationAuthority,residentialGeometryProofSha} from './world63-residential-unit-registration.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from './world63-residential-live-topology.mjs';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
import {readFormalJobChoice,formalJobReadAuthority} from './world63-formal-job-choice-owner.mjs';
import {formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
export const formalDayPlanReadAuthority=Symbol('canonical generated NPC pending-plan read owner');
export const dayPlanReadBatchLimit=4;
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const K=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const CID=x=>typeof x==='string'&&/^npc-cid-[a-f0-9]{64}$/.test(x);
const equal=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const pinKeys=['epochId','epochAt','worldVersion','worldMs'];
const scopeKeys=[...pinKeys,'ordinal','cid','generation','populationReference','memberRevision','day','district','householdId','homeId'];
const picked=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const DAY=86400000,OFFSET=28800000,day=ms=>Math.floor((ms+OFFSET)/DAY);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const no=code=>({ok:false,code,writes:0,dispatchAllowed:false,authorizesMovement:false,authorizesEmployment:false,authorizesAttendance:false,authorizesPayment:false,actualActivity:null});
const headSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt
 FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const readHead=db=>db.prepare(headSQL).first();
const valid=(s)=>s&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.ordinal,1)&&s.ordinal<=25000000&&CID(s.cid)&&s.generation===1&&K(s.populationReference)&&N(s.memberRevision,1)&&s.day===day(s.worldMs)&&[s.district,s.householdId,s.homeId].every(K);
const memberSQL=`SELECT state_hash hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=1 AND revision=?`;
async function canonical(db,s){
 if(!valid(s)||!equal(await readHead(db),s,pinKeys))return null;
 const a=await readUnifiedGeneratedAdmission(db,s,unifiedGeneratedAdmissionAuthority),m=await readFormalPopMember(db,s,formalPopDurableAuthority);
 if(!a?.formalRangeAdmitted||!a.materializationOpen||!a.materialized||a.registeredCid!==s.cid||a.registeredGeneration!==1||a.overlayRevision!==s.memberRevision||
  !m?.materialized||m.sourceKind!=='generated-npc'||m.registeredCid!==s.cid||m.registeredGeneration!==1||m.populationReference!==s.populationReference||m.overlayRevision!==s.memberRevision||
  !['active','injured','recovering'].includes(m.current?.lifeState)||m.current.district!==s.district||m.current.household!==s.householdId||m.current.homeId!==s.homeId)return null;
 const hash=(await get(db,memberSQL,s.epochId,s.epochAt,s.ordinal,s.cid,s.memberRevision))?.hash;
 return H(hash)&&equal(await readHead(db),s,pinKeys)?{a,m,hash}:null;
}
const sameCanonical=(a,b)=>!!a&&!!b&&a.hash===b.hash&&a.a.rangeApprovalId===b.a.rangeApprovalId&&a.m.overlayRevision===b.m.overlayRevision;
// Exact original consumed residence event + immutable family assignment +
// actual stable address. A household still has to close under current rows;
// a registration alone, room position, or historical move is never enough.
const homeSQL=`SELECT f.assignment_id,f.decision_receipt,f.member_count,u.home_id,u.door_id,u.floor,u.room,u.floor_key,
 u.legacy_market_unit,u.legacy_market_floor,u.verified_sleeping_places,u.city,u.district,u.geometry_sha,u.catalogue_proof_sha,
 e.request_id residence_request,m.state_hash
 FROM society_pop_members m JOIN world63_residential_family_assignment_v1 f ON f.epoch_id=m.epoch_id AND f.epoch_at=m.epoch_at
 AND f.home_id=json_extract(m.current_json,'$.homeId') AND f.household_id=json_extract(m.current_json,'$.household')
 JOIN world63_residential_unit_registration_v1 u ON u.epoch_id=f.epoch_id AND u.epoch_at=f.epoch_at AND u.home_id=f.home_id
 JOIN society_pop_events e ON e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at AND e.ordinal=m.ordinal AND e.cid=m.cid AND e.generation=m.generation
 AND e.event_type='residence' AND e.world_version=f.world_version AND e.world_ms=f.world_ms AND e.revision<=m.revision
 JOIN society_pop_authority_proofs p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id
 WHERE m.epoch_id=?1 AND m.epoch_at=?2 AND m.ordinal=?3 AND m.cid=?4 AND m.generation=1 AND m.revision=?5 AND m.state_hash=?6
 AND m.source_kind='generated-npc' AND f.home_id=?7 AND f.household_id=?8 AND u.district=?9
 AND e.world_version<=?10 AND e.world_ms<=?11 AND u.world_version<=f.world_version AND f.member_count<=u.verified_sleeping_places
 AND e.world_version<=m.world_version AND e.world_ms<=m.last_world_ms
 AND json_extract(e.payload_json,'$.type')='residence' AND json_extract(e.payload_json,'$.data.homeId')=f.home_id
 AND json_extract(e.payload_json,'$.data.district')=u.district AND json_extract(e.next_state_json,'$.homeId')=f.home_id
 AND json_extract(e.next_state_json,'$.household')=f.household_id
 AND p.kind='event' AND p.authority_domain='formal-residence' AND p.consumed_request='event:'||e.request_id
 AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation AND p.world_version=e.world_version
 AND p.expected_revision=e.expected_revision AND p.payload_hash=e.payload_hash
 AND NOT EXISTS(SELECT 1 FROM society_pop_events z WHERE z.epoch_id=e.epoch_id AND z.epoch_at=e.epoch_at AND z.ordinal=e.ordinal
  AND z.revision>e.revision AND z.event_type IN ('residence','household'))
 AND (SELECT count(*) FROM json_each(f.members_json) j WHERE json_extract(j.value,'$.ordinal')=m.ordinal
  AND json_extract(j.value,'$.cid')=m.cid AND json_extract(j.value,'$.generation')=m.generation
  AND json_extract(j.value,'$.revision')=e.expected_revision AND json_extract(j.value,'$.stateHash')=e.prior_state_hash)=1
 AND f.member_count=json_array_length(f.members_json)
 AND f.member_count=(SELECT count(DISTINCT x.ordinal) FROM json_each(f.members_json) j JOIN society_pop_members x
  ON x.epoch_id=f.epoch_id AND x.epoch_at=f.epoch_at AND x.ordinal=json_extract(j.value,'$.ordinal')
  AND x.cid=json_extract(j.value,'$.cid') AND x.generation=json_extract(j.value,'$.generation')
  WHERE x.source_kind='generated-npc' AND x.generation=1 AND x.revision>=json_extract(j.value,'$.revision')
  AND json_extract(x.current_json,'$.homeId')=f.home_id AND json_extract(x.current_json,'$.household')=f.household_id)
 LIMIT 2`;
const exactRows=async(db,sql,...args)=>{const r=await db.prepare(sql).bind(...args).all();return r?.success!==false&&Array.isArray(r?.results)&&r.results.length===1?r.results[0]:null};
const readHome=(db,s,c)=>exactRows(db,homeSQL,s.epochId,s.epochAt,s.ordinal,s.cid,s.memberRevision,c.hash,s.homeId,s.householdId,s.district,s.worldVersion,s.worldMs);
const sameHome=(a,b)=>!!a&&!!b&&JSON.stringify(a)===JSON.stringify(b);
// The original job choice is nonbinding unless a formal appointment proof
// was consumed. Even then, fresh worksite authorization is independently
// required to form a pending intent; no attendance/wage approval here.
const workSQL=`SELECT j.request_id,j.post_receipt,j.site_id,j.shift_start,j.shift_end,j.worksite_receipt,
 j.employer_id,j.role_key,j.sector,j.firm_key,e.request_id appointment_request
 FROM society_pop_members m JOIN world63_formal_job_choice_receipts j ON j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=m.generation
 JOIN society_pop_events e ON e.epoch_id=j.epoch_id AND e.epoch_at=j.epoch_at AND e.ordinal=j.ordinal AND e.cid=j.cid AND e.generation=j.generation
 AND e.event_type='appointment' AND e.expected_revision=j.member_revision AND e.revision<=m.revision
 JOIN society_pop_authority_proofs p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id
 WHERE m.epoch_id=?1 AND m.epoch_at=?2 AND m.ordinal=?3 AND m.cid=?4 AND m.generation=1 AND m.revision=?5 AND m.state_hash=?6
 AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active'
 AND j.choice='apply' AND j.outcome='candidate-selected' AND j.world_version<=e.world_version AND j.world_ms<=e.world_ms
 AND e.world_version<=?7 AND e.world_ms<=?8 AND j.shift_start<j.shift_end AND j.shift_end>?8
 AND json_extract(m.current_json,'$.occupation.assignmentId')=json_extract(e.payload_json,'$.data.assignmentId')
 AND json_extract(m.current_json,'$.occupation.employerId')=j.employer_id AND json_extract(m.current_json,'$.occupation.roleKey')=j.role_key
 AND json_extract(m.current_json,'$.occupation.sector')=j.sector
 AND json_extract(e.next_state_json,'$.occupation.assignmentId')=json_extract(m.current_json,'$.occupation.assignmentId')
 AND json_extract(e.payload_json,'$.data.employerId')=j.employer_id AND json_extract(e.payload_json,'$.data.roleKey')=j.role_key
 AND json_extract(e.payload_json,'$.data.sector')=j.sector AND json_extract(e.payload_json,'$.type')='appointment'
 AND p.kind='event' AND p.authority_domain='formal-employment' AND p.consumed_request='event:'||e.request_id
 AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation AND p.world_version=e.world_version
 AND p.expected_revision=e.expected_revision AND p.payload_hash=e.payload_hash
 AND NOT EXISTS(SELECT 1 FROM society_pop_events z WHERE z.epoch_id=e.epoch_id AND z.epoch_at=e.epoch_at AND z.ordinal=e.ordinal
 AND z.revision>e.revision AND z.event_type IN ('leave','appointment')) LIMIT 2`;
const readWork=(db,s,c)=>exactRows(db,workSQL,s.epochId,s.epochAt,s.ordinal,s.cid,s.memberRevision,c.hash,s.worldVersion,s.worldMs);
const selectionSQL=`SELECT request_id,firm_key,role_key,role_index,post_receipt FROM world63_formal_job_choice_receipts
 WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=1 AND member_revision=? AND world_version=? AND world_ms=?
 AND outcome='candidate-selected' AND choice='apply' AND shift_start>? AND shift_end>shift_start LIMIT 2`;
const partitionPins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','receiptId'];
const partitionOK=(p,q)=>p?.ok===true&&p.contract==='formal-population-simulation-partition-v1'&&p.rightsAuthority===false&&equal(p,q,partitionPins)&&p.worldVersion===q.worldVersion&&p.processedWorldMs===q.processedWorldMs&&H(p.stateId)&&H(p.stateHash)&&H(p.currentOverlayDigest)&&N(p.firstOrdinal,1)&&N(p.count,1)&&p.count<=512&&p.lastOrdinal===p.firstOrdinal+p.count-1&&p.lastOrdinal<=25000000&&Array.isArray(p.currentOverlayOrdinals)&&p.currentOverlayOrdinals.length<=p.count&&p.currentOverlayOrdinals.every((n,i,a)=>N(n,p.firstOrdinal)&&n<=p.lastOrdinal&&(!i||n>a[i-1]));
const partSame=(a,b)=>equal(a,b,[...partitionPins,'stateId','stateHash','currentOverlayDigest','worldVersion','processedWorldMs','firstOrdinal','lastOrdinal'])&&JSON.stringify(a.currentOverlayOrdinals)===JSON.stringify(b.currentOverlayOrdinals);
const requestFields=['stateId','currentOverlayDigest','worldVersion','processedWorldMs'];
export function createFormalDayPlanReadAdapter({geometryCatalogueRaw, stateOwner, readCurrentWorksite}={}){
 let catalogue;
 const getCatalogue=()=>catalogue??=openVerifiedResidentialGeometryCatalogue(geometryCatalogueRaw,residentialRegistrationAuthority);
 function readers(env,authority){
  if(authority!==formalDayPlanReadAuthority||!env?.XILE_DB?.prepare)return null;
  const db=env.XILE_DB;
  return Object.freeze({
   async readVerifiedHome(s){
    try{const c=await canonical(db,s);if(!c)return null;const row=await readHome(db,s,c),cat=await getCatalogue();
     if(!row||!cat||row.catalogue_proof_sha!==residentialGeometryProofSha||!K(row.decision_receipt))return null;
     const model=await cat.get(s.homeId);if(!model||model.geometrySha!==row.geometry_sha||model.door!==row.door_id||model.floor!==row.floor||model.room!==row.room||model.floorKey!==row.floor_key||model.legacyMarketUnit!==row.legacy_market_unit||model.legacyMarketFloor!==row.legacy_market_floor||model.city!==row.city||model.district!==row.district)return null;
     const live=await readResidentialWorldGeometry(env,s,residentialWorldGeometryAuthority);
     if(!live||!equal(live,s,pinKeys))return null;
     const g=await verifyRegisteredFloorGeometry(live.map,model,s);
     if(!g?.verified||g.geometrySha!==row.geometry_sha||g.sleepingPlacesVerified<row.member_count||g.sleepingPlacesVerified<row.verified_sleeping_places||!g.currentlyResidential||!g.safeDoorAndStairs)return null;
     const after=await canonical(db,s);if(!sameCanonical(c,after)||!sameHome(row,await readHome(db,s,after))||!equal(await readHead(db),s,pinKeys))return null;
     return {...picked(s,scopeKeys),source:'formal-residence-household-owner',committed:true,receiptId:row.decision_receipt,siteId:row.door_id,currentHomeVerified:true,actualOccupancy:null,authorizesOwnership:false};
    }catch{return null}
   },
   async readVerifiedWorkShift(s){
    try{if(typeof readCurrentWorksite!=='function')return null;const c=await canonical(db,s);if(!c||!c.m.current.occupation)return null;const row=await readWork(db,s,c);if(!row||!K(row.appointment_request)||!K(row.site_id)||!K(row.worksite_receipt)||!K(row.post_receipt))return null;
     const occupation=c.m.current.occupation,proof={...picked(s,scopeKeys),assignmentId:occupation.assignmentId,employerId:occupation.employerId,roleKey:occupation.roleKey,siteId:row.site_id,from:row.shift_start,to:row.shift_end,worksiteReceipt:row.worksite_receipt,postReceipt:row.post_receipt};
     const found=await readCurrentWorksite(env,proof);
     if(!found||found.source!=='formal-worksite-shift-owner'||found.committed!==true||found.currentlyRevalidated!==true||found.actualSiteVerified!==true||found.slotReserved!==true||found.legacyWindowClear!==true||!equal(found,proof,Object.keys(proof)))return null;
     const after=await canonical(db,s);if(!sameCanonical(c,after)||!sameHome(row,await readWork(db,s,after))||!equal(await readHead(db),s,pinKeys))return null;
     return {...proof,source:'formal-employment-shift-owner',committed:true,receiptId:row.appointment_request,canSchedule:true,actualAttendance:null,authorizesPayment:false};
    }catch{return null}
   },
   async readVerifiedJobCandidate(s){
    try{const c=await canonical(db,s);if(!c||c.m.current.occupation!==null||c.m.current.lifeState!=='active')return null;
     const row=await exactRows(db,selectionSQL,s.epochId,s.epochAt,s.ordinal,s.cid,s.memberRevision,s.worldVersion,s.worldMs,s.worldMs);
     if(!row)return null;const q={...s,requestId:row.request_id,firmKey:row.firm_key,roleIndex:row.role_index,roleKey:row.role_key,postReceipt:row.post_receipt};
     const result=await readFormalJobChoice(db,q,formalJobReadAuthority),contract=result?.selectionContract;
     if(result?.ok!==true||result.decision!=='candidate-selected'||result.currentlyRevalidated!==true||result.authorizesEmployment!==false||contract?.requiresFreshDomainRevalidation!==true||!equal(contract,s,['epochId','epochAt','ordinal','cid','generation','worldVersion']))return null;
     const after=await canonical(db,s);if(!sameCanonical(c,after)||!equal(await readHead(db),s,pinKeys))return null;
     return {...picked(s,scopeKeys),source:'formal-job-choice-owner',committed:true,receiptId:row.request_id,decision:result.decision,currentlyRevalidated:true,authorizesEmployment:false,selectionContract:contract};
    }catch{return null}
   },
   // No current formal generated school enrollment or household purchase
   // approval owner is wired. Model age / budget intentions aren't such proof.
   readVerifiedSchoolSession:async()=>null,
   readVerifiedShoppingNeed:async()=>null
  });
 }
 async function readBatch(env,q,cursor,authority){
  if(authority!==formalDayPlanReadAuthority||!stateOwner?.readInitializedPartition||!env?.XILE_DB?.prepare||!q||!K(q.epochId)||!N(q.epochAt,1)||!N(q.worldVersion,1)||!N(q.processedWorldMs,q.epochAt)||!partitionPins.slice(2).every(k=>H(q[k])))return no('partition-owner-required');
  try{
   const db=env.XILE_DB,scope={epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.processedWorldMs};if(!equal(await readHead(db),scope,pinKeys))return no('world-head-changed');
   const p=await stateOwner.readInitializedPartition(env,q,formalPopulationStateAuthority);if(!partitionOK(p,q))return no('verified-partition-unavailable');
   if(cursor!==null&&cursor!==undefined&&(!equal(cursor,p,requestFields)||!N(cursor.afterOrdinal,p.firstOrdinal)||cursor.afterOrdinal>p.lastOrdinal||!p.currentOverlayOrdinals.includes(cursor.afterOrdinal)))return no('cursor-changed');
   const from=cursor?.afterOrdinal??p.firstOrdinal-1,selected=p.currentOverlayOrdinals.filter(n=>n>from).slice(0,dayPlanReadBatchLimit),requests=[];let unavailable=0;
   for(const ordinal of selected){
    const m=await readFormalPopMember(db,{...scope,ordinal},formalPopDurableAuthority);
    const a=await readUnifiedGeneratedAdmission(db,{...scope,ordinal},unifiedGeneratedAdmissionAuthority);
    if(!m?.materialized||m.sourceKind!=='generated-npc'||!CID(m.registeredCid)||m.registeredGeneration!==1||!a?.materializationOpen||!a.formalRangeAdmitted||!a.materialized||a.registeredCid!==m.registeredCid||a.overlayRevision!==m.overlayRevision)return no('canonical-overlay-unverified');
    if(!['active','injured','recovering'].includes(m.current?.lifeState)||![m.current.district,m.current.household,m.current.homeId].every(K)){unavailable++;continue}
    const s={...scope,ordinal,cid:m.registeredCid,generation:1,populationReference:m.populationReference,memberRevision:m.overlayRevision,day:day(scope.worldMs),district:m.current.district,householdId:m.current.household,homeId:m.current.homeId};
    const c=await canonical(db,s);if(!c)return no('canonical-overlay-unverified');
    const requestId='day-plan-'+await sha([s.epochId,s.epochAt,s.ordinal,s.cid,s.generation,s.memberRevision,s.worldVersion,s.worldMs]);
    requests.push(Object.freeze({...picked(s,[...pinKeys,'ordinal','cid','generation','populationReference']),requestId}));
   }
   const after=await stateOwner.readInitializedPartition(env,q,formalPopulationStateAuthority);
   if(!partitionOK(after,q)||!partSame(p,after)||!equal(await readHead(db),scope,pinKeys))return no('partition-or-world-changed');
   const last=selected.at(-1),more=last!=null&&p.currentOverlayOrdinals.some(n=>n>last);
   return {...no('pending-canonical-read-only'),ok:true,code:'pending-canonical-read-only',internalOnly:true,examined:selected.length,unavailable,requests:Object.freeze(requests),nextCursor:more?Object.freeze({...picked(p,requestFields),afterOrdinal:last}):null,compactActivityAuthority:false};
  }catch{return no('partition-source-unavailable')}
 }
 return Object.freeze({readers,readBatch});
}
