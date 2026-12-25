import {markets} from '../../site/city2d-employment.js';
import {towns,industries,jobAt} from '../../site/city2d-jobs.js';
import {identity} from '../../site/city2d-routine.js';
export const occupationScope='isolated-world63-occupation-roster-v1';
const day=86400000, minute=60000,mod=(x,n)=>((x%n)+n)%n;
const sectors=industries.map((_,i)=>i);
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const districtPageLimit=48;
function policyOf(config,sector){
 const p=config?.[sector]??{mode:'capacity'};
 if(p.mode==='capacity')return {mode:'capacity'};
 if(p.mode==='population'&&integer(p.per100k,1,100000)&&integer(p.minimumDistrict??0,0,10000))
  return {mode:'population',per100k:p.per100k,minimumDistrict:p.minimumDistrict??0};
 throw new TypeError('invalid occupation capacity policy for sector '+sector);
}
export function occupationCapacityPlan({policies={}}={}){
 if(!markets.some(r=>r.sector===0))throw new Error('national population model unavailable');
 const normalized=sectors.map(s=>policyOf(policies,s));
 const cities=towns.map((name,city)=>{
  const cityRows=markets.filter(r=>r.city===city);
  const population=cityRows.filter(r=>r.sector===0).reduce((sum,r)=>sum+r.population,0);
  const occupations=sectors.map(sector=>{
   const policy=normalized[sector],districts=cityRows.filter(r=>r.sector===sector).map(r=>{
    const capacity=Math.min(r.slots,r.workers);
    return {id:r.id,name:r.name,modelPopulation:r.population,modeledJobs:r.slots,modeledWorkers:r.workers,
     target:policy.mode==='capacity'?capacity:Math.min(capacity,Math.max(policy.minimumDistrict,Math.ceil(r.population*policy.per100k/100000)))};
   });
   const sum=k=>districts.reduce((n,d)=>n+d[k],0),target=sum('target');
   // The baseline fixed roles are reserved, not materialized, duplicated,
   // reassigned, or counted as newly verified people by this plan.
   const reservedExistingFixedSlots=5;
   return {sector,label:industries[sector].name,policy,districts,modeledJobs:sum('modeledJobs'),modeledWorkers:sum('modeledWorkers'),target,
    reservedExistingFixedSlots,maximumAdditional:Math.max(0,target-reservedExistingFixedSlots)};
  });
  return {city,name,population,occupations};
 });
 const all=cities.flatMap(c=>c.occupations),sum=k=>all.reduce((n,s)=>n+s[k],0);
 return {scope:occupationScope,cities,policies:normalized,totalPopulation:cities.reduce((n,c)=>n+c.population,0),
  modeledJobs:sum('modeledJobs'),modeledWorkers:sum('modeledWorkers'),target:sum('target'),
  reservedExistingFixedSlots:sum('reservedExistingFixedSlots'),maximumAdditional:sum('maximumAdditional'),newRosterRecords:0,formal:false};
}
// A district cohort is a set of counted people, never a list of identities.
// Census confirms model employment totals only. Without an authoritative
// age/labor classification, all residual inhabitants stay unclassified.
const unworked=['minor','retired','unemployed','otherInactive','unclassified'];
const occupiedKey=k=>/^employed:([0-9]|1[01])$/.test(k)?Number(k.split(':')[1]):-1;
const keys=[...unworked,...sectors.map(s=>'employed:'+s)];
function groupTotal(counts){return keys.reduce((n,k)=>n+counts[k],0)}
export function populationGroup(plan,city,districtId,reclassification=null){
 const c=plan.cities[city],rows=c?.occupations.map(s=>s.districts.find(d=>d.id===districtId));
 if(!rows?.length||rows.some(r=>!r))return null;
 const population=rows[0].modelPopulation,counts=Object.fromEntries(keys.map(k=>[k,0]));
 for(let i=0;i<rows.length;i++)counts['employed:'+i]=rows[i].modeledWorkers;
 const residual=population-groupTotal(counts);
 if(residual<0)return null;
 if(reclassification!==null){
  // This is an explicit isolated classification of the residual only.
  if(unworked.some(k=>!integer(reclassification[k]))||unworked.reduce((a,k)=>a+reclassification[k],0)!==residual)return null;
  for(const k of unworked)counts[k]=reclassification[k];
 }else counts.unclassified=residual;
 return {scope:occupationScope,city,districtId,population,counts,jobs:rows.map(r=>r.modeledJobs),revision:0,formal:false};
}
function validPopulationGroup(group){
 return group?.scope===occupationScope&&group.formal===false&&integer(group.population)&&integer(group.revision)&&
 keys.every(k=>integer(group.counts?.[k]))&&groupTotal(group.counts)===group.population&&
 Array.isArray(group.jobs)&&group.jobs.length===sectors.length&&group.jobs.every((j,i)=>integer(j)&&group.counts['employed:'+i]<=j);
}
// Pure bounded POP transition. It is not a hire/fire operation in production.
// Materialized members must first release their existing assignment; no
// aggregate transfer is allowed to remove still-enrolled named identities.
export function movePopulationGroup(group,request,evidence,materializedInSource){
 if(!validPopulationGroup(group)||!request||!keys.includes(request.from)||!keys.includes(request.to)||
  request.from===request.to||!integer(request.count,1)||request.expectedRevision!==group.revision||
  !integer(materializedInSource)||group.counts[request.from]-materializedInSource<request.count||
  evidence?.scope!==occupationScope||evidence.approved!==true||evidence.eligibilityVerified!==true||
  evidence.kind!=='cohort-transition')return null;
 const from=occupiedKey(request.from),to=occupiedKey(request.to);
 if(request.from==='unclassified'||request.to==='unclassified')return null;
 if(to>=0){
  if(from<0&&request.from!=='unemployed')return null;
  if(evidence.qualificationVerified!==true||evidence.employerVerified!==true||
   evidence.city!==group.city||evidence.districtId!==group.districtId||evidence.sector!==to||
   !integer(evidence.wagePerShift)||evidence.currency!=='联邦币'||!integer(evidence.openings,request.count)||
   group.jobs[to]-group.counts[request.to]<request.count)return null;
 }else if(request.to==='retired'){
  if(from<0&&request.from!=='unemployed'||evidence.reason!=='retirement')return null;
 }else if(request.to==='unemployed'){
  if(from<0&&!(request.from==='minor'&&evidence.reason==='adult-eligibility')&&!(request.from==='otherInactive'&&evidence.reason==='labor-entry'))return null;
 }else if(request.to==='otherInactive'){
  if(request.from!=='unemployed'&&from<0||evidence.reason!=='labor-exit')return null;
 }else return null;
 const counts={...group.counts,[request.from]:group.counts[request.from]-request.count,[request.to]:group.counts[request.to]+request.count};
 const next={...group,counts,revision:group.revision+1};
 return validPopulationGroup(next)?next:null;
}
export function occupationRole(employer,key,additionalRoles=[]){
 if(!integer(employer?.sector,0,industries.length-1)||typeof key!=='string')return null;
 const base=/^base:([0-4])$/.exec(key);
 if(base){const j=jobAt(employer,Number(base[1]));return j&&{key,title:j.title,duty:j.duty,requires:j.requires,modeledPay:j.pay,modelRole:true}}
 const r=additionalRoles.find(q=>q.key===key&&q.sector===employer.sector&&q.proposed===true&&typeof q.title==='string'&&typeof q.duty==='string');
 return r?{key,title:r.title,duty:r.duty,modelRole:false,isolatedProposedRole:true}:null;
}
function shiftsOf(shifts){
 if(!Array.isArray(shifts)||shifts.length<1||shifts.length>12)return null;
 if(shifts.some(s=>!integer(s?.startMinute,0,1439)||!integer(s?.durationMinutes,1,1440)))return null;
 if(new Set(shifts.map(s=>s.startMinute)).size!==shifts.length)return null;
 return shifts.map(s=>({startMinute:s.startMinute,durationMinutes:s.durationMinutes}));
}
export function occupationShiftWindow(shifts,group,worldMs){
 const valid=shiftsOf(shifts);
 if(!valid||!integer(group,0,valid.length-1)||!integer(worldMs))return null;
 const s=valid[group],localMs=mod(worldMs+28800000,day);
 const onDuty=mod(localMs-s.startMinute*minute,day)<s.durationMinutes*minute;
 return {group,status:onDuty?'scheduled-duty':'scheduled-rest',onDuty,localHour:Math.floor(localMs/3600000),
  formalPresence:false,dispatchEligible:false};
}
function membership(readIdentity,readEmployer,id,record,additionalRoles){
 const p=identity(id),a=readIdentity?.(id),e=readEmployer?.(record.employerId);
 // Existing permanent resident identity only; the trusted caller owns job
 // assignment and employer approvals. A model workplace is not an employer.
 if(!p||!id.startsWith('local-')||p.student||p.visitor||p.occasional||!a||a.scope!==occupationScope||a.kind!=='npc'||a.id!==id||
  a.existing!==true||a.city!==p.city||a.approved!==true||a.assignment!=='occupation'||a.assignmentEnded===true||a.group!=='employed'||a.workingEligible!==true||a.qualificationVerified!==true||!e||e.scope!==occupationScope||e.kind!=='employer'||
  e.existing!==true||e.open!==true||e.id!==record.employerId||!integer(e.capacity,1)||!integer(e.availableVacancies,0,e.capacity)||!integer(e.revision,1)||
  !Array.isArray(e.approvedRoles)||!e.approvedRoles.includes(record.roleKey)||!integer(e.wageOffers?.[record.roleKey])||e.currency!=='联邦币'||!integer(e.sector,0,11)||
  e.city!==a.city||e.districtId!==a.districtId||e.sector!==a.sector||!shiftsOf(e.shifts))return null;
 for(const key of ['city','districtId','sector','roleKey','employerId','generation','revision','employerRevision'])
  if(a[key]!==record[key])return null;
 if(!integer(a.generation,1)||!integer(a.revision,1)||a.employerRevision!==e.revision)return null;
 const role=occupationRole(e,a.roleKey,additionalRoles);
 if(!role)return null;
 return {row:{id,city:a.city,districtId:a.districtId,sector:a.sector,roleKey:a.roleKey,employerId:a.employerId,
  generation:a.generation,revision:a.revision,employerRevision:a.employerRevision},employer:e,role:{...role,isolatedAuthorizedWage:e.wageOffers[a.roleKey],currency:e.currency}};
}
export function isolatedOccupationRoster(db,{requestedScope,readIdentity,readEmployer,plan=occupationCapacityPlan(),additionalRoles=[],readPopulationGroup=(city,districtId)=>populationGroup(plan,city,districtId)}={}){
 if(requestedScope!==occupationScope||plan.scope!==occupationScope||plan.formal!==false||typeof readIdentity!=='function'||typeof readEmployer!=='function'||typeof readPopulationGroup!=='function')throw new Error('explicit isolated assignment and employer authority required');
 const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
 if(tables.some(t=>t.name!=='isolated_occupation_roster'))throw new Error('not a dedicated occupation database; no automatic legacy migration');
 db.exec("CREATE TABLE IF NOT EXISTS isolated_occupation_roster(id TEXT PRIMARY KEY,city INTEGER NOT NULL,district_id TEXT NOT NULL,sector INTEGER NOT NULL,role_key TEXT NOT NULL,employer_id TEXT NOT NULL,generation INTEGER NOT NULL,revision INTEGER NOT NULL,employer_revision INTEGER NOT NULL,shift_group INTEGER NOT NULL,active INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS isolated_occupation_district ON isolated_occupation_roster(city,district_id,sector,active,id); CREATE INDEX IF NOT EXISTS isolated_occupation_district_page ON isolated_occupation_roster(city,district_id,active,id); CREATE INDEX IF NOT EXISTS isolated_occupation_employer ON isolated_occupation_roster(employer_id,active,shift_group); CREATE INDEX IF NOT EXISTS isolated_occupation_employer_role ON isolated_occupation_roster(employer_id,active,role_key);");
 const select="SELECT id,city,district_id AS districtId,sector,role_key AS roleKey,employer_id AS employerId,generation,revision,employer_revision AS employerRevision,shift_group AS shiftGroup,active FROM isolated_occupation_roster";
 const lookup=id=>db.prepare(select+" WHERE id=?").get(id);
 const verify=(id,q)=>membership(readIdentity,readEmployer,id,q,additionalRoles);
 const employerCount=db.prepare("SELECT count(*) n FROM isolated_occupation_roster WHERE employer_id=? AND active=1");
 const employerRoleCount=db.prepare("SELECT count(*) n FROM isolated_occupation_roster WHERE employer_id=? AND active=1 AND role_key=?");
 function remainingVacancies(e,roleKey){
  // The authoritative vacancy quote excludes existing employer staff but
  // not the additional named reservations in this isolated roster.
  const total=e.availableVacancies-employerCount.get(e.id).n;
  const limits=e.roleLimits;
  if(limits!==undefined&&(!limits||typeof limits!=='object'||Array.isArray(limits)))return 0;
  const cap=limits?.[roleKey];
  if(cap===undefined)return Math.max(0,total);
  if(!integer(cap,0,e.capacity))return 0;
  return Math.max(0,Math.min(total,cap-employerRoleCount.get(e.id,roleKey).n));
 }
 return {
  enroll(record){
   if(!record||typeof record.id!=='string')return null;
   const m=verify(record.id,record),r=m?.row;
   const city=r&&plan.cities[r.city],sector=city?.occupations[r.sector],district=sector?.districts.find(d=>d.id===r.districtId);
   const cohort=district&&readPopulationGroup(r.city,r.districtId);
   if(!m||!district||!validPopulationGroup(cohort)||cohort.city!==r.city||cohort.districtId!==r.districtId||cohort.population!==district.modelPopulation)return null;
   db.exec('BEGIN IMMEDIATE');
   try{
    const prior=lookup(r.id);
    if(prior&&(prior.active||r.generation<prior.generation||r.generation===prior.generation&&r.revision<=prior.revision)||
     db.prepare("SELECT count(*) n FROM isolated_occupation_roster WHERE city=? AND sector=? AND active=1").get(r.city,r.sector).n>=sector.maximumAdditional||
     db.prepare("SELECT count(*) n FROM isolated_occupation_roster WHERE city=? AND district_id=? AND sector=? AND active=1").get(r.city,r.districtId,r.sector).n>=Math.min(district.target,cohort.counts['employed:'+r.sector])||
     remainingVacancies(m.employer,r.roleKey)<1){db.exec('ROLLBACK');return null}
    const counts=m.employer.shifts.map(()=>0);
    for(const q of db.prepare("SELECT shift_group,count(*) n FROM isolated_occupation_roster WHERE employer_id=? AND active=1 GROUP BY shift_group").all(r.employerId))if(integer(q.shift_group,0,counts.length-1))counts[q.shift_group]=q.n;
    const group=counts.indexOf(Math.min(...counts));
    db.prepare("INSERT INTO isolated_occupation_roster VALUES(?,?,?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET city=excluded.city,district_id=excluded.district_id,sector=excluded.sector,role_key=excluded.role_key,employer_id=excluded.employer_id,generation=excluded.generation,revision=excluded.revision,employer_revision=excluded.employer_revision,shift_group=excluded.shift_group,active=1").run(r.id,r.city,r.districtId,r.sector,r.roleKey,r.employerId,r.generation,r.revision,r.employerRevision,group);
    db.exec('COMMIT');return {...r,shiftGroup:group,role:m.role,formal:false};
   }catch(e){db.exec('ROLLBACK');throw e}
  },
  // Only explicitly confirmed end-of-assignment can release the slot. Keep
  // the prior revision, so a stale assignment cannot resurrect the job.
  endAssignment(id){
   const prior=lookup(id),a=readIdentity(id);
   if(!prior?.active||a?.scope!==occupationScope||a.kind!=='npc'||a.id!==id||a.existing!==true||a.assignmentEnded!==true||
    !integer(a.generation,1)||!integer(a.revision,1)||a.generation<prior.generation||
    a.generation===prior.generation&&a.revision<=prior.revision)return false;
   return db.prepare("UPDATE isolated_occupation_roster SET active=0,generation=?,revision=? WHERE id=? AND generation=? AND revision=? AND active=1").run(a.generation,a.revision,id,prior.generation,prior.revision).changes===1;
  },
  // Locally bounded row projection only. A verified shift is still NOT
  // evidence of scene position or permission to perform any gameplay action.
  district({city,districtId,sector,worldMs,limit=24,offset=0,afterId}={}){
   // The small legacy offset can skip at most one maximum-sized page.
   // Later pages use the last returned ID as a binary seek, never a scan.
   if(!integer(city,0,plan.cities.length-1)||typeof districtId!=='string'||(sector!==undefined&&!integer(sector,0,11))||
    !integer(limit,1,districtPageLimit)||!integer(offset,0,districtPageLimit)||
    (afterId!==undefined&&(offset!==0||typeof afterId!=='string'||afterId.length>160)))return [];
   const start=afterId??'';
   const rows=sector===undefined?db.prepare(select+" WHERE city=? AND district_id=? AND active=1 AND id>? ORDER BY id LIMIT ? OFFSET ?").all(city,districtId,start,limit,offset):
    db.prepare(select+" WHERE city=? AND district_id=? AND sector=? AND active=1 AND id>? ORDER BY id LIMIT ? OFFSET ?").all(city,districtId,sector,start,limit,offset);
   return rows.map(q=>{const current=verify(q.id,q);return {...q,role:current?.role??null,shift:current?occupationShiftWindow(current.employer.shifts,q.shiftGroup,worldMs):null,formal:false}});
  },
  population(city,districtId){
   const group=readPopulationGroup(city,districtId);
   if(!validPopulationGroup(group)||group.city!==city||group.districtId!==districtId)return null;
   const registered=Object.fromEntries(sectors.map(i=>['employed:'+i,this.count({city,districtId,sector:i})]));
   if(sectors.some(i=>registered['employed:'+i]>group.counts['employed:'+i]))return null;
   return {group,registered,unmaterialized:Object.fromEntries(sectors.map(i=>['employed:'+i,group.counts['employed:'+i]-registered['employed:'+i]])),formal:false};
  },
  transition(group,request,evidence){
   if(!validPopulationGroup(group))return null;
   const sector=occupiedKey(request?.from||'');
   const count=sector>=0?this.count({city:group.city,districtId:group.districtId,sector}):0;
   const current=readPopulationGroup(group.city,group.districtId);
   if(!current||JSON.stringify(current)!==JSON.stringify(group))return null;
   const target=occupiedKey(request?.to||'');
   if(target>=0){
    if(evidence?.scope!==occupationScope||evidence.kind!=='cohort-transition'||evidence.approved!==true||
     typeof evidence.employerId!=='string'||!evidence.employerId||!integer(evidence.employerRevision,1))return null;
    const e=readEmployer(evidence.employerId);
    if(e?.scope!==occupationScope||e.kind!=='employer'||e.existing!==true||e.open!==true||
     e.id!==evidence.employerId||e.revision!==evidence.employerRevision||e.city!==group.city||
     e.districtId!==group.districtId||e.sector!==target||!integer(e.capacity,1)||
     !integer(e.availableVacancies,0,e.capacity)||!Array.isArray(e.approvedRoles)||!e.approvedRoles.includes(evidence.roleKey)||
     !occupationRole(e,evidence.roleKey,additionalRoles)||!integer(e.wageOffers?.[evidence.roleKey])||
     e.wageOffers[evidence.roleKey]!==evidence.wagePerShift||e.currency!==evidence.currency)return null;
    if(!integer(evidence.openings,0,remainingVacancies(e,evidence.roleKey)))return null;
   }
   // The returned population group is a pure preview, not an employer debit
   // or committed hire. A future authority must CAS the group revision and
   // employer vacancy/revision together before materializing the assignment.
   return movePopulationGroup(group,request,evidence,count);
  },
  count({city,districtId,sector}){if(!integer(city,0,plan.cities.length-1)||typeof districtId!=='string'||!integer(sector,0,11))return 0;return db.prepare("SELECT count(*) n FROM isolated_occupation_roster WHERE city=? AND district_id=? AND sector=? AND active=1").get(city,districtId,sector).n},
  get:lookup
 };
}
