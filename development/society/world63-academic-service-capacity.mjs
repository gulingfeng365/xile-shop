// A single authorized, simultaneous planning round for a district. The
// caller supplies the existing pilot's careerSnapshot(), group, rooms and
// eligibility cohorts. Never expose this service as a JSON input endpoint.
import {occupationScope} from './world63-occupation-roster.mjs';
import {evaluatePilotHire,careerPilotScope} from './world63-career-pilot.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {planAcademicUnit} from './world63-academic-service-plan.mjs';
import {campusVenue} from './world63-academic-service-campus-places.mjs';
import {medicalCapacitySpec} from './world63-health-service-capacity.mjs';

const amount=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const key=v=>typeof v==='string'&&/^[a-zA-Z0-9_:.\-]{1,120}$/.test(v);
const unique=a=>new Set(a).size===a.length;
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const list=(a,limit)=>Array.isArray(a)&&a.length<=limit;
const assert=v=>{if(!v)throw Error('capacity evidence unavailable')};
const schoolAge=k=>['kindergarten','primary','secondary'].includes(k);
const atHead=(a,h)=>a?.epochId===h.epochId&&a.worldVersion===h.worldVersion&&
 a.sceneRevision===h.sceneRevision&&a.sampleWorldMs===h.worldMs;

function academicCapacitySpec({unit:u,map,workplaces,area,vacancies}){
 const site=campusVenue(map,workplaces,u);
 assert(site&&site.city===area.city&&amount(u.notebooks)&&amount(u.placements)&&amount(u.seats));
 const n=sum(u.intake,'count');
 const eligible=u.intake.filter(c=>c.entryQualified===true&&(c.age>=18||c.guardianApproved===true)&&
  (u.kind==='kindergarten'?c.age>=3&&c.age<6:c.age>=6));
 const plan=planAcademicUnit({kind:u.kind,population:area.population,pupilDemand:area.pupilDemand,
  eligibleLearners:sum(eligible,'count'),studentSeats:Math.min(u.seats,site.simultaneousSeats),
  trainingSeats:u.placements,staffStations:u.posts.length,shiftBudget:u.shiftBudget,
  districtVacancies:vacancies,approvedRoles:u.posts.map(p=>p.roleKey)});
 assert(plan);
 const required=new Set([plan.posts[0].key,site.roleKey,'base:3']);
 if(u.kind==='kindergarten')required.add('extra:assistant-teacher');
 if(site.major!=null)required.add('base:2');
 return {posts:plan.posts,required:[...required],staff:site.staff,role:site.roleKey,
  space:workplaces.workplaceSpace(map,u.plotId,site.floor),visitPoints:[site.student],
  demand:n,policyCeiling:Math.min(site.simultaneousSeats,plan.requested,u.seats),
  estimate(filled,available){
   const ready=available&&[...required].every(k=>filled.has(k));
   const plannedSeats=ready?Math.min(plan.plannedSeats,u.notebooks,site.major==null?1:plan.internshipCapacity):0;
   return {plannedSeats,plannedPlacements:filled.has('base:2')?Math.min(plannedSeats,plan.internshipCapacity):0,
    eligibleLearners:plan.requested,uncovered:n-plannedSeats};
  }};
}

// Check the actual employer quote through the original career owner. Its
// rules own age, retirement, role experience, degree, certificate, wage and
// cohort pinning. Throw away the transition, retaining only its verdict.
function candidateFits(ctx,u,post,cohort){
 const {approval:a,scope,snapshot,group}=ctx;
 if(cohort.approvedFor&&(cohort.approvedFor.employerId!==u.employerId||cohort.approvedFor.roleKey!==post.key))return false;
 const pilot={ok:true,scope:careerPilotScope,formal:false,syntheticOnly:true,approvalId:scope.pilotId,
  workingAge:a.workingAge,retirementAge:a.retirementAge,group,cohort};
 const config={id:u.employerId,city:u.city,districtId:u.districtId,sector:u.sector,capacity:u.capacity,
  syntheticOnly:true,open:true,roleCatalog:roleCatalogForSector(u.sector),
  roles:[{roleKey:post.key,policy:{...post.policy,openings:1,capacity:1}}]};
 const decision=evaluatePilotHire(snapshot,pilot,[config],{epoch:scope.epoch});
 return decision?.ok===true&&decision.authority==='preview-only'&&decision.receipt?.roleKey===post.key&&
  decision.receipt.employerId===u.employerId&&decision.receipt.wageOffer===post.wage&&decision.receipt.count===1;
}

// Bounded augmenting paths handle a multi-qualified cohort without
// counting the same member twice. Never expand a cohort into residents.
function addMatch(post,matches,visited=new Set()){
 for(const c of post.options){
  if(visited.has(c))continue;
  visited.add(c);
  const held=matches.get(c)??[];
  if(held.length<c.count){held.push(post);matches.set(c,held);return true}
  for(let i=0;i<held.length;i++){
   if(addMatch(held[i],matches,visited)){held[i]=post;return true}
  }
 }
 return false;
}

function checkDistrict(ctx){
 const {approval:a,head:h,scope,snapshot,coverage}=ctx;
 assert(scope?.mode==='isolated-nonplayer-v1'&&key(scope.pilotId)&&scope.pilotId.startsWith('trial-')&&
  key(scope.epoch)&&scope.epoch.startsWith('synthetic.')&&h?.epochId===scope.epoch&&h.paused===false&&
  amount(h.worldVersion,1)&&amount(h.sceneRevision,1)&&amount(h.worldMs,1)&&atHead(a,h)&&
  a.pilotId===scope.pilotId&&a.approved===true&&a.syntheticOnly===true&&a.formal===false&&
  a.currency===occupationCurrency&&amount(a.shiftBudget)&&amount(a.workingAge,18,119)&&
  amount(a.retirementAge,a.workingAge+1,120)&&list(a.units,16)&&list(a.seekers,48)&&
  amount(a.economyRevision)&&a.economyRevision===snapshot.revision&&snapshot.formal===false);
 const area=coverage.area(a.city,a.districtId),group=snapshot.population(a.city,a.districtId);
 assert(area&&group?.scope===occupationScope&&group.formal===false&&group.revision===a.groupRevision&&
  group.city===area.city&&group.districtId===area.districtId&&group.population===area.population&&
  amount(group.pinned?.unemployed,0,group.counts.unemployed));
 const openings={};
 for(const k of [4,5]){
  openings[k]=group.jobs[k]-group.counts['employed:'+k];
  assert(amount(openings[k]));
 }
 assert(unique(a.seekers.map(c=>c.id))&&a.seekers.every(c=>key(c.id)&&amount(c.count,1)&&
  c.city===area.city&&c.districtId===area.districtId&&c.status==='unemployed'&&c.job===null&&
  c.qualificationVerified===true&&list(c.certificates,24)&&list(c.preferences,12))&&
  sum(a.seekers,'count')<=group.counts.unemployed-group.pinned.unemployed);
 const intake=[],catchments=new Set(),employers=new Set();
 let visits=0,pupils=0,posts=0;
 for(const u of a.units){
  assert(u?.approved===true&&u.jurisdictionApproved===true&&u.city===area.city&&u.districtId===area.districtId&&
   key(u.employerId)&&u.employerId.startsWith('pilot:'+scope.pilotId+':')&&!employers.has(u.employerId)&&
   key(u.catchment)&&!catchments.has(u.catchment)&&[4,5].includes(u.sector)&&amount(u.shiftBudget)&&
   amount(u.capacity)&&list(u.posts,16)&&unique(u.posts.map(p=>p.roleKey))&&u.posts.every(p=>p.approved===true));
  posts+=u.posts.length;catchments.add(u.catchment);employers.add(u.employerId);
  if(u.sector===4){assert(amount(u.demand));visits+=u.demand}
  else{
   assert(list(u.intake,32)&&u.intake.every(c=>key(c.id)&&amount(c.age,0,120)&&amount(c.count,1,group.population)));
   intake.push(...u.intake);
   if(schoolAge(u.kind))pupils+=sum(u.intake,'count');
  }
 }
 assert(posts<=48&&visits<=area.clinicDemand&&pupils<=area.pupilDemand&&sum(intake,'count')<=area.population&&
  unique([...intake,...a.seekers].map(c=>c.id))&&sum(intake.filter(c=>c.age<18),'count')<=group.counts.minor);
 return {area,group,openings};
}

function visitReady(ctx,unit,spec,occupied){
 const {space,visitPoints}=spec;
 const room=ctx.approval.rooms[space.room];
 if(!room||!Array.isArray(room.reservations))return false;
 return visitPoints.every(s=>s?.capacity===1&&s.kind==='visitor'&&!occupied.has(s.id)&&!room.reservations.includes(s.id)&&
  ctx.workplaces.workplaceRoute(ctx.map,{plotId:unit.plotId,floor:space.floor,
   from:{room:space.room,position:space.landing},target:s.id,others:room.others}));
}
function staffReady(ctx,u,spec,binding,occupied){
 const {roleKey,plotId,floor,stationId}=binding;
 const space=ctx.workplaces.workplaceSpace(ctx.map,plotId,floor);
 if(!space||space.city!==u.city||space.sector!==u.sector||occupied.has(stationId))return false;
 if(plotId!==u.plotId&&!(u.sector===5&&binding.supportApproved===true&&space.type==='district'&&
   ['base:1','base:2','base:3'].includes(roleKey)))return false;
 if(spec.role===roleKey&&spec.staff.id!==stationId)return false;
 if(u.kind==='kindergarten'&&roleKey==='extra:assistant-teacher'&&space.room!==spec.space.room)return false;
 const room=ctx.approval.rooms[space.room];
 const spot=space.stations.find(s=>s.id===stationId&&s.roles.includes(roleKey));
 if(spot?.capacity!==1||!list(room?.reservations,space.stations.length)||!unique(room.reservations)||
    room.reservations.some(id=>!space.stations.some(s=>s.id===id)))return false;
 const reserved=space.stations.filter(s=>s.roles.length&&(occupied.has(s.id)||room.reservations.includes(s.id)));
 const available=ctx.workplaces.workplaceAvailability(ctx.map,{plotId,floor,roleKey,roleCapacity:space.capacity,
  unitCapacity:space.capacity,assigned:0,unitAssigned:0,others:room.others,reservations:reserved.map(s=>s.id)});
 return available?.stationIds.includes(stationId)&&Boolean(ctx.workplaces.workplaceRoute(ctx.map,{plotId,floor,
  from:{room:space.room,position:space.landing},target:stationId,others:room.others}));
}

function planUnit(ctx,u,pool){
 const {area,snapshot,openings}=ctx;
 const input={...ctx,unit:u,vacancies:openings[u.sector]};
 const spec=u.sector===4?medicalCapacitySpec(input):academicCapacitySpec(input);
 assert(spec);
 const approved=u.posts.map(b=>{
  const p=spec.posts.find(r=>r.key===b.roleKey);
  const q=snapshot.quote(u.employerId,b.roleKey),e=q?.evidence;
  assert(p&&q?.formal===false&&q.employerRevision===u.revision&&amount(u.revision,1)&&
   e?.employerVerified===true&&e.employerId===u.employerId&&e.roleKey===b.roleKey&&e.city===area.city&&
   e.districtId===area.districtId&&e.sector===u.sector&&e.wagePerShift===p.wage&&e.currency===occupationCurrency&&
   amount(q.affordableShifts*p.wage)&&amount(q.vacancies)&&amount(q.plannedPlacements)&&amount(q.verifiedIncumbents));
  return {p,q,b};
 });
 // Quotes report affordable shifts from the same employer balance. The
 // largest wage multiple is a safe lower bound, never sum those balances.
 const funds=Math.min(u.shiftBudget,Math.max(0,...approved.map(({p,q})=>p.wage*q.affordableShifts)));
 let free=u.capacity-approved.reduce((n,{q})=>n+q.verifiedIncumbents+q.plannedPlacements,0);
 assert(amount(free));
 const filled=new Set(),posts=[];
 let cost=0;
 for(const {p,q,b} of approved){
  let blocked=null;
  if(!p.demand)blocked='no-demand';
  else if(!q.vacancies||!free||!openings[u.sector])blocked='no-vacancy';
  else if(!q.affordableShifts||cost+p.wage>funds||p.wage>pool.funds)blocked='unfunded';
  else if(!p.count)blocked='outside-unit-plan';
  else if(!staffReady(ctx,u,spec,b,pool.points))blocked='unavailable-station';
  else if(!addMatch({options:ctx.approval.seekers.filter(c=>candidateFits(ctx,u,p,c))},pool.matches))
    blocked='no-qualified-candidate';
  if(!blocked){
   filled.add(p.key);pool.points.add(b.stationId);free--;openings[u.sector]--;pool.funds-=p.wage;cost+=p.wage;
  }
  posts.push({roleKey:p.key,title:p.title,stationId:b.stationId,requested:p.demand,proposed:blocked?0:1,blocked});
 }
 const available=visitReady(ctx,u,spec,pool.points);
 const estimate=spec.estimate(filled,available);
 if(estimate.plannedSeats||estimate.plannedVisits||estimate.plannedReception)
  for(const point of spec.visitPoints)pool.points.add(point.id);
 return {employerId:u.employerId,kind:u.kind,plotId:u.plotId,demand:spec.demand,policyCeiling:spec.policyCeiling,
  projectedCost:cost,posts,proposedPosts:filled.size,missing:spec.required.filter(k=>!filled.has(k)),
  visitorSpaceAvailable:available,...estimate};
}

export function planServiceRound(input){
 try{
  const ctx={...input,...checkDistrict(input)};
  const {approval:a,area,head}=ctx,pool={funds:a.shiftBudget,points:new Set(),matches:new Map()};
  const units=a.units.map(u=>planUnit(ctx,u,pool));
  return {ok:true,formal:false,city:area.city,districtId:area.districtId,worldVersion:head.worldVersion,
   sceneRevision:head.sceneRevision,economyRevision:a.economyRevision,groupRevision:a.groupRevision,
   currency:occupationCurrency,proposedPosts:sum(units,'proposedPosts'),projectedCost:a.shiftBudget-pool.funds,units,
   hires:0,admitted:0,services:0,paid:0,licensesIssued:0,actualAttendance:null,registered:null};
 }catch{return {ok:false,formal:false,reason:'capacity-evidence-unavailable'}}
}
