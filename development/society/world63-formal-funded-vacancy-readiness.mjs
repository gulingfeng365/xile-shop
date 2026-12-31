// #986 preflight: server-only, read-only evidence classification. Never
// creates a vacancy certificate, selects an NPC, reserves cash or posts wages.
// The existing #986 three independent signed owner provider remains sole
// prospective source of a funded certificate, with separate authorization.
import {readEntryPlayerShopDemand,formalEntryEmployerAuthority} from './world63-formal-entry-employer-owner.mjs';
import {formalFundedVacancySchemaHash,formalFundedVacancyAuthority} from './world63-formal-funded-vacancy-provider.mjs';
export const formalFundedVacancyReadinessAuthority=Symbol('formal funded vacancy readiness only');
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=160;
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),max=128;
const obligations=['world63_npc_wage_reservations','world63_npc_wage_reservation_releases','world63_npc_work_completion','society_npc_economic_authorizations'];
const needed=['society_world','society_entities','society_receipts','users','world63_formal_job_choice_receipts','society_pop_members'];
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canonical):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]))):x;
const serial=x=>JSON.stringify(canonical(x)),parse=s=>{try{return JSON.parse(s)}catch{return null}};
const unknown={actualAvailableVacancies:null,approvedPayrollBudget:null,currentAttendance:null,verifiedVacancySlots:0,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false,writes:0};
const fail=reason=>({ok:false,reason,...unknown});
const HEAD=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,json_extract(w.body,'$.tick') tick,
 e.request_id epochId,e.world_ms epochAt,
 json_extract(w.body,'$.works') works,json_extract(w.body,'$.development') development,json_extract(w.body,'$.routines') routines
 FROM society_world w CROSS JOIN(SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const FIRM=`SELECT entity_id firmKey,revision,body FROM society_entities f WHERE f.kind='firms'
 AND json_type(body,'$.sector')='integer' AND json_extract(body,'$.sector')=6
 AND json_type(body,'$.city')='integer' AND json_extract(body,'$.city') BETWEEN 0 AND 62
 AND entity_id=CAST(json_extract(body,'$.city')*12+6 AS TEXT)
 AND json_type(body,'$.owner')='null' AND COALESCE(json_extract(body,'$.privateOwner'),0)=0 AND COALESCE(json_extract(body,'$.publicOffice'),0)=0`;
// Fetch only a bounded set of existing recorded target posts and the necessary
// scalar facts. Actor/CID/ordinal and raw receipts never leave the server audit.
const POST_SQL=`WITH h AS(${HEAD}),f AS(${FIRM})
 SELECT f.firmKey,f.revision,json_extract(f.body,'$.city') city,json_extract(f.body,'$.name') name,
 json_type(f.body,'$.open')='true' opened,json_type(f.body,'$.hiring')='true' hiring,COALESCE(json_extract(f.body,'$.sealed'),0) sealed,
 CASE WHEN json_type(f.body,'$.cash') IN ('integer','real') THEN json_extract(f.body,'$.cash') END cash,CASE WHEN json_type(f.body,'$.stock') IN ('integer','real') THEN json_extract(f.body,'$.stock') END stock,
 CASE WHEN json_type(f.body,'$.staff')='array' THEN json_array_length(f.body,'$.staff') END staffCount,
 j.type postType,j.value post,(SELECT COUNT(*) FROM json_each(f.body,'$.formalPopPosts') k WHERE json_extract(CASE WHEN k.type='object' THEN k.value END,'$.requestId')=json_extract(CASE WHEN j.type='object' THEN j.value END,'$.requestId')) offerCount,
 (SELECT COUNT(*) FROM json_each(f.body,'$.formalPopPosts') k WHERE json_extract(CASE WHEN k.type='object' THEN k.value END,'$.demandProof.reference')=json_extract(CASE WHEN j.type='object' THEN j.value END,'$.demandProof.reference')) demandCount,
 r.command,r.delta,r.version receiptVersion,r.world_ms receiptWorldMs,
 EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts z WHERE z.epoch_id=h.epochId AND z.epoch_at=h.epochAt AND z.outcome='candidate-selected' AND (z.ordinal=json_extract(CASE WHEN j.type='object' THEN j.value END,'$.ordinal') OR z.post_receipt=json_extract(CASE WHEN j.type='object' THEN j.value END,'$.requestId'))) selected,
 EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts z LEFT JOIN society_pop_members m ON m.epoch_id=z.epoch_id AND m.epoch_at=z.epoch_at AND m.ordinal=z.ordinal AND m.cid=z.cid AND m.generation=z.generation
 WHERE z.epoch_id=h.epochId AND z.epoch_at=h.epochAt AND z.outcome='candidate-selected' AND z.firm_key=f.firmKey AND z.role_key='base:0' AND (m.ordinal IS NULL OR json_type(m.current_json,'$.occupation') IS NULL OR (json_extract(m.current_json,'$.occupation.roleKey')='base:0' AND json_extract(m.current_json,'$.occupation.employerId')=z.employer_id))) occupiedOrUnknown,
 n.revision legacyRevision,CASE WHEN json_type(n.body,'$.coverUntil') IN ('integer','real') THEN json_extract(n.body,'$.coverUntil') END legacyCoverUntil
 FROM f CROSS JOIN h JOIN json_each(f.body,'$.formalPopPosts') j
 LEFT JOIN society_receipts r ON r.actor=json_extract(CASE WHEN j.type='object' THEN j.value END,'$.employerUid') AND r.request_id=json_extract(CASE WHEN j.type='object' THEN j.value END,'$.requestId')
 LEFT JOIN society_entities n ON n.kind='npcs' AND n.entity_id=CAST(CAST(f.firmKey AS INTEGER)*5 AS TEXT)
 WHERE json_type(f.body,'$.formalPopPosts')='array' ORDER BY f.firmKey,json_extract(CASE WHEN j.type='object' THEN j.value END,'$.requestId') LIMIT ${max+1}`;
const FIRM_COUNT=`WITH f AS(${FIRM}) SELECT COUNT(*) total,
 COALESCE(SUM(CASE WHEN json_type(body,'$.open')='true' AND json_type(body,'$.hiring')='true' AND COALESCE(json_extract(body,'$.sealed'),0)=0 THEN 1 ELSE 0 END),0) advertising,
 COALESCE(SUM(CASE WHEN json_type(body,'$.formalPopPosts') IS NOT NULL AND json_type(body,'$.formalPopPosts')<>'array' THEN 1 ELSE 0 END),0) malformed
 FROM f`;
async function schema(db){
 const a=await all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+[...needed,...obligations].map(()=>'?').join(',')+")",...[...needed,...obligations]);
 const have=new Set(a.map(x=>x.name));const missingCore=needed.filter(k=>!have.has(k)),missingObligations=obligations.filter(k=>!have.has(k));
 const fundedHash=await formalFundedVacancySchemaHash(db,formalFundedVacancyAuthority);
 return {missingCore,missingObligations,candidateHoldSchemaDigest:H(fundedHash)?fundedHash:null};
}
async function snapshot(db){
 const h=await get(db,HEAD),firms=await get(db,FIRM_COUNT),rows=await all(db,POST_SQL);
 if(!h||!N(h.worldVersion)||h.worldVersion<1||!N(h.worldMs)||!N(h.tick)||!K(h.epochId)||!N(h.epochAt)||!firms||!N(firms.total)||firms.total>63||!N(firms.advertising)||firms.advertising>firms.total||!N(firms.malformed)||firms.malformed||!Array.isArray(rows)||rows.length>max)throw Error('invalid readiness snapshot');
 return {h,firms,rows};
}
// The funded provider checks *all* posts of this firm before accepting
// a shift. Inspect the same bounded snapshot, including unsupported sources.
// Half-open shifts can touch. Ambiguous or malformed schedules cannot qualify.
function schedules(rows){
 const byFirm=new Map();
 for(const row of rows){
  if(!byFirm.has(row.firmKey))byFirm.set(row.firmKey,[]);
  byFirm.get(row.firmKey).push(row.postType==='object'?parse(row.post):null);
 }
 return (firm,p)=>byFirm.get(firm).every(q=>
  K(q?.requestId)&&K(q.siteId)&&N(q.ordinal)&&N(q.shiftStart)&&N(q.shiftEnd)&&q.shiftStart<q.shiftEnd&&
  (q.requestId===p.requestId||(q.siteId!==p.siteId&&q.ordinal!==p.ordinal)||
   q.shiftEnd<=p.shiftStart||p.shiftEnd<=q.shiftStart));
}
function record(row,h,B){
 const p=parse(row.post),c=parse(row.command);if(row.postType!=='object'||!p||!c||row.offerCount!==1||row.demandCount!==1||!N(row.revision)||row.revision>h.worldVersion||!N(row.city)||row.city>62||row.firmKey!==String(row.city*12+6)||row.name!==B.address(row.city,6)?.name||
 p.source!=='world63-formal-npc-entry-employer-v1'||p.employerUid!=='npc-entry-employer:'+row.firmKey||!K(p.requestId)||!N(p.ordinal)||p.ordinal<1||p.ordinal>25000000||p.baseRole!==0||p.roleKey!=='base:0'||!K(p.siteId)||!K(p.rangeApprovalId)||!N(p.issuedAt)||p.issuedAt>h.worldMs||
 !N(p.shiftStart)||p.shiftEnd-p.shiftStart!==B.shiftMs||!N(p.shiftEnd)||p.budgetPlan?.kind!=='conditional-entry-earmark-no-wage-claim'||!N(p.budgetPlan.amount)||p.budgetPlan.amount<1||p.demandProof?.source!=='player-shop-ledger-v1'||!K(p.demandProof.reference)||
 c.type!=='works'||c.op!=='formal-post-generated'||c.request!==p.requestId||c.firm!==Number(row.firmKey)||c.roleIndex!==0||c.roleKey!==p.roleKey||c.ordinal!==p.ordinal||c.city!==row.city||c.rangeApprovalId!==p.rangeApprovalId||c.shiftStart!==p.shiftStart||c.shiftEnd!==p.shiftEnd||c.demandReceiptId!==p.demandProof.reference||
 row.delta!==0||!N(row.receiptVersion)||row.receiptVersion>row.revision||row.receiptWorldMs!==p.issuedAt||![0,1].includes(row.selected)||![0,1].includes(row.occupiedOrUnknown))return null;
 return p;
}
function legacyFree(B,world,row,p){
 const actor=B.identity('civic-'+Number(row.firmKey)*5);
 if(!actor||actor.index!==Number(row.firmKey)*5||!N(row.legacyRevision)||row.legacyRevision>world.worldVersion||!N(row.legacyCoverUntil)||row.legacyCoverUntil>world.tick)return false;
 const routines=world.routines==null?{}:parse(world.routines);if(!routines||typeof routines!=='object'||Array.isArray(routines))return false;
 let t=p.shiftStart;for(let i=0;i<32&&t<p.shiftEnd;i++){const phase=B.routinePhase(actor,t,B.delayAt(routines[actor.id],t));if(!phase||[0,1].includes(phase.index)||!Number.isFinite(phase.remainingMs))return false;t+=Math.max(1,Math.ceil(phase.remainingMs))}
 return t>=p.shiftEnd;
}
export async function readFormalFundedVacancyReadiness(db,{mapBindings:B}={},authority){
 if(authority!==formalFundedVacancyReadinessAuthority||!db?.prepare||!B||!['address','jobAt','identity','routinePhase','delayAt','expand','region','simulate','workplaceSpace'].every(k=>typeof B[k]==='function')||B.towns?.length!==63||!N(B.shiftMs)||B.shiftMs===0)return fail('readiness-authority');
 try{
  const s=await schema(db);if(s.missingCore.length)return {...fail('formal-source-schema-missing'),missingCore:s.missingCore,missingWageObligationTables:s.missingObligations};
  const first=await snapshot(db),{h,firms,rows}=first;
  const counts={recordedTargetPosts:rows.length,recordedAlreadySelectedPosts:0,unsupportedDemandSourcePosts:0,exactRecordedPostReceipts:0,selectedPosts:0,expiredOrStartedPosts:0,scheduleBlockedPosts:0,openFutureUnselectedPosts:0,verifiedActualPurchaseDemand:0,physicalStationCompatible:0,clearLegacySchedule:0,cashCanCoverQuotedWage:0,allReadOnlyPrereqs:0,malformedOrUnsupportedPosts:0,occupiedOrUnknownPosts:0,unverifiedDemand:0};
  const verified=[],available=schedules(rows);let map;
  for(const row of rows){if(row.selected===1)counts.recordedAlreadySelectedPosts++;const raw=parse(row.post);
   if(row.postType==='object'&&K(raw?.demandProof?.source)&&raw.demandProof.source!=='player-shop-ledger-v1'){counts.unsupportedDemandSourcePosts++;continue}
   const p=record(row,h,B);if(!p){counts.malformedOrUnsupportedPosts++;continue}counts.exactRecordedPostReceipts++;
   if(row.selected===1){counts.selectedPosts++;continue}if(p.shiftStart<=h.worldMs){counts.expiredOrStartedPosts++;continue}
   if(!available(row.firmKey,p)){counts.scheduleBlockedPosts++;continue}
   if(row.opened!==1||row.hiring!==1||row.sealed!==0||row.staffCount!==0||row.occupiedOrUnknown!==0||p.shiftStart-h.worldMs>86400000){counts.occupiedOrUnknownPosts++;continue}
   counts.openFutureUnselectedPosts++;const quote=B.jobAt({sector:6,city:row.city},0);
   if(!quote||!N(quote.pay)||quote.pay!==p.budgetPlan.amount||quote.requires!==0)continue;
   const demand=await readEntryPlayerShopDemand(db,{firmKey:row.firmKey,demandReceiptId:p.demandProof.reference},{version:h.worldVersion},{now:h.worldMs},formalEntryEmployerAuthority);
   if(!demand||serial(demand)!==serial(p.demandProof)){counts.unverifiedDemand++;continue}counts.verifiedActualPurchaseDemand++;verified.push({firmKey:row.firmKey,reference:p.demandProof.reference,demand});
   if(!map){const read=x=>{if(x==null)return {};const o=parse(x);if(!o||typeof o!=='object'||Array.isArray(o))throw Error('invalid map state');return o};map=B.expand(B.region(B.simulate(0)),0,()=>{});map.syncWorks(read(h.works));map.syncSites(read(h.development))}
   const space=B.workplaceSpace(map,'district-'+row.city+'-6',1),stations=space?.stations?.filter(st=>st.id===p.siteId&&st.key==='base-0'&&st.kind==='staff'&&st.capacity===1&&st.roles.includes('base:0'))??[];
   const physical=space?.scope==='world63-workplace-v1'&&space.formalPresence===false&&space.city===row.city&&space.sector===6&&space.plotId==='district-'+row.city+'-6'&&space.floor===1&&stations.length===1;
   if(physical)counts.physicalStationCompatible++;
   const legacy=legacyFree(B,h,row,p);if(legacy)counts.clearLegacySchedule++;
   const cash=N(row.cash)&&row.cash>=quote.pay&&N(row.stock)&&row.stock>=1;if(cash)counts.cashCanCoverQuotedWage++;
   if(physical&&legacy&&cash)counts.allReadOnlyPrereqs++;
  }
  // Neither the current source shape nor its exact owner interpretation may
  // change while map/receipt proofs are evaluated. Never cache prior evidence.
  for(const v of verified){const fresh=await readEntryPlayerShopDemand(db,{firmKey:v.firmKey,demandReceiptId:v.reference},{version:h.worldVersion},{now:h.worldMs},formalEntryEmployerAuthority);if(serial(fresh)!==serial(v.demand))return fail('demand-receipt-changed')}
  if(serial(await snapshot(db))!==serial(first)||serial(await schema(db))!==serial(s))return fail('readiness-source-changed');
  return {ok:true,scope:'formal-funded-vacancy-readiness-v1',worldVersion:h.worldVersion,worldMs:h.worldMs,canonicalSystemBakeries:firms.total,advertisingBakeries:firms.advertising,...counts,missingWageObligationTables:s.missingObligations,candidateHoldSchemaComplete:H(s.candidateHoldSchemaDigest),fundedHoldSchemaVerified:false,wageObligationSchemaVerified:false,
   fundedOwnerApprovalVerified:false,conditionalEarmarksAreNotApprovedBudget:true,observedCashIsNotApprovedPayroll:true,physicalCompatibilityIsNotVacancy:true,requiresOriginalThreeSignedOwners:true,requiresSeparateAtomicHoldAuthorization:true,...unknown};
 }catch{return fail('formal-readiness-unavailable')}
}
