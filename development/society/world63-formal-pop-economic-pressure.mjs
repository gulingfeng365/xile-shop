// Candidate: national economic pressure from verified historical C38 aggregates
// and actual existing formal units. Not an economy ledger, appointment owner,
// identity materializer, wallet writer, or authority to create jobs.
import {proposeOccupationStaffing} from './world63-occupation-economy-planning.mjs';
export const economyPressureAuthority=Symbol('world63-economic-pressure-read-v1');
const DOMAIN='world63-economic-pressure-v1',CUR='联邦币',POP=25000000,SIGNED=19176433,CAP=600000;
const n=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const k=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const H=/^[0-9a-f]{64}$/,hash=x=>typeof x==='string'&&H.test(x);
const dkey=x=>typeof x==='string'&&/^[A-Z0-9-]{3,40}$/.test(x);
const sums=(a,f)=>a.reduce((s,x)=>s+f(x),0),ceil=(a,b)=>Math.floor(a/b)+Number(a%b!==0);
const zero={writes:0,addedPopulation:0,appointmentsCreated:0,transactionsPosted:0,newMoney:0,stockReserved:0,formalChange:false};
const fail=reason=>({ok:false,reason,...zero});
const same=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const scopeValid=s=>s?.scope===DOMAIN&&k(s.epochId)&&n(s.epochAt)&&n(s.worldVersion,1)&&n(s.window);
const aggregateValid=x=>x&&['persons','adult','workingAge','minors','retirementAge','historicalEligible','baselineEmployed','households','eligibleHouseholds','eligibleWorkingAge'].every(k=>n(x[k],0,POP))&&
 x.minors+x.workingAge+x.retirementAge===x.persons&&x.adult===x.workingAge+x.retirementAge&&x.historicalEligible<=x.adult&&x.eligibleWorkingAge<=x.historicalEligible&&x.baselineEmployed<=x.persons&&x.eligibleHouseholds<=x.households&&x.households<=x.persons&&
 Array.isArray(x.education)&&x.education.length===6&&x.education.every(v=>n(v,0,POP))&&sums(x.education,v=>v)===x.persons&&Array.isArray(x.eligibleEducation)&&x.eligibleEducation.length===6&&x.eligibleEducation.every((v,i)=>n(v,0,x.education[i]))&&sums(x.eligibleEducation,v=>v)===x.historicalEligible&&
 Array.isArray(x.ages)&&x.ages.length===7&&x.ages.every(v=>n(v,0,POP))&&sums(x.ages,v=>v)===x.persons;
const stats=()=>({population:0,historicalEligible:0,workingAgeAtArchive:0,eligibleWorkingAgeAtArchive:0,historicalHouseholds:0,eligibleHouseholdsAtArchive:0,historicalEducation:Array(6).fill(0),eligibleEducationAtArchive:Array(6).fill(0),admittedPopulation:0,admittedEligible:0,admittedWorkingAgeAtArchive:0});
function addStats(s,a,b){s.population+=a.persons;s.historicalEligible+=a.historicalEligible;s.workingAgeAtArchive+=a.workingAge;s.eligibleWorkingAgeAtArchive+=a.eligibleWorkingAge;s.historicalHouseholds+=a.households;s.eligibleHouseholdsAtArchive+=a.eligibleHouseholds;s.admittedPopulation+=b.persons;s.admittedEligible+=b.historicalEligible;s.admittedWorkingAgeAtArchive+=b.workingAge;for(let i=0;i<6;i++){s.historicalEducation[i]+=a.education[i];s.eligibleEducationAtArchive[i]+=a.eligibleEducation[i]}}
const supplyValid=r=>n(r.city,0,62)&&n(r.sector,0,11)&&n(r.units)&&n(r.openUnits,0,r.units)&&n(r.hiringUnits,0,r.openUnits)&&n(r.openStock)&&n(r.formalStaffRows)&&n(r.branches)&&n(r.version,1);
// The same SQLite SELECT reads head/epoch and aggregates existing city/sector
// employer records. Cash is not considered committed payroll budget. We do not
// join person IDs, reproduce existing private books, or estimate vacant posts.
const CAPACITY_SQL=`WITH head AS (SELECT version,json_extract(body,'$.format') format,json_extract(body,'$.now') worldMs FROM society_world WHERE singleton=1),
 epoch AS (SELECT request_id epochId,world_ms epochAt FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1),
 f AS (SELECT json_extract(body,'$.city') city,json_extract(body,'$.sector') sector,json_extract(body,'$.open') opened,coalesce(json_extract(body,'$.sealed'),0) sealed,json_extract(body,'$.hiring') hiring,json_extract(body,'$.stock') stock,json_array_length(body,'$.staff') staff,json_extract(body,'$.branches') branches,CASE WHEN json_type(body,'$.city')='integer' AND json_type(body,'$.sector')='integer' AND json_type(body,'$.open') IN ('true','false') AND json_type(body,'$.hiring') IN ('true','false') AND json_type(body,'$.stock')='integer' AND json_extract(body,'$.stock')>=0 AND json_type(body,'$.staff')='array' AND json_type(body,'$.branches')='integer' AND json_extract(body,'$.branches')>=1 THEN 0 ELSE 1 END invalid FROM society_entities WHERE kind='firms')
 SELECT city,sector,count(*) units,sum(CASE WHEN opened=1 AND sealed=0 THEN 1 ELSE 0 END) openUnits,sum(CASE WHEN opened=1 AND sealed=0 AND hiring=1 THEN 1 ELSE 0 END) hiringUnits,sum(CASE WHEN opened=1 AND sealed=0 THEN stock ELSE 0 END) openStock,sum(coalesce(staff,0)) formalStaffRows,sum(coalesce(branches,0)) branches,sum(invalid) invalidUnits,head.version,head.worldMs,epoch.epochId,epoch.epochAt
 FROM f CROSS JOIN head CROSS JOIN epoch WHERE head.format=2 AND head.version=? AND epoch.epochId=? AND epoch.epochAt=? GROUP BY city,sector ORDER BY city,sector`;
function normalizeEconomicCapacityRows(results,s){
  if(!Array.isArray(results)||results.length!==756||results.some((r,i)=>!supplyValid(r)||r.city!==Math.floor(i/12)||r.sector!==i%12||r.version!==s.worldVersion||r.epochId!==s.epochId||r.epochAt!==s.epochAt||r.invalidUnits!==0||!n(r.worldMs)||r.worldMs!==results[0].worldMs))return null;
  return {scope:DOMAIN,verified:true,...s,source:'existing-formal-society-entities',worldMs:results[0].worldMs,rows:results.map(({city,sector,units,openUnits,hiringUnits,openStock,formalStaffRows,branches,version})=>({city,sector,units,openUnits,hiringUnits,openStock,formalStaffRows,branches,version})),actualVacancies:null,approvedPayroll:null,...zero};

}
export async function readFormalEconomicCapacity(db,s,authority){
 if(authority!==economyPressureAuthority||!scopeValid(s)||!db?.prepare)return null;
 try{const {results}=await db.prepare(CAPACITY_SQL).bind(s.worldVersion,s.epochId,s.epochAt).all();return normalizeEconomicCapacityRows(results,s)}catch{return null}
}
function chainPressure(persons,supply,unitsPerPerson){
 // Deliberately labeled demand scenario, not sale or real consumption. The
 // existing economy produces normal two outputs for one input; optional tuned
 // output is ignored rather than assumed. Existing stocks are NOT reserved.
 const need=persons*unitsPerPerson,mealStock=supply[6].openStock,mealGap=Math.max(0,need-mealStock),mealRuns=ceil(mealGap,2),flourGap=Math.max(0,mealRuns-supply[7].openStock),flourRuns=ceil(flourGap,2),grainGap=Math.max(0,flourRuns-supply[8].openStock),grainRuns=ceil(grainGap,2),wheatGap=Math.max(0,grainRuns-supply[10].openStock);
 return {scenarioOnly:true,mealDemandUnits:need,mealStockFloor:mealStock,unmetScenarioMeals:mealGap,normalMealRuns:mealRuns,rawFlourDemandUnits:mealRuns,unmetScenarioFlour:flourGap,normalFlourRuns:flourRuns,grainDemandUnits:flourRuns,unmetScenarioGrain:grainGap,normalGrainRuns:grainRuns,wheatDemandUnits:grainRuns,unmetScenarioWheat:wheatGap,affordableDemand:null,actualSales:null,actualProductionCapacity:null,cost:null};
}

// Unified formal admission is an independent committed range/count scope,
// not a new census nor proof of current employment or consumption.
function checkedRanges(admission,scope,distribution){
 if(!admission||!same(admission,scope,['epochId','epochAt','worldVersion'])||admission.writes!==0||admission.addedPopulation!==0||admission.actualDuty!==null||admission.firstRangeAdmitted!==CAP||admission.baselinePopulation!==POP||
 !n(admission.appendRangeAdmitted,0,POP-CAP)||admission.registeredRangeTotal!==CAP+admission.appendRangeAdmitted||admission.firstBatchLinkedLegacyAtApproval!==0||
 typeof admission.appendNewMaterializationOpen!=='boolean'||typeof admission.appendRevoked!=='boolean'||admission.appendRevoked&&admission.appendNewMaterializationOpen||
 admission.appendMaterializationOpenCount!==(admission.appendNewMaterializationOpen?admission.appendRangeAdmitted:0)||admission.outsideRegisteredRange!==POP-admission.registeredRangeTotal||
 !Array.isArray(admission.districts)||admission.districts.length!==296||admission.unclassifiedGeneratedMaterializedRows!==0)return null;
 if(admission.appendRangeAdmitted>0&&(!hash(admission.appendScopeHash)||admission.appendNewMaterializationOpen===admission.appendRevoked))return null;
 const map=new Map(),keys=['firstRangeAdmitted','appendRangeAdmitted','registeredRangeTotal','appendMaterializationOpenCount','firstRangeMaterializedRows','appendMaterializedRows','classifiedGeneratedMaterializedRows','outsideRegisteredRange'];
 for(const d of admission.districts){
  if(!dkey(d.originDistrict)||map.has(d.originDistrict)||!n(d.baselinePopulation,1,POP)||keys.some(k=>!n(d[k],0,d.baselinePopulation))||
    d.firstRangeAdmitted+d.appendRangeAdmitted!==d.registeredRangeTotal||d.outsideRegisteredRange+d.registeredRangeTotal!==d.baselinePopulation||
    d.appendMaterializationOpenCount!==(admission.appendNewMaterializationOpen?d.appendRangeAdmitted:0)||d.firstRangeMaterializedRows>d.firstRangeAdmitted||d.appendMaterializedRows>d.appendRangeAdmitted||d.firstRangeMaterializedRows+d.appendMaterializedRows!==d.classifiedGeneratedMaterializedRows)return null;
  map.set(d.originDistrict,d);
 }
 for(const k of keys)if(sums(admission.districts,d=>d[k])!==admission[k])return null;
 if(admission.rawGeneratedMaterializedRows!==admission.classifiedGeneratedMaterializedRows)return null;
 for(const d of distribution.rows){const r=map.get(d.originDistrict);if(!r||r.baselinePopulation!==d.all.persons||r.firstRangeAdmitted!==d.admitted.persons)return null}
 return map
}
const blankRange=()=>({firstBatchPopulation:0,appendRangePopulation:0,registeredRangePopulation:0,activeRangePopulation:0,activeAppendRangePopulation:0,firstRangeMaterializedRows:0,appendMaterializedRows:0,outsideRegisteredRange:0});
function addRange(r,d){
 r.firstBatchPopulation+=d.firstRangeAdmitted;r.appendRangePopulation+=d.appendRangeAdmitted;r.registeredRangePopulation+=d.registeredRangeTotal;r.activeAppendRangePopulation+=d.appendMaterializationOpenCount;r.activeRangePopulation+=d.firstRangeAdmitted+d.appendMaterializationOpenCount;r.firstRangeMaterializedRows+=d.firstRangeMaterializedRows;r.appendMaterializedRows+=d.appendMaterializedRows;r.outsideRegisteredRange+=d.outsideRegisteredRange;
}
function withRange(stats,range){
 const firstBatchHistoricalEligible=stats.admittedEligible,firstBatchWorkingAgeAtArchive=stats.admittedWorkingAgeAtArchive;
 return {...stats,firstBatchHistoricalEligible,firstBatchWorkingAgeAtArchive,admittedPopulation:range.activeRangePopulation,admittedEligible:range.activeRangePopulation===stats.population?stats.historicalEligible:range.activeRangePopulation===range.firstBatchPopulation?firstBatchHistoricalEligible:null,
  admittedWorkingAgeAtArchive:range.activeRangePopulation===stats.population?stats.workingAgeAtArchive:range.activeRangePopulation===range.firstBatchPopulation?firstBatchWorkingAgeAtArchive:null,admissionRange:{...range,actualDuty:null,actualCurrentEmployment:null}};
}

// Public aggregate of a narrowly documented subset of existing actor-command
// receipts. Price/delta and quantity cross-checks exclude unpaid/replayed or
// skipped actions. This is not a national sales/consumption ledger.
const TRADE_SQL=`WITH h AS(SELECT version,json_extract(body,'$.format') format FROM society_world WHERE singleton=1 AND version=?),
   e AS(SELECT request_id epoch_id,world_ms epoch_at,version FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 ORDER BY version DESC LIMIT 1),
   raw AS(SELECT CASE WHEN json_valid(command) THEN command ELSE '{}' END c,delta FROM society_receipts r CROSS JOIN h CROSS JOIN e WHERE h.format=2 AND e.epoch_id=? AND e.epoch_at=? AND r.actor<>'' AND r.version>=e.version AND r.version<=h.version),
   v AS(SELECT json_extract(c,'$.type') type,json_extract(c,'$.op') op,json_extract(c,'$.source') source,json_extract(c,'$.city') city,json_extract(c,'$.firm') firm,json_extract(c,'$.price') price,json_extract(c,'$.quantity') quantity,delta FROM raw),
   verified AS(SELECT CASE WHEN type='shop' AND typeof(firm)='integer' AND firm>=0 AND firm<756 THEN CAST(firm/12 AS INTEGER) WHEN type='produce' THEN city ELSE NULL END city,
    CASE WHEN type='shop' THEN 'shop-purchase' WHEN op='buy' THEN 'market-purchase' WHEN op='plant' THEN 'farm-seed-purchase' ELSE 'farm-delivery-sale' END kind,
    CASE WHEN op='deliver' THEN quantity ELSE 1 END quantity,abs(delta) amount
    FROM v WHERE typeof(price)='integer' AND price>0 AND (
    type='shop' AND typeof(firm)='integer' AND firm>=0 AND delta=-price OR
    type='produce' AND typeof(city)='integer' AND city BETWEEN 0 AND 62 AND (op='buy' AND delta=-price OR op='plant' AND source='farm' AND delta=-price OR op='deliver' AND typeof(quantity)='integer' AND quantity BETWEEN 1 AND 20 AND delta=quantity*price)))
   SELECT city,kind,count(*) receipts,sum(quantity) units,sum(amount) amount FROM verified GROUP BY city,kind ORDER BY city,kind`;
function normalizeEconomicReceiptRows(results,s){
  const kinds=['shop-purchase','market-purchase','farm-seed-purchase','farm-delivery-sale'],empty=()=>Object.fromEntries(kinds.map(k=>[k,{receipts:0,units:0,amount:0}])),national=empty(),cities=Array.from({length:63},empty),unassigned=empty();
  if(!Array.isArray(results)||results.length>256)return null;const seen=new Set();
  for(const r of results){if(!kinds.includes(r.kind)||!(r.city===null&&r.kind==='shop-purchase'||n(r.city,0,62))||!n(r.receipts,1)||!n(r.units,r.receipts)||!n(r.amount,r.receipts)||seen.has(r.city+':'+r.kind))return null;seen.add(r.city+':'+r.kind);
   for(const dest of [national,r.city===null?unassigned:cities[r.city]])for(const f of ['receipts','units','amount']){dest[r.kind][f]+=r[f];if(!n(dest[r.kind][f]))return null}
  }
  return {scope:'existing-committed-actor-trade-receipts-since-epoch-v1',currency:CUR,epochId:s.epochId,epochAt:s.epochAt,worldVersion:s.worldVersion,national,cities,unassignedCity:unassigned,coverage:'documented-paid-shop-market-seed-and-farm-delivery-receipts-only',actualNationalSales:null,actualNationalConsumption:null,allNpcPurchasesKnown:false,...zero};

}
export async function readFormalRecordedTradeReceipts(db,s,authority){
 if(authority!==economyPressureAuthority||!scopeValid(s)||!db?.prepare)return null;
 try{const {results}=await db.prepare(TRADE_SQL).bind(s.worldVersion,s.epochId,s.epochAt).all();return normalizeEconomicReceiptRows(results,s)}catch{return null}
}

// Captures the entire economic read in one D1 transactional batch. A later
// ordinary world tick is not a reason to discard a previously committed read
// snapshot. No write authority changes; epoch, signed historical manifest and
// append activation/revocation remain separately pinned.
const snapshotTables=['scope','shards','approvals','activations','revocations'],snapshotSchema=new Map([
 ...snapshotTables.map(x=>['society_pop_append_tranche_'+x,'table']),['society_pop_append_identity_snapshot_v1','view'],['society_pop_append_tranche_ordinal','index'],
 ...['scope_insert','shard_insert','approval_insert','activation_insert','revocation_insert'].map(x=>['society_pop_append_'+x,'trigger']),
 ...snapshotTables.flatMap(x=>['update','delete'].map(a=>['society_pop_append_'+x+'_immutable_'+a,'trigger']))
]);
const snapshotSchemaSQL="SELECT name,type FROM sqlite_master WHERE name IN ("+[...snapshotSchema].map(()=>'?').join(',')+")";
const snapshotEpochSQL="SELECT request_id epoch_id,world_ms epoch_at,version FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const snapshotHeadSQL=`WITH e AS(${snapshotEpochSQL}) SELECT w.version,json_extract(w.body,'$.now') processed,json_extract(w.body,'$.tick') tick,e.epoch_id,e.epoch_at,p.plan_hash,p.generated_count,p.linked_old_count,p.world_version policy_version,
 m.manifest_id,m.allocation_hash,m.district_ranges_hash,m.range_plan_hash historical_plan_hash,EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id) historical_revoked,
 v.activation_id,v.approval_id,v.world_version activation_version,s.tranche_id,s.scope_kind,s.epoch_id append_epoch_id,s.epoch_at append_epoch_at,s.old_range_plan_hash,s.old_range_hash,s.old_allocation_hash append_allocation_hash,s.c38_manifest_id append_manifest_id,s.bitmap_root,s.selected_count,s.total_admitted,a.approval_id matching_approval,
 EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id) revoked
 FROM society_world w CROSS JOIN e JOIN society_pop_generated_policy p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at JOIN world63_c38_allocation_manifest m ON m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at
 LEFT JOIN society_pop_append_tranche_activations v ON v.epoch_id=e.epoch_id AND v.epoch_at=e.epoch_at LEFT JOIN society_pop_append_tranche_scope s ON s.tranche_id=v.tranche_id
 LEFT JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=v.tranche_id WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.epoch_id=? AND e.epoch_at=?`;
const snapshotMemberValid="m.source_kind='generated-npc' AND m.generation=1 AND m.source_revision=0 AND m.source_key=m.population_ref AND m.population_ref=('world63-pop-index-v1:'||m.epoch_id||':'||m.epoch_at||':'||printf('%08d',m.ordinal)) AND length(m.cid)=72 AND substr(m.cid,1,8)='npc-cid-' AND substr(m.cid,9) NOT GLOB '*[^0-9a-f]*'";
const snapshotMemberBit="((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((m.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((m.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((m.ordinal-s.ordinal_first)%8)%4))&1=1";
const snapshotRangesSQL=`WITH e AS(${snapshotEpochSQL}),
 old_i AS(SELECT r.origin_district,r.epoch_id,r.epoch_at,r.ordinal_first,r.ordinal_last,CAST(json_extract(j.value,'$[0]') AS INTEGER) a,CAST(json_extract(j.value,'$[1]') AS INTEGER) b
 FROM society_pop_generated_ranges r CROSS JOIN e LEFT JOIN json_each(r.ranges_json) j WHERE r.epoch_id=e.epoch_id AND r.epoch_at=e.epoch_at AND e.epoch_id=? AND e.epoch_at=?),
 old AS(SELECT i.origin_district,i.epoch_id,i.epoch_at,i.ordinal_first,i.ordinal_last,coalesce(sum(i.b-i.a+1),0) admitted,
 sum(CASE WHEN i.a IS NULL THEN 0 ELSE (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=i.epoch_id AND m.epoch_at=i.epoch_at AND m.ordinal BETWEEN i.a AND i.b AND ${snapshotMemberValid}) END) materialized,
 sum(CASE WHEN i.a IS NULL AND i.b IS NULL THEN 0 WHEN i.a IS NULL OR i.b IS NULL OR i.a<i.ordinal_first OR i.b>i.ordinal_last OR i.b<i.a THEN 1 ELSE 0 END) invalid
 FROM old_i i GROUP BY i.origin_district,i.epoch_id,i.epoch_at,i.ordinal_first,i.ordinal_last),
 newer AS(SELECT s.origin_district,s.ordinal_first,s.ordinal_last,s.selected_count admitted,
 (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=v.epoch_id AND m.epoch_at=v.epoch_at AND m.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ${snapshotMemberValid} AND (${snapshotMemberBit})) materialized
 FROM society_pop_append_tranche_activations v JOIN e ON e.epoch_id=v.epoch_id AND e.epoch_at=v.epoch_at JOIN society_pop_append_tranche_shards s USING(tranche_id))
 SELECT o.origin_district,o.ordinal_first,o.ordinal_last,o.admitted first_admitted,o.materialized first_materialized,o.invalid,n.ordinal_first append_first,n.ordinal_last append_last,n.admitted append_admitted,n.materialized append_materialized FROM old o LEFT JOIN newer n USING(origin_district) ORDER BY o.ordinal_first`;
const snapshotRawSQL=`WITH e AS(${snapshotEpochSQL}) SELECT (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.source_kind='generated-npc') raw_generated,
 (SELECT count(*) FROM society_pop_append_tranche_shards s JOIN society_pop_append_tranche_activations v USING(tranche_id) WHERE v.epoch_id=e.epoch_id AND v.epoch_at=e.epoch_at) append_shards
 FROM e WHERE e.epoch_id=? AND e.epoch_at=?`;
const snapshotCapacitySQL=CAPACITY_SQL.replace(' AND head.version=?','');
const snapshotTradeSQL=TRADE_SQL.replace('WHERE singleton=1 AND version=?','WHERE singleton=1');
const schemaRowsOk=rows=>Array.isArray(rows)&&rows.length===snapshotSchema.size&&rows.every(r=>snapshotSchema.get(r.name)===r.type);
const openReadResult=x=>x&&x.success!==false&&Array.isArray(x.results)&&(!x.meta||!x.meta.changes&&!x.meta.rows_written);
const snapshotHeadValid=(h,p)=>h&&n(h.version,1)&&n(h.processed)&&n(h.tick)&&h.epoch_id===p.epoch_id&&h.epoch_at===p.epoch_at&&h.plan_hash===p.range_plan_hash&&h.generated_count===CAP&&h.linked_old_count===0&&n(h.policy_version,1,h.version)&&h.manifest_id===p.manifest_id&&h.allocation_hash===p.allocation_hash&&h.district_ranges_hash===p.district_ranges_hash&&h.historical_plan_hash===p.range_plan_hash&&h.historical_revoked===0&&(
 !h.activation_id&&!h.tranche_id||k(h.activation_id)&&k(h.approval_id)&&h.matching_approval===h.approval_id&&n(h.activation_version,1,h.version)&&hash(h.tranche_id)&&hash(h.bitmap_root)&&['all-complement','historical-selected-subset'].includes(h.scope_kind)&&h.append_epoch_id===p.epoch_id&&h.append_epoch_at===p.epoch_at&&h.old_range_plan_hash===p.range_plan_hash&&h.old_range_hash===p.district_ranges_hash&&h.append_allocation_hash===p.allocation_hash&&h.append_manifest_id===p.manifest_id&&n(h.selected_count,1,POP-CAP)&&h.total_admitted===CAP+h.selected_count&&[0,1].includes(h.revoked));
const scopeKeysSnapshot=['epoch_id','epoch_at','plan_hash','generated_count','linked_old_count','manifest_id','allocation_hash','district_ranges_hash','historical_plan_hash','historical_revoked','activation_id','approval_id','tranche_id','scope_kind','old_range_plan_hash','old_range_hash','bitmap_root','selected_count','total_admitted','revoked'];
function normalizeSnapshotRange(head,rows,raw,distribution){
 if(!Array.isArray(rows)||rows.length!==296||!raw||!n(raw.raw_generated)||raw.append_shards!==(head.activation_id?296:0)||!Array.isArray(distribution?.rows)||distribution.rows.length!==296)return null;
 let at=1;const districts=[],seen=new Set(),add=(obj,src)=>{for(const k of Object.keys(obj))obj[k]+=src[k]},total={baselinePopulation:0,firstRangeAdmitted:0,appendRangeAdmitted:0,registeredRangeTotal:0,outsideRegisteredRange:0,appendMaterializationOpenCount:0,firstRangeMaterializedRows:0,appendMaterializedRows:0,classifiedGeneratedMaterializedRows:0};
 const open=!!head.activation_id&&!head.revoked;
 for(let i=0;i<rows.length;i++){
  const r=rows[i],d=distribution.rows[i],population=d.all.persons,first=d.admitted.persons;
  if(!dkey(r.origin_district)||r.origin_district!==d.originDistrict||seen.has(r.origin_district)||r.ordinal_first!==at||r.ordinal_last!==at+population-1||r.first_admitted!==first||r.invalid!==0||!n(r.first_materialized,0,first))return null;
  seen.add(r.origin_district);let append=0,materialized=0;
  if(head.activation_id){if(r.append_first!==r.ordinal_first||r.append_last!==r.ordinal_last||!n(r.append_admitted,0,population-first)||!n(r.append_materialized,0,r.append_admitted))return null;append=r.append_admitted;materialized=r.append_materialized}
  else if(r.append_first!==null||r.append_last!==null||r.append_admitted!==null||r.append_materialized!==null)return null;
  const x={originDistrict:r.origin_district,baselinePopulation:population,firstRangeAdmitted:first,appendRangeAdmitted:append,registeredRangeTotal:first+append,outsideRegisteredRange:population-first-append,appendMaterializationOpenCount:open?append:0,firstRangeMaterializedRows:r.first_materialized,appendMaterializedRows:materialized,classifiedGeneratedMaterializedRows:r.first_materialized+materialized};
  add(total,x);districts.push(x);at+=population;
 }
 if(at!==POP+1||total.firstRangeAdmitted!==CAP||total.appendRangeAdmitted!==(head.selected_count??0)||total.registeredRangeTotal!==(head.total_admitted??CAP)||total.classifiedGeneratedMaterializedRows!==raw.raw_generated)return null;
 return {...total,epochId:head.epoch_id,epochAt:head.epoch_at,worldVersion:head.version,firstBatchLinkedLegacyAtApproval:0,appendSchema:'present',appendScopeHash:head.tranche_id??null,appendRevoked:!!head.revoked,appendNewMaterializationOpen:open,rawGeneratedMaterializedRows:raw.raw_generated,unclassifiedGeneratedMaterializedRows:0,actualDuty:null,districts,addedPopulation:0,writes:0}
}
export async function readCommittedEconomicSnapshot(db,p,distribution,authority){
 if(authority!==economyPressureAuthority||!db?.prepare||typeof db.batch!=='function'||!p||!hash(p.manifest_id)||!hash(p.range_plan_hash)||!hash(p.allocation_hash)||!hash(p.district_ranges_hash)||!k(p.epoch_id)||!n(p.epoch_at))return {ok:false,reason:'snapshot-source-unavailable'};
 try{
  const names=[...snapshotSchema.keys()],schema=(await db.prepare(snapshotSchemaSQL).bind(...names).all()).results;
  if(!schema.length)return {ok:false,reason:'snapshot-schema-uninstalled'};
  if(!schemaRowsOk(schema))return {ok:false,reason:'snapshot-schema-incomplete'};
  const epoch=[p.epoch_id,p.epoch_at],queries=[db.prepare(snapshotHeadSQL).bind(...epoch),db.prepare(snapshotRangesSQL).bind(...epoch),db.prepare(snapshotRawSQL).bind(...epoch),db.prepare(snapshotCapacitySQL).bind(...epoch),db.prepare(snapshotTradeSQL).bind(...epoch),db.prepare(snapshotSchemaSQL).bind(...names)];
  const results=await db.batch(queries);
  if(!Array.isArray(results)||results.length!==queries.length||results.some(x=>!openReadResult(x))||!schemaRowsOk(results[5].results))return {ok:false,reason:'snapshot-read-unavailable'};
  const [heads,ranges,raw,capacities,trades]=results.map(x=>x.results),h=heads[0];
  if(heads.length!==1||!snapshotHeadValid(h,p))return {ok:false,reason:'snapshot-authority-unavailable'};
  const scope={scope:DOMAIN,epochId:h.epoch_id,epochAt:h.epoch_at,worldVersion:h.version,window:h.tick},admission=raw.length===1?normalizeSnapshotRange(h,ranges,raw[0],distribution):null,
   supply=normalizeEconomicCapacityRows(capacities,scope),trade=normalizeEconomicReceiptRows(trades,scope);
  if(!admission||!supply||!trade||supply.worldMs!==h.processed)return {ok:false,reason:'snapshot-data-inconsistent'};
  return {ok:true,head:h,scope,admission,supply,trade,productionWrites:0};
 }catch{return {ok:false,reason:'snapshot-read-unavailable'}}
}
// Read-only revalidation of activation/epoch/signed manifest. Later world
// advancement is permitted; any authority scope or revocation change is not.
export async function economicSnapshotScopeStillValid(db,snapshot,p,authority){
 if(authority!==economyPressureAuthority||!snapshot?.ok||!snapshot.head)return false;
 try{const h=await db.prepare(snapshotHeadSQL).bind(p.epoch_id,p.epoch_at).first();return snapshotHeadValid(h,p)&&h.version>=snapshot.head.version&&same(h,snapshot.head,scopeKeysSnapshot)}catch{return false}
}

// Historical eligible and admitted are overlapping subsets. Never sum their
// pressure; expose independent comparisons against the same real stock.
export function projectNationalEconomicPressure({scope,archive,distribution,cityOfDistrict,supply,scenario,admission}={},authority){
 if(authority!==economyPressureAuthority||!scopeValid(scope)||!archive?.verified||archive.scope!=='historical-verified-national-referendum-archive-only'||archive.population!==POP||archive.registered!==SIGNED||!hash(archive.identityRoot)||!hash(archive.allocationHash)||!n(archive.cutoffWorldMs)||
 !distribution?.verified||distribution.source!=='c38-verified-allocation-aggregate-v1'||distribution.identityRoot!==archive.identityRoot||distribution.allocationHash!==archive.allocationHash||distribution.cutoffWorldMs!==archive.cutoffWorldMs||!Array.isArray(distribution.rows)||distribution.rows.length!==296||
 !supply?.verified||supply.source!=='existing-formal-society-entities'||!same(supply,scope,['epochId','epochAt','worldVersion','window'])||!Array.isArray(supply.rows)||supply.rows.length!==756||typeof cityOfDistrict!=='function'||
 scenario?.scope!=='explicit-meal-demand-pressure-v1'||!n(scenario.unitsPerPerson,0,3))return fail('unverified-economy-scope');
 const formal=admission!==undefined?checkedRanges(admission,scope,distribution):null;if(admission!==undefined&&!formal)return fail('unverified-current-formal-range');
 const rangeCities=Array.from({length:63},blankRange),rangeCountry=blankRange();
 const seen=new Set(),cities=Array.from({length:63},(_,city)=>({city,...stats(),supply:[]}));let country=stats();
 for(const x of distribution.rows){if(!dkey(x.originDistrict)||seen.has(x.originDistrict)||!aggregateValid(x.all)||!aggregateValid(x.admitted)||x.admitted.persons>x.all.persons||x.admitted.historicalEligible>x.all.historicalEligible||x.admitted.workingAge>x.all.workingAge||x.admitted.households>x.all.households)return fail('unverified-district-distribution');seen.add(x.originDistrict);let city=cityOfDistrict(x.originDistrict);if(!n(city,0,62))return fail('unverified-district-city');addStats(cities[city],x.all,x.admitted);addStats(country,x.all,x.admitted);if(formal){const d=formal.get(x.originDistrict);addRange(rangeCities[city],d);addRange(rangeCountry,d)}}
 if(country.population!==POP||country.historicalEligible!==SIGNED||country.admittedPopulation!==CAP)return fail('national-population-not-conserved');
 for(let i=0;i<supply.rows.length;i++){let r=supply.rows[i];if(!supplyValid(r)||r.city!==Math.floor(i/12)||r.sector!==i%12||r.version!==scope.worldVersion)return fail('unverified-firm-aggregate');cities[r.city].supply.push(r)}
 let nationalSupply=Array.from({length:12},(_,sector)=>({sector,units:0,openUnits:0,hiringUnits:0,openStock:0,formalStaffRows:0,branches:0}));const rows=cities.map(c=>{for(let r of c.supply)for(let k of ['units','openUnits','hiringUnits','openStock','formalStaffRows','branches'])nationalSupply[r.sector][k]+=r[k];
   const {supply,...rest}=c,projected=formal?withRange(rest,rangeCities[c.city]):rest,extra=formal?{firstBatch:chainPressure(projected.admissionRange.firstBatchPopulation,supply,scenario.unitsPerPerson),activeAppend:chainPressure(projected.admissionRange.activeAppendRangePopulation,supply,scenario.unitsPerPerson),registeredRange:chainPressure(projected.admissionRange.registeredRangePopulation,supply,scenario.unitsPerPerson)}:{};return {...projected,actualUnits:supply,scenarios:{historicalEligible:chainPressure(c.historicalEligible,supply,scenario.unitsPerPerson),currentAdmitted:chainPressure(projected.admittedPopulation,supply,scenario.unitsPerPerson),...extra},actualVacancies:null,verifiedCurrentEmployment:null,availableQualification:null,approvedPayroll:null}});
 if(formal)country=withRange(country,rangeCountry);
 const sumCity=(k,scenarioKey='historicalEligible')=>rows.reduce((a,x)=>a+x.scenarios[scenarioKey][k],0);
 return {ok:true,scope:DOMAIN,source:'historical-C38-plus-current-formal-capacity',worldVersion:scope.worldVersion,window:scope.window,historicalCutoffWorldMs:archive.cutoffWorldMs,country,actualIndustryCapacity:nationalSupply,cities:rows,nationalScenario:{unitsPerPerson:scenario.unitsPerPerson,cohortsOverlap:true,historicalEligibleMeals:country.historicalEligible*scenario.unitsPerPerson,admittedMeals:country.admittedPopulation*scenario.unitsPerPerson,cityConstrainedEligibleMealGap:sumCity('unmetScenarioMeals'),...(formal?{firstBatchMeals:rangeCountry.firstBatchPopulation*scenario.unitsPerPerson,activeAppendMeals:rangeCountry.activeAppendRangePopulation*scenario.unitsPerPerson,registeredRangeMeals:rangeCountry.registeredRangePopulation*scenario.unitsPerPerson,cityConstrainedCurrentAdmittedMealGap:sumCity('unmetScenarioMeals','currentAdmitted'),cityConstrainedFirstBatchMealGap:sumCity('unmetScenarioMeals','firstBatch'),cityConstrainedActiveAppendMealGap:sumCity('unmetScenarioMeals','activeAppend'),cityConstrainedRegisteredRangeMealGap:sumCity('unmetScenarioMeals','registeredRange'),sameStockComparisonsNotAdditive:true}:{})},actualVacancies:null,verifiedCurrentEmployment:null,approvedPayroll:null,planningOnly:true,...zero};
}
// Reuse existing review planner; never treat open cash or potential demand as
// confirmed payroll budget or fulfilled/unfulfilled market evidence.
export function reviewVerifiedUnitStaffing(input,authority){if(authority!==economyPressureAuthority)return fail('authority-required');return {...proposeOccupationStaffing(input),...zero};}
// An actual employment owner supplies current signed/committed vacancy, budget
// and eligibility/application proofs. This function proposes the winners only;
// a later owner must recheck CAS, one slot and actual consent before appending.
export function competeVerifiedVacancies({scope,vacancies,applications,budgets}={},authority){
 if(authority!==economyPressureAuthority||!scopeValid(scope)||![vacancies,applications,budgets].every(Array.isArray)||vacancies.length>20000||applications.length>100000||budgets.length>20000)return fail('invalid-competition');
 const sameScope=x=>x?.verified===true&&same(x,scope,['epochId','epochAt','worldVersion','window']);
 const money=new Map(),slots=new Map(),proofs=new Set(),requests=new Set(),generations=new Map();
 for(const b of budgets){if(!sameScope(b)||b.source!=='formal-employer-approved-payroll-budget'||!k(b.budgetId)||money.has(b.budgetId)||!k(b.employerId)||b.currency!==CUR||!n(b.available)||!n(b.commitments)||!n(b.revision))return fail('unverified-budget');money.set(b.budgetId,{...b,remaining:Math.max(0,b.available-b.commitments)})}
 for(const v of vacancies){let b=money.get(v.budgetId);if(!sameScope(v)||v.source!=='formal-employment-owner-available-position'||v.open!==true||!k(v.positionId)||slots.has(v.positionId)||!k(v.employerId)||!k(v.roleKey)||!k(v.siteId)||!n(v.city,0,62)||!n(v.sector,0,11)||!n(v.wage,1)||!n(v.revision)||!b||b.employerId!==v.employerId)return fail('unverified-vacancy');slots.set(v.positionId,v)}
 let eligible=[];for(const a of applications){let v=slots.get(a.positionId);if(!sameScope(a)||a.source!=='formal-employment-eligibility'||a.committed!==true||a.qualificationVerified!==true||a.available!==true||a.accepted!==true||!k(a.cid)||!n(a.generation,1)||!n(a.currentAge,18,130)||!k(a.proofId)||proofs.has(a.proofId)||!k(a.requestId)||requests.has(a.requestId)||!n(a.score,0,10000)||!v||a.employerId!==v.employerId||a.roleKey!==v.roleKey||a.siteId!==v.siteId||a.positionRevision!==v.revision)return fail('unverified-application');if(generations.has(a.cid)&&generations.get(a.cid)!==a.generation)return fail('conflicting-active-generation');generations.set(a.cid,a.generation);proofs.add(a.proofId);requests.add(a.requestId);eligible.push(a)}
 eligible.sort((a,b)=>b.score-a.score||(a.requestId<b.requestId?-1:a.requestId>b.requestId?1:0));const used=new Set(),wins=[];
 for(const a of eligible){const v=slots.get(a.positionId),m=money.get(v.budgetId),person=a.cid+'\0'+a.generation;if(used.has(person)||v.taken||m.remaining<v.wage)continue;slots.set(v.positionId,{...v,taken:true});used.add(person);m.remaining-=v.wage;wins.push({requestId:a.requestId,eligibilityProof:a.proofId,cid:a.cid,generation:a.generation,positionId:v.positionId,employerId:v.employerId,roleKey:v.roleKey,siteId:v.siteId,expectedPositionRevision:v.revision,budgetId:v.budgetId,expectedBudgetRevision:m.revision,wage:v.wage,currency:CUR,ownerActionRequired:true});}
 return {ok:true,proposed:wins,rejected:eligible.length-wins.length,proposedBudgetUse:[...money.values()].map(m=>({budgetId:m.budgetId,planned:Math.max(0,m.available-m.commitments)-m.remaining})),planningOnly:true,...zero};
}
// Existing canonical ordinary retail purchase intents only. Quote/stock/buyer
// checks are authoritative snapshots; the real transaction owner commits.
export function planVerifiedPurchases({scope,quotes,buyers,requests}={},authority){
 if(authority!==economyPressureAuthority||!scopeValid(scope)||![quotes,buyers,requests].every(Array.isArray)||quotes.length>20000||buyers.length>100000||requests.length>100000)return fail('invalid-market-window');
 const valid=x=>x?.verified===true&&same(x,scope,['epochId','epochAt','worldVersion','window']);
 const qmap=new Map(),bmap=new Map(),seen=new Set(),buyerIdentity=new Set();
 for(const q of quotes){if(!valid(q)||q.source!=='formal-existing-retail-quote'||q.currency!==CUR||!k(q.quoteId)||qmap.has(q.quoteId)||!k(q.firmId)||!k(q.productId)||!n(q.stock)||!n(q.price,1)||!n(q.stockRevision)||q.open!==true)return fail('unverified-quote');qmap.set(q.quoteId,{...q,remaining:q.stock})}
 const stockKey=new Set();for(const q of qmap.values()){let z=q.firmId+'\0'+q.productId;if(stockKey.has(z))return fail('duplicate-stock-authority');stockKey.add(z)}
 for(const b of buyers){if(!valid(b)||b.source!=='formal-existing-account-purchase-authority'||!k(b.cid)||!n(b.generation,1)||!k(b.accountScope)||bmap.has(b.accountScope)||!n(b.available)||!n(b.balanceRevision)||b.currency!==CUR||b.frozen!==false)return fail('unverified-buyer');if(buyerIdentity.has(b.cid))return fail('duplicate-buyer-identity');buyerIdentity.add(b.cid);bmap.set(b.accountScope,{...b,remaining:b.available})}
 const intents=[];for(const req of [...requests].sort((a,b)=>a.requestId<b.requestId?-1:a.requestId>b.requestId?1:0)){let q=qmap.get(req.quoteId),b=bmap.get(req.accountScope);if(!valid(req)||req.source!=='formal-accepted-purchase-request'||req.accepted!==true||!k(req.requestId)||seen.has(req.requestId)||!q||!b||req.cid!==b.cid||req.generation!==b.generation||!n(req.quantity,1)||!n(req.quantity*q.price)||req.expectedPrice!==q.price||req.expectedStockRevision!==q.stockRevision||req.expectedBalanceRevision!==b.balanceRevision)return fail('unverified-purchase-request');seen.add(req.requestId);const amount=req.quantity*q.price;if(q.remaining<req.quantity||b.remaining<amount)continue;q.remaining-=req.quantity;b.remaining-=amount;intents.push({requestId:req.requestId,cid:b.cid,generation:b.generation,accountScope:b.accountScope,firmId:q.firmId,productId:q.productId,quoteId:q.quoteId,qty:req.quantity,unitPrice:q.price,amount,currency:CUR,expectedStockRevision:q.stockRevision,expectedBalanceRevision:b.balanceRevision,ownerActionRequired:true});}
 return {ok:true,intents,rejected:requests.length-intents.length,remainingStock:[...qmap.values()].map(q=>({quoteId:q.quoteId,quantity:q.remaining})),planningOnly:true,...zero};
}
// Reconcile only actual existing owner receipts from the same window; no
// second ledger and no cross-window accumulation. Duplicate/replayed request
// must not count twice; a conflicting duplicate fails closed.
export function reconcileVerifiedPurchaseReceipts({scope,intents,receipts}={},authority){
 if(authority!==economyPressureAuthority||!scopeValid(scope)||!Array.isArray(intents)||!Array.isArray(receipts)||intents.length>100000||receipts.length>100000)return fail('invalid-reconciliation');
 const wanted=new Map();for(const i of intents){if(!k(i.requestId)||wanted.has(i.requestId)||!n(i.qty,1)||!n(i.unitPrice,1)||i.amount!==i.qty*i.unitPrice||!n(i.amount,1)||i.currency!==CUR)return fail('invalid-intent');wanted.set(i.requestId,i)}
 const seen=new Map(),ids=new Set(),versions=new Set();let units=0,amount=0;
 for(const r of receipts){let i=wanted.get(r.requestId);if(!i||r.verified!==true||r.source!=='formal-existing-retail-committed-receipt'||r.committed!==true||!same(r,scope,['epochId','epochAt','window'])||!n(r.receiptWorldVersion,scope.worldVersion+1)||!k(r.receiptId)||!same(i,r,['requestId','cid','generation','accountScope','firmId','productId','qty','unitPrice','amount','currency'])||r.buyerBankDelta!==-i.amount||r.sellerCashDelta!==i.amount||r.sellerStockDelta!==-i.qty||r.buyerInventoryDelta!==i.qty)return fail('receipt-evidence-mismatch');
 const canonical=JSON.stringify([r.receiptId,r.requestId,r.receiptWorldVersion,r.amount,r.qty]);if(seen.has(r.requestId)){if(seen.get(r.requestId)!==canonical)return fail('conflicting-repeat-receipt');continue}if(ids.has(r.receiptId)||versions.has(r.receiptWorldVersion))return fail('duplicate-receipt-id-or-version');ids.add(r.receiptId);versions.add(r.receiptWorldVersion);seen.set(r.requestId,canonical);units+=i.qty;amount+=i.amount;}
 if(!n(units)||!n(amount))return fail('accounting-overflow');
 return {ok:true,actualExistingReceipts:seen.size,units,amount,currency:CUR,unsettledIntents:intents.length-seen.size,...zero};
}
