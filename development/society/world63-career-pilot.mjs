// End-to-end isolated career pilot. The three existing readers/owners are reused; this
// module owns no society_world, employer ledger, identity or salary table.
import {readDistrictOccupationFlow} from './world63-occupation-district-flow.mjs';
import {readRegisteredEmployerRoster} from './world63-occupation-identity.mjs';
import {careerScope,employerFromCareerQuotes,planCareerTransition} from './world63-career-mobility.mjs';
import {occupationScope} from './world63-occupation-roster.mjs';
export const careerPilotScope='isolated-world63-career-pilot-v1';
const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const fail=reason=>({ok:false,reason});
const str=v=>typeof v==='string'&&v.length>0&&v.length<=100;
const key=i=>'employed:'+i;
export async function readCareerPilotEvidence(db,request){
 if(!request||!Array.isArray(request.firmIds)||request.firmIds.length>12||request.firmIds.some(x=>!int(x))||
    new Set(request.firmIds).size!==request.firmIds.length)return fail('invalid-scope');
 const {epochId,expectedVersion,city,districtId,firmIds}=request;
 const district=await readDistrictOccupationFlow(db,{epochId,expectedVersion,city,districtId});
 if(!district.ok)return fail(district.code);
 const rosters=await Promise.all(firmIds.map(firmId=>readRegisteredEmployerRoster(db,{epochId,expectedVersion,firmId})));
 if(rosters.some(r=>!r.ok))return fail(rosters.find(r=>!r.ok).code);
 if(rosters.some(r=>r.epochId!==district.epochId||r.worldVersion!==district.worldVersion||
   r.records.some(person=>person.city!==city)))return fail('mismatched-roster-snapshot');
 // Never project names / private CID or treat incomplete roster coverage as a vacancy.
 return {ok:true,scope:careerPilotScope,formal:false,source:district,
   rosters:rosters.map(r=>({firmId:r.firmId,verifiedStored:r.verifiedStored,missing:r.missing.length,coverage:r.coverage,
     vacancies:null,assignmentVerified:false})),
   formalGate:{mayApply:false,reason:'incomplete-pinned-counts-and-assignment-authority',
     needs:['complete materialized status/sector counts','trusted CID/generation and actual qualification','current contract and role vacancy authority','housing approval for migration','single population/employer/ledger CAS transaction']},
   actualNewWorkers:0,actualWagesPaid:0,mayDispatch:false};
}
export function prepareSyntheticCareerPilot(evidence,approval){
 const s=evidence?.source;
 if(!evidence?.ok||evidence.scope!==careerPilotScope||evidence.formal!==false||!s?.ok||
 !approval||approval.scope!==careerPilotScope||approval.formal!==false||approval.nonPlayerSynthetic!==true||
 !str(approval.id)||approval.epochId!==s.epochId||approval.worldVersion!==s.worldVersion||
 approval.city!==s.city||approval.districtId!==s.districtId||!int(approval.count,1,100)||
 approval.count>s.savedSimulation.seeking)return fail('pilot-not-admitted');
 if(!approval.cohort||approval.cohort.status!=='unemployed'||approval.cohort.job!==null||
 approval.cohort.count!==approval.count||approval.cohort.id!=='pilot:'+approval.id||
 !int(approval.workingAge,1,120)||!int(approval.retirementAge,approval.workingAge+1,120))return fail('invalid-synthetic-cohort');
 const counts={minor:0,retired:0,unemployed:s.savedSimulation.seeking,otherInactive:0,unclassified:s.savedSimulation.unclassified};
 for(const sec of s.sectors)counts[key(sec.sector)]=sec.modelEmployed;
 // The entire copied baseline is pinned except explicitly approved synthetic counts. The pilot
 // may transition its invented residents only, never claim true district demographics.
 const pinned={...counts,unemployed:counts.unemployed-approval.count};
 const group={scope:occupationScope,formal:false,city:s.city,districtId:s.districtId,population:s.population,
 counts,jobs:s.sectors.map(sec=>sec.modelJobs),pinned,revision:0};
 const c={...structuredClone(approval.cohort),city:s.city,districtId:s.districtId,revision:1};
 return {ok:true,scope:careerPilotScope,formal:false,approvalId:approval.id,sourceRef:{epochId:s.epochId,worldVersion:s.worldVersion},
 group,cohort:c,workingAge:approval.workingAge,retirementAge:approval.retirementAge,syntheticOnly:true,actualWorkers:0};
}
// Quotes must come from the isolated ledger, which is the sole atomic transaction owner.
// This function is advisory and never commits the separate career test store.
export function choosePilotHire(pilot,employerViews,epoch,revision=0){
 if(!pilot?.ok||pilot.formal!==false||pilot.syntheticOnly!==true||!str(epoch)||
   !Array.isArray(employerViews)||employerViews.some(v=>!v||v.syntheticOnly!==true||!v.employer?.id?.startsWith('pilot:')||
    !v.employer.id.startsWith('pilot:'+pilot.approvalId+':')))return fail('isolated-employer-required');
 const employers=employerViews.map(v=>employerFromCareerQuotes(v.employer,v.rolePolicies,v.quotes,v.roleCatalog));
 if(employers.some(e=>!e))return fail('quote-mismatch');
 const state={scope:careerScope,formal:false,epoch,revision,workingAge:pilot.workingAge,retirementAge:pilot.retirementAge,
   groups:[pilot.group],cohorts:[pilot.cohort],employers,roleCatalog:employerViews[0]?.roleCatalog??[]};
 const plan=planCareerTransition(state,{epoch,expectedRevision:revision,action:'seek',cohortId:pilot.cohort.id,cohortRevision:pilot.cohort.revision});
 return plan.ok?{...plan,authority:'preview-only',actualWagesPaid:0}:plan;
}

// Existing economy validates group jobs against its supplied candidate plan. For a saved
// flow that changed establishments, preserve the district's actual simulation ceilings
// in the local rehearsal plan only; no official generator or count is rewritten.
export function pilotEconomyPlan(basePlan,pilot){
 if(basePlan?.scope!==occupationScope||!pilot?.ok||pilot.scope!==careerPilotScope||pilot.syntheticOnly!==true)return null;
 const g=pilot.group,c=basePlan.cities?.[g.city];
 if(!c||c.occupations.length!==12||c.occupations.some(s=>!s.districts.some(d=>d.id===g.districtId&&d.modelPopulation===g.population)))return null;
 const cities=basePlan.cities.slice();
 cities[g.city]={...c,occupations:c.occupations.map(s=>({...s,districts:s.districts.map(d=>d.id===g.districtId?{
 ...d,modeledJobs:g.jobs[s.sector],modeledWorkers:g.counts[key(s.sector)]}:d)}))};
 return {...basePlan,cities,formal:false,rehearsalOnly:true};
}
function sameCounts(a,b){return Object.keys(a).length===Object.keys(b??{}).length&&Object.keys(a).every(k=>a[k]===b[k])}
export function evaluatePilotHire(economy,pilot,approvedEmployers,{epoch}={}){
 if(!economy||!pilot?.ok||!Array.isArray(approvedEmployers)||!approvedEmployers.length)return fail('pilot-not-admitted');
 const g=economy.population(pilot.group.city,pilot.group.districtId);
 if(!g||g.revision!==pilot.group.revision||!sameCounts(g.counts,pilot.group.counts)||
 g.jobs.some((n,i)=>n!==pilot.group.jobs[i]))return fail('stale-pilot-group');
 const views=[];
 for(const cfg of approvedEmployers){
   if(cfg.syntheticOnly!==true||!Array.isArray(cfg.roles)||!cfg.id?.startsWith('pilot:'+pilot.approvalId+':')||
      cfg.city!==g.city||cfg.districtId!==g.districtId)return fail('invalid-pilot-employer');
   const quotes=cfg.roles.map(r=>economy.quote(cfg.id,r.roleKey));
   if(quotes.some(q=>!q||q.formal!==false||q.evidence.employerId!==cfg.id||q.evidence.city!==cfg.city||
      q.evidence.districtId!==cfg.districtId||q.evidence.sector!==cfg.sector||q.employerRevision!==quotes[0].employerRevision))return fail('stale-or-missing-quote');
   const availableVacancies=cfg.capacity-quotes.reduce((n,q)=>n+q.verifiedIncumbents+q.plannedPlacements,0);
   if(!int(availableVacancies,0,cfg.capacity))return fail('invalid-pilot-employer-capacity');
   const employer={scope:occupationScope,kind:'employer',id:cfg.id,existing:true,city:cfg.city,districtId:cfg.districtId,
    sector:cfg.sector,revision:quotes[0].employerRevision,capacity:cfg.capacity,availableVacancies,
    open:cfg.open===true,currency:'联邦币',approvedRoles:cfg.roles.map(r=>r.roleKey),
    wageOffers:Object.fromEntries(quotes.map(q=>[q.evidence.roleKey,q.evidence.wagePerShift]))};
   views.push({employer,quotes,syntheticOnly:true,rolePolicies:Object.fromEntries(cfg.roles.map(r=>[r.roleKey,r.policy])),roleCatalog:cfg.roleCatalog});
 }
 return choosePilotHire(pilot,views,epoch);
}
// Build the existing ledger's command from the exact plan. The authorityId belongs to the
// separately trusted test harness; the economy checks full command intent before any commit.
export function pilotHireCommand(pilot,decision,{principal,requestId,authorityId}={}){
 const r=decision?.receipt,g=pilot?.group,to=r?.transfer?.to;
 if(!pilot?.ok||pilot.syntheticOnly!==true||!decision?.ok||r?.reason!=='hire'||r.formal!==false||
    r.sourceCohortId!==pilot.cohort.id||r.from!=='unemployed'||r.transfer.from!==null||
    !to?.employerId?.startsWith('pilot:'+pilot.approvalId+':')||
    !int(r.count,1,pilot.cohort.count)||r.count!==r.transfer.people||
    r.guard.groups.length!==1||r.guard.groups[0].expectedRevision!==g.revision||
    r.guard.employers.length!==1||r.guard.employers[0].id!==to.employerId||
    !str(principal)||!str(requestId)||!str(authorityId))return null;
 return {principal,requestId,authorityId,city:g.city,districtId:g.districtId,expectedGroupRevision:g.revision,
    from:r.from,to:r.to,count:r.count,source:null,target:{employerId:to.employerId,roleKey:to.roleKey,expectedRevision:r.guard.employers[0].expectedRevision}};
}

// A partial appointment can leave several eligible synthetic members searching.
// Continue from the *committed* shared POP version, never from a repeated old decision.
export function resumePilotRemainder(economy,pilot,decision,receipt){
 const r=decision?.receipt;
 if(!pilot?.ok||pilot.syntheticOnly!==true||!decision?.ok||!receipt?.ok||receipt.formal!==false||receipt.moneyMoved!==0||
    r?.reason!=='hire'||r.sourceCohortId!==pilot.cohort.id||receipt.count!==r.count||
    receipt.populationRevision!==pilot.group.revision+1||
    receipt.targetRevision!==r.guard.employers[0]?.nextRevision)return fail('unconfirmed-ledger-transition');
 const g=economy.population(pilot.group.city,pilot.group.districtId),planned=decision.next?.groups?.[0];
 if(!g||g.revision!==receipt.populationRevision||!planned||!sameCounts(g.counts,planned.counts)||
    g.population!==planned.population||g.jobs.some((n,i)=>n!==planned.jobs[i]))return fail('ledger-proof-mismatch');
 const remaining=pilot.cohort.count-r.count;
 if(!remaining)return {ok:true,done:true,formal:false,actualWorkers:0};
 const next=decision.next.cohorts.find(c=>c.id===pilot.cohort.id);
 if(!next||next.count!==remaining||next.status!=='unemployed'||next.job!==null||
 next.revision!==pilot.cohort.revision+1)return fail('cohort-remainder-mismatch');
 // Existing hires from this pilot are already accounted for and may not be selected again.
 const pinned={...g.pinned,...planned.pinned};
 pinned['employed:'+r.to.slice(9)]+=r.count;
 return {...pilot,done:false,group:{...g,pinned},cohort:next,actualWorkers:0};
}

// Optional naming of ONE already-placed synthetic participant. Civil proof alone cannot
// create assignment authority; caller must separately approve the exact CID / mapping.
export function pilotNamedAttachCommand(economy,civil,pilot,hired,{mapping,principal,requestId,authorityId,assignmentId}={}){
 const m=mapping,r=hired?.receipt;
 if(!pilot?.ok||pilot.syntheticOnly!==true||!r||r.formal!==false||r.reason!=='hire'||!m||m.approved!==true||
   m.syntheticOnly!==true||!str(assignmentId)||!str(principal)||!str(requestId)||!str(authorityId)||
   m.approvalId!==pilot.approvalId||m.employerId!==r.employerId||m.roleKey!==r.roleKey||
   !m.employerId?.startsWith('pilot:'+pilot.approvalId+':'))return null;
 const h=civil.head(),person=civil.read(m.index);
 if(!h||!person||person.scope!=='synthetic-occupation-npc-pilot-v1'||person.synthetic!==true||
   person.formal!==false||person.civilVerified!==true||h.epochId!==m.epochId||
   h.worldVersion!==m.worldVersion||person.epochId!==m.epochId||person.cid!==m.cid||
   !person.cid?.startsWith('npc-pilot:')||person.generation!==m.generation||person.revision!==m.identityRevision||
   person.workplace?.firmId!==m.fixtureFirmId||person.workplace.city!==pilot.group.city||
   person.workplace.districtId!==pilot.group.districtId||person.workplace.sector!==m.sector||
   r.to!==key(m.sector)||person.homeDistrictId!==pilot.group.districtId)return null;
 const g=economy.population(pilot.group.city,pilot.group.districtId),q=economy.quote(m.employerId,m.roleKey);
 if(!g||!q||q.formal!==false||q.evidence.sector!==m.sector||q.plannedPlacements<=q.namedRehearsalAssignments)return null;
 return {principal,requestId,authorityId,assignmentId,cid:person.cid,generation:person.generation,
    expectedGroupRevision:g.revision,target:{employerId:m.employerId,roleKey:m.roleKey,expectedRevision:q.employerRevision}};
}
