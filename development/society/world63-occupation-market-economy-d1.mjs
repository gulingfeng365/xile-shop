// Cloudflare D1 adapter for the small, explicitly provisioned nonplayer
// rehearsal. No Node APIs, no formal D1 fallback, no authentication/HTTP
// surface. One bounded CAS document makes all payment legs and requests
// atomic. It is not a national employment storage layout.
import {occupationScope,occupationCapacityPlan,populationGroup,movePopulationGroup,occupationRole}
 from './world63-occupation-roster.mjs';
import {industries,shiftMs} from '../../site/city2d-jobs.js';
import {occupationEconomyScope as scope,occupationCurrency as currency,popPilotMode}
 from './world63-occupation-economy-contract.mjs';
import {payrollServiceBySector,verifiedIsolatedShiftStart,confirmIsolatedFullShift}
 from './world63-occupation-payroll-evidence.mjs';

const classes=['minor','retired','unemployed','otherInactive','unclassified',...industries.map((_,i)=>'employed:'+i)];
const sectorOf=k=>classes.includes(k)&&k.startsWith('employed:')?Number(k.slice(9)):-1;
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const key=k=>typeof k==='string'&&/^[A-Za-z0-9._:-]{1,120}$/.test(k);
const day=86400000,minute=60000,utc8=8*3600000;
const clone=s=>JSON.parse(JSON.stringify(s));
const no=reason=>({ok:false,formal:false,reason});
const yes=result=>({ok:true,formal:false,...result});
const maxBodyBytes=192000,maxPeople=32,maxShifts=256,maxEmployers=12;
export const namedMarketLifecycleScope='isolated-world63-named-market-v1';
const marketKinds=new Set(['market-hire','market-change']);
// This candidate deliberately excludes the existing live scene and duty
// pilot. Integrating voluntary separations with active journeys/attendance
// requires its own approved scene/shift lifecycle, not a silent bypass.
// Admit only the marker, identity and economy namespace. An incomplete
// migration can leave only a duty receipt, academic student, or future
// service owner table/view. Enumerating currently known tables permits a
// separation during exactly that unsafe partial-owner state.
const marketOnlySQL="NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) GLOB 'pop_pilot_*' AND lower(name)!='pop_pilot_meta' AND lower(name) NOT GLOB 'pop_pilot_identity_*' AND lower(name) NOT GLOB 'pop_pilot_economy_*')";
class Rejected extends Error {}
const need=(x,k)=>{if(!x)throw new Rejected(k);return x;};
function canonical(v){
 if(v==null||typeof v!=='object')return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 return '{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
}
const same=(a,b)=>canonical(a)===canonical(b);
const ref=v=>v==null?null:{employerId:v.employerId,roleKey:v.roleKey,expectedRevision:v.expectedRevision};
const validRef=v=>v&&key(v.employerId)&&key(v.roleKey)&&int(v.expectedRevision,1);
const named=v=>({localId:v?.localId,cid:v?.cid,generation:v?.generation,
 expectedIdentityRevision:v?.expectedIdentityRevision,assignmentId:v?.assignmentId});
const validNamed=n=>n&&key(n.localId)&&key(n.cid)&&n.cid.startsWith('npc-pilot:')&&
 int(n.generation,1)&&int(n.expectedIdentityRevision,1)&&key(n.assignmentId);
function shape(kind,r){
 const base={principal:r.principal};
 if(kind==='market-hire')return {...shape('transition',r),expectedEconomyRevision:r.expectedEconomyRevision};
 if(kind==='market-change')return {...base,...named(r),
  expectedAssignmentRevision:r.expectedAssignmentRevision,expectedGroupRevision:r.expectedGroupRevision,
  expectedEconomyRevision:r.expectedEconomyRevision,source:ref(r.source),target:ref(r.target),
  nextAssignmentId:r.nextAssignmentId??null};
 if(kind==='transition')return {...base,city:r.city,districtId:r.districtId,expectedGroupRevision:r.expectedGroupRevision,
  from:r.from,to:r.to,count:r.count,source:ref(r.source),target:ref(r.target),
  ...(r.named==null?{}:{named:named(r.named)})};
 if(kind==='attach')return {...base,...named(r),target:ref(r.target),expectedGroupRevision:r.expectedGroupRevision};
 if(kind==='reserve')return {...base,assignmentId:r.assignmentId,shiftId:r.shiftId,startMs:r.startMs,
  endMs:r.endMs,expectedEmployerRevision:r.expectedEmployerRevision};
 return {...base,shiftId:r.shiftId,expectedEmployerRevision:r.expectedEmployerRevision};
}
const goodGroup=g=>g?.scope===occupationScope&&g.formal===false&&int(g.city,0,62)&&
 key(g.districtId)&&int(g.revision)&&int(g.population)&&Array.isArray(g.jobs)&&g.jobs.length===industries.length&&
 !!g.counts&&Object.keys(g.counts).length===classes.length&&classes.every(k=>int(g.counts[k],0,g.population))&&
 classes.reduce((a,k)=>a+g.counts[k],0)===g.population&&g.jobs.every((n,s)=>int(n,g.counts['employed:'+s]))&&
 (!g.pinned||classes.every(k=>int(g.pinned[k]??0,0,g.counts[k])));
const cash=f=>f.balance-f.retained;
const employer=(s,id)=>s.employers.find(e=>e.id===id);
const role=(e,k)=>e?.roles.find(r=>r.key===k);
const member=(s,cid)=>s.members.find(m=>m.cid===cid);
const held=(s,e)=>s.shifts.filter(r=>r.employerId===e.id&&r.status==='held').reduce((n,r)=>n+r.wage,0);
const planned=e=>e.roles.reduce((n,r)=>n+r.placed*r.wage,0);
const occupancy=e=>e.roles.reduce((n,r)=>n+r.verifiedIncumbents+r.placed,0);
const namedAt=(s,e,r)=>s.assignments.filter(a=>a.active&&a.employerId===e.id&&a.roleKey===r.key).length;
const currentAssignment=(s,id)=>s.assignments.find(a=>a.id===id&&a.active);
const currentShift=(s,id)=>s.shifts.find(x=>x.shiftId===id);
const totalMoney=s=>s.employers.reduce((n,e)=>n+e.balance,0)+s.wallets.reduce((n,w)=>n+w.balance,0);
const statusHeadSQL=`
 SELECT p.mode FROM pop_pilot_meta p WHERE p.pilot_id=? AND p.epoch=? AND p.mode='isolated-nonplayer-v1'
 AND (SELECT count(*) FROM pop_pilot_meta)=1
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table'
  AND lower(name) IN('users','bank_accounts','society_world','society_entities','society_receipts','sessions'))`;
const identityFilter=`SELECT 1 FROM pop_pilot_identity_employable
 WHERE pilot_id=? AND epoch=? AND local_id=? AND cid=? AND generation=? AND revision=?
 AND city=? AND district_id=? AND active=1 AND formal=0`;
const receiptInsert=`INSERT INTO pop_pilot_economy_receipts
 (pilot_id,epoch,principal,request_id,authority_id,expected_revision,kind,intent,result)
 SELECT ?,?,?,?,?,?,?,?,?`;
const verifyWrite='INSERT INTO pop_pilot_economy_assert VALUES(?,?,?,?,?,?,?)';
const bodyUpdate=`UPDATE pop_pilot_economy_head SET body=?,revision=revision+1
 WHERE pilot_id=? AND epoch=? AND revision=? AND EXISTS(
  SELECT 1 FROM pop_pilot_economy_receipts WHERE pilot_id=? AND epoch=? AND principal=?
    AND request_id=? AND authority_id=? AND expected_revision=?)`;

function config(db,{requestedScope,pilotId,epoch}={}){
 if(typeof db?.prepare!=='function'||typeof db?.batch!=='function'||requestedScope!==scope||
   !key(pilotId)||!key(epoch)||!epoch.startsWith('synthetic.'))throw new TypeError('dedicated synthetic D1 scope required');
 const prepare=(sql,...args)=>db.prepare(sql).bind(...args);
 return {prepare,pilotId,epoch,marker:()=>prepare(statusHeadSQL,pilotId,epoch).first()};
}
function eligibilityGuard(s,m,e){
 return {localId:m.localId,cid:m.cid,generation:m.generation,revision:m.identityRevision,
  city:e.city,districtId:e.districtId};
}
function identityValues(c,guard){
 return [c.pilotId,c.epoch,guard.localId,guard.cid,guard.generation,guard.revision,guard.city,guard.districtId];
}
function parseHead(raw,c){
 if(!raw||!int(raw.revision,1)||typeof raw.body!=='string'||new TextEncoder().encode(raw.body).length>maxBodyBytes)return null;
 const s=JSON.parse(raw.body);
 return s?.scope===scope&&s.formal===false&&s.pilotId===c.pilotId&&s.epoch===c.epoch&&s.layout===1&&goodGroup(s.group)&&
  [s.employers,s.members,s.wallets,s.assignments,s.shifts].every(Array.isArray)&&
  int(totalMoney(s))&&totalMoney(s)===s.openingFunds?s:null;
}
// One-time trusted provisioning; migrations and marker activation are NOT
// performed here. Between seed creation and insertion the marker is checked
// again by SQLite. Root owns the authenticated caller and supplies fixtures.
export async function initializeD1OccupationPilot(db,options={}){
 const c=config(db,options),{seed,plan=occupationCapacityPlan(),additionalRoles=[]}=options;
 try{if((await c.marker())?.mode!==popPilotMode)return no('pilot-not-admitted')}catch{return no('pilot-not-admitted')}
 const g=seed?.groups?.[0],baseline=g&&populationGroup(plan,g.city,g.districtId);
 need(seed?.scope===scope&&seed.formal===false&&seed.epoch===c.epoch&&seed.groups?.length===1&&
  goodGroup(g)&&g.population===baseline?.population&&same(g.jobs,baseline.jobs),'invalid-pilot-population');
 need(Array.isArray(seed.employers)&&int(seed.employers.length,1,maxEmployers)&&Array.isArray(seed.wallets??[])&&
  int(seed.wallets?.length??0,0,maxPeople)&&Array.isArray(seed.members??[])&&int(seed.members?.length??0,0,maxPeople),
  'pilot-size-limit');
 const ids=new Set(),funds=new Set(),cidSet=new Set(),localSet=new Set(),walletIdSet=new Set();
 const wallets=(seed.wallets??[]).map(w=>{
  need(w?.scope===scope&&w.formal===false&&key(w.id)&&!walletIdSet.has(w.id)&&int(w.balance),'invalid-isolated-wallet');
  walletIdSet.add(w.id);return {id:w.id,balance:w.balance};
 });
 const members=(seed.members??[]).map(m=>{
  need(m?.scope===scope&&m.formal===false&&key(m.localId)&&!localSet.has(m.localId)&&key(m.cid)&&m.cid.startsWith('npc-pilot:')&&
   !cidSet.has(m.cid)&&int(m.generation,1)&&int(m.identityRevision,1)&&walletIdSet.has(m.wallet),'invalid-isolated-subject');
  cidSet.add(m.cid);localSet.add(m.localId);
  return {localId:m.localId,cid:m.cid,generation:m.generation,identityRevision:m.identityRevision,wallet:m.wallet};
 });
 const employers=seed.employers.map(e=>{
  const f=e?.funding,publicSector=[0,1,2].includes(e?.sector);
  const institution=e?.institution??(publicSector?'public':'enterprise');
  need(e?.scope===scope&&e.formal===false&&e.existing===true&&key(e.id)&&e.id.startsWith('pilot:')&&!ids.has(e.id)&&
   e.city===g.city&&e.districtId===g.districtId&&int(e.sector,0,industries.length-1)&&int(e.revision,1)&&
   int(e.capacity,1,1024)&&typeof e.open==='boolean'&&typeof e.hiring==='boolean'&&
   (publicSector?institution==='public':['public','enterprise'].includes(institution))&&
   f?.kind===(institution==='public'?'appropriation':'operating')&&f.isolated===true&&key(f.sourceRef)&&
   !funds.has(f.sourceRef)&&int(f.amount)&&int(f.retained??0,0,f.amount)&&(f.kind!=='appropriation'||f.approved===true)&&
   int(e.shiftMs??shiftMs,60000,86400000)&&Array.isArray(e.roles)&&int(e.roles.length,1,16),'invalid-pilot-employer');
  ids.add(e.id);funds.add(f.sourceRef);
  const rs=new Set(),roles=e.roles.map(r=>{
   const def=occupationRole(e,r.key,additionalRoles);
   need(def&&!rs.has(r.key)&&int(r.capacity,1,e.capacity)&&int(r.verifiedIncumbents,0,r.capacity)&&
    int(r.wagePerShift,1,1_000_000)&&r.currency===currency&&
    (r.requiredService==null||r.requiredService===payrollServiceBySector[e.sector])&&
    (r.paidStandby===undefined||typeof r.paidStandby==='boolean'),'invalid-pilot-role');
   rs.add(r.key);
   return {key:r.key,title:def.title,capacity:r.capacity,verifiedIncumbents:r.verifiedIncumbents,wage:r.wagePerShift,
    service:r.requiredService??null,paidStandby:r.paidStandby===true,placed:0};
  });
  need(roles.reduce((n,r)=>n+r.capacity,0)>=e.capacity&&
   roles.reduce((n,r)=>n+r.verifiedIncumbents,0)<=e.capacity,'invalid-pilot-capacity');
  const period=e.shiftMs??shiftMs,worksite=e.worksite??null,desk=e.desk??null,shifts=e.shifts??[];
  need((worksite===null||worksite.city===e.city&&worksite.sector===e.sector&&key(worksite.plotId)&&
   int(worksite.floor,1,120))&&
   (desk===null||worksite&&desk.source==='mapped-default-service-point'&&desk.room===worksite.plotId+':'+worksite.floor&&
    Array.isArray(desk.position)&&desk.position.length===2&&desk.position.every(n=>Number.isFinite(n)&&n>=0&&n<=5000))&&
   Array.isArray(shifts)&&shifts.length<=12&&
   shifts.every(q=>int(q?.startMinute,0,1439)&&int(q?.durationMinutes,1,1440)&&q.durationMinutes*minute===period)&&
   new Set(shifts.map(q=>q.startMinute)).size===shifts.length,'invalid-pilot-site-or-schedule');
  return {id:e.id,city:e.city,districtId:e.districtId,sector:e.sector,revision:e.revision,contractRevision:e.revision,capacity:e.capacity,open:e.open,
   hiring:e.hiring,shiftMs:period,worksite:worksite&&{city:e.city,sector:e.sector,plotId:worksite.plotId,floor:worksite.floor},
   desk:desk&&{source:desk.source,room:desk.room,position:desk.position.slice()},
   shifts:shifts.map(({startMinute,durationMinutes})=>({startMinute,durationMinutes})),
   fundingKind:f.kind,balance:f.amount,retained:f.retained??0,wagesPaid:0,roles};
 });
 const s={scope,formal:false,layout:1,pilotId:c.pilotId,epoch:c.epoch,group:g,employers,members,wallets,assignments:[],shifts:[]};
 s.openingFunds=totalMoney(s);
 const body=JSON.stringify(s);
 need(int(s.openingFunds)&&new TextEncoder().encode(body).length<=maxBodyBytes,'invalid-pilot-funding-or-size');
 // D1 metrics aren't the number of inserted logical rows. For example,
 // workerd reported changes=2 for this one successful fresh head insert.
 const inserted=await c.prepare(`INSERT OR IGNORE INTO pop_pilot_economy_head(pilot_id,epoch,revision,body)
  SELECT ?,?,1,? WHERE EXISTS(${statusHeadSQL}) RETURNING revision`,c.pilotId,c.epoch,body,c.pilotId,c.epoch).first();
 return inserted?.revision===1?yes({revision:1}):no('pilot-already-initialized-or-gate-closed');
}

function quoteAt(s,e,k){
 const r=role(e,k);if(!r)return null;
 const openings=e.open&&e.hiring?Math.max(0,Math.min(r.capacity-r.verifiedIncumbents-r.placed,e.capacity-occupancy(e))):0;
 return {formal:false,employerRevision:e.revision,employerContractRevision:e.contractRevision,vacancies:openings,verifiedIncumbents:r.verifiedIncumbents,
  plannedPlacements:r.placed,namedRehearsalAssignments:namedAt(s,e,r),
  affordableShifts:Math.max(0,Math.floor((cash(e)-held(s,e)-planned(e))/r.wage)),
  evidence:{scope:occupationScope,kind:'cohort-transition',employerId:e.id,employerRevision:e.revision,city:e.city,
   districtId:e.districtId,sector:e.sector,roleKey:r.key,wagePerShift:r.wage,currency,openings,employerVerified:true}};
}

export function createD1OccupationEconomy(db,options={}){
 const c=config(db,options),{serverPrincipal,readAuthority=()=>null,readClock=()=>null,namedMarketMode}=options;
 if(!key(serverPrincipal))throw new TypeError('server-owned pilot principal required');
 const get=(sql,...args)=>c.prepare(sql,...args).first();
 const marketEnabled=namedMarketMode===namedMarketLifecycleScope;
 const marketStorage=async()=>{
  if(!marketEnabled)return false;
  const r=await get("SELECT 1 AS ready WHERE EXISTS("+statusHeadSQL+") AND "+marketOnlySQL,c.pilotId,c.epoch);
  return r?.ready===1;
 };
 const rawHead=()=>get(`SELECT revision,body FROM pop_pilot_economy_head WHERE pilot_id=? AND epoch=?
  AND EXISTS(${statusHeadSQL})`,c.pilotId,c.epoch,c.pilotId,c.epoch);
 const receiptRow=requestId=>get(`SELECT authority_id AS authority,kind,intent,result FROM pop_pilot_economy_receipts
  WHERE pilot_id=? AND epoch=? AND principal=? AND request_id=? AND EXISTS(${statusHeadSQL})`,
  c.pilotId,c.epoch,serverPrincipal,requestId,c.pilotId,c.epoch);
 const consumed=async id=>Boolean(await get(`SELECT 1 AS seen FROM pop_pilot_economy_receipts
  WHERE pilot_id=? AND epoch=? AND authority_id=? AND EXISTS(${statusHeadSQL})`,
  c.pilotId,c.epoch,id,c.pilotId,c.epoch));
 const activeEmployer=(s,target)=>{
  need(validRef(target),'invalid-employment-reference');
  const e=employer(s,target.employerId);
  need(e?.revision===target.expectedRevision,'stale-employer');
  const r=role(e,target.roleKey);
  need(r,'role-unavailable');return {e,r};
 };
 const currentClock=async()=>{
  const p=await readClock({pilotId:c.pilotId,epoch:c.epoch});
  need(p?.scope===scope&&p.epoch===c.epoch&&p.paused===false&&int(p.worldMs),'clock-not-admitted');
  return p.worldMs;
 };
 function relevantSubject(s,q){
  const m=member(s,q.cid);
  need(m?.localId===q.localId&&m?.generation===q.generation&&
    m?.identityRevision===q.expectedIdentityRevision,'stale-or-unknown-identity');
  return m;
 }
 function bindNamed(s,e,r,n,p){
  need(validNamed(n)&&p.assignmentAuthorized===true&&p.qualificationVerified===true,'invalid-named-placement');
  const m=relevantSubject(s,n);
  need(e.open&&r.placed>namedAt(s,e,r)&&!s.assignments.some(a=>a.id===n.assignmentId||
   a.active&&(a.cid===n.cid||a.localId===n.localId))&&s.assignments.length<maxPeople*2,'assignment-or-seat-unavailable');
  const split=e.shifts.map((_,i)=>s.assignments.filter(a=>a.active&&a.employerId===e.id&&a.shiftGroup===i).length);
  const shiftGroup=split.length?split.indexOf(Math.min(...split)):null;
  s.assignments.push({id:n.assignmentId,localId:m.localId,cid:m.cid,generation:m.generation,employerId:e.id,roleKey:r.key,
   identityRevision:m.identityRevision,revision:s.group.revision,shiftGroup,wage:r.wage,active:true});
  return eligibilityGuard(s,m,e);
 }
 function transition(s,q,p){
  const g=s.group;
  need(q.city===g.city&&q.districtId===g.districtId&&int(q.expectedGroupRevision)&&
   g.revision===q.expectedGroupRevision&&classes.includes(q.from)&&classes.includes(q.to)&&int(q.count,1,1024),'stale-or-invalid-population');
  need(p.eligibilityVerified===true&&int(p.materializedInSource),'unverified-eligibility');
  const fromSector=sectorOf(q.from),toSector=sectorOf(q.to);
  const side=(ref,sid)=>{
   if(sid<0){need(ref===null,'unexpected-employment-reference');return null}
   const v=activeEmployer(s,ref);
   need(v.e.sector===sid&&v.e.city===g.city&&v.e.districtId===g.districtId,'wrong-employer-population');
   return v;
  };
  const from=side(q.source,fromSector),to=side(q.target,toSector),
   sameEmployer=from&&to&&from.e.id===to.e.id;
  need(!sameEmployer||from.r.key!==to.r.key,'unchanged-placement');
  const namedSource=from?s.assignments.filter(a=>a.active&&employer(s,a.employerId)?.sector===fromSector).length:0;
  const materialized=p.materializedInSource+namedSource;
  need(int(materialized,0,g.counts[q.from])&&g.counts[q.from]-Math.max(materialized,g.pinned?.[q.from]??0)>=q.count&&
   (from||materialized===0),'unbacked-population');
  if(from)need(from.r.placed-namedAt(s,from.e,from.r)>=q.count,'no-unassigned-source-placements');
  if(to){
   const {e,r}=to;
   need(p.qualificationVerified===true&&e.open&&e.hiring&&r.capacity-r.verifiedIncumbents-r.placed>=q.count&&
    e.capacity-occupancy(e)+(sameEmployer?q.count:0)>=q.count,'qualification-or-vacancy-unavailable');
   const exposure=planned(e)+q.count*(r.wage-(sameEmployer?from.r.wage:0));
   need(int(exposure)&&cash(e)-held(s,e)>=exposure,'unfunded-placement');
  }
  if(q.named)need(q.count===1&&from===null&&q.from==='unemployed'&&to,'named-transition-must-be-one-new-hire');
  let next;
  if(q.from===q.to){
   need(from&&to,'invalid-same-sector-transfer');next={...g,revision:g.revision+1};
  }
  else next=movePopulationGroup(g,{...q,expectedRevision:g.revision},{scope:occupationScope,kind:'cohort-transition',
   approved:true,eligibilityVerified:true,reason:p.reason,qualificationVerified:!!to,employerVerified:!!to,
   city:g.city,districtId:g.districtId,sector:toSector,wagePerShift:to?.r.wage,currency,openings:to?q.count:0},materialized);
  need(goodGroup(next),'pop-transition-not-admitted');
  if(from){from.r.placed-=q.count;from.e.revision++}
  if(to){to.r.placed+=q.count;if(!sameEmployer)to.e.revision++}
  s.group=next;
  const guard=q.named?bindNamed(s,to.e,to.r,q.named,p):null;
  return {guard,result:{count:q.count,populationRevision:next.revision,sourceRevision:from?.e.revision??null,
   targetRevision:to?.e.revision??null,...(q.named?{assignmentId:q.named.assignmentId}:{}),moneyMoved:0}};
 }
 function attach(s,q,p){
  const {e,r}=activeEmployer(s,q.target);
  need(s.group.revision===q.expectedGroupRevision,'stale-population');
  s.group.revision++;e.revision++;
  const guard=bindNamed(s,e,r,q,p);
  return {guard,result:{assignmentId:q.assignmentId,employerRevision:e.revision,
   populationRevision:s.group.revision,moneyMoved:0}};
 }
 function assignmentContext(s,id,rev){
  need(key(id),'invalid-assignment');
  const a=need(currentAssignment(s,id),'assignment-unavailable'),m=member(s,a.cid),e=employer(s,a.employerId);
  need(m?.localId===a.localId&&m?.generation===a.generation&&m.identityRevision===a.identityRevision,
    'stale-or-unknown-identity');
  need(e?.revision===rev,'stale-employer');
  const r=need(role(e,a.roleKey),'role-unavailable');
  return {a,m,e,r,guard:eligibilityGuard(s,m,e)};
 }
 function marketHire(s,q,p){
  need(q.named&&q.from==='unemployed'&&q.count===1&&q.source===null&&
   p.workerChoiceVerified===true&&p.currentMarketPlanVerified===true,'named-market-hire-not-confirmed');
  return transition(s,q,p);
 }
 function marketChange(s,q,p){
  need(validNamed(q)&&int(q.expectedAssignmentRevision,1)&&int(q.expectedGroupRevision)&&
   q.expectedGroupRevision===s.group.revision&&validRef(q.source)&&
   p.workerChoiceVerified===true&&p.assignmentEndConfirmed===true&&p.noActiveDutyOrJourney===true,
   'named-separation-not-confirmed');
  const {a,m,e,r,guard}=assignmentContext(s,q.assignmentId,q.source.expectedRevision);
  need(a.localId===q.localId&&a.cid===q.cid&&a.generation===q.generation&&
   a.identityRevision===q.expectedIdentityRevision&&a.revision===q.expectedAssignmentRevision&&
   e.id===q.source.employerId&&r.key===q.source.roleKey,'stale-named-assignment');
  need(!s.shifts.some(h=>h.assignmentId===a.id&&h.status==='held'),'unsettled-assignment-shift');
  const wanted=q.target;
  need(wanted===null?q.nextAssignmentId===null&&p.reason==='voluntary-separation':
   validRef(wanted)&&key(q.nextAssignmentId)&&q.nextAssignmentId!==a.id&&
   p.reason==='worker-chosen-transfer'&&p.currentMarketPlanVerified===true&&p.qualificationVerified===true&&
   p.assignmentAuthorized===true,'named-career-authority-unavailable');
  const nextEmployer=wanted?employer(s,wanted.employerId):null;
  if(wanted)need(nextEmployer,'target-employer-unavailable');
  // The existing aggregate transition moves exactly one now-unbound seat
  // in this same in-memory transaction. All previous capacity, pinned
  // cohort, dual-employer budget and qualification checks are inherited.
  // Failed target checks do not persist the deactivation.
  a.active=false;
  const result=transition(s,{city:s.group.city,districtId:s.group.districtId,expectedGroupRevision:q.expectedGroupRevision,
   from:'employed:'+e.sector,to:wanted?'employed:'+nextEmployer.sector:'unemployed',count:1,
   source:q.source,target:wanted},p).result;
  a.endedReason=p.reason;a.endedAtPopulationRevision=s.group.revision;
  if(wanted)bindNamed(s,nextEmployer,role(nextEmployer,wanted.roleKey),{
   localId:m.localId,cid:m.cid,generation:m.generation,expectedIdentityRevision:m.identityRevision,assignmentId:q.nextAssignmentId
  },p);
  return {guard,result:{...result,previousAssignmentId:a.id,assignmentId:wanted?q.nextAssignmentId:null,
   disposition:wanted?'transferred':'voluntarily-separated',moneyMoved:0}};
 }

 async function reserve(s,q,p){
  need(key(q.shiftId)&&int(q.startMs)&&int(q.endMs,q.startMs+1)&&s.shifts.length<maxShifts,'invalid-shift-or-pilot-limit');
  const {a,m,e,r,guard}=assignmentContext(s,q.assignmentId,q.expectedEmployerRevision);
  const now=await currentClock(),h={epoch:c.epoch,shiftId:q.shiftId,assignmentId:a.id,cid:a.cid,generation:a.generation,
   employerId:e.id,roleKey:r.key,employerContractRevision:e.contractRevision,startMs:q.startMs,endMs:q.endMs};
  const slot=Number.isSafeInteger(a.shiftGroup)?e.shifts[a.shiftGroup]:null;
  const startOfDay=((h.startMs%day)+utc8)%day;
  need(e.open&&h.endMs-h.startMs===e.shiftMs&&(!slot||startOfDay===slot.startMinute*minute)&&
   verifiedIsolatedShiftStart(h,p.attendance,now),'shift-start-not-confirmed');
  // This named trial has full-shift settlement only. Do not lock a whole
  // wage after already-missed hours, or reconstruct those hours.
  need(now===h.startMs&&p.attendance.checkedInAt===h.startMs,'missed-fixed-shift-start');
  need(!currentShift(s,q.shiftId)&&!s.shifts.some(x=>x.assignmentId===a.id&&x.startMs===h.startMs||
   x.cid===a.cid&&x.status!=='void'&&x.endMs>h.startMs&&x.startMs<h.endMs),'duplicate-or-overlapping-shift');
  need(cash(e)-held(s,e)>=a.wage,'unfunded-shift');
  s.shifts.push({...h,wallet:m.wallet,wage:a.wage,status:'held'});e.revision++;
  return {guard,result:{shiftId:h.shiftId,status:'held',held:a.wage,moneyMoved:0,employerRevision:e.revision}};
 }
 async function settle(s,q,p){
  need(key(q.shiftId),'invalid-shift');
  const h=need(currentShift(s,q.shiftId),'missing-shift');
  need(h.status==='held','shift-not-unpaid');
  const {m,e,r,guard}=assignmentContext(s,h.assignmentId,q.expectedEmployerRevision);
  const checked=confirmIsolatedFullShift({...h,requiredService:r.service,paidStandby:r.paidStandby},{
   now:await currentClock(),record:p.attendanceRecord,service:p.serviceRecord});
  need(checked.ok,checked.reason);
  const completion=checked.completion.receiptId;
  need(!s.shifts.some(x=>x.completion===completion),'completion-already-paid');
  const w=s.wallets.find(w=>w.id===m.wallet&&w.id===h.wallet);
  need(w&&int(w.balance+h.wage)&&cash(e)>=h.wage&&int(e.wagesPaid+h.wage),'settlement-balance-unavailable');
  w.balance+=h.wage;e.balance-=h.wage;e.wagesPaid+=h.wage;e.revision++;h.status='paid';h.completion=completion;
  return {guard,result:{shiftId:h.shiftId,status:'paid',paid:h.wage,currency,employerRevision:e.revision}};
 }
 function voidUnworked(s,q,p){
  need(key(q.shiftId),'invalid-shift');
  const h=need(currentShift(s,q.shiftId),'missing-shift');
  const {e,guard}=assignmentContext(s,h.assignmentId,q.expectedEmployerRevision);
  need(h.status==='held'&&p.cancelledUnworked===true&&p.completedWork===false,'shift-cannot-be-voided');
  h.status='void';e.revision++;
  return {guard,result:{shiftId:h.shiftId,status:'void',moneyMoved:0,employerRevision:e.revision}};
 }
 const replay=(old,kind,payload,authorityId)=>old&&old.kind===kind&&old.intent===payload&&old.authority===authorityId
  ?{...JSON.parse(old.result),replayed:true}:no('request-conflict');
 async function execute(kind,req,mutate){
  if(req?.principal!==serverPrincipal||!key(req.requestId)||!key(req.authorityId))return no('invalid-server-command');
  const q=shape(kind,req),payload=canonical(q);
  if(payload.length>4000)return no('pilot-command-too-large');
  const ids=[c.pilotId,c.epoch,serverPrincipal,req.requestId,req.authorityId];
  let attempted=false;
  try{
   const isMarket=marketKinds.has(kind);
   if(isMarket&&!await marketStorage())return no('named-market-lifecycle-not-admitted');
   const old=await receiptRow(req.requestId);
   if(old)return replay(old,kind,payload,req.authorityId);
   if(await consumed(req.authorityId))return no('authority-already-used');
   const row=await rawHead(),s=need(parseHead(row,c),'pilot-not-initialized-or-gate-closed');
   if(isMarket)need(int(q.expectedEconomyRevision,1)&&q.expectedEconomyRevision===row.revision,'stale-market-quote-snapshot');
   const p=await readAuthority(req.authorityId,kind,clone(q));
   need(p?.scope===scope&&p.id===req.authorityId&&p.epoch===c.epoch&&p.kind===kind&&p.approved===true&&same(p.intent,q),
    'authority-mismatch');
   const {guard,result}=await mutate(s,q,p),output=yes({...result,revision:row.revision+1});
   need(int(row.revision+1)&&s.employers.every(e=>int(e.revision,1))&&goodGroup(s.group)&&
    totalMoney(s)===s.openingFunds,'invalid-pilot-transition');
   const body=JSON.stringify(s);
   need(new TextEncoder().encode(body).length<=maxBodyBytes,'pilot-state-too-large');
   const guarded=guard?' WHERE EXISTS('+identityFilter+')'+(isMarket?' AND '+marketOnlySQL:''):'';
   const receipt=c.prepare(receiptInsert+guarded,...ids,row.revision,kind,payload,JSON.stringify(output),
    ...(guard?identityValues(c,guard):[]));
   attempted=true;
   await db.batch([receipt,
    c.prepare(bodyUpdate,body,c.pilotId,c.epoch,row.revision,...ids,row.revision),
    c.prepare(verifyWrite,...ids,row.revision,body)]);
   // The last statement asserts that the exact updated head and receipt
   // committed together. Check the durable receipt, not provider metrics;
   // different D1/SQLite implementations count page, index and trigger writes
   // differently. A missing receipt is never accepted as success.
   const committed=await receiptRow(req.requestId);
   if(!committed)return no(isMarket&&!await marketStorage()?'named-market-lifecycle-not-admitted':
    guard?'stale-identity-authority':'unconfirmed-transaction');
   const resolved=replay(committed,kind,payload,req.authorityId);
   return resolved.ok&&committed.result===JSON.stringify(output)?output:resolved;
  }catch(error){
   if(error instanceof Rejected)return no(error.message);
   if(attempted){
    try{
     const old=await receiptRow(req.requestId);if(old)return replay(old,kind,payload,req.authorityId);
     if(await consumed(req.authorityId))return no('authority-already-used');
    }catch{/* preserve an unavailable result; retry only the same key */}
   }
   const label=String(error?.message??'')+' '+String(error?.cause?.message??'');
   return no(label.includes('pop_economy_revision')?'stale-transaction':
    label.includes('pop_economy_unconfirmed')?'unconfirmed-transaction':'pilot-repository-unavailable');
  }
 }

 async function trialSnapshot(){
  try{
  const row=await rawHead(),s=parseHead(row,c);
  if(!s)return no('pilot-not-initialized-or-gate-closed');
  return yes({revision:row.revision,populationRevision:s.group.revision,city:s.group.city,districtId:s.group.districtId,
   placements:s.employers.reduce((n,e)=>n+e.roles.reduce((x,r)=>x+r.placed,0),0),assigned:s.assignments.filter(a=>a.active).length,
   shiftsHeld:s.shifts.filter(h=>h.status==='held').length,wagesPaid:s.employers.reduce((n,e)=>n+e.wagesPaid,0),currency});
  }catch{return no('pilot-repository-unavailable')}
 }
 async function careerSnapshot(){
  try{
  const row=await rawHead(),s=parseHead(row,c);if(!s)return null;
  const namedSubject=marketEnabled&&await marketStorage()?query=>{
   const m=member(s,query?.cid);
   if(!m||m.localId!==query.localId||m.generation!==query.generation||m.identityRevision!==query.identityRevision)return null;
   const a=s.assignments.find(x=>x.active&&x.cid===m.cid),e=a&&employer(s,a.employerId);
   if(a&&(a.identityRevision!==m.identityRevision||a.generation!==m.generation||a.localId!==m.localId||!e))return null;
   return {formal:false,known:true,marketRevision:row.revision,active:!!a,
    appointment:a?{assignmentId:a.id,assignmentRevision:a.revision,employerId:e.id,employerRevision:e.revision,
     roleKey:a.roleKey,sector:e.sector,wagePerShift:a.wage}:null};
  }:null;
  return Object.freeze({formal:false,revision:row.revision,
   population:(city,district)=>s.group.city===city&&s.group.districtId===district?clone(s.group):null,
   quote:(id,k)=>key(id)&&key(k)?quoteAt(s,employer(s,id),k):null,
   ...(namedSubject?{namedSubject,marketEpoch:c.epoch,marketEmployers:()=>s.employers.map(e=>({
    id:e.id,city:e.city,districtId:e.districtId,sector:e.sector,revision:e.revision,capacity:e.capacity,
    open:e.open,hiring:e.hiring,roles:e.roles.map(r=>({roleKey:r.key,capacity:r.capacity}))
   }))}:{})});
  }catch{return null}
 }
 async function readAssigned(subject,asSubject=false){
  if(asSubject?!key(subject?.localId)||!key(subject?.cid)||!int(subject?.generation,1)||
    !int(subject?.identityRevision,1):!key(subject))return null;
  const filter=asSubject?'i.local_id=? AND i.cid=? AND i.generation=? AND i.revision=?':"json_extract(a.value,'$.id')=?";
  const selector=asSubject?[subject.localId,subject.cid,subject.generation,subject.identityRevision]:[subject];
  try{
  const a=await get(`WITH h AS MATERIALIZED (SELECT body,revision FROM pop_pilot_economy_head
   WHERE pilot_id=? AND epoch=? AND EXISTS(${statusHeadSQL}))
   SELECT json_extract(a.value,'$.id') AS assignmentId,json_extract(a.value,'$.localId') AS localId,
    json_extract(a.value,'$.cid') AS cid,json_extract(a.value,'$.generation') AS generation,
    json_extract(a.value,'$.employerId') AS employerId,json_extract(a.value,'$.roleKey') AS roleKey,
    json_extract(a.value,'$.revision') AS assignmentRevision,json_extract(a.value,'$.wage') AS wagePerShift,
    json_extract(a.value,'$.identityRevision') AS identityRevision,json_extract(e.value,'$.city') AS city,
    json_extract(e.value,'$.districtId') AS districtId,json_extract(e.value,'$.sector') AS sector,
    json_extract(e.value,'$.revision') AS employerRevision,json_extract(e.value,'$.contractRevision') AS employerContractRevision,
    json_extract(h.body,'$.group.revision') AS populationRevision,
    json_extract(e.value,'$.worksite') AS worksiteJson,json_extract(e.value,'$.desk') AS deskJson,
    json_extract(e.value,'$.shifts') AS shiftsJson,json_extract(a.value,'$.shiftGroup') AS shiftGroup,
    h.revision AS economyRevision
   FROM h JOIN json_each(h.body,'$.assignments') a JOIN json_each(h.body,'$.employers') e
    ON json_extract(e.value,'$.id')=json_extract(a.value,'$.employerId') AND json_extract(e.value,'$.open')=1
   JOIN pop_pilot_identity_employable i ON i.pilot_id=? AND i.epoch=? AND i.local_id=json_extract(a.value,'$.localId')
    AND i.cid=json_extract(a.value,'$.cid') AND i.generation=json_extract(a.value,'$.generation')
    AND i.revision=json_extract(a.value,'$.identityRevision') AND i.active=1 AND i.formal=0
    AND i.city=json_extract(e.value,'$.city') AND i.district_id=json_extract(e.value,'$.districtId')
   WHERE ${filter} AND json_extract(a.value,'$.active')=1 LIMIT 2`,
   c.pilotId,c.epoch,c.pilotId,c.epoch,c.pilotId,c.epoch,...selector);
  if(!a)return null;
  const {worksiteJson,deskJson,shiftsJson,...clean}=a, site=worksiteJson?JSON.parse(worksiteJson):null;
  return {...clean,scope,epoch:c.epoch,currency,employerOpen:true,active:true,formal:false,
   site,worksite:site,desk:deskJson?JSON.parse(deskJson):null,shifts:shiftsJson?JSON.parse(shiftsJson):[]};
  }catch{return null}
 }
 return {
  readTrial:trialSnapshot,careerSnapshot,readAssignmentForPilot:id=>readAssigned(id),
  readAssignmentForSubject:q=>readAssigned(q,true),
  quote:async(id,k)=>(await careerSnapshot())?.quote(id,k)??null,
  readActionReceipt:async requestId=>{
   if(!key(requestId))return null;
   try{
    const r=await receiptRow(requestId);
    return r?{kind:r.kind,intent:JSON.parse(r.intent),result:JSON.parse(r.result)}:null;
   }catch{return null}
  },
  applyTransition:req=>execute('transition',req,transition),
  applyNamedMarketHire:req=>execute('market-hire',req,marketHire),
  applyNamedMarketChange:req=>execute('market-change',req,marketChange),
  attach:req=>execute('attach',req,attach),
  reserveShift:req=>execute('reserve',req,reserve),
  settleShift:req=>execute('settle',req,settle),
  voidShift:req=>execute('void',req,voidUnworked)
 };
}

