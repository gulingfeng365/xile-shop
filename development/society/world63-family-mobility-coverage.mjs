// Owner-side, read only. Partition selection, initialized actors and current
// registered families are three different populations. No public query params.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {previousWindows,makeNationalQualificationRanges} from './world63-pop-national-600k-ranges.mjs';
import {makeNationalInitializationRanges,makeInitializationPlan} from './world63-pop-initial-simulation-control.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {GROUPS} from './world63-c38-income-distribution.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';

export const familyCoverageAuthority=Symbol('server-only family mobility coverage');
const nationalRanges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());
const districts=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const positive=n=>Number.isSafeInteger(n)&&n>0;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const same=(a,b,keys)=>keys.every(k=>a[k]===b[k]);
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const bit=(bits,i)=>!!(bits[i>>3]&(1<<(i%8)));
// An immutable initial receipt cannot prove that a new person hasn't
// joined the household. Check all affected IDs once per nonempty window.
const memberCountSQL=`SELECT json_extract(current_json,'$.household') id,count(*) n
 FROM society_pop_members
 WHERE epoch_id=?1 AND epoch_at=?2 AND json_extract(current_json,'$.household') IN
  (SELECT value FROM json_each(?3)) GROUP BY json_extract(current_json,'$.household')`;
const fail=code=>({ok:false,code,writes:0,authorizesAssets:false});

// The current 600k control is one approved job. Future expansion can be
// scanned one disjoint approved job at a time, without building a national
// map of people. The full-size plan describes capacity only.
export function mobilityCapacity(national=false){
 const source=national?[...districts.values()].map(d=>({
  originDistrict:d.district,firstOrdinal:d.ordinalFirst,lastOrdinal:d.ordinalLast
 })):nationalRanges;
 const cities=new Set(),areas=new Set();
 let people=0,partitions=0;
 for(const r of source){
  const size=r.lastOrdinal-r.firstOrdinal+1;
  people+=size;partitions+=Math.ceil(size/512);
  cities.add(districts.get(r.originDistrict).city);areas.add(r.originDistrict);
 }
 return {people,partitions,cities:cities.size,districts:areas.size,capacityOnly:true,writes:0};
}

// Read the sparse authoritative overlay only. No model household reference,
// estimated income, licence, actor key or principal is treated as an asset.
const rosterSQL=`WITH wanted AS (SELECT value ordinal FROM json_each(?1))
 SELECT p.ordinal,p.cid,p.generation,p.revision,p.state_hash stateHash,
 json_extract(p.current_json,'$.household') householdId,
 json_extract(p.current_json,'$.age') age,json_extract(p.current_json,'$.lifeState') lifeState,
 h.member_count size,h.members_json roster,h.source_digest sourceDigest,a.source_ordinal sourceOrdinal
 FROM wanted t JOIN society_pop_members p ON p.epoch_id=?2 AND p.epoch_at=?3 AND p.ordinal=t.ordinal
 JOIN world63_c38_alias_index a ON a.manifest_id=?4 AND a.formal_ordinal=p.ordinal AND a.formal_cid=p.cid
 AND a.generation=p.generation AND a.origin_district=?5
 JOIN world63_c38_initial_household_receipt_v1 h ON h.epoch_id=p.epoch_id AND h.epoch_at=p.epoch_at
 AND h.household_id=json_extract(p.current_json,'$.household') AND h.manifest_id=a.manifest_id AND h.district=a.origin_district
 JOIN society_world w ON w.singleton=1 AND w.version=?6 AND json_extract(w.body,'$.now')=?7
 WHERE p.source_kind='generated-npc' AND p.world_version<=w.version AND h.world_version<=w.version
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations x WHERE x.manifest_id=h.manifest_id)
 ORDER BY p.ordinal`;

function verifiedRoster(row){
 const expected=JSON.parse(row.roster);
 if(!Array.isArray(expected)||row.size!==expected.length||!positive(row.size)||row.size>4||
  typeof row.householdId!=='string'||!row.householdId||!digest(row.sourceDigest)||
  new Set(expected.map(m=>m.ordinal)).size!==row.size||new Set(expected.map(m=>m.cid)).size!==row.size||
  !expected.some(m=>same(row,m,['ordinal','cid','generation','sourceOrdinal']))||
  !['active','injured','recovering','incapacitated'].includes(row.lifeState)||!nat(row.age))return null;
 return expected;
}

function tally(){
 return {households:0,zero:0,one:0,multiple:0,vehicles:0};
}
function add(t,n){
 t.households++;
 t[n===0?'zero':n===1?'one':'multiple']++;
 t.vehicles+=n;
}
function observe(summary,family,observation,seen){
 if(!observation)return;
 if(!same(observation,family,['householdId','epochId','epochAt','worldVersion','worldMs'])||
  observation.verified!==true)throw Error('observation');
 const {demand,garage}=observation;
 if(demand!=null){
  if(demand.householdId!==family.householdId||!GROUPS.includes(demand.group)||!nat(demand.desired)||
   demand.writes!==0||!['initial','observed'].includes(demand.basis))throw Error('model');
  add(summary.demand,demand.desired);
  add(summary.byIncome[GROUPS.indexOf(demand.group)],demand.desired);
 }
 if(garage==null)return;
 if(observation.completeTitleRead!==true||!Array.isArray(garage.cars))throw Error('incomplete register');
 let owned=0;
 for(const c of garage.cars){
  if(c.householdId!==family.householdId||!vehicleInstanceId(c.id)||seen.has(c.id)||
   !family.members.some(m=>same(m,c.owner,['cid','generation']))||!['owned','rental'].includes(c.tenure))
   throw Error('registration');
  seen.add(c.id);
  if(c.tenure==='owned')owned++;else summary.rentals++;
 }
 if(garage.registered!==owned)throw Error('stock');
 add(summary.registered,owned);
 if(garage.mapVehicles!==null){
  if(!nat(garage.mapVehicles)||garage.mapVehicles>garage.cars.length)throw Error('map');
  add(summary.visible,garage.mapVehicles);
 }
}

export async function openFamilyCoverage({scope,c38,readMobility=null}={},authority){
 if(authority!==familyCoverageAuthority||!c38||!scope||!pins.every(k=>scope[k]!=null)||
  (readMobility!==null&&typeof readMobility!=='function'))return null;
 // Use the initialization owner's exact receipt layout, including the
 // 32,256 previous windows. No new selector, generation or activation.
 const s=structuredClone(scope);
 if(!positive(s.approvedCount)||typeof s.jobId!=='string'||!s.jobId)return null;
 if(s.approvedCount===600000&&(!Array.isArray(s.ranges)||s.ranges.length!==nationalRanges.length||
   !s.ranges.every((r,i)=>same(r,nationalRanges[i],['originDistrict','firstOrdinal','lastOrdinal','campaignId','approvalId']))))return null;
 let slots;
 try{slots=await makeInitializationPlan(s)}catch{return null}
 const reader=createFormalPopulationStateInitializer({c38});
 async function read(env,{start,count,worldVersion,worldMs}={},token){
  if(token!==familyCoverageAuthority||!nat(start)||!positive(count)||count>3||
    start+count>slots.length||!positive(worldVersion)||!positive(worldMs))return fail('window');
  const window=slots.slice(start,start+count);
  const queries=window.map(({receiptId})=>({...Object.fromEntries(pins.map(k=>[k,s[k]])),receiptId}));
  try{
   const inspect=async()=>count===1?[await reader.readInitializedPartition(env,queries[0],formalPopulationStateAuthority)]:
    reader.readInitializedPartitions(env,queries,formalPopulationStateAuthority);
   const parts=await inspect();
   if(!parts||parts.length!==count)return fail('unverified-partition');
   const groups=new Map(),seen=new Set();
   const summary={ok:true,start,count,worldVersion,worldMs,selectedPeople:0,modelOnlyPeople:0,
    overlayPeople:0,unresolvedPeople:0,verifiedHouseholds:0,verifiedMembers:0,
    demand:tally(),byIncome:GROUPS.map(group=>({group,...tally()})),registered:tally(),rentals:0,visible:tally(),
    writes:0,authorizesAssets:false};
   for(const [i,p] of parts.entries()){
    const slot=window[i];
    if(!p||!same(p,slot,['receiptId','firstOrdinal','lastOrdinal','count','originDistrict','initializationApprovalId'])||
      p.initializationApprovalHash!==slot.approvalHash||p.worldVersion!==worldVersion||p.processedWorldMs!==worldMs||
      p.initializedSimulationActors+p.canonicalOverlayReservedAtInitialization!==slot.count)return fail('scope-or-head');
    summary.selectedPeople+=slot.count;
    summary.modelOnlyPeople+=p.activeSimulatedActors;
    const ordinals=p.currentOverlayOrdinals;
    summary.overlayPeople+=ordinals.length;
    if(!ordinals.length)continue;
    const {results}=await env.XILE_DB.prepare(rosterSQL).bind(JSON.stringify(ordinals),s.epochId,s.epochAt,
      s.manifestId,p.originDistrict,worldVersion,worldMs).all();
    if(!Array.isArray(results)||results.length>ordinals.length)return fail('roster');
    for(const r of results){
     if(!bit(p.currentOverlayBitmap,r.ordinal-p.firstOrdinal)||!digest(r.stateHash))return fail('overlay');
     const expected=verifiedRoster(r);
     if(!expected)continue;
     const id=r.householdId;
     if(!groups.has(id))groups.set(id,{source:r.sourceDigest,roster:r.roster,expected,members:[]});
     const g=groups.get(id);
     if(g.source!==r.sourceDigest||g.roster!==r.roster||g.members.some(m=>m.ordinal===r.ordinal))return fail('identity-conflict');
     g.members.push({ordinal:r.ordinal,cid:r.cid,generation:r.generation,revision:r.revision,stateHash:r.stateHash,
      age:r.age,lifeState:r.lifeState});
    }
   }
   const counts=new Map();
   if(groups.size){
    const {results}=await env.XILE_DB.prepare(memberCountSQL).bind(s.epochId,s.epochAt,JSON.stringify([...groups.keys()])).all();
    for(const {id,n} of results)counts.set(id,n);
   }
   for(const [householdId,g] of groups){
    // A family interrupted by a partition boundary is unresolved until all
    // of its records are verified together. Never count a partial household.
    if(g.members.length!==g.expected.length||counts.get(householdId)!==g.expected.length)continue;
    summary.verifiedHouseholds++;summary.verifiedMembers+=g.members.length;
    if(!readMobility)continue;
    const family={epochId:s.epochId,epochAt:s.epochAt,worldVersion,worldMs,householdId,members:g.members};
    observe(summary,family,await readMobility(env,structuredClone(family)),seen);
   }
   summary.unresolvedPeople=summary.selectedPeople-summary.modelOnlyPeople-summary.verifiedMembers;
   if(summary.unresolvedPeople<0)return fail('coverage-conflict');
   // A new overlay, receipt revocation or world advance while reading the
   // household/vehicle rows invalidates the entire window, not just one row.
   if(summary.overlayPeople){
    const after=await inspect();
    if(!after||parts.some((p,i)=>!after[i]||!same(p,after[i],['stateHash','currentOverlayDigest','worldVersion','processedWorldMs'])))
     return fail('changed-during-read');
   }
   // No coverage means unknown. Do not expose an apparent zero stock.
   for(const key of ['demand','registered','visible']){
    summary[key].unknownHouseholds=summary.verifiedHouseholds-summary[key].households;
    if(!summary[key].households)summary[key].vehicles=null;
   }
   if(!summary.registered.households)summary.rentals=null;
   return summary;
  }catch{return fail('coverage-unavailable')}
 }
 return Object.freeze({partitions:slots.length,read});
}

// Compose independently deployed #990 and #997 readers. No inferred UID, no
// synthetic degree of licence and no zero default for a missing title lookup.
// readFacts must be a private server provider for the exact authenticated head.
export function familyMobilityObservation({readFacts,familyGarage,familyDemand,offset,world}){
 if(![readFacts,familyGarage,familyDemand].every(f=>typeof f==='function'))throw TypeError('family readers');
 return async(env,family)=>{
  const data=await readFacts(env,structuredClone(family));
  if(!data)return null;
  if(data.verified!==true||!same(data,family,['householdId','epochId','epochAt','worldVersion','worldMs'])||
   !Array.isArray(data.bindings)||data.bindings.length!==family.members.length)return null;
  const members=[];
  for(const m of family.members){
   const match=data.bindings.filter(b=>b?.owner&&same(b.owner,m,['cid','generation','revision','stateHash']));
   if(match.length!==1||match[0].titleChecked!==true||!Object.hasOwn(match[0],'caravan')||
    (match[0].caravan!==null&&(!match[0].caravan||typeof match[0].caravan!=='object'))||
    !['private','enterprise','institution','public','special'].includes(match[0].kind))return null;
   members.push({...m,licensed:match[0].licensed});
  }
  const garage=familyGarage(family,data.bindings,world,data.visibleInstances??null);
  const demand=data.market&&members.every(m=>typeof m.licensed==='boolean')?
   familyDemand({...data.market,offset,householdId:family.householdId,now:family.worldMs,members,owned:garage.registered}):null;
  return {verified:true,epochId:family.epochId,epochAt:family.epochAt,worldVersion:family.worldVersion,
   worldMs:family.worldMs,householdId:family.householdId,demand,garage,completeTitleRead:true};
 };
}
