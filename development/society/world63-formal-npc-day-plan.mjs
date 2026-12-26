// Server-only daily intent planner. Reuses formal population and clock domain;
// produces pending tasks only, never location, school, employment or transfers.
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
import {readClock} from './worker.mjs';
export const formalDailyPlanAuthority=Symbol('formal NPC scheduling owner only');
const DAY=86400000,OFFSET=28800000,MAX_CLOCK_LAG=300000;
const nat=x=>Number.isSafeInteger(x)&&x>=0,key=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),json=x=>{try{return JSON.parse(x)}catch{return null}};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const no=code=>({ok:false,code,writes:0,authorizesMovement:false,authorizesEnrollment:false,authorizesEmployment:false,authorizesPayment:false});
const day=x=>Math.floor((x+OFFSET)/DAY),start=d=>d*DAY-OFFSET;
const valid=q=>q&&key(q.epochId)&&nat(q.epochAt)&&nat(q.worldVersion)&&q.worldVersion>0&&nat(q.worldMs)&&q.worldMs>=q.epochAt&&nat(q.ordinal)&&q.ordinal>=1&&q.ordinal<=25000000&&key(q.cid)&&q.generation===1&&key(q.populationReference)&&key(q.requestId);
const rowSQL='SELECT * FROM world63_formal_npc_day_plans WHERE epoch_id=? AND epoch_at=? AND request_id=?';
const scope=(q,p)=>({epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,cid:q.cid,generation:1,populationReference:q.populationReference,worldVersion:q.worldVersion,worldMs:q.worldMs,memberRevision:p.m.overlayRevision,day:day(q.worldMs),district:p.m.current.district,householdId:p.m.current.household,homeId:p.m.current.homeId});
async function inspect(env,q){
 if(!valid(q)||!env?.XILE_DB?.prepare)return null;const db=env.XILE_DB;
 const w=await get(db,"SELECT version,json_extract(body,'$.now') worldMs FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2");if(w?.version!==q.worldVersion||w?.worldMs!==q.worldMs)return null;
 const a=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority),m=await readFormalPopMember(db,q,formalPopDurableAuthority);
 if(!a?.formalRangeAdmitted||!a.materializationOpen||!a.materialized||a.registeredCid!==q.cid||m?.registeredCid!==q.cid||m.registeredGeneration!==1||m.populationReference!==q.populationReference||m.sourceKind!=='generated-npc'||m.overlayRevision!==a.overlayRevision||!['active','injured','recovering'].includes(m.current?.lifeState)||!key(m.current.district)||!key(m.current.homeId)||!key(m.current.household))return null;
 const h=await get(db,'SELECT state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND revision=?',q.epochId,q.epochAt,q.ordinal,m.overlayRevision);
 const before=await readClock(env),bound=await readFormalC38Bridge(env);if(!h||!before||before.paused!==false||!nat(before.worldMs)||before.worldMs<q.worldMs||before.worldMs-q.worldMs>MAX_CLOCK_LAG||!bound||bound.manifest.epochId!==q.epochId||bound.manifest.epochAt!==q.epochAt)return null;
 const history=await bound.bridge.lookup({formalOrdinal:q.ordinal},identityBridgeAuthority),after=await readClock(env);
 if(!history?.admitted||!history.materialized||!history.indexed||history.formalCid!==q.cid||history.generation!==1||history.aliasOnly!==true||history.authorizesEmployment!==false||after?.paused!==false||!nat(after.worldMs)||after.worldMs<before.worldMs||after.worldMs-q.worldMs>MAX_CLOCK_LAG||day(after.worldMs)!==day(q.worldMs))return null;
 const age=ageFromC38Birth(history.sourceBirthMs,q.worldMs);if(!nat(age)||age>130)return null;
 return {a,m,age,manifestId:bound.manifestId,stateHash:h.state_hash,worldClockFloor:after.worldMs};
}
const same=(x,y)=>x&&y&&x.m.overlayRevision===y.m.overlayRevision&&x.stateHash===y.stateHash&&x.a.rangeApprovalId===y.a.rangeApprovalId&&x.manifestId===y.manifestId&&x.age===y.age;
const match=(r,s,source)=>r&&r.source===source&&r.committed===true&&key(r.receiptId)&&Object.keys(s).every(k=>r[k]===s[k]);
const window=(r,q)=>key(r.siteId)&&nat(r.from)&&nat(r.to)&&r.from<r.to&&r.to>q.worldMs&&r.from>=start(day(q.worldMs))&&r.to<=start(day(q.worldMs)+1);
const overlap=(a,b)=>a.from<b.to&&b.from<a.to;
const make=(kind,from,to,target,receipt)=>({kind,from,to,target,sourceReceipt:receipt,status:'pending',requiresFreshDomainRevalidation:true});
async function plan(q,p,readers){
 const s=scope(q,p),current=p.m.current,zero=start(s.day),cut=Math.max(q.worldMs,p.worldClockFloor),tasks=[],unknown=[];
 const call=async name=>typeof readers[name]==='function'?await readers[name](s):null;
 const push=x=>{x.intentKey=[s.day,x.kind,x.sourceReceipt,x.from,x.to].join(':');x.from=Math.max(x.from,cut);if(x.from<x.to&&!tasks.some(y=>overlap(x,y)))tasks.push(x);else unknown.push(x.kind+':window-conflict-or-expired')};
 const home=await call('readVerifiedHome');if(!match(home,s,'formal-residence-household-owner')||home.currentHomeVerified!==true||!key(home.siteId))return null;
 // A registered home is only a destination; never claim actual occupancy.
 if(current.lifeState==='active'){
  if(current.occupation){
   const work=await call('readVerifiedWorkShift');if(match(work,s,'formal-employment-shift-owner')&&window(work,q)&&work.assignmentId===current.occupation.assignmentId&&work.employerId===current.occupation.employerId&&work.roleKey===current.occupation.roleKey&&work.canSchedule===true)push(make('work-check-in',work.from,work.to,work.siteId,work.receiptId));else unknown.push('work:verified-shift-unavailable');
  }else{
   const school=await call('readVerifiedSchoolSession');if(match(school,s,'formal-school-enrollment-owner')&&window(school,q)&&school.enrollmentConfirmed===true&&key(school.enrollmentId))push(make('school-check-in',school.from,school.to,school.siteId,school.receiptId));else if(p.age>=6&&p.age<18)unknown.push('school:verified-enrollment-unavailable');
   // #759 nonbinding selection is not work; owner must return its freshly
   // revalidated selection contract, never infer from historical occupation.
   if(p.age>=18){const j=await call('readVerifiedJobCandidate');const c=j?.selectionContract;
    if(match(j,s,'formal-job-choice-owner')&&j.decision==='candidate-selected'&&j.currentlyRevalidated===true&&j.authorizesEmployment===false&&c?.requiresFreshDomainRevalidation===true&&c.epochId===s.epochId&&c.epochAt===s.epochAt&&c.ordinal===s.ordinal&&c.cid===s.cid&&c.generation===1&&c.worldVersion===s.worldVersion&&key(c.postReceipt)&&key(c.siteId)&&nat(c.shiftStart)&&nat(c.shiftEnd)&&c.shiftStart>cut&&c.shiftEnd>c.shiftStart){const end=Math.min(c.shiftStart,cut+1800000,zero+DAY);if(end>cut)push(make('job-candidate-revalidate',cut,end,c.siteId,j.receiptId))}else unknown.push('job:verified-candidate-unavailable');
   }
  }
  const shop=await call('readVerifiedShoppingNeed');if(match(shop,s,'formal-household-shopping-budget-owner')&&window(shop,q)&&shop.needVerified===true&&shop.budgetVerified===true&&shop.quoteVerified===true&&nat(shop.quotedPrice)&&nat(shop.availableBudget)&&shop.availableBudget>=shop.quotedPrice)push(make('shopping-review-and-travel',shop.from,shop.to,shop.siteId,shop.receiptId));else unknown.push('shopping:need-budget-or-stock-unverified');
 }
 // Home/rest is a plan, even with a known registered residence. No sleep,
 // visit or family event is emitted and no past interval is reconstructed.
 const from=current.lifeState==='active'?Math.max(cut,zero+20*3600000):cut,to=zero+DAY;
 if(from<to){let t=from;for(const x of [...tasks].sort((a,b)=>a.from-b.from)){if(x.to<=t)continue;if(x.from>=to)break;if(x.from>t)push(make('home-rest',t,Math.min(x.from,to),home.siteId,home.receiptId));t=Math.max(t,x.to)}if(t<to)push(make('home-rest',t,to,home.siteId,home.receiptId))}
 tasks.sort((a,b)=>a.from-b.from);return {day:s.day,tasks,unknown,actualMovement:null,actualAttendance:current.attendance??null,actualPayments:null,actualSchoolAttendance:null,requiresFreshDomainRevalidation:true};
}
function publicView(r,p,current=false){const v=json(r.plan_json);if(!v)return null;return {...no('pending-intentions-only'),ok:true,code:undefined,planId:r.request_id,day:r.day_index,worldVersion:r.world_version,memberRevision:r.member_revision,identitySnapshotCurrent:current,plan:v,dispatchAllowed:false};}
export async function scheduleFormalNpcDay(env,q,readers={},authority){
 if(authority!==formalDailyPlanAuthority||!valid(q))return no('invalid-planner-authority-or-scope');
 try{const db=env.XILE_DB,fingerprint=await sha([q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,q.populationReference,q.worldVersion,q.worldMs,q.requestId]),prior=await get(db,rowSQL,q.epochId,q.epochAt,q.requestId);
  if(prior){if(prior.payload_hash!==fingerprint)return no('plan-request-conflict');const p=await inspect(env,q);return {...publicView(prior,p,!!p&&p.m.overlayRevision===prior.member_revision&&p.stateHash===prior.member_state_hash),replayed:true}}
  const p=await inspect(env,q);if(!p)return no('formal-identity-birth-home-or-clock-unverified');
  const existing=await get(db,'SELECT * FROM world63_formal_npc_day_plans WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND day_index=? AND member_revision=? AND world_version=?',q.epochId,q.epochAt,q.ordinal,day(q.worldMs),p.m.overlayRevision,q.worldVersion);if(existing)return {...publicView(existing,p,existing.world_version===q.worldVersion&&existing.member_state_hash===p.stateHash),replayed:true};
  const v=await plan(q,p,readers);if(!v)return no('formal-household-home-owner-unavailable');
  const after=await inspect(env,q);if(!same(p,after)||v.tasks.some(t=>t.to<=after.worldClockFloor))return no('plan-authority-or-clock-changed');
  const values=[q.epochId,q.epochAt,q.requestId,q.ordinal,q.cid,1,p.m.overlayRevision,p.stateHash,p.a.admissionSource,p.a.rangeApprovalId,p.manifestId,q.worldVersion,q.worldMs,day(q.worldMs),JSON.stringify(v),fingerprint];
  let changed=0;try{const r=await db.prepare('INSERT INTO world63_formal_npc_day_plans VALUES('+values.map(()=>'?').join(',')+')').bind(...values).run();changed=r?.meta?.changes??null}catch{}
  const saved=await get(db,rowSQL,q.epochId,q.epochAt,q.requestId);return saved?.payload_hash===fingerprint?{...publicView(saved,p,true),writes:changed}:no('formal-day-plan-cas-conflict');
 }catch{return no('formal-day-plan-source-unavailable')}
}
