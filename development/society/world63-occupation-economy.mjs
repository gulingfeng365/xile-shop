// Dedicated SQLite rehearsal, never a second production payroll. Only the
// existing Worker + bank receipts may move real funds.
import {DatabaseSync} from 'node:sqlite';
import {industries,shiftMs} from '../../site/city2d-jobs.js';
import {occupationScope,occupationCapacityPlan,populationGroup,movePopulationGroup,occupationRole}
 from './world63-occupation-roster.mjs';
import {payrollServiceBySector,verifiedIsolatedShiftStart,confirmIsolatedFullShift}
 from './world63-occupation-payroll-evidence.mjs';

import {occupationEconomyScope,occupationCurrency} from './world63-occupation-economy-contract.mjs';
export {occupationEconomyScope,occupationCurrency} from './world63-occupation-economy-contract.mjs';
const schemaRevision=3; // unreleased rehearsal DBs are rebuilt, never migrated automatically
const tableNames=['pop_econ_meta','pop_econ_group','pop_econ_employer','pop_econ_role','pop_econ_wallet',
 'pop_econ_member','pop_econ_assignment','pop_econ_shift','pop_econ_request'];
const indexNames=['pop_econ_named_member','pop_econ_employer_lookup','pop_econ_firms_by_district',
 'pop_econ_shifts_by_member','pop_econ_holds_by_employer'];
const schema=`
 CREATE TABLE pop_econ_meta(id INTEGER PRIMARY KEY CHECK(id=1),scope TEXT NOT NULL,epoch TEXT NOT NULL,schema_revision INTEGER NOT NULL);
 CREATE TABLE pop_econ_group(city INTEGER NOT NULL,district TEXT NOT NULL,revision INTEGER NOT NULL,body TEXT NOT NULL,
   PRIMARY KEY(city,district)) STRICT;
 CREATE TABLE pop_econ_employer(id TEXT PRIMARY KEY,city INTEGER NOT NULL,district TEXT NOT NULL,sector INTEGER NOT NULL,
   revision INTEGER NOT NULL,capacity INTEGER NOT NULL,open INTEGER NOT NULL,hiring INTEGER NOT NULL,
   funding TEXT NOT NULL,funding_ref TEXT NOT NULL UNIQUE,balance INTEGER NOT NULL CHECK(balance>=0),
   retained INTEGER NOT NULL CHECK(retained>=0),wages_paid INTEGER NOT NULL CHECK(wages_paid>=0),
   shift_ms INTEGER NOT NULL, FOREIGN KEY(city,district) REFERENCES pop_econ_group(city,district)) STRICT;
 CREATE INDEX pop_econ_firms_by_district ON pop_econ_employer(city,district,sector,id);
 CREATE TABLE pop_econ_role(employer TEXT NOT NULL REFERENCES pop_econ_employer(id),role TEXT NOT NULL,
   title TEXT NOT NULL,capacity INTEGER NOT NULL,legacy INTEGER NOT NULL,placed INTEGER NOT NULL CHECK(placed>=0),
   wage INTEGER NOT NULL CHECK(wage>0),service TEXT,paid_standby INTEGER NOT NULL CHECK(paid_standby IN(0,1)),
   PRIMARY KEY(employer,role),CHECK(legacy+placed<=capacity)) STRICT;
 CREATE TABLE pop_econ_wallet(id TEXT PRIMARY KEY,balance INTEGER NOT NULL CHECK(balance>=0)) STRICT;
 CREATE TABLE pop_econ_member(cid TEXT PRIMARY KEY,generation INTEGER NOT NULL,
   wallet TEXT NOT NULL REFERENCES pop_econ_wallet(id)) STRICT;
 CREATE TABLE pop_econ_assignment(id TEXT PRIMARY KEY,cid TEXT NOT NULL REFERENCES pop_econ_member(cid),
   generation INTEGER NOT NULL,employer TEXT NOT NULL,role TEXT NOT NULL,wage INTEGER NOT NULL CHECK(wage>0),
   active INTEGER NOT NULL CHECK(active IN(0,1)),revision INTEGER NOT NULL CHECK(revision>=1),
   FOREIGN KEY(employer,role) REFERENCES pop_econ_role(employer,role)) STRICT;
 CREATE UNIQUE INDEX pop_econ_named_member ON pop_econ_assignment(cid) WHERE active=1;
 CREATE INDEX pop_econ_employer_lookup ON pop_econ_assignment(employer,role,active);
 CREATE TABLE pop_econ_shift(id TEXT PRIMARY KEY,assignment TEXT NOT NULL REFERENCES pop_econ_assignment(id),
   employer TEXT NOT NULL REFERENCES pop_econ_employer(id),cid TEXT NOT NULL REFERENCES pop_econ_member(cid),
   generation INTEGER NOT NULL,wallet TEXT NOT NULL REFERENCES pop_econ_wallet(id),
   start_ms INTEGER NOT NULL,end_ms INTEGER NOT NULL,wage INTEGER NOT NULL CHECK(wage>0),
   status TEXT NOT NULL CHECK(status IN('held','paid','void')),completion TEXT UNIQUE,
   CHECK(end_ms>start_ms),UNIQUE(assignment,start_ms)) STRICT;
 CREATE INDEX pop_econ_shifts_by_member ON pop_econ_shift(cid,start_ms,end_ms,status);
 CREATE INDEX pop_econ_holds_by_employer ON pop_econ_shift(employer,status);
 CREATE TABLE pop_econ_request(principal TEXT NOT NULL,request TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL,
   authority TEXT NOT NULL UNIQUE,result TEXT NOT NULL,PRIMARY KEY(principal,request)) STRICT;`;

const integer=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const key=k=>typeof k==='string'&&/^[a-zA-Z0-9._:-]{1,120}$/.test(k);
const money=n=>integer(n);
const sectors=industries.map((_,i)=>i);
const classes=['minor','retired','unemployed','otherInactive','unclassified',...sectors.map(s=>'employed:'+s)];
const sectorOf=k=>classes.includes(k)&&k.startsWith('employed:')?Number(k.slice(9)):-1;
const frozenCopy=o=>JSON.parse(JSON.stringify(o));
const total=(arr,field)=>arr.reduce((n,row)=>n+row[field],0);
class EconomyConflict extends Error {}
const need=(v,reason)=>{if(!v)throw new EconomyConflict(reason);return v};
const ref=r=>r===null||r===undefined?null:{
 employerId:r.employerId,roleKey:r.roleKey,expectedRevision:r.expectedRevision};
const validRef=r=>r&&key(r.employerId)&&key(r.roleKey)&&integer(r.expectedRevision,1);
const sameKeys=(a,b)=>Object.keys(a).length===Object.keys(b).length&&
 Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameValue(a[k],b[k]));
function sameValue(a,b){
 return a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&
  Array.isArray(a)===Array.isArray(b)&&sameKeys(a,b);
}
function grouping(g,plan){
 const base=populationGroup(plan,g?.city,g?.districtId);
 return base&&g?.scope===occupationScope&&g.formal===false&&g.population===base.population&&
  integer(g.revision)&&sameValue(g.jobs,base.jobs)&&Object.keys(g.counts??{}).length===classes.length&&
  classes.every(k=>integer(g.counts[k]))&&classes.reduce((n,k)=>n+g.counts[k],0)===g.population&&
  sectors.every(s=>g.counts['employed:'+s]<=g.jobs[s]);
}
function shapeRequest(purpose,request){
 const common={principal:request?.principal};
 if(purpose==='transition')return {...common,city:request?.city,districtId:request?.districtId,
  expectedGroupRevision:request?.expectedGroupRevision,from:request?.from,to:request?.to,count:request?.count,
  source:ref(request?.source),target:ref(request?.target)};
 if(purpose==='attach')return {...common,assignmentId:request?.assignmentId,cid:request?.cid,
  generation:request?.generation,target:ref(request?.target),expectedGroupRevision:request?.expectedGroupRevision};
 if(purpose==='detach')return {...common,assignmentId:request?.assignmentId,
  expectedEmployerRevision:request?.expectedEmployerRevision,expectedGroupRevision:request?.expectedGroupRevision};
 if(purpose==='reserve')return {...common,assignmentId:request?.assignmentId,shiftId:request?.shiftId,
  startMs:request?.startMs,endMs:request?.endMs,expectedEmployerRevision:request?.expectedEmployerRevision};
 return {...common,shiftId:request?.shiftId,expectedEmployerRevision:request?.expectedEmployerRevision};
}

// Every command is inside a single local write transaction. Input proof IDs
// are looked up by a caller-owned, server-side trusted source. Do not expose
// this API or its bootstrap to browser requests, imports of production data,
// or to a D1/Worker binding.
export function openIsolatedOccupationEconomy(db,{
 requestedScope,epoch,seed,plan=occupationCapacityPlan(),additionalRoles=[],
 readAuthority=()=>null,readClock=()=>null
}={}){
 if(!(db instanceof DatabaseSync)||!db.isOpen||requestedScope!==occupationEconomyScope||
   !key(epoch)||plan?.scope!==occupationScope||plan.formal!==false)
  throw new TypeError('explicit local occupation economy scope required');
 const get=(q,...args)=>db.prepare(q).get(...args);
 const all=(q,...args)=>db.prepare(q).all(...args);
 const run=(q,...args)=>db.prepare(q).run(...args);
 db.exec('PRAGMA foreign_keys=ON');
 const sqlGroup=(city,d)=>get('SELECT body,revision FROM pop_econ_group WHERE city=? AND district=?',city,d);
 const groupAt=(c,d)=>{const r=sqlGroup(c,d);return r?JSON.parse(r.body):null};
 const employerAt=e=>get('SELECT * FROM pop_econ_employer WHERE id=?',e);
 const rolesAt=e=>all('SELECT * FROM pop_econ_role WHERE employer=? ORDER BY role',e);
 const roleAt=(e,k)=>get('SELECT * FROM pop_econ_role WHERE employer=? AND role=?',e,k);
 const assignmentAt=id=>get('SELECT * FROM pop_econ_assignment WHERE id=?',id);
 const shiftAt=id=>get('SELECT * FROM pop_econ_shift WHERE id=?',id);
 const memberAt=cid=>get('SELECT * FROM pop_econ_member WHERE cid=?',cid);
 const walletsAt=id=>get('SELECT balance FROM pop_econ_wallet WHERE id=?',id);
 const named=(e,k)=>get("SELECT count(*) AS n FROM pop_econ_assignment WHERE employer=? AND role=? AND active=1",e,k).n;
 const populationNamed=(e)=>get(`SELECT count(*) AS n FROM pop_econ_assignment a
  JOIN pop_econ_employer e ON a.employer=e.id WHERE e.city=? AND e.district=? AND e.sector=? AND a.active=1`,
  e.city,e.district,e.sector).n;
 const fundingView=(e,rows=rolesAt(e.id))=>{
  const held=get("SELECT coalesce(sum(wage),0) AS n FROM pop_econ_shift WHERE employer=? AND status='held'",e.id).n;
  const plannedPayPerShift=rows.reduce((n,r)=>n+r.placed*r.wage,0);
  const available=e.balance-e.retained-held;
  return {fundingKind:e.funding,currency:occupationCurrency,balance:e.balance,retained:e.retained,
   held,plannedPayPerShift,availableForNewPlans:Math.max(0,available-plannedPayPerShift),wagesPaid:e.wages_paid};
 };
 const occupancy=(e,rows=rolesAt(e.id))=>total(rows,'legacy')+total(rows,'placed');
 function bumpEmployer(e,balance=e.balance,wagesPaid=e.wages_paid){
  need(integer(e.revision+1)&&money(balance)&&money(wagesPaid),'invalid-finance-or-version');
  need(run('UPDATE pop_econ_employer SET revision=revision+1,balance=?,wages_paid=? WHERE id=? AND revision=?',
   balance,wagesPaid,e.id,e.revision).changes===1,'stale-employer');
 }
 function bumpGroup(g,next){
  need(grouping(next,plan)&&integer(g.revision+1)&&next.revision===g.revision+1,'invalid-population-change');
  need(run('UPDATE pop_econ_group SET revision=?,body=? WHERE city=? AND district=? AND revision=?',
   next.revision,JSON.stringify(next),next.city,next.districtId,g.revision).changes===1,'stale-population');
 }
 function safeEmployer(e,rev){
  need(e&&e.revision===rev&&integer(rev,1),'stale-employer');return e;
 }
 function actualClock(){
  const v=readClock();
  need(v?.scope===occupationEconomyScope&&v.epoch===epoch&&v.paused===false&&integer(v.worldMs),'clock-not-admitted');
  return v.worldMs;
 }
 function claimWorld(){
  const objects=all("SELECT name,type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'");
  if(objects.some(({name,type})=>!(type==='table'&&tableNames.includes(name)||type==='index'&&indexNames.includes(name))))
   throw new Error('not a dedicated occupation economy database');
  if(objects.length){
   if(seed!==undefined)throw new Error('cannot import or re-seed an existing economy');
   if(tableNames.some(t=>!objects.some(o=>o.name===t&&o.type==='table'))||
      indexNames.some(t=>!objects.some(o=>o.name===t&&o.type==='index')))
    throw new Error('incomplete economy database; no automatic repair or migration');
   const metaColumns=all("PRAGMA table_info('pop_econ_meta')");
   if(!metaColumns.some(c=>c.name==='schema_revision'))throw new Error('outdated isolated economy database; rebuild locally');
   const m=get('SELECT scope,epoch,schema_revision FROM pop_econ_meta WHERE id=1');
   if(m?.scope!==occupationEconomyScope||m.epoch!==epoch||m.schema_revision!==schemaRevision)
    throw new Error('wrong economy scope, epoch or schema revision');
   return;
  }
  if(seed?.scope!==occupationEconomyScope||seed.formal!==false||seed.epoch!==epoch||
    !Array.isArray(seed.groups)||!Array.isArray(seed.employers)||!Array.isArray(seed.members??[])||
    !Array.isArray(seed.wallets??[]))throw new Error('explicit synthetic seed required');
  db.exec(schema);
  run('INSERT INTO pop_econ_meta VALUES(1,?,?,?)',occupationEconomyScope,epoch,schemaRevision);
  for(const g of seed.groups){
   if(!grouping(g,plan))throw new Error('invalid isolated population group');
   run('INSERT INTO pop_econ_group VALUES(?,?,?,?)',g.city,g.districtId,g.revision,JSON.stringify(g));
  }
  for(const e of seed.employers){
   const f=e?.funding,minShift=60000,maxShift=86400000;
   const institution=e?.institution??([0,1,2].includes(e?.sector)?'public':'enterprise');
   if(e?.scope!==occupationEconomyScope||e.formal!==false||e.existing!==true||!key(e.id)||
      !integer(e.city)||!key(e.districtId)||!groupAt(e.city,e.districtId)||!sectors.includes(e.sector)||
      !integer(e.revision,1)||!integer(e.capacity,1,1000000)||typeof e.open!=='boolean'||
      typeof e.hiring!=='boolean'||!['public','enterprise'].includes(institution)||
      [0,1,2].includes(e.sector)&&institution!=='public'||
      f?.kind!==(institution==='public'?'appropriation':'operating')||!key(f.sourceRef)||
      f.isolated!==true||!money(f.amount)||!integer(f.retained??0,0,f.amount)||
      f.kind==='appropriation'&&f.approved!==true||!Array.isArray(e.roles)||
      !integer(e.shiftMs??shiftMs,minShift,maxShift))throw new Error('invalid isolated employer or funding');
   if(!e.roles.length||e.roles.length>32||!integer(total(e.roles,'capacity'),e.capacity)||
     !integer(total(e.roles,'verifiedIncumbents'),0,e.capacity))throw new Error('invalid employer capacity');
   run('INSERT INTO pop_econ_employer VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',e.id,e.city,e.districtId,e.sector,
     e.revision,e.capacity,+e.open,+e.hiring,f.kind,f.sourceRef,f.amount,f.retained??0,0,e.shiftMs??shiftMs);
   for(const r of e.roles){
    const definition=occupationRole(e,r?.key,additionalRoles);
    if(!definition||!integer(r.capacity,1,e.capacity)||!integer(r.verifiedIncumbents,0,r.capacity)||
       !integer(r.wagePerShift,1,1_000_000)||r.currency!==occupationCurrency||
       (r.requiredService!=null&&r.requiredService!==payrollServiceBySector[e.sector])||
       (r.paidStandby!==undefined&&typeof r.paidStandby!=='boolean'))
     throw new Error('invalid occupation, capacity, wage or currency');
    run('INSERT INTO pop_econ_role VALUES(?,?,?,?,?,?,?,?,?)',e.id,r.key,definition.title,r.capacity,
      r.verifiedIncumbents,0,r.wagePerShift,r.requiredService??null,+(r.paidStandby===true));
   }
  }
  for(const w of seed.wallets??[]){
   if(!key(w?.id)||w.scope!==occupationEconomyScope||w.formal!==false||!money(w.balance))
    throw new Error('invalid synthetic wallet');
   run('INSERT INTO pop_econ_wallet VALUES(?,?)',w.id,w.balance);
  }
  for(const m of seed.members??[]){
   if(!key(m?.cid)||m.scope!==occupationEconomyScope||m.formal!==false||!integer(m.generation,1)||!key(m.wallet)||!walletsAt(m.wallet))
    throw new Error('invalid synthetic identity');
   run('INSERT INTO pop_econ_member VALUES(?,?,?)',m.cid,m.generation,m.wallet);
  }
 }
 db.exec('BEGIN IMMEDIATE');
 try{claimWorld();db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}

 function quote(employerId,roleKey){
  if(!key(employerId)||!key(roleKey))return null;
  // One read snapshot across the role, employer and held payroll.
  db.exec('BEGIN');
  try{
   const e=employerAt(employerId),rows=e?rolesAt(e.id):[],r=rows.find(q=>q.role===roleKey),f=e&&fundingView(e,rows);
   const openings=r&&e.open&&e.hiring?Math.max(0,Math.min(r.capacity-r.legacy-r.placed,e.capacity-occupancy(e,rows))):0;
   const out=r?{formal:false,employerRevision:e.revision,vacancies:openings,verifiedIncumbents:r.legacy,
    plannedPlacements:r.placed,namedRehearsalAssignments:named(e.id,r.role),
    affordableShifts:Math.floor(f.availableForNewPlans/r.wage),evidence:{
     scope:occupationScope,kind:'cohort-transition',employerId:e.id,employerRevision:e.revision,city:e.city,
     districtId:e.district,sector:e.sector,roleKey:r.role,wagePerShift:r.wage,currency:occupationCurrency,
     openings,employerVerified:true}}:null;
   db.exec('COMMIT');return out;
  }catch(error){db.exec('ROLLBACK');throw error}
 }
 function runCommand(kind,request,mutate){
  try{
   need(key(request?.principal)&&key(request?.requestId)&&key(request?.authorityId),'invalid-request');
   const intent=shapeRequest(kind,request),payload=JSON.stringify(intent),authorityId=request.authorityId;
   db.exec('BEGIN IMMEDIATE');
   try{
    const old=get('SELECT * FROM pop_econ_request WHERE principal=? AND request=?',request.principal,request.requestId);
    if(old){
     need(old.kind===kind&&old.payload===payload&&old.authority===authorityId,'request-conflict');
     db.exec('COMMIT');return {...JSON.parse(old.result),replayed:true};
    }
    const proof=readAuthority(authorityId);
    need(proof?.scope===occupationEconomyScope&&proof.id===authorityId&&proof.epoch===epoch&&
     proof.kind===kind&&proof.approved===true&&sameValue(proof.intent,intent),'authority-mismatch');
    need(!get('SELECT 1 FROM pop_econ_request WHERE authority=?',authorityId),'authority-already-used');
    const result={ok:true,formal:false,...mutate(intent,proof)};
    run('INSERT INTO pop_econ_request VALUES(?,?,?,?,?,?)',
     request.principal,request.requestId,kind,payload,authorityId,JSON.stringify(result));
    db.exec('COMMIT');return result;
   }catch(error){db.exec('ROLLBACK');throw error}
  }catch(error){
   if(error instanceof EconomyConflict)return {ok:false,formal:false,reason:error.message};
   // A contending worker can retry with the same request, never a new id.
   if(error?.errcode===5||error?.errcode===6)return {ok:false,formal:false,reason:'writer-busy'};
   throw error;
  }
 }
 function transition(request){
  return runCommand('transition',request,(q,proof)=>{
   need(integer(q.city)&&key(q.districtId)&&integer(q.expectedGroupRevision)&&integer(q.count,1)&&
    classes.includes(q.from)&&classes.includes(q.to),'invalid-population-intent');
   const g=need(groupAt(q.city,q.districtId),'missing-population-group');
   need(g.revision===q.expectedGroupRevision&&grouping(g,plan),'stale-population');
   const sourceSector=sectorOf(q.from),targetSector=sectorOf(q.to);
   need(proof.eligibilityVerified===true&&integer(proof.materializedInSource),'unverified-eligibility');
   const side=(r,s)=>{
    if(s<0){need(r===null,'unexpected-employment-reference');return null}
    need(validRef(r),'invalid-employment-reference');
    const e=safeEmployer(employerAt(r.employerId),r.expectedRevision),role=roleAt(e.id,r.roleKey);
    need(e.city===g.city&&e.district===g.districtId&&e.sector===s&&role,'wrong-scope-or-employment-reference');
    return {e,role};
   };
   const from=side(q.source,sourceSector),to=side(q.target,targetSector);
   const sameEmployer=from&&to&&from.e.id===to.e.id;
   need(!sameEmployer||from.role.role!==to.role.role,'unchanged-placement');
   // The authority counts other, already-bound members outside this rehearsal.
   // It must not count our known synthetic members again.
   const materialized=proof.materializedInSource+(from?populationNamed(from.e):0);
   need(integer(materialized,0,g.counts[q.from])&&(from||materialized===0),'invalid-materialized-count');
   if(from)need(from.role.placed-named(from.e.id,from.role.role)>=q.count,'no-unassigned-source-placements');
   if(to){
    need(proof.qualificationVerified===true,'unverified-role-qualification');
    const {e,role}=to,rows=rolesAt(e.id),f=fundingView(e,rows);
    need(e.open&&e.hiring&&role.capacity-role.legacy-role.placed>=q.count&&
     e.capacity-occupancy(e,rows)+(sameEmployer?q.count:0)>=q.count,'vacancy-unavailable');
    const exposure=f.plannedPayPerShift+q.count*(role.wage-(sameEmployer?from.role.wage:0));
    need(money(exposure)&&exposure<=e.balance-e.retained-f.held,'unfunded-placement');
   }
   // Same-sector role/employer changes keep head counts but still advance
   // the POP version so reservations and roster readers cannot race.
   let next;
   if(q.from===q.to){
    need(from&&to&&g.counts[q.from]-materialized>=q.count,'invalid-same-sector-transfer');
    next={...g,revision:g.revision+1};
   }else{
    const evidence={scope:occupationScope,kind:'cohort-transition',approved:true,eligibilityVerified:true,
     reason:proof.reason,qualificationVerified:!!to,employerVerified:!!to,city:g.city,districtId:g.districtId,
     sector:targetSector,wagePerShift:to?.role.wage,currency:occupationCurrency,openings:to?q.count:0};
    next=need(movePopulationGroup(g,{...q,expectedRevision:q.expectedGroupRevision},evidence,materialized),'pop-transition-not-admitted');
   }
   if(from)run('UPDATE pop_econ_role SET placed=placed-? WHERE employer=? AND role=?',q.count,from.e.id,from.role.role);
   if(to)run('UPDATE pop_econ_role SET placed=placed+? WHERE employer=? AND role=?',q.count,to.e.id,to.role.role);
   if(from)bumpEmployer(from.e);
   if(to&&!sameEmployer)bumpEmployer(to.e);
   bumpGroup(g,next);
   return {populationRevision:next.revision,sourceRevision:from?from.e.revision+1:null,
    targetRevision:to?to.e.revision+1:null,count:q.count,moneyMoved:0};
  });
 }
 function attach(request){
  return runCommand('attach',request,(q,proof)=>{
   need(validRef(q.target)&&key(q.assignmentId)&&key(q.cid)&&integer(q.generation,1)&&
    integer(q.expectedGroupRevision)&&proof.qualificationVerified===true&&proof.assignmentAuthorized===true,
    'invalid-assignment');
   const {employerId,roleKey,expectedRevision}=q.target;
   const e=safeEmployer(employerAt(employerId),expectedRevision),r=roleAt(e.id,roleKey),
    m=memberAt(q.cid),g=groupAt(e.city,e.district);
   need(g?.revision===q.expectedGroupRevision,'stale-population');
   need(m?.generation===q.generation&&e.open&&r&&r.placed>named(e.id,r.role)&&
    !assignmentAt(q.assignmentId)&&!get('SELECT 1 FROM pop_econ_assignment WHERE cid=? AND active=1',q.cid),
    'assignment-identity-or-vacancy-unavailable');
   run('INSERT INTO pop_econ_assignment VALUES(?,?,?,?,?,?,1,?)',q.assignmentId,q.cid,q.generation,e.id,r.role,r.wage,g.revision+1);
   bumpEmployer(e);bumpGroup(g,{...g,revision:g.revision+1});
   return {assignmentId:q.assignmentId,employerRevision:e.revision+1,populationRevision:g.revision+1,moneyMoved:0};
  });
 }
 function detach(request){
  return runCommand('detach',request,q=>{
   need(key(q.assignmentId)&&integer(q.expectedGroupRevision),'invalid-assignment');
   const a=assignmentAt(q.assignmentId);need(a?.active===1,'inactive-assignment');
   const e=safeEmployer(employerAt(a.employer),q.expectedEmployerRevision),g=groupAt(e.city,e.district);
   need(g?.revision===q.expectedGroupRevision,'stale-population');
   need(!get("SELECT 1 FROM pop_econ_shift WHERE assignment=? AND status='held'",a.id),'unsettled-wage-hold');
   run('UPDATE pop_econ_assignment SET active=0 WHERE id=?',a.id);
   bumpEmployer(e);bumpGroup(g,{...g,revision:g.revision+1});
   return {assignmentId:a.id,employerRevision:e.revision+1,populationRevision:g.revision+1,moneyMoved:0};
  });
 }
 function reserveShift(request){
  return runCommand('reserve',request,(q,proof)=>{
   need(key(q.assignmentId)&&key(q.shiftId)&&integer(q.startMs)&&integer(q.endMs,q.startMs+1),'invalid-shift');
   const a=need(assignmentAt(q.assignmentId),'missing-assignment');
   const e=safeEmployer(employerAt(a.employer),q.expectedEmployerRevision),m=memberAt(a.cid),now=actualClock();
   const hold={epoch,shiftId:q.shiftId,assignmentId:a.id,cid:a.cid,generation:a.generation,
    employerId:e.id,roleKey:a.role,startMs:q.startMs,endMs:q.endMs};
   need(a.active===1&&m?.generation===a.generation&&e.open&&q.endMs-q.startMs===e.shift_ms&&
    verifiedIsolatedShiftStart(hold,proof.attendance,now),'shift-start-not-confirmed');
   need(!shiftAt(q.shiftId)&&!get("SELECT 1 FROM pop_econ_shift WHERE assignment=? AND start_ms=?",a.id,q.startMs)&&
    !get(`SELECT 1 FROM pop_econ_shift WHERE cid=? AND status IN('held','paid')
     AND start_ms<? AND end_ms>?`,a.cid,q.endMs,q.startMs),'duplicate-or-overlapping-shift');
   const f=fundingView(e);
   need(e.balance-e.retained-f.held>=a.wage,'unfunded-shift');
   run('INSERT INTO pop_econ_shift VALUES(?,?,?,?,?,?,?,?,?,?,NULL)',q.shiftId,a.id,e.id,a.cid,a.generation,m.wallet,
    q.startMs,q.endMs,a.wage,'held');
   bumpEmployer(e);
   return {shiftId:q.shiftId,status:'held',held:a.wage,moneyMoved:0,employerRevision:e.revision+1};
  });
 }
 function settleShift(request){
  return runCommand('settle',request,(q,proof)=>{
   need(key(q.shiftId),'invalid-shift');
   const s=need(shiftAt(q.shiftId),'missing-shift');
   need(s.status==='held','shift-not-unpaid');
   const e=safeEmployer(employerAt(s.employer),q.expectedEmployerRevision),a=assignmentAt(s.assignment),
    m=memberAt(s.cid),now=actualClock();
   const role=a&&roleAt(e.id,a.role);
   need(a?.active===1&&role&&m?.generation===s.generation&&m?.wallet===s.wallet,'shift-completion-not-confirmed');
   const check=confirmIsolatedFullShift({epoch,shiftId:s.id,assignmentId:s.assignment,cid:s.cid,generation:s.generation,
    employerId:e.id,roleKey:a.role,startMs:s.start_ms,endMs:s.end_ms,requiredService:role.service,
    paidStandby:role.paid_standby===1},{record:proof.attendanceRecord,service:proof.serviceRecord,now});
   need(check.ok,check.reason);
   const c=check.completion;
   need(!get('SELECT 1 FROM pop_econ_shift WHERE completion=?',c.receiptId),'completion-already-paid');
   const w=walletsAt(s.wallet);
   need(w&&money(w.balance+s.wage)&&e.balance-e.retained>=s.wage,'settlement-balance-unavailable');
   // Debit, credit, finalise the hold and record idempotency in this same
   // SQLite transaction. Only this command can move money in the rehearsal.
   bumpEmployer(e,e.balance-s.wage,e.wages_paid+s.wage);
   run('UPDATE pop_econ_wallet SET balance=balance+? WHERE id=?',s.wage,s.wallet);
   run("UPDATE pop_econ_shift SET status='paid',completion=? WHERE id=? AND status='held'",c.receiptId,s.id);
   return {shiftId:s.id,status:'paid',paid:s.wage,currency:occupationCurrency,employerRevision:e.revision+1};
  });
 }
 function voidShift(request){
  return runCommand('void',request,(q,proof)=>{
   need(key(q.shiftId),'invalid-shift');
   const s=need(shiftAt(q.shiftId),'missing-shift');
   const e=safeEmployer(employerAt(s.employer),q.expectedEmployerRevision);
   need(s.status==='held'&&proof.cancelledUnworked===true&&proof.completedWork===false,'shift-cannot-be-voided');
   run("UPDATE pop_econ_shift SET status='void' WHERE id=? AND status='held'",s.id);
   bumpEmployer(e);
   return {shiftId:s.id,status:'void',moneyMoved:0,employerRevision:e.revision+1};
  });
 }
 function readAssignmentForPilot(assignmentId){
  if(!key(assignmentId))return null;
  // Stable employment revision and *current* budget and POP revisions from
  // this same SQLite snapshot. For internal verified adapters only.
  const r=get(`SELECT a.id AS assignmentId,a.cid,a.generation,a.employer AS employerId,a.role AS roleKey,
   a.revision AS assignmentRevision,a.wage AS wagePerShift,e.city,e.district AS districtId,e.sector,
   e.revision AS employerRevision,g.revision AS populationRevision
   FROM pop_econ_assignment a JOIN pop_econ_member m ON a.cid=m.cid AND a.generation=m.generation
   JOIN pop_econ_employer e ON e.id=a.employer AND e.open=1
   JOIN pop_econ_group g ON g.city=e.city AND g.district=e.district
   WHERE a.id=? AND a.active=1`,assignmentId);
  return r?{...r,scope:occupationEconomyScope,epoch,currency:occupationCurrency,active:true,formal:false}:null;
 }
 return {
  quote,transition,attach,detach,reserveShift,settleShift,voidShift,readAssignmentForPilot,
  population:(city,d)=>integer(city)&&key(d)?groupAt(city,d):null,
  funding:employerId=>{
   if(!key(employerId))return null;
   db.exec('BEGIN');try{
    const e=employerAt(employerId),view=e&&{...fundingView(e),employerRevision:e.revision,formal:false};
    db.exec('COMMIT');return view??null;
   }catch(error){db.exec('ROLLBACK');throw error}
  },
  wallet:walletId=>key(walletId)?walletsAt(walletId)?.balance??null:null
 };
}
