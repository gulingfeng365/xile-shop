// Isolated, event-bound cohort lifecycle. Existing career planner remains the
// job/seat owner. This adds missing age and education evidence, not a second
// employer/payroll ledger or a formal population writer.
import {careerScope,admitCareerDistrict,planCareerTransition} from './world63-career-mobility.mjs';
import {occupationScope,movePopulationGroup} from './world63-occupation-roster.mjs';
import {npcAgeElapsed} from '../../site/city2d-avatar.js';
export const populationLifecycleScope='isolated-world63-population-lifecycle-v1';
export const approvedLifecycleEvidence=Symbol('isolated-pop-lifecycle-trusted-evidence');
const evidenceScope='isolated-world63-lifecycle-evidence-v1';
const year=365*86400000;
const keys=['minor','retired','unemployed','otherInactive','unclassified',...Array.from({length:12},(_,n)=>'employed:'+n)];
const actions=['age','enroll','graduate','enter','hire','leave','retire'];
const nat=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const id=(n,max=160)=>typeof n==='string'&&n.length>0&&n.length<=max&&!/[\u0000-\u001f]/.test(n)&&n.trim()===n;
const syntheticEpoch=n=>id(n,100)&&n.startsWith('synthetic.');
const bad=reason=>({ok:false,formal:false,reason});
const same=(a,b)=>canonical(a)===canonical(b);
const total=counts=>keys.reduce((n,k)=>n+counts[k],0);
const groupFor=(career,c)=>career.groups.find(g=>g.city===c.city&&g.districtId===c.districtId);
const cFor=(career,key)=>career.cohorts.find(c=>c.id===key);
const canonical=v=>JSON.stringify(canon(v));
function canon(v){return Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v}
// Reuse the existing career planner's authority validation. A null intent
// is intentionally rejected before it can plan any transition; a valid
// snapshot produces stale-world, an invalid one invalid-authority-snapshot.
function validCareer(c){return c?.scope===careerScope&&c.formal===false&&syntheticEpoch(c.epoch)&&
 planCareerTransition(c,null).reason==='stale-world'}
function schoolValid(s){
 return s===null||s&&['enrolled','graduated'].includes(s.state)&&nat(s.schoolId)&&['full-time','part-time'].includes(s.mode)&&nat(s.level,0,20);
}
function validMeta(m,c){
 return m&&m.source==='approved-synthetic-cohort-membership'&&m.verified===true&&m.cohortId===c.id&&
   m.cohortRevision===c.revision&&m.count===c.count&&id(m.membershipKey)&&nat(m.membershipRevision,1)&&
   nat(m.ageAnchor,0,120)&&nat(m.anchorWorldMs)&&nat(m.lastWorldMs,m.anchorWorldMs)&&nat(m.clockRevision)&&
   m.ageAnchor+Math.floor(npcAgeElapsed(m.lastWorldMs,m.anchorWorldMs)/year)===c.age&&
   schoolValid(m.schooling)&&(!m.schooling||m.schooling.state!=='enrolled'||m.schooling.mode!=='full-time'||!c.status.startsWith('employed:'))&&
   (m.memberKeys===null||Array.isArray(m.memberKeys)&&m.memberKeys.length===c.count&&m.memberKeys.length<=512&&
    m.memberKeys.every(x=>id(x))&&new Set(m.memberKeys).size===m.memberKeys.length);
}
function validState(s){
 if(!s||s.scope!==populationLifecycleScope||s.formal!==false||s.synthetic!==true||!syntheticEpoch(s.epoch)||!validCareer(s.career)||
 s.career.epoch!==s.epoch||s.revision!==s.career.revision||!Array.isArray(s.metadata)||s.metadata.length!==s.career.cohorts.length||
 s.career.groups.length>296||s.career.cohorts.length>4096||new Set(s.metadata.map(m=>m.cohortId)).size!==s.metadata.length||
 new Set(s.metadata.map(m=>m.membershipKey)).size!==s.metadata.length)return false;
 const members=new Set();
 for(const m of s.metadata){
  const c=cFor(s.career,m.cohortId);
  if(!c||c.status==='unclassified'||!validMeta(m,c))return false;
  for(const id of m.memberKeys??[]){if(members.has(id))return false;members.add(id)}
 }
 return true;
}
export function createPopulationLifecycle(career,metadata,authority){
 if(authority!==approvedLifecycleEvidence)return bad('isolated-authority-required');
 try{
  const s={scope:populationLifecycleScope,formal:false,synthetic:true,epoch:career?.epoch,revision:career?.revision,
    career:structuredClone(career),metadata:structuredClone(metadata)};
  return validState(s)?{ok:true,state:s}:bad('invalid-lifecycle-seed');
 }catch{return bad('invalid-lifecycle-seed')}
}
function exactIntent(s,i){
 const fields=['eventId','epoch','expectedRevision','cohortId','cohortRevision','action'];
 return i&&Object.keys(i).length===fields.length&&fields.every(k=>Object.hasOwn(i,k))&&id(i.eventId)&&id(i.cohortId)&&
  i.epoch===s.epoch&&i.expectedRevision===s.revision&&nat(i.cohortRevision,1)&&actions.includes(i.action);
}
function evidenceFor(s,i,e,m,c){
 return e?.scope===evidenceScope&&e.approved===true&&e.synthetic===true&&e.formal===false&&e.epoch===s.epoch&&
  e.eventId===i.eventId&&e.expectedRevision===s.revision&&e.cohortId===c.id&&e.cohortRevision===c.revision&&
  e.membershipKey===m.membershipKey&&e.membershipRevision===m.membershipRevision&&e.count===c.count&&
  nat(e.worldMs,m.lastWorldMs)&&id(e.sourceRef)&&typeof e.source==='string';
}
function registry(e,source){
 return e.source===source&&e.complete===true&&e.membershipVerified===true;
}
// Actual existing worldEventRelay records are participant-specific. One
// receipt cannot graduate/employ a whole cohort. A bounded homogeneous
// isolated cohort with complete member coverage can bridge those events;
// larger cohorts need an independently approved aggregate register or split.
function confirmedRelay(e,m,kind,check){
 if(e.source!=='verified-isolated-world-event-relay'||e.complete!==true||e.membershipVerified!==true||
  !m.memberKeys||!Array.isArray(e.events)||e.events.length!==m.memberKeys.length||e.events.length!==e.count||e.events.length>512)return null;
 let seq=new Set(),actors=new Set(),sources=new Set();
 const refs=[];
 for(const event of e.events){
  if(!event||event.kind!==kind||event.confidence!=='confirmed'||event.visibility!=='participant'||
   !nat(event.sequence,1)||event.id!=='world-event-'+event.sequence||seq.has(event.sequence)||
   !m.memberKeys.includes(event.actor)||actors.has(event.actor)||!nat(event.worldMs,m.lastWorldMs,e.worldMs)||!id(event.source,512)||sources.has(event.source)||!check(event.data))return null;
  let pair;
  try{pair=JSON.parse(event.source)}catch{return null}
  if(!Array.isArray(pair)||pair.length!==2||pair[0]!==event.actor||!id(pair[1]))return null;
  seq.add(event.sequence);actors.add(event.actor);sources.add(event.source);
  // Receipt keys are persisted by the isolated owner, not displayed to users.
  refs.push('relay:'+e.epoch+':'+event.sequence,'receipt:'+e.epoch+':'+event.source);
 }
 return refs;
}
function delegated(career,c,action){
 const p=planCareerTransition(career,{epoch:career.epoch,expectedRevision:career.revision,
  cohortId:c.id,cohortRevision:c.revision,action});
 if(!p.ok)return p;
 // Existing career engine already supports splitting. The lifecycle bridge
 // intentionally refuses an implicitly split *verified membership* group;
 // the owner must partition the source evidence/cohort explicitly first.
 if(p.receipt.count!==c.count||p.receipt.cohortId!==c.id||p.receipt.remainingSource!==0)return bad('membership-split-required');
 return p;
}
function directClass(career,c,to,reason){
 const g=groupFor(career,c),from=c.status;
 if(!g||from==='unclassified'||to==='unclassified'||g.counts[from]-g.pinned[from]<c.count||!nat(g.counts[to]+c.count))return false;
 // Two gaps not represented by the old work-only mover: an eligible
 // adult still in full-time education moves from minor to inactive; an
 // inactive adult may retire without an invented interim job.
 if(!(from==='minor'&&to==='otherInactive'&&reason==='adult-education-continuation'||
      from==='otherInactive'&&to==='retired'&&reason==='inactive-retirement'))return false;
 g.counts[from]-=c.count;g.counts[to]+=c.count;g.revision++;c.status=to;return true;
}
function educationalExit(career,c){
 const g=groupFor(career,c);
 const next=movePopulationGroup(g,{from:c.status,to:'otherInactive',count:c.count,expectedRevision:g.revision},
  {scope:occupationScope,kind:'cohort-transition',approved:true,eligibilityVerified:true,reason:'labor-exit'},g.pinned[c.status]);
 if(!next)return false;Object.assign(g,next);c.status='otherInactive';return true;
}
function mapping(career,e){
 const m=e.employer;
 if(!m||m.verified!==true||!nat(m.firmId)||!nat(m.role,0,4)||m.roleKey!=='base:'+m.role||!id(m.id)||!nat(m.revision,1))return null;
 const e2=career.employers.find(x=>x.id===m.id);
 return e2?.revision===m.revision&&e2.approvedRoles.includes(m.roleKey)?m:null;
}
function protectedInvariant(before,next){
 if(before.groups.length!==next.groups.length)return false;
 return before.groups.every((g,i)=>{
  const n=next.groups[i];
  return n.city===g.city&&n.districtId===g.districtId&&n.population===g.population&&total(n.counts)===n.population&&
   same(n.jobs,g.jobs)&&keys.every(k=>n.pinned[k]===g.pinned[k]&&n.counts[k]>=n.pinned[k])&&
   n.counts.unclassified===g.counts.unclassified;
 });
}
// Both scalar and bounded district paths execute identical raw-clock rules.
function advanceAge(state,career,c,m,e){
    const clock=e.clock;
    if(!registry(e,'approved-isolated-authoritative-world-clock')||clock?.epoch!==state.epoch||
     !nat(clock.revision,m.clockRevision+1)||clock.worldMs!==e.worldMs||!nat(clock.worldMs,m.lastWorldMs)||clock.paused!==false)return bad('unverified-or-stale-raw-clock');
    const age=m.ageAnchor+Math.floor(npcAgeElapsed(clock.worldMs,m.anchorWorldMs)/year);
    if(!nat(age,c.age,120))return bad('age-range-unavailable');
    // Same raw clock may age several distinct cohorts; consume once per cohort.
    const refs=['clock:'+e.epoch+':'+c.id+':'+clock.revision];
    c.age=age;m.clockRevision=clock.revision;let reason='age-clock-observed';
    if(c.age>=career.workingAge&&c.age<career.retirementAge&&c.status==='minor'&&m.schooling?.state==='enrolled'&&m.schooling.mode==='full-time'){
     if(!directClass(career,c,'otherInactive','adult-education-continuation'))return bad('pinned-population');
     reason='adult-education-continuation';
    }
    return {ok:true,refs,reason};
}
// Fast path for independent ages from a single protected clock. Never mixes
// districts, repeated cohorts, labor decisions or transaction authorities.
export function planPopulationAgeChunk(state,events,authority){
 if(authority!==approvedLifecycleEvidence)return bad('isolated-authority-required');
 try{
  if(!validState(state)||state.career.groups.length!==1||!Array.isArray(events)||events.length<1||events.length>32)return bad('invalid-age-chunk');
  const next=structuredClone(state),career=next.career,g=career.groups[0],cs=new Map(career.cohorts.map(c=>[c.id,c])),ms=new Map(next.metadata.map(m=>[m.cohortId,m]));
  const receipts=[],evidenceRefs=[],seen=new Set(),ids=new Set();let raw=null;
  for(const {intent:i,evidence:e} of events){
   const c=cs.get(i?.cohortId),m=ms.get(i?.cohortId);
   if(!exactIntent(next,i)||i.action!=='age'||!c||!m||seen.has(c.id)||ids.has(i.eventId)||c.revision!==i.cohortRevision||
    !evidenceFor(next,i,e,m,c))return bad('invalid-age-event');
   if(raw!==null&&!same(raw,e.clock))return bad('mixed-age-clocks');raw=e.clock;
   const groupRevision=g.revision,expectedRevision=next.revision,cohortRevision=c.revision,from=c.status,ageBefore=c.age;
   const r=advanceAge(next,career,c,m,e);if(!r.ok)return r;
   seen.add(c.id);ids.add(i.eventId);c.revision++;career.revision++;next.revision=career.revision;
   m.cohortRevision=c.revision;m.lastWorldMs=e.worldMs;
   receipts.push({scope:populationLifecycleScope,formal:false,synthetic:true,epoch:next.epoch,eventId:i.eventId,
    reason:r.reason,cohortId:c.id,count:c.count,from,to:c.status,ageBefore,ageAfter:c.age,educationBefore:c.education,
    educationAfter:c.education,schooling:structuredClone(m.schooling),city:c.city,districtId:c.districtId,revision:next.revision,
    groupRevision:g.revision,guard:{expectedRevision,cohortRevision,groupRevision,membershipRevision:m.membershipRevision,employers:[]},
    populationDelta:0,paid:0,formalWorkersChanged:0});
   evidenceRefs.push(...r.refs);
  }
  if(!validState(next)||!protectedInvariant(state.career,career))return bad('population-invariant-violation');
  return {ok:true,next,receipts,evidenceRefs};
 }catch{return bad('invalid-age-chunk')}
}
export function planPopulationLifecycleTransition(state,intent,e,authority){
 if(authority!==approvedLifecycleEvidence)return bad('isolated-authority-required');
 try{
  if(!validState(state))return bad('invalid-lifecycle-state');
  if(!exactIntent(state,intent))return bad('stale-or-invalid-intent');
  const source=cFor(state.career,intent.cohortId),original=state.metadata.find(m=>m.cohortId===intent.cohortId);
  if(!source||!original||source.revision!==intent.cohortRevision||!evidenceFor(state,intent,e,original,source))return bad('unverified-event-or-membership');
  const next=structuredClone(state),m=next.metadata.find(m=>m.cohortId===source.id);
  let career=next.career,c=cFor(career,source.id),plan=null,reason,refs=['authority:'+e.epoch+':'+e.sourceRef];
  switch(intent.action){
   case 'age': {
    const ageResult=advanceAge(state,career,c,m,e);
    if(!ageResult.ok)return ageResult;
    refs=ageResult.refs;reason=ageResult.reason;
    break;
   }
   case 'enroll': {
    if(!registry(e,'approved-synthetic-school-register')||e.enrollmentConfirmed!==true||!nat(e.schoolId)||
     !['full-time','part-time'].includes(e.mode)||m.schooling?.state==='enrolled'||
     (c.status==='retired'&&e.mode==='full-time'))return bad('school-enrollment-not-confirmed');
    if(e.mode==='full-time'){
     if(c.status.startsWith('employed:'))return bad('separate-before-full-time-study');
     if(c.status==='unemployed'&&!educationalExit(career,c))return bad('school-population-transition-refused');
     if(c.status==='minor'&&c.age>=career.workingAge&&!directClass(career,c,'otherInactive','adult-education-continuation'))return bad('pinned-population');
    }
    m.schooling={state:'enrolled',schoolId:e.schoolId,mode:e.mode,level:c.education};reason='school-enrollment';break;
   }
   case 'graduate': {
    const s=m.schooling;
    if(s?.state!=='enrolled'||e.diplomaVerified!==true||!nat(e.educationLevel,c.education+1,20)||e.schoolId!==s.schoolId)return bad('diploma-qualification-unverified');
    const relay=confirmedRelay(e,m,'school.graduated',d=>d?.school===s.schoolId);
    if(!relay&&!registry(e,'approved-synthetic-diploma-register'))return bad('incomplete-graduation-evidence');
    if(relay)refs.push(...relay);
    c.education=e.educationLevel;m.schooling={...s,state:'graduated',level:c.education};reason='school-graduation';break;
   }
   case 'enter':
    if(!registry(e,'approved-synthetic-labor-eligibility-register')||e.laborEntryConfirmed!==true||
      m.schooling?.state==='enrolled'&&m.schooling.mode==='full-time')return bad('labor-entry-not-confirmed');
    plan=delegated(career,c,'enter');reason='labor-entry';break;
   case 'hire': {
    if(m.schooling?.state==='enrolled'&&m.schooling.mode==='full-time')return bad('full-time-student-not-seeking');
    const binding=mapping(career,e);if(!binding)return bad('employer-mapping-unverified');
    const relay=confirmedRelay(e,m,'job.started',d=>d?.firm===binding.firmId&&d?.role===binding.role);
    if(!relay)return bad('incomplete-job-start-evidence');refs.push(...relay);
    plan=delegated(career,c,'seek');
    if(plan.ok&&(plan.receipt.employerId!==binding.id||plan.receipt.roleKey!==binding.roleKey))return bad('job-event-offer-mismatch');
    reason='confirmed-job-start';break;
   }
   case 'leave': {
    const binding=mapping(career,e);
    if(!binding||c.job?.employerId!==binding.id||c.job?.roleKey!==binding.roleKey)return bad('job-separation-mismatch');
    const relay=confirmedRelay(e,m,'job.left',d=>d?.firm===binding.firmId&&d?.role===binding.role);
    if(!relay)return bad('incomplete-job-left-evidence');refs.push(...relay);
    c.authorizedSeparation=true;plan=delegated(career,c,'separate');reason='confirmed-job-separation';break;
   }
   case 'retire':
    if(!registry(e,'approved-synthetic-retirement-register')||e.retirementConfirmed!==true||c.age<career.retirementAge)return bad('retirement-not-confirmed');
    if(c.status==='otherInactive'){
     if(!directClass(career,c,'retired','inactive-retirement'))return bad('pinned-population');
    }else plan=delegated(career,c,'retire');
    reason='retirement';break;
  }
  if(plan){
   if(!plan.ok)return bad(plan.reason);
   career=plan.next;next.career=career;c=cFor(career,source.id);
  }else{c.revision++;career.revision++}
  next.revision=career.revision;m.cohortRevision=c.revision;m.lastWorldMs=e.worldMs;
  if(!validState(next)||!protectedInvariant(state.career,career)||new Set(refs).size!==refs.length)return bad('population-invariant-violation');
  const gBefore=groupFor(state.career,source),gAfter=groupFor(career,c);
  const receipt={scope:populationLifecycleScope,formal:false,synthetic:true,epoch:state.epoch,eventId:intent.eventId,
   reason,cohortId:c.id,count:c.count,from:source.status,to:c.status,ageBefore:source.age,ageAfter:c.age,
   educationBefore:source.education,educationAfter:c.education,schooling:structuredClone(m.schooling),
   city:c.city,districtId:c.districtId,revision:next.revision,groupRevision:gAfter.revision,
   guard:{expectedRevision:state.revision,cohortRevision:source.revision,groupRevision:gBefore.revision,
    membershipRevision:original.membershipRevision,employers:plan?.receipt.guard.employers??[]},
   populationDelta:0,paid:0,formalWorkersChanged:0};
  return {ok:true,next,receipt,evidenceRefs:refs};
 }catch{return bad('lifecycle-authority-unavailable')}
}
// The actual formal readers expose unknown age, education, named membership
// and complete pins. Even a future complete labor census would need separate
// approved demographic/event/identity ownership before any formal activation.
export function assessFormalLifecycleAdmission(identityReport,certifiedDistrict,expected){
 const q=admitCareerDistrict(identityReport,certifiedDistrict,expected);
 return {ok:false,formal:true,mayApply:false,reason:q.ok?'formal-lifecycle-authority-not-connected':q.reason,
  needs:['complete district cohort age/birth membership','complete education/enrollment and diploma register','same-epoch identity and materialized-pinned counts across all statuses','authoritative population/contract event owner and atomic CAS','explicit formal activation approval'],
  formalWorkersChanged:0,populationDelta:0};
}
// Optional executable local test store; not a D1 or production migration.
// Owner consumes evidence references and career snapshot revision in one
// SQLite transaction, preserving event-id replay separately from source reuse.
export function isolatedPopulationLifecycleStore(db,seed,authority){
 if(authority!==approvedLifecycleEvidence||!validState(seed))throw new Error('explicit isolated lifecycle seed required');
 const storeIsolated=()=>db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()
  .every(t=>['isolated_pop_lifecycle_state','isolated_pop_lifecycle_events','isolated_pop_lifecycle_sources'].includes(t.name));
 if(!storeIsolated())throw new Error('not a dedicated lifecycle store');
 db.exec(`CREATE TABLE IF NOT EXISTS isolated_pop_lifecycle_state(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS isolated_pop_lifecycle_events(id TEXT PRIMARY KEY,command TEXT NOT NULL,result TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS isolated_pop_lifecycle_sources(ref TEXT PRIMARY KEY,event_id TEXT NOT NULL REFERENCES isolated_pop_lifecycle_events(id));`);
 db.prepare('INSERT OR IGNORE INTO isolated_pop_lifecycle_state VALUES(1,?,?)').run(seed.revision,JSON.stringify(seed));
 const read=()=>{if(!storeIsolated())throw new Error('not a dedicated lifecycle store');return JSON.parse(db.prepare('SELECT body FROM isolated_pop_lifecycle_state WHERE id=1').get().body)};
 if(read().epoch!==seed.epoch)throw new Error('lifecycle epoch mismatch');
 return {read,apply(intent,e,permit){
  if(permit!==approvedLifecycleEvidence||!id(intent?.eventId)||!e)return bad('isolated-authority-required');
  const fingerprint=canonical({intent,evidence:e});
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!storeIsolated()){db.exec('ROLLBACK');return bad('not-a-dedicated-lifecycle-store')}
   const prior=db.prepare('SELECT command,result FROM isolated_pop_lifecycle_events WHERE id=?').get(intent.eventId);
   if(prior){db.exec('ROLLBACK');return prior.command===fingerprint?{ok:true,replay:true,receipt:JSON.parse(prior.result)}:bad('event-id-conflict')}
   const res=planPopulationLifecycleTransition(read(),intent,e,permit);
   if(!res.ok){db.exec('ROLLBACK');return res}
   for(const ref of res.evidenceRefs)if(db.prepare('SELECT 1 FROM isolated_pop_lifecycle_sources WHERE ref=?').get(ref)){
    db.exec('ROLLBACK');return bad('source-event-already-consumed')
   }
   const changed=db.prepare('UPDATE isolated_pop_lifecycle_state SET revision=?,body=? WHERE id=1 AND revision=?').run(res.next.revision,JSON.stringify(res.next),intent.expectedRevision);
   if(changed.changes!==1){db.exec('ROLLBACK');return bad('stale-world')}
   db.prepare('INSERT INTO isolated_pop_lifecycle_events VALUES(?,?,?)').run(intent.eventId,fingerprint,JSON.stringify(res.receipt));
   for(const ref of res.evidenceRefs)db.prepare('INSERT INTO isolated_pop_lifecycle_sources VALUES(?,?)').run(ref,intent.eventId);
   db.exec('COMMIT');return {ok:true,replay:false,receipt:res.receipt};
  }catch{db.exec('ROLLBACK');return bad('isolated-lifecycle-transaction-failed')}
 }};
}
