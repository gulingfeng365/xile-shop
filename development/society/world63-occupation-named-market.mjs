// Named market lifecycle adapter; the existing cohort career planner ranks
// the offers, and the existing D1 economy is the only writer. No browser,
// employer payment grant, formal job, layoff or physical duty authority here.
import {occupationScope} from './world63-occupation-roster.mjs';
import {careerScope,employerFromCareerQuotes,planCareerTransition} from './world63-career-mobility.mjs';
import {namedMarketLifecycleScope as scope} from './world63-occupation-market-economy-d1.mjs';
export {scope as namedMarketScope};
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const key=k=>typeof k==='string'&&/^[A-Za-z0-9._:-]{1,120}$/.test(k);
const no=reason=>({ok:false,reason,formal:false});
const ref=(id,roleKey,revision)=>({employerId:id,roleKey,expectedRevision:revision});
const unique=a=>new Set(a).size===a.length;

// The caller supplies the APPROVED identity object read by the already
// independent civil owner, and policy for every admitted employer/role.
// The market snapshot supplies actual opening, financial and seat state.
export function planNamedMarket(snapshot,{civil,approval,action}={}){
 if(snapshot?.formal!==false||!int(snapshot.revision,1)||typeof snapshot.namedSubject!=='function'||
    typeof snapshot.marketEmployers!=='function'||civil?.ok!==true||
    civil.scope!=='world63-pop-pilot-local-identity-d1-v1'||civil.synthetic!==true||civil.formal!==false||
    civil.civilVerifiedForPilot!==true||civil.employmentStatus!=='unemployed'||!key(civil.localId)||!key(civil.cid)||
    !civil.cid.startsWith('npc-pilot:')||!int(civil.generation,1)||!int(civil.identityRevision,1)||
    !key(civil.epoch)||!civil.epoch.startsWith('synthetic.')||snapshot.marketEpoch!==civil.epoch||
    approval?.scope!==scope||approval.formal!==false||approval.syntheticOnly!==true||
    approval.epoch!==civil.epoch||approval.city!==civil.city||approval.districtId!==civil.districtId||
    !int(approval.workingAge,1,120)||!int(approval.retirementAge,approval.workingAge+1,120)||
    !['seek','separate'].includes(action))return no('isolated-named-market-authority-required');
 if(action==='separate'&&approval.voluntarySeparation!==true)return no('no-confirmed-separation');
 const g=snapshot.population(civil.city,civil.districtId),facts=snapshot.marketEmployers();
 const subject={localId:civil.localId,cid:civil.cid,generation:civil.generation,identityRevision:civil.identityRevision};
 const prior=snapshot.namedSubject(subject);
 if(!g||!prior?.known||prior.marketRevision!==snapshot.revision||!Array.isArray(facts)||!facts.length||facts.length>12||
    !Array.isArray(approval.employers)||approval.employers.length!==facts.length||
    !unique(approval.employers.map(v=>v?.id)))return no('stale-market-subject-or-policy');
 const employers=[];
 for(const e of facts){
  const allowed=approval.employers.find(v=>v?.id===e.id);
  if(!allowed||e.city!==civil.city||e.districtId!==civil.districtId||allowed.city!==e.city||
    allowed.districtId!==e.districtId||allowed.sector!==e.sector||!Array.isArray(allowed.roles)||
    allowed.roles.length!==e.roles.length||!unique(allowed.roles.map(r=>r?.roleKey)))return no('incomplete-approved-employer-set');
  const quotes=e.roles.map(({roleKey})=>snapshot.quote(e.id,roleKey));
  if(quotes.some(q=>!q||q.employerRevision!==e.revision))return no('stale-or-missing-quote');
  const slots=e.capacity-quotes.reduce((n,q)=>n+q.verifiedIncumbents+q.plannedPlacements,0);
  if(!int(slots,0,e.capacity))return no('inconsistent-current-seats');
  const policies={};
  for(const r of e.roles){
   const p=allowed.roles.find(x=>x?.roleKey===r.roleKey)?.policy;
   if(!p||!int(p.capacity,1,r.capacity)||!int(p.openings,0,p.capacity))return no('unapproved-role-policy');
   policies[r.roleKey]=p;
  }
  const adapted=employerFromCareerQuotes({scope:occupationScope,kind:'employer',existing:true,open:e.open,
   id:e.id,city:e.city,districtId:e.districtId,sector:e.sector,revision:e.revision,capacity:e.capacity,
   availableVacancies:slots,approvedRoles:e.roles.map(r=>r.roleKey),currency:'联邦币',
   wageOffers:Object.fromEntries(quotes.map(q=>[q.evidence.roleKey,q.evidence.wagePerShift]))},policies,quotes,approval.roleCatalog??[]);
  if(!adapted)return no('inconsistent-employer-quote-or-policy');
  employers.push(adapted);
 }
 const c={id:civil.localId,revision:civil.identityRevision,count:1,city:civil.city,districtId:civil.districtId,
  age:civil.age,education:civil.education,experience:civil.experience,minWage:civil.minWage,
  certificates:civil.certificates,preferences:civil.preferences,status:prior.active?'employed:'+prior.appointment.sector:'unemployed',
  job:prior.active?{employerId:prior.appointment.employerId,roleKey:prior.appointment.roleKey,wage:prior.appointment.wagePerShift}:null};
 // A worker-approved separation may not be inferred from operating profit
 // or a manager's opinion. The D1 writer still rechecks the exact authority.
 if(action==='separate')c.authorizedSeparation=approval.voluntarySeparation===true;
 const plan=planCareerTransition({scope:careerScope,formal:false,epoch:civil.epoch,revision:snapshot.revision,
  workingAge:approval.workingAge,retirementAge:approval.retirementAge,groups:[g],cohorts:[c],employers,
  roleCatalog:approval.roleCatalog??[]},{epoch:civil.epoch,expectedRevision:snapshot.revision,action,
  cohortId:c.id,cohortRevision:c.revision});
 if(!plan.ok)return no(plan.reason);
 return {ok:true,formal:false,previewOnly:true,scope,subject,epoch:civil.epoch,city:g.city,districtId:g.districtId,
  economyRevision:snapshot.revision,groupRevision:g.revision,prior:prior.appointment,decision:plan.receipt};
}

// Translate the exact ranked plan to the existing single-ledger transaction.
// The separately trusted caller still has to authorize this exact command,
// identity and reason. No wages, timestamp, budget or balances enter here.
export function namedMarketCommand(plan,{principal,requestId,authorityId,nextAssignmentId=null}={}){
 if(!plan?.ok||plan.formal!==false||plan.scope!==scope||plan.previewOnly!==true||
  !key(principal)||!key(requestId)||!key(authorityId))return null;
 const d=plan.decision,x=d?.transfer,guard=d?.guard;
 if(!x||x.people!==1||d.epoch!==plan.epoch||d.city!==plan.city||d.districtId!==plan.districtId||
  d.formal!==false||!guard||guard.marketRevision!==plan.economyRevision||
  !Array.isArray(guard.employers)||!Array.isArray(guard.groups)||guard.groups.length!==1||guard.groups[0].expectedRevision!==plan.groupRevision)return null;
 const target=x.to&&guard.employers.find(e=>e.id===x.to.employerId);
 if(x.to&&!target)return null;
 const common={principal,requestId,authorityId,expectedEconomyRevision:plan.economyRevision,expectedGroupRevision:plan.groupRevision};
 const named={localId:plan.subject.localId,cid:plan.subject.cid,generation:plan.subject.generation,
  expectedIdentityRevision:plan.subject.identityRevision};
 if(!plan.prior){
  if(d.reason!=='hire'||x.from!==null||!x.to||!key(nextAssignmentId))return null;
  return {kind:'market-hire',command:{...common,city:plan.city,districtId:plan.districtId,
   from:'unemployed',to:d.to,count:1,source:null,target:ref(x.to.employerId,x.to.roleKey,target.expectedRevision),
   named:{...named,assignmentId:nextAssignmentId}}};
 }
 const old=plan.prior,source=x.from&&guard.employers.find(e=>e.id===x.from.employerId);
 if(!source||x.from.employerId!==old.employerId||x.from.roleKey!==old.roleKey||source.expectedRevision!==old.employerRevision)return null;
 if(x.to?!['promotion','transfer'].includes(d.reason)||!key(nextAssignmentId):d.reason!=='separation'||nextAssignmentId!==null)return null;
 return {kind:'market-change',command:{...common,...named,assignmentId:old.assignmentId,expectedAssignmentRevision:old.assignmentRevision,
  source:ref(old.employerId,old.roleKey,source.expectedRevision),
  target:x.to?ref(x.to.employerId,x.to.roleKey,target.expectedRevision):null,nextAssignmentId}};
}

