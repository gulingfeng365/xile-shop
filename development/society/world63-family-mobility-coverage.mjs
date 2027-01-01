// Owner-side, read only. Partition selection, initialized actors and current
// registered families are three different populations. No public query params.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {previousWindows,makeNationalQualificationRanges} from './world63-pop-national-600k-ranges.mjs';
import {makeNationalInitializationRanges,makeInitializationPlan} from './world63-pop-initial-simulation-control.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {activityScope,readCoverageActivity} from './world63-family-mobility-coverage-activity.mjs';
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

// These counters contain no actor, title or household keys.
function blank(start,count,worldVersion,worldMs){
 return {ok:true,start,count,worldVersion,worldMs,selectedPeople:0,modelOnlyPeople:0,
  overlayPeople:0,unresolvedPeople:0,verifiedHouseholds:0,verifiedMembers:0,
  demand:tally(),byIncome:GROUPS.map(group=>({group,...tally()})),registered:tally(),rentals:0,visible:tally(),
  writes:0,authorizesAssets:false};
}
function finish(summary){
 summary.unresolvedPeople=summary.selectedPeople-summary.modelOnlyPeople-summary.verifiedMembers;
 if(summary.unresolvedPeople<0)return fail('coverage-conflict');
 // No coverage means unknown. Do not expose an apparent zero stock.
 for(const key of ['demand','registered','visible']){
  summary[key].unknownHouseholds=summary.verifiedHouseholds-summary[key].households;
  if(!summary[key].households)summary[key].vehicles=null;
 }
 for(const group of summary.byIncome)if(!group.households)group.vehicles=null;
 if(!summary.registered.households)summary.rentals=null;
 return summary;
}
function addSummary(total,row){
 const sum=(a,b)=>{for(const key of ['households','zero','one','multiple','vehicles'])a[key]+=b[key]??0};
 for(const k of ['selectedPeople','modelOnlyPeople','overlayPeople','verifiedHouseholds','verifiedMembers','rentals'])
  total[k]+=row[k]??0;
 for(const k of ['demand','registered','visible'])sum(total[k],row[k]);
 total.byIncome.forEach((v,i)=>sum(v,row.byIncome[i]));
}
const contains=(slot,n)=>n>=slot.firstOrdinal&&n<=slot.lastOrdinal;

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
 // Keep only receipt ranges in this index. Household membership is read
 // from its own receipt. Civil ordinals need not be adjacent or consecutive.
 const byDistrict=new Map(),ownedReads=new WeakMap();
 for(const slot of slots){
  if(!byDistrict.has(slot.originDistrict))byDistrict.set(slot.originDistrict,[]);
  byDistrict.get(slot.originDistrict).push(slot);
 }
 const pin=Object.fromEntries(pins.map(k=>[k,s[k]]));
 async function inspect(env,selected,version,ms){
  const out=[];
  for(let i=0;i<selected.length;i+=3){
   const block=selected.slice(i,i+3);
   const queries=block.map(({receiptId})=>({...pin,receiptId}));
   const rows=queries.length===1?[await reader.readInitializedPartition(env,queries[0],formalPopulationStateAuthority)]:
    await reader.readInitializedPartitions(env,queries,formalPopulationStateAuthority);
   if(!rows||rows.length!==block.length)return null;
   for(const [j,p] of rows.entries()){
    const slot=block[j];
    if(!p||!same(p,slot,['receiptId','firstOrdinal','lastOrdinal','count','originDistrict','initializationApprovalId'])||
      p.initializationApprovalHash!==slot.approvalHash||p.worldVersion!==version||p.processedWorldMs!==ms||
      p.initializedSimulationActors+p.canonicalOverlayReservedAtInitialization!==slot.count)return null;
    out.push(p);
   }
  }
  return out;
 }
 async function resolve(env,{start,count,worldVersion,worldMs}={},token,owned=false,activity=null){
  if(token!==familyCoverageAuthority||!nat(start)||!positive(count)||count>3||
    start+count>slots.length||!positive(worldVersion)||!positive(worldMs))return fail('window');
  const window=slots.slice(start,start+count);
  try{
   const parts=await inspect(env,window,worldVersion,worldMs);
   if(!parts)return fail('unverified-partition');
   const groups=new Map(),seen=new Set(),summary=blank(start,count,worldVersion,worldMs);
   const tick=activity?await readCoverageActivity(env,parts[0],pin,activity):null;
   if(activity&&!tick)return fail('unverified-activity');
   async function gather(p,ordinals,linked=false){
    if(!ordinals.length)return;
    const {results}=await env.XILE_DB.prepare(rosterSQL).bind(JSON.stringify(ordinals),s.epochId,s.epochAt,
     s.manifestId,p.originDistrict,worldVersion,worldMs).all();
    if(!Array.isArray(results)||results.length>ordinals.length)throw Error('roster');
    for(const r of results){
     if(!bit(p.currentOverlayBitmap,r.ordinal-p.firstOrdinal)||!digest(r.stateHash))throw Error('overlay');
     const expected=verifiedRoster(r);
     if(!expected)continue;
     const id=r.householdId;
     if(linked&&!groups.has(id))continue;
     if(!groups.has(id))groups.set(id,{source:r.sourceDigest,roster:r.roster,expected,members:[]});
     const g=groups.get(id);
     if(g.source!==r.sourceDigest||g.roster!==r.roster||g.members.some(m=>m.ordinal===r.ordinal))throw Error('identity-conflict');
     g.members.push({ordinal:r.ordinal,cid:r.cid,generation:r.generation,revision:r.revision,stateHash:r.stateHash,
      age:r.age,lifeState:r.lifeState});
    }
   }
   for(const p of parts){
    summary.selectedPeople+=p.count;
    summary.modelOnlyPeople+=p.activeSimulatedActors;
    summary.overlayPeople+=p.currentOverlayOrdinals.length;
    await gather(p,p.currentOverlayOrdinals);
   }
   if(owned&&groups.size){
    // Look up *only* the named missing members, inside this approved job.
    // Extra partitions prove relationships, never expand our population.
    const missing=new Map(),primary=window[0];
    for(const {expected} of groups.values())for(const {ordinal} of expected){
     if(contains(primary,ordinal))continue;
     const slot=byDistrict.get(primary.originDistrict).find(v=>contains(v,ordinal));
     if(!slot)continue;
     if(!missing.has(slot))missing.set(slot,new Set());
     missing.get(slot).add(ordinal);
    }
    const extra=[...missing.keys()];
    const proof=await inspect(env,extra,worldVersion,worldMs);
    if(!proof)return fail('unverified-linked-partition');
    for(const [i,p] of proof.entries()){
     const wanted=missing.get(extra[i]);
     await gather(p,p.currentOverlayOrdinals.filter(n=>wanted.has(n)),true);
    }
    window.push(...extra);
    parts.push(...proof);
   }
   const countMembers=async()=>{
    const counts=new Map();
    if(groups.size){
     const {results}=await env.XILE_DB.prepare(memberCountSQL).bind(s.epochId,s.epochAt,JSON.stringify([...groups.keys()])).all();
     for(const {id,n} of results)counts.set(id,n);
    }
    return counts;
   };
   const counts=await countMembers();
   for(const [householdId,g] of groups){
    if(g.members.length!==g.expected.length||counts.get(householdId)!==g.expected.length)continue;
    g.members.sort((a,b)=>a.ordinal-b.ordinal);
    if(owned){
     // People are tallied where selected. A complete family and its cars
     // are tallied once, at the partition containing its minimum ordinal.
     summary.verifiedMembers+=g.members.filter(m=>contains(window[0],m.ordinal)).length;
     if(!contains(window[0],g.members[0].ordinal))continue;
    }else summary.verifiedMembers+=g.members.length;
    summary.verifiedHouseholds++;
    if(!readMobility)continue;
    const family={epochId:s.epochId,epochAt:s.epochAt,manifestId:s.manifestId,
     worldVersion,worldMs,householdId,members:g.members};
    observe(summary,family,await readMobility(env,structuredClone(family)),seen);
   }
   if(summary.overlayPeople||owned){
    const latest=await countMembers();
    const after=await inspect(env,window,worldVersion,worldMs);
    if(!after||[...groups.keys()].some(id=>counts.get(id)!==latest.get(id))||
     parts.some((p,i)=>!same(p,after[i],['stateHash','currentOverlayDigest','worldVersion','processedWorldMs'])))
     return fail('changed-during-read');
    if(tick){
     const again=await readCoverageActivity(env,after[0],pin,activity);
     if(again?.hash!==tick.hash)return fail('activity-changed-during-read');
     summary.activity=tick.summary;
    }
   }
   const result=finish(summary);
   if(result.ok&&owned){
    const receipts=parts.map(p=>[p.receiptId,p.stateHash+p.currentOverlayDigest]);
    ownedReads.set(result,{row:structuredClone(result),receipts,seen,activity});
   }
   return result;
  }catch{return fail('coverage-unavailable')}
 }
 const read=(env,q,token)=>resolve(env,q,token);
 async function readOwned(env,q,token){
  if(!q||q.count!==undefined&&q.count!==1)return fail('window');
  return resolve(env,{...q,count:1},token,true);
 }
 async function readCommitted(env,q,token){
  const scope=activityScope(q?.activity??{});
  if(!scope||q.count!==undefined&&q.count!==1)return fail('activity-window');
  return resolve(env,{...q,count:1},token,true,scope);
 }
 // A job total needs every distinct partition from this reader at one head.
 // Never accept JSON totals, overlapping arbitrary windows or altered rows.
 function combineOwned(rows,token){
  return aggregate(rows,token,false);
 }
 // Origin is the C38 selection stratum, never the household's parking
 // address. Only this reader can attribute a verified slot to a district.
 function combineByOrigin(rows,token){
  return aggregate(rows,token,true);
 }
 function aggregate(rows,token,geographic){
  if(token!==familyCoverageAuthority||!Array.isArray(rows)||rows.length!==slots.length)return fail('incomplete-job');
  const positions=new Set(),marks=new Map(),ids=new Set();
  const areas=new Map(),cities=new Map(),approvals=new Map();
  let total,activity;
  function bucket(map,key,row){
   if(!map.has(key)){
    const group=blank(0,0,row.worldVersion,row.worldMs);
    delete group.start;
    if(row.activity)group.activity={...row.activity,activePeople:0,excludedPeople:0,personMs:0};
    map.set(key,group);
   }
   const group=map.get(key);
   group.count++;
   addSummary(group,row);
   if(row.activity)for(const k of ['activePeople','excludedPeople','personMs'])group.activity[k]+=row.activity[k];
  }
  for(const value of rows){
   const record=ownedReads.get(value);
   if(!record||JSON.stringify(record.row)!==JSON.stringify(value))return fail('unverified-read');
   const {row,receipts,seen}=record;
   if(positions.has(row.start))return fail('duplicate-partition');
   positions.add(row.start);
   if(!total){
    total=blank(0,slots.length,row.worldVersion,row.worldMs);
    activity=record.activity;
    if(activity)total.activity={...row.activity,activePeople:0,excludedPeople:0,personMs:0};
   }
   const origin=slots[row.start].originDistrict;
   if(geographic){
    // Different districts may have distinct signed approvals, but never
    // mix time intervals, sequences or ticked and unticked partitions.
    if(!!activity!==!!record.activity||activity&&
      !same(activity,record.activity,['sequence','fromWorldMs','throughWorldMs']))return fail('mixed-activity');
    if(activity){
     const id=record.activity.activityApprovalId;
     if(approvals.has(origin)&&approvals.get(origin)!==id)return fail('mixed-activity');
     approvals.set(origin,id);
    }
    bucket(areas,origin,row);
    bucket(cities,districts.get(origin).city,row);
   }else if(JSON.stringify(activity)!==JSON.stringify(record.activity))return fail('mixed-activity');
   if(activity)for(const key of ['activePeople','excludedPeople','personMs'])total.activity[key]+=row.activity[key];
   if(!same(total,row,['worldVersion','worldMs']))return fail('mixed-head');
   for(const [id,mark] of receipts){
    if(marks.has(id)&&marks.get(id)!==mark)return fail('mixed-overlay');
    marks.set(id,mark);
   }
   for(const id of seen){
    if(ids.has(id))return fail('duplicate-registration');
    ids.add(id);
   }
   addSummary(total,row);
  }
  if(total.selectedPeople!==s.approvedCount)return fail('incomplete-job');
  if(activity&&(total.activity.activePeople!==total.modelOnlyPeople||
    total.activity.activePeople+total.activity.excludedPeople!==total.selectedPeople||
    !nat(total.activity.personMs)))return fail('activity-conflict');
  if(!geographic)return finish(total);
  const summarize=v=>{
   const result=finish(v);
   const complete=result.ok&&result.verifiedMembers===result.selectedPeople&&
    result.registered.households===result.verifiedHouseholds;
   return {...result,completeFleet:!!complete,
    allRegistered:complete?result.registered.vehicles:null,
    allVisible:complete&&result.visible.households===result.verifiedHouseholds?result.visible.vehicles:null};
  };
  const collect=map=>[...map.keys()].sort((a,b)=>typeof a==='number'?a-b:a.localeCompare(b))
   .map(origin=>({origin,...summarize(map.get(origin))}));
  const byDistrict=collect(areas),byCity=collect(cities),summary=summarize(total);
  if(!summary.ok||[...byDistrict,...byCity].some(v=>!v.ok))return fail('coverage-conflict');
  return {ok:true,summary,byDistrict,byCity,authorizesAssets:false,writes:0};
 }
 return Object.freeze({partitions:slots.length,read,readOwned,readCommitted,combineOwned,combineByOrigin});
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
