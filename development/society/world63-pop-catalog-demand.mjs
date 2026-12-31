// Candidate/model planning only. No official register, budget mutations or
// second payroll ledger. The existing national market planner is injected by
// the isolated owner; this code cannot commit a national or named hire.
import {industries} from '../../site/city2d-jobs.js';
import {additionalOccupationCatalog} from '../../site/city2d-occupation-catalog.js';
import {occupationRole} from './world63-occupation-roster.mjs';
import {createPopulationLifecycle,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';
export const approvedDemandProjection=Symbol('isolated catalog demand projections');
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const sum=a=>a.reduce((n,x)=>n+x,0);
const deny=reason=>({ok:false,formal:false,synthetic:true,reason});
const key=k=>typeof k==='string'&&/^[A-Za-z0-9._:-]{1,160}$/.test(k);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const occupationKeys=Object.freeze(industries.flatMap((s,i)=>[...s.jobs.map((_,j)=>({sector:i,roleKey:'base:'+j})),...additionalOccupationCatalog.filter(x=>x.sector===i).map(r=>({sector:i,roleKey:r.key}))]));
// Live independent named-market quotes are a narrow source of approved
// demand. Read actual open funded vacancies, not unit cash or catalogue.
// A single budget is shared by all roles of one unit; conservative lower
// bound from available-shift quotes does not duplicate its budget.
export function catalogDemandFromNamedMarket(snapshot,compiled,permit){
 if(permit!==approvedDemandProjection||!compiled?.ok||compiled.formal!==false||compiled.syntheticOnly!==true||snapshot?.formal!==false||
 !int(snapshot.revision,1)||snapshot.marketEpoch!==compiled.approval?.epoch||typeof snapshot.marketEmployers!=='function')return deny('named-market-not-admitted');
 const active=snapshot.marketEmployers(),units=[];
 if(!Array.isArray(active)||active.length!==compiled.employers.length||new Set(active.map(e=>e.id)).size!==active.length)return deny('mismatched-market-employers');
 for(const e of compiled.employers){
  const actual=active.find(a=>a.id===e.id),policy=compiled.approval.employers.find(p=>p.id===e.id);
  if(!actual||!policy||actual.sector!==e.sector||actual.city!==e.city||actual.districtId!==e.districtId||actual.capacity!==e.capacity||actual.roles.length!==e.roles.length)return deny('changed-employer-contract');
  let available=0;const roles=[];
  for(const r of e.roles){
   const q=snapshot.quote(e.id,r.key),p=policy.roles.find(x=>x.roleKey===r.key)?.policy;
   if(!p||!q||q.employerRevision!==actual.revision||q.employerContractRevision!==compiled.authoringRevision||q.evidence?.wagePerShift!==r.wagePerShift||q.verifiedIncumbents!==r.verifiedIncumbents||
    actual.roles.find(x=>x.roleKey===r.key)?.capacity!==r.capacity||!int(q.vacancies)||!int(q.affordableShifts)||!int(q.plannedPlacements,0,r.capacity-r.verifiedIncumbents)||!int(q.affordableShifts*r.wagePerShift))return deny('stale-or-unverified-quote');
   available=Math.max(available,q.affordableShifts*r.wagePerShift);
   roles.push({roleKey:r.key,quantity:actual.open&&actual.hiring?Math.min(q.vacancies,p.openings,q.affordableShifts):0,wage:r.wagePerShift,
    minAge:p.minAge,minEducation:p.minEducation,minExperience:p.minExperience,certificates:p.certificates});
  }
  const free=actual.capacity-sum(e.roles.map(r=>{const q=snapshot.quote(e.id,r.key);return q.verifiedIncumbents+q.plannedPlacements}));
  if(!int(free,0,actual.capacity))return deny('inconsistent-unit-occupancy');
  units.push({id:e.id,sourceRef:e.funding.sourceRef,sector:e.sector,seats:actual.open&&actual.hiring?free:0,available,roles});
 }
 return {ok:true,formal:false,synthetic:true,currency:'联邦币',kind:'approved-named-pilot-quotes',quoteEpoch:snapshot.marketEpoch,quoteRevision:snapshot.revision,
  city:compiled.approval.city,districtId:compiled.approval.districtId,units};
}
function validDemand(d,g){
 return d?.synthetic===true&&d.formal===false&&d.currency==='联邦币'&&d.city===g.city&&d.districtId===g.districtId&&
 ['approved-named-pilot-quotes','approved-isolated-model-envelope'].includes(d.kind)&&int(d.quoteRevision,1)&&key(d.quoteEpoch)&&d.quoteEpoch.startsWith('synthetic.')&&
 Array.isArray(d.units)&&d.units.length<=256&&new Set(d.units.map(u=>u.id)).size===d.units.length&&new Set(d.units.map(u=>u.sourceRef)).size===d.units.length&&d.units.every(u=>
 key(u.id)&&key(u.sourceRef)&&int(u.sector,0,11)&&int(u.seats,0,1000000)&&int(u.available,0,1000000000000)&&Array.isArray(u.roles)&&u.roles.length<=17&&new Set(u.roles.map(r=>r.roleKey)).size===u.roles.length&&u.roles.every(r=>
 occupationKeys.some(k=>k.sector===u.sector&&k.roleKey===r.roleKey)&&int(r.quantity,0,1000000)&&int(r.wage,1,1000000)&&int(r.minAge,0,120)&&int(r.minEducation,0,20)&&int(r.minExperience)&&Array.isArray(r.certificates)&&Array.from(r.certificates).every(key)));
}
function prepare(state,unit,role,limit){
 // Use the real aggregate employer from the national model. Add a new role
 // only using unfilled seats from existing base roles. Preserve incumbents.
 const next=structuredClone(state),career=next.career,employer=career.employers.find(e=>e.sector===unit.sector);
 if(!employer||!employer.open||!int(employer.availableVacancies,1))return null;
 const def=occupationRole({sector:unit.sector},role.roleKey,additionalOccupationCatalog);
 if(!def)return null;
 const r=employer.careerRoles[role.roleKey];
 if(!r){
  if(!role.roleKey.startsWith('extra:'))return null;
  const donors=employer.approvedRoles.filter(k=>k.startsWith('base:')).map(k=>employer.careerRoles[k]);
  const available=sum(donors.map(p=>p.openings)),seats=Math.min(available,limit,employer.availableVacancies);
  if(seats<1)return null;
  let n=seats;for(const d of donors){const take=Math.min(n,d.openings);d.openings-=take;d.capacity-=take;n-=take}
  employer.approvedRoles.push(role.roleKey);employer.careerRoles[role.roleKey]={minAge:role.minAge,minEducation:role.minEducation,minExperience:role.minExperience,rank:1,openings:seats,capacity:seats,certificates:[...role.certificates]};
  employer.wageOffers[role.roleKey]=role.wage;
  if(!career.roleCatalog.some(r=>r.sector===unit.sector&&r.key===role.roleKey))career.roleCatalog.push(additionalOccupationCatalog.find(r=>r.sector===unit.sector&&r.key===role.roleKey));
 }
 const target=employer.careerRoles[role.roleKey],actual=target.openings,admitted=Math.min(actual,limit,employer.availableVacancies);
 if(admitted<1)return null;
 // Temporary masked view for existing career planner: this single employer and
 // approved role can hire, with strongest existing/approved requirements.
 // Keep actual full capacities and policies outside the mask for restoration.
 const original=structuredClone(career.employers);
 for(const e of career.employers)for(const k of e.approvedRoles)e.careerRoles[k].openings=0;
 Object.assign(target,{openings:admitted,minAge:Math.max(target.minAge,role.minAge),minEducation:Math.max(target.minEducation,role.minEducation),
 minExperience:Math.max(target.minExperience,role.minExperience,def.requires??0),certificates:[...new Set([...target.certificates,...role.certificates])]});
 employer.wageOffers[role.roleKey]=role.wage;
 return {state:next,target,employerId:employer.id,original};
}
// Bound all allocation to a single validated anonymous district snapshot.
// Existing national planner owns eligibility, cohort split, revision and
// POP-conservation semantics. No actual employment records are returned.
export function simulateCatalogDemand(state,demand,{worldMs,planMarket,maxEvents=64,permit}={}){
 if(permit!==approvedDemandProjection||typeof planMarket!=='function'||!int(maxEvents,1,256)||!int(worldMs)||state?.synthetic!==true||state.formal!==false||
 !state.epoch?.startsWith('synthetic.')||state?.career?.groups?.length!==1||!createPopulationLifecycle(state.career,state.metadata,approvedLifecycleEvidence).ok||
 !validDemand(demand,state.career.groups[0]))return deny('invalid-isolated-demand-or-population');
 const start=state;let next=structuredClone(state);const matches=[],units=[];
 // Stable priority: more favorable wage first; each physical quote remains
 // explicitly distinct even though the district model only has sector totals.
 const entries=demand.units.flatMap(u=>u.roles.map(r=>({u,r}))).sort((a,b)=>b.r.wage-a.r.wage||a.u.id.localeCompare(b.u.id)||a.r.roleKey.localeCompare(b.r.roleKey));
 const remaining=new Map(demand.units.map(u=>[u.id,{seats:u.seats,budget:u.available}]));
 for(const {u,r} of entries){
  const rem=remaining.get(u.id);let n=Math.min(rem.seats,r.quantity,Math.floor(rem.budget/r.wage));
  while(n>0&&matches.length<maxEvents){
   const candidate=prepare(next,u,r,n);if(!candidate)break;
   const pool=next.career.cohorts.filter(c=>c.status==='unemployed'&&c.job===null).sort((a,b)=>b.experience-a.experience||a.id.localeCompare(b.id));
   let matched=null;
   for(const c of pool){
    const m=next.metadata.find(x=>x.cohortId===c.id);
    if(m?.memberKeys!==null||m?.schooling?.state==='enrolled'&&m.schooling.mode==='full-time'||c.age<candidate.target.minAge||c.age<next.career.workingAge||
     c.age>=next.career.retirementAge||c.education<candidate.target.minEducation||c.experience<candidate.target.minExperience||c.minWage>r.wage||
     !candidate.target.certificates.every(x=>c.certificates.includes(x)))continue;
    const result=planMarket(candidate.state,c.id,c.revision,worldMs);
    if(result?.ok){matched=result;break}
   }
   if(!matched)break;
   const receipt=matched.receipt,count=receipt.count;
   if(receipt.formal!==false||receipt.confirmedEmployment!==false||receipt.roleKey!==r.roleKey||receipt.employerId!==candidate.employerId||
    receipt.reason!=='hire'||!int(count,1,n)||receipt.paid!==0||receipt.populationDelta!==0)return deny('invalid-market-result');
   // Restore non-offered seats and incumbent policy after the planner's valid
   // transition. Account solely for the matched role's new modeled occupants.
   matched.next.career.employers=matched.next.career.employers.map(e=>{
    const prev=candidate.original.find(x=>x.id===e.id);
    if(e.id===candidate.employerId){prev.availableVacancies-=count;prev.careerRoles[r.roleKey].openings-=count;prev.revision=e.revision}
    return prev;
   });
   const validated=createPopulationLifecycle(matched.next.career,matched.next.metadata,approvedLifecycleEvidence);if(!validated.ok)return deny('invalid-restored-population');
   next=validated.state;rem.seats-=count;rem.budget-=count*r.wage;n-=count;
   matches.push({unit:u.id,sector:u.sector,roleKey:r.roleKey,count,wage:r.wage,modeled:true,appointmentConfirmed:false,paid:0});
  }
 }
 const g=next.career.groups[0],before=start.career.groups[0];
 if(g.population!==before.population||!eq(g.jobs,before.jobs)||!eq(g.pinned,before.pinned)||g.counts.unclassified!==before.counts.unclassified||
 sum(Object.values(g.counts))!==before.population||before.counts.unemployed-g.counts.unemployed!==sum(matches.map(x=>x.count)))return deny('population-conservation-failed');
 const report=occupationKeys.map(({sector,roleKey})=>{
  const rows=demand.units.filter(u=>u.sector===sector).flatMap(u=>u.roles.filter(x=>x.roleKey===roleKey));
  const beforeRole=start.career.employers.find(e=>e.sector===sector)?.careerRoles?.[roleKey]??null;
  const afterRole=next.career.employers.find(e=>e.sector===sector)?.careerRoles?.[roleKey]??null;
  const def=occupationRole({sector},roleKey,additionalOccupationCatalog);
  const eligible=rows.length?sum(start.career.cohorts.filter(c=>{
   const m=start.metadata.find(x=>x.cohortId===c.id);
   return m?.memberKeys===null&&!(m.schooling?.state==='enrolled'&&m.schooling.mode==='full-time')&&c.status==='unemployed'&&c.job===null&&
    m.ageAnchor+Math.floor((worldMs-m.anchorWorldMs)/(365*86400000))===c.age&&
    rows.some(q=>c.age>=Math.max(start.career.workingAge,q.minAge,beforeRole?.minAge??0)&&c.age<start.career.retirementAge&&
      c.education>=Math.max(q.minEducation,beforeRole?.minEducation??0)&&c.experience>=Math.max(q.minExperience,beforeRole?.minExperience??0,def?.requires??0)&&
      c.minWage<=q.wage&&[...(beforeRole?.certificates??[]),...q.certificates].every(x=>c.certificates.includes(x)));
  }).map(c=>c.count)):null;
  return {sector,roleKey,approvedModelDemand:rows.length?sum(rows.map(x=>x.quantity)):null,
   approvedWageOffers:rows.length?[...new Set(rows.map(x=>x.wage))]:null,eligibleAnonymousBefore:eligible,
   modelJobsBefore:beforeRole?.capacity??null,modelJobsAfter:afterRole?.capacity??null,modelVacanciesBefore:beforeRole?.openings??null,modelVacanciesAfter:afterRole?.openings??null,
   projectedPlacements:sum(matches.filter(m=>m.sector===sector&&m.roleKey===roleKey).map(m=>m.count)),confirmedFormalWorkers:null};
 });
 for(const u of demand.units){const rem=remaining.get(u.id);units.push({unit:u.id,sector:u.sector,sharedApprovedSeats:u.seats,conservativeWageBudget:u.available,projectedSeats:u.seats-rem.seats,projectedNextShiftCost:u.available-rem.budget,unallocatedBudget:rem.budget,remainingSeats:rem.seats})}
 return {ok:true,formal:false,synthetic:true,commitAllowed:false,projectionOnly:true,sourceRevision:state.revision,quoteRevision:demand.quoteRevision,quoteEpoch:demand.quoteEpoch,
  projectedPlacements:sum(matches.map(x=>x.count)),formalWorkersChanged:0,paid:0,modelPopulationDelta:0,roles:report,units,matches,eventsLimitReached:matches.length===maxEvents,scenarioState:next};
}

// Real read-only D1 integration. The caller owns binding identity checks;
// both SQL sources have independent markers and fail closed on changed
// revisions. No cross-database transaction is claimed or attempted.
export async function projectNationalCatalogDemand({nationalDB,economy,compiled,permit,planMarket,maxEvents=64}={}){
 if(permit!==approvedDemandProjection||!nationalDB?.prepare||!economy?.careerSnapshot||!compiled?.approval)return deny('dedicated-read-services-required');
 const {city,districtId}=compiled.approval;
 const clean="NOT EXISTS (SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('nb_meta','nb_district','nb_event','_cf_kv','_cf_metadata'))";
 const get=()=>nationalDB.prepare("SELECT m.revision AS globalRevision,m.year,m.cursor,d.revision,d.state FROM nb_district d CROSS JOIN nb_meta m WHERE m.id=1 AND m.ready=1 AND m.pilot='world63-national-pop-v1' AND m.epoch='synthetic.pop.national.v2' AND m.cursor=296 AND d.year=m.year AND d.city=? AND d.district=? AND "+clean+" AND (SELECT count(*) FROM nb_district)=296").bind(city,districtId).first();
 try{
  const row=await get();if(!row||!int(row.globalRevision)||!int(row.year,0,20))return deny('national-district-snapshot-unavailable-or-pending');
  const state=JSON.parse(row.state);if(state.revision!==row.revision||state.epoch!=='synthetic.pop.national.v2')return deny('stale-national-shard');
  const snapshot=await economy.careerSnapshot(),demand=catalogDemandFromNamedMarket(snapshot,compiled,permit);
  if(!demand.ok)return demand;
  const result=simulateCatalogDemand(state,demand,{permit,planMarket,maxEvents,worldMs:row.year*365*86400000});
  if(!result.ok)return result;
  const jobAfter=await economy.careerSnapshot(),after=await get();
  if(after?.globalRevision!==row.globalRevision||after.revision!==row.revision||after.state!==row.state||jobAfter?.revision!==snapshot.revision||jobAfter?.marketEpoch!==snapshot.marketEpoch)
   return deny('source-revision-changed');
  // Expose only bounded aggregate planning; do not emit proposed worker
  // identities or mutable state outside the internal synthetic planner.
  const {scenarioState,...report}=result;
  return {...report,nationalRevision:row.globalRevision,nationalEpoch:state.epoch,modelYear:row.year,scope:'read-only-cross-pilot-projection'};
 }catch{return deny('projection-unavailable')}
}

