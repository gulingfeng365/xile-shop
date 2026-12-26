// Public-service workload, physical worksite and shift capacity.
// Bounded by existing buildings / confirmed source rows, not 25M people.
// No hiring, assignment/attendance, asset transfer, wage or population write.
// Any actual mutation is exclusively the existing verified occupation owner.
import {readClock} from './worker.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {readGeneratedAdmissionCounts,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {readFormalPopDurableCounts,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {address,jobAt,towns} from '../../site/city2d-jobs.js';
import {schools} from '../../site/city2d-schools.js';
import {identity,routinePhase,delayAt} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
export const formalPublicServicesAuthority=Symbol('current formal public service owner planning, never user supplied');
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0,key=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=160;
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=code=>({ok:false,code,writes:0,authorizesPay:false,authorizesDispatch:false,authorizesEmployment:false});
const DAY=86400000,MAX_SHIFT=8*3600000;
const buckets=['age0to5','age6to11','age12to14','age15to17','age18to22','age23to64','age65plus','unknown'];
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const headSQL=`SELECT w.version,w.body FROM society_world w JOIN society_entities p ON p.kind='people' AND p.entity_id=? JOIN users u ON u.id=p.entity_id CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=? AND e.request_id=? AND e.world_ms=?`;
const head=(db,q)=>get(db,headSQL,q.uid,q.worldVersion,q.processedMs,q.epochId,q.epochAt);
const expected=(q,x)=>x&&x.epochId===q.epochId&&x.epochAt===q.epochAt&&x.worldVersion===q.worldVersion&&x.authorityWorldMs===q.authorityWorldMs&&x.city===q.city;
const roleIndex=k=>/^base:[0-4]$/.test(k)?Number(k.slice(5)):null;
const viableUnit=(f,city,sector)=>f&&f.city===city&&f.sector===sector&&f.open===true&&!f.sealed&&!f.publicOffice&&Array.isArray(f.staff);
const overlap=(a,b)=>a.shiftStart<b.shiftEnd&&b.shiftStart<a.shiftEnd;
// One or two clocks do not magically turn historical age counts into real
// enrollments, employment, queues or mortality. Accepted cohort counts are
// exact/current birth-derived *planning demand*, with explicit unknowns.
export function projectPublicServiceAgeDemand(q,verifiedScope,receipt,authority){
 if(authority!==formalPublicServicesAuthority||!expected(q,receipt)||!verifiedScope||receipt?.source!=='formal-c38-current-birth-cohort'||receipt.scope!=='admitted-current-age-only'||receipt.verified!==true||receipt.committed!==true||receipt.manifestId!==verifiedScope.manifestId||
  !Array.isArray(verifiedScope.districts)||!Array.isArray(receipt.districts)||receipt.districts.length!==verifiedScope.districts.length||receipt.districts.length>16)return null;
 const totals=ageRows(verifiedScope,receipt.districts,receipt.admitted);
 return totals?{source:'verified-current-C38-birth-age-planning-only',...totals}:null;
}
function ageRows(verifiedScope,rows,suppliedTotal){
 const expectedDistrict=new Map(verifiedScope.districts.map(d=>[d.district,d.admitted])),seen=new Set(),totals=Object.fromEntries(buckets.map(k=>[k,0]));
 if(expectedDistrict.size!==verifiedScope.districts.length||verifiedScope.districts.some(d=>!key(d.district)||!nat(d.admitted)))return null;
 let population=0;
 for(const r of rows){
  if(!key(r?.district)||seen.has(r.district)||!expectedDistrict.has(r.district)||r.admitted!==expectedDistrict.get(r.district)||!r.age||Object.keys(r.age).length!==buckets.length||buckets.some(k=>!nat(r.age[k])))return null;
  seen.add(r.district);
  const n=buckets.reduce((a,k)=>a+r.age[k],0);if(n!==r.admitted||!nat(population+n))return null;
  population+=n;for(const k of buckets)totals[k]+=r.age[k];
 }
 if(population!==suppliedTotal||population!==verifiedScope.districts.reduce((s,x)=>s+x.admitted,0)||population>25000000)return null;
 const adults=totals.age18to22+totals.age23to64+totals.age65plus;
 return {admitted:population,knownAge:population-totals.unknown,unknownAge:totals.unknown,
  potentialEducation:{primary:totals.age6to11,lowerSecondary:totals.age12to14,upperSecondary:totals.age15to17,optionalTertiaryAgeBand:totals.age18to22},
  potentialAdultResidents:adults,actualEnrollments:null,actualMunicipalDemand:null,actualEmployment:null,actualAttendance:null,planningOnly:true,addedPopulation:0};
}
// Genuine previously processed world-age snapshot is useful planning evidence,
// but NEVER accepted as a live clock/qualification receipt by the above API.
export function projectPublicServiceProcessedAgeEvidence(q,verifiedScope,evidence,authority){
 if(authority!==formalPublicServicesAuthority||!verifiedScope||!Array.isArray(verifiedScope.districts)||!Array.isArray(evidence?.districts)||
  evidence.scope!=='admitted-processed-world-age-planning-only'||evidence.source!=='approved-C38-historical-birth-derived-age-at-processed-world-snapshot'||evidence.notLiveClockReceipt!==true||evidence.notEmploymentQualification!==true||
  evidence.productionWrites!==0||evidence.addedPopulation!==0||evidence.manifestId!==verifiedScope.manifestId||evidence.epochId!==q.epochId||evidence.epochAt!==q.epochAt||evidence.worldVersion!==q.worldVersion||evidence.processedWorldMs!==q.processedMs)return null;
 const rows=evidence.districts.filter(d=>d.city===q.city);
 if(rows.length!==verifiedScope.districts.length||rows.length>16)return null;
 const totals=ageRows(verifiedScope,rows,rows.reduce((n,r)=>n+r.admitted,0));
 return totals?{source:'C38-verified-birth-age-at-processed-world-snapshot-planning-only',worldVersion:q.worldVersion,processedWorldMs:q.processedMs,notLiveClockReceipt:true,notEmploymentQualification:true,...totals}:null;
}

async function rangeByCity(db,q,districts,counts){
 if(!counts||districts.length===0||districts.length>16)return null;
 const ids=districts.map(x=>x.district),rows=await all(db,`SELECT origin_district,ordinal_first,ordinal_last,ranges_json FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=? AND origin_district IN (${ids.map(()=>'?').join(',')})`,q.epochId,q.epochAt,...ids);
 if(rows.length!==ids.length)return null;const by=new Map(rows.map(r=>[r.origin_district,r]));
 return districts.map(d=>{
  const r=by.get(d.district);if(!r||r.ordinal_first!==d.ordinalFirst||r.ordinal_last!==d.ordinalLast)throw Error('district range mismatch');
  const intervals=parse(r.ranges_json);if(!Array.isArray(intervals)||intervals.length>10000)throw Error('district range malformed');
  let n=0,prior=d.ordinalFirst-1;for(const a of intervals){if(!Array.isArray(a)||a.length!==2||!nat(a[0])||!nat(a[1])||a[0]<=prior||a[1]<a[0]||a[1]>d.ordinalLast)throw Error('district interval mismatch');prior=a[1];n+=a[1]-a[0]+1}
  if(n>d.ordinalLast-d.ordinalFirst+1)throw Error('district count overflow');
  return {district:d.district,baselinePopulation:d.ordinalLast-d.ordinalFirst+1,admitted:n};
 });
}
const queueSQL=`SELECT count(*) n FROM society_entities p,json_each(CASE WHEN json_type(p.body,'$.municipalCases')='array' THEN json_extract(p.body,'$.municipalCases') ELSE '[]' END) j
 WHERE p.kind='people' AND EXISTS(SELECT 1 FROM users u WHERE u.id=p.entity_id) AND json_extract(j.value,'$.city')=? AND json_extract(j.value,'$.status')='submitted'
 AND json_type(p.body,'$.cid')='text' AND length(json_extract(p.body,'$.cid'))>0
 AND json_extract(j.value,'$.cid')=json_extract(p.body,'$.cid') AND json_extract(j.value,'$.generation')=COALESCE(json_extract(p.body,'$.generation'),1)
 AND COALESCE(json_extract(p.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 AND (json_type(p.body,'$.incident') IS NULL OR json_type(p.body,'$.incident')='null')`;
// Keep JSON predicate explicit parentheses; absent incident field is valid.
const actualMunicipalQueueSQL=queueSQL;
async function educationRecords(db,ids){
 if(ids.length===0)return new Map();
 const rows=await all(db,`SELECT p.kind AS source,j.key AS relation,json_extract(j.value,'$.school') AS school,count(*) n
 FROM society_entities p,json_each(CASE WHEN json_type(p.body,'$.students')='object' THEN json_extract(p.body,'$.students') ELSE '{}' END) j
 WHERE p.kind IN ('people','npcs') AND (p.kind='npcs' OR EXISTS(SELECT 1 FROM users u WHERE u.id=p.entity_id)) AND j.key IN ('self','child') AND json_type(j.value,'$.school')='integer' AND json_extract(j.value,'$.school') IN (${ids.map(()=>'?').join(',')})
 AND COALESCE(json_extract(j.value,'$.finished'),0)<>1 AND COALESCE(json_extract(j.value,'$.graduated'),0)<>1
 AND COALESCE(json_extract(p.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased'
 GROUP BY p.kind,j.key,json_extract(j.value,'$.school')`,...ids);
 const r=new Map(ids.map(x=>[x,{playerSelf:0,playerChild:0,legacyNPCSelf:0,legacyNPCChild:0}]));
 for(const a of rows){if(!r.has(a.school)||!nat(a.n))throw Error('school records mismatch');const k=(a.source==='people'?'player':'legacyNPC')+(a.relation==='self'?'Self':'Child');r.get(a.school)[k]=a.n}
 return r;
}
function freeLegacyWindow(world,index,shift){
 const actor=identity('civic-'+index);if(!actor||actor.index!==index)return false;
 let t=shift.shiftStart;for(let guard=0;guard<32&&t<shift.shiftEnd;guard++){
  const p=routinePhase(actor,t,delayAt(world.routines?.[actor.id],t));
  if(!p||[0,1].includes(p.index)||!Number.isFinite(p.remainingMs))return false;
  t+=Math.max(1,Math.ceil(p.remainingMs));
 }
 return t>=shift.shiftEnd;
}
async function actualRoster(db,firmId,firm,worldVersion){
 if(!Array.isArray(firm.staff)||firm.staff.length>512||firm.staff.some(x=>!key(x))||new Set(firm.staff).size!==firm.staff.length)return null;
 const people=await all(db,`SELECT p.entity_id,p.revision,json_extract(p.body,'$.firm') firm,json_type(p.body,'$.role') roleType,json_extract(p.body,'$.role') role
 FROM json_each(?) j LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=j.value`,JSON.stringify(firm.staff));
 const fixed=await all(db,`SELECT entity_id,revision,body FROM society_entities WHERE kind='npcs' AND entity_id IN (?,?,?,?,?)`,...Array.from({length:5},(_,i)=>String(firmId*5+i)));
 const rosterGood=people.length===firm.staff.length&&people.every(p=>p.entity_id&&nat(p.revision)&&p.revision<=worldVersion&&p.firm===firmId&&p.roleType==='integer'&&nat(p.role)&&p.role<=4);
 const legacy=new Map();for(const row of fixed){const role=Number(row.entity_id)-firmId*5,body=parse(row.body);if(nat(role)&&role<5&&body&&nat(row.revision)&&row.revision<=worldVersion)legacy.set(role,body)}
 return {verifiedHumanRoster:rosterGood,occupiedHumanRoles:rosterGood?new Set(people.map(p=>p.role)):null,legacy,existingHumanRecords:people.length,existingLegacySlots:legacy.size};
}
const extraMunicipal=new Set(['extra:registry-clerk','extra:public-receptionist','extra:archives-clerk']);
const extraEducation=new Set(['extra:primary-teacher','extra:secondary-teacher','extra:assistant-teacher','extra:vocational-teacher','extra:research-assistant','extra:lab-assistant','extra:school-librarian']);
function actualSpace(map,plotId,city,sector){
 const spaces=[];for(let f=1;f<=3;f++){const s=workplaceSpace(map,plotId,f);if(!s)continue;if(s.city!==city||s.sector!==sector||s.plotId!==plotId)throw Error('facility map mismatch');spaces.push(s)}
 return spaces;
}
function stationRows(spaces){const seen=new Set(),rows=[];for(const s of spaces)for(const x of s.stations){
 if(seen.has(x.id)||!key(x.id)||x.capacity!==1||!Array.isArray(x.roles))throw Error('physical capacity mismatch');seen.add(x.id);
 rows.push({id:x.id,room:s.room,floor:s.floor,kind:x.kind,roles:x.roles.slice(),key:x.key});
 }return rows}
function slotWindow(row,roster,firm,firmId,world,shift,sector){
 const roles=row.roles.filter(x=>(sector===0?extraMunicipal:extraEducation).has(x));if(!roles.length||row.kind!=='staff')return null;
 const bases=row.roles.map(roleIndex).filter(x=>x!==null),reasons=[];
 if(!roster?.verifiedHumanRoster)reasons.push('human-roster-unverified');
 else if(bases.some(x=>roster.occupiedHumanRoles.has(x)))reasons.push('human-role-reserved');
 for(const base of bases){
  const actor=roster?.legacy.get(base);
  if(!actor||!jobAt(firm,base))reasons.push('fixed-source-unverified');
  else if(actor.coverUntil>world.tick||!freeLegacyWindow(world,firmId*5+base,shift))reasons.push('legacy-schedule-or-cover-reserved');
 }
 // A role with no actual legacy physical occupation is only a geometric
 // opening, never itself an approved economic vacancy.
 const posted=firm.formalPopPosts??[];
 if(!Array.isArray(posted)||posted.length>128||posted.some(p=>!nat(p.shiftStart)||!nat(p.shiftEnd)||p.shiftEnd<=p.shiftStart||!key(p.siteId)))reasons.push('posted-roster-unverified');
 else if(posted.some(p=>p.siteId===row.id&&overlap(p,shift)))reasons.push('published-shift-reserved');
 return {siteId:row.id,room:row.room,roleKeys:roles,shiftStart:shift.shiftStart,shiftEnd:shift.shiftEnd,
  physicalWindowAvailable:reasons.length===0,reservations:[...new Set(reasons)],actualVacancy:null,actualWorker:null,canAssign:false,authorizesPay:false};
}
async function fixedFacility(db,map,world,q,sector,shift){
 const firmId=q.city*12+sector,raw=await get(db,"SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=?",String(firmId)),firm=parse(raw?.body),plotId=address(q.city,sector).id;
 const spaces=actualSpace(map,plotId,q.city,sector),rows=stationRows(spaces),staff=rows.filter(x=>x.kind==='staff'&&x.roles.length);
 const employer=viableUnit(firm,q.city,sector)&&nat(raw?.revision)&&raw.revision<=q.worldVersion;
 const roster=employer?await actualRoster(db,firmId,firm,q.worldVersion):null;
 const id=employer?'formal-unit:'+await sha([q.epochId,q.epochAt,String(firmId)]):null;
 const windows=employer&&spaces.length?staff.map(s=>slotWindow(s,roster,firm,firmId,world,shift,sector)).filter(Boolean):[];
 return {kind:sector===0?'municipal-fixed-unit':'education-fixed-university-unit',sector,city:q.city,plotId,
  verifiedBuiltFacility:spaces.length>0,verifiedOpenFormalUnit:!!employer,employerId:id,unitRevision:employer?raw.revision:null,
  explicitStaffCapacity:employer&&positive(firm.positions)?firm.positions:null,physicalStaffWorkstations:staff.length,
  visibleVisitorSeats:rows.filter(x=>x.kind==='visitor').length,actualInstitutionCapacity:null,
  verifiedExistingHumanRoster:roster?.verifiedHumanRoster??false,existingHumanRoleRecords:roster?.existingHumanRecords??null,existingLegacySlots:roster?.existingLegacySlots??null,
  actualOnDuty:null,verifiedOnDutyEvidence:0,actualServiceThroughput:null,windows,authorizesEmployment:false};
}
function schoolFacility(map,q,s,records){
 const spaces=actualSpace(map,s.id,q.city,5),rows=stationRows(spaces),staff=rows.filter(x=>x.kind==='staff'&&x.roles.length);
 return {kind:'existing-school-catalogue-and-enrollment-site',sector:5,city:q.city,school:s.index,stage:s.stage,plotId:s.id,
  verifiedBuiltFacility:spaces.length>0,verifiedOpenFormalUnit:null,employerId:null,physicalStaffWorkstations:staff.length,
  visibleVisitorSeats:rows.filter(x=>x.kind==='visitor').length,actualInstitutionCapacity:null,explicitStaffCapacity:null,
  currentSchoolingRecords:records,actualUniqueStudentPeople:null,actualOnDuty:null,verifiedOnDutyEvidence:0,
  actualServiceThroughput:null,canAssign:false,blocked:'independent-formal-education-employer-and-roster-owner-required'};
}
// Read one city, <=2 fixed units and <=18 existing campuses, <=16 districts.
// Never enumerates or materializes national admitted or historical identities.
export async function readFormalPublicServiceCity(env,q,readers={},authority){
 if(authority!==formalPublicServicesAuthority||!env?.XILE_DB?.prepare||!key(q?.uid)||!key(q.epochId)||!nat(q.epochAt)||!positive(q.worldVersion)||!nat(q.processedMs)||!nat(q.city)||q.city>=towns.length)return fail('invalid-server-snapshot');
 const db=env.XILE_DB;
 try{
  const epoch=await readWorld63Epoch(db),r=await head(db,q),world=parse(r?.body),clock=await readClock(env);
  if(!epoch||epoch.request_id!==q.epochId||epoch.world_ms!==q.epochAt||!world||!nat(clock.worldMs)||clock.worldMs<q.processedMs)return fail('stale-formal-world');
  const shift={shiftStart:q.shiftStart??clock.worldMs,shiftEnd:q.shiftEnd??clock.worldMs+4*3600000};
  if(!nat(shift.shiftStart)||!nat(shift.shiftEnd)||shift.shiftStart<clock.worldMs||shift.shiftEnd<=shift.shiftStart||shift.shiftEnd-shift.shiftStart>MAX_SHIFT||shift.shiftEnd>clock.worldMs+DAY)return fail('invalid-shift-window');
  const map=expand(region(simulate(0)),0,()=>{});map.syncWorks(world.works??{});map.syncSites(world.development??{});
  const districts=populationIndexInfo().districts.filter(d=>d.city===q.city);
  if(districts.length===0||districts.length>16)return fail('district-source-unverified');
  const counts=await readGeneratedAdmissionCounts(db,q,generatedAdmissionAuthority),durable=await readFormalPopDurableCounts(db,q,formalPopDurableAuthority);
  if(counts&&durable&&counts.generatedStateMaterialized!==durable.generatedMaterialized)return fail('population-ledger-inconsistent');
  const range=await rangeByCity(db,q,districts,counts),bridge=await readFormalC38Bridge(env),summary=bridge?await bridge.bridge.readVerifiedManifestSummary(identityBridgeAuthority):null;
  let age=null,processedAgeEvidence=null;
  if(summary?.aliasOnly===true&&summary.epochId===q.epochId&&summary.epochAt===q.epochAt&&summary.authorizesEmployment===false&&summary.admitted===counts?.generatedRangeAdmitted&&range&&typeof readers.readVerifiedAgeCohorts==='function'){
   const ageContext={...q,authorityWorldMs:clock.worldMs};
   const receipt=await readers.readVerifiedAgeCohorts({...ageContext,manifestId:summary.manifestId,districts:range.map(x=>x.district)});
   age=projectPublicServiceAgeDemand(ageContext,{manifestId:summary.manifestId,districts:range},receipt,authority);
  }
  if(summary?.aliasOnly===true&&summary.epochId===q.epochId&&summary.epochAt===q.epochAt&&summary.authorizesEmployment===false&&summary.admitted===counts?.generatedRangeAdmitted&&range&&typeof readers.readProcessedAgeEvidence==='function'){
   const evidence=await readers.readProcessedAgeEvidence({epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,processedMs:q.processedMs,city:q.city,manifestId:summary.manifestId});
   processedAgeEvidence=projectPublicServiceProcessedAgeEvidence(q,{manifestId:summary.manifestId,districts:range},evidence,authority);
   // Historical display is distinct from a current-world planning receipt.
   // The current active manifest and district ranges must still match.
   if(!processedAgeEvidence&&nat(evidence?.worldVersion)&&evidence.worldVersion<q.worldVersion&&nat(evidence?.processedWorldMs)&&evidence.processedWorldMs<=q.processedMs){
    const archived=projectPublicServiceProcessedAgeEvidence({...q,worldVersion:evidence.worldVersion,processedMs:evidence.processedWorldMs},{manifestId:summary.manifestId,districts:range},evidence,authority);
    if(archived)processedAgeEvidence={...archived,archived:true,currentWorldVersion:q.worldVersion};
   }
  }
  const municipal=await fixedFacility(db,map,world,q,0,shift),university=await fixedFacility(db,map,world,q,5,shift),campuses=schools.filter(s=>s.city===q.city);
  if(campuses.length>18)return fail('campus-catalogue-boundary');
  const schoolCounts=await educationRecords(db,campuses.map(s=>s.index)),schoolFacilities=campuses.map(s=>schoolFacility(map,q,s,schoolCounts.get(s.index)));
  const queue=await get(db,actualMunicipalQueueSQL,q.city);
  if(!nat(queue?.n))return fail('municipal-queue-unverified');
  const final=await head(db,q),epoch2=await readWorld63Epoch(db);
  if(!final||epoch2?.request_id!==epoch.request_id||epoch2.world_ms!==epoch.world_ms)return fail('snapshot-changed');
  return {ok:true,scope:'formal-public-service-planning-v1',city:q.city,worldVersion:q.worldVersion,epochId:q.epochId,epochAt:q.epochAt,processedMs:q.processedMs,authorityWorldMs:clock.worldMs,paused:clock.paused===true,shift,
   population:{baselineDistricts:districts.length,baselinePopulation:districts.reduce((s,d)=>s+d.ordinalLast-d.ordinalFirst+1,0),nationwideFormalAdmittedRange:counts?.generatedRangeAdmitted??null,nationwideMaterialized:durable?.materialized??null,
    admittedWithinCity:range?range.reduce((s,d)=>s+d.admitted,0):null,verifiedRangeDistricts:range,historicalC38Population:summary?.population??null,historicalRegisteredVoters:summary?.historicalRegistered??null,age,processedAgeEvidence,actualEmployment:null,actualAttendance:null},
   municipal:{actualPendingPlayerCaseRecords:queue.n,facility:municipal},
   education:{actualExistingSchoolingRecords:[...schoolCounts.values()].reduce((s,x)=>({playerSelf:s.playerSelf+x.playerSelf,playerChild:s.playerChild+x.playerChild,legacyNPCSelf:s.legacyNPCSelf+x.legacyNPCSelf,legacyNPCChild:s.legacyNPCChild+x.legacyNPCChild}),{playerSelf:0,playerChild:0,legacyNPCSelf:0,legacyNPCChild:0}),actualGeneratedEnrollment:null,facilities:[university,...schoolFacilities]},
   publicSafety:{status:'await-verified-actual-service-owner'},healthcare:{status:'await-verified-actual-service-owner'},cleaning:{status:'await-verified-actual-service-owner'},writes:0,authorizesPay:false,authorizesDispatch:false,authorizesEmployment:false,addedPopulation:0};
 }catch{return fail('public-service-source-unavailable')}
}
// Only domain owners with a real formal vacancy/qualification/attendance
// contract may execute. Do not convert geometric openings/age demand to jobs.
// Returns an explicit request to the already-bound owner, not a fake receipt.
export async function prepareFormalPublicServiceDuty(plan,request,readers={},authority){
 if(authority!==formalPublicServicesAuthority||!plan?.ok||plan.scope!=='formal-public-service-planning-v1'||!request||request.city!==plan.city||request.worldVersion!==plan.worldVersion||request.epochId!==plan.epochId||request.epochAt!==plan.epochAt||
  ![0,5].includes(request.sector)||!positive(request.ordinal)||!key(request.rangeApprovalId)||!key(request.postReceipt)||!key(request.siteId)||!key(request.roleKey))return fail('invalid-owner-duty-request');
 const facility=request.sector===0?plan.municipal.facility:plan.education.facilities.find(f=>f.employerId===request.employerId);
 if(!facility?.verifiedOpenFormalUnit||facility.employerId!==request.employerId||!facility.verifiedBuiltFacility)return fail('formal-employer-unverified');
 const slot=facility.windows?.find(w=>w.siteId===request.siteId&&w.roleKeys.includes(request.roleKey)&&w.shiftStart===request.shiftStart&&w.shiftEnd===request.shiftEnd);
 // A real published post is reserved, not an open candidate. It must be
 // rechecked by the actual occupation owner; geometry alone never authorizes.
 if(!slot||!slot.reservations?.includes('published-shift-reserved')||typeof readers.readVerifiedPostedJob!=='function'||typeof readers.readVerifiedEligibility!=='function')return fail('actual-published-job-or-qualification-owner-required');
 const post=await readers.readVerifiedPostedJob(request),qualification=await readers.readVerifiedEligibility(request);
 if(!post||post.committed!==true||post.source!=='formal-employer-job-post'||!qualification||qualification.committed!==true||qualification.source!=='formal-employment-eligibility'||qualification.accepted!==true||qualification.qualificationVerified!==true||
  [post,qualification].some(x=>['epochId','epochAt','worldVersion','city','ordinal','employerId','siteId','roleKey','shiftStart','shiftEnd','postReceipt'].some(k=>x[k]!==request[k])))return fail('actual-job-or-qualification-unverified');
 return {ok:true,owner:request.sector===0?'generated-municipal-duty-owner':'formal-education-duty-owner',operation:'recheck-and-issue-appointment-via-existing-owner',ordinal:request.ordinal,
  request:{...request},identityMaterialization:'existing-national-C38-owner-only',actualAppointment:false,actualAttendance:null,authorizesPay:false,authorizesDispatch:false,authorizesEmployment:false,writes:0};
}
