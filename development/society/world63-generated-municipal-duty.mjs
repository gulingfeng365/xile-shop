// Generated formal member occupation owner. No HTTP, no extra ledger,
// no legacy-slot identity assumption. An existing formal employer posts a
// real mapped supplemental shift; registry owner materializes first change.
import {address,jobAt} from '../../site/city2d-jobs.js';
import {identity,routinePhase,delayAt} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceSceneMap} from './world63-workplace-space.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {readGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {ensureC38GeneratedMember,readFormalC38Bridge,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
import {readClock} from './worker.mjs';
import {readFormalPopMember,formalPopEventProofDescriptor,appendFormalPopEvent,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const generatedMunicipalDutyAuthority=Symbol('formal municipal generated occupation owner');
const nat=v=>Number.isSafeInteger(v)&&v>=0,pos=v=>nat(v)&&v>0,key=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=128;
const arr=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),eq=(a,b)=>arr(a)&&arr(b)&&a.every((v,i)=>v===b[i]);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const get=(db,s,...x)=>db.prepare(s).bind(...x).first();
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),n=>n.toString(16).padStart(2,'0')).join('');
const fail=code=>({ok:false,code,authorizesPay:false,authorizesDispatch:false});
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const headSQL=`SELECT w.version,w.body FROM society_world w CROSS JOIN (${epochSQL}) e WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=? AND e.request_id=? AND e.world_ms=?`;
const roleIndex=role=>({'extra:registry-clerk':1,'extra:public-receptionist':1,'extra:archives-clerk':2})[role];
const range=q=>q&&key(q.epochId)&&nat(q.epochAt)&&pos(q.ordinal)&&pos(q.worldVersion)&&nat(q.worldMs)&&q.worldMs>=q.epochAt&&key(q.rangeApprovalId)&&nat(q.city)&&q.city<63&&key(q.postReceipt)&&key(q.employerUid);
function mapOf(w){const m=expand(region(simulate(0)),0,()=>{});m.syncWorks(w.works??{});m.syncSites(w.development??{});return m}
function stationFor(w,city,role){const map=mapOf(w),plotId=address(city,0).id,space=workplaceSpace(map,plotId,1),index=roleIndex(role),station=space?.stations?.find(s=>s.key==='base-'+index&&s.roles?.includes(role)&&s.capacity===1);return station?{map,plotId,space,station,index}:null}
function fixedFree(w,city,index,from,until){const actor=identity('civic-'+(city*60+index));if(!actor)return false;
 // Check actual current existing roster plan at exact transitions, not sample
 // only a start instant. Legacy plan remains reserved during shift and commute.
 let t=from;for(let i=0;i<32&&t<until;i++){const phase=routinePhase(actor,t,delayAt(w.routines?.[actor.id],t));if([0,1].includes(phase.index)||!Number.isFinite(phase.remainingMs))return false;t+=Math.max(1,Math.ceil(phase.remainingMs))}return t>=until}
function manager(w,f,p,uid,city,spot){return p&&key(p.cid)&&pos(p.generation??1)&&!p.deceased&&!p.suspended&&!p.incident&&p.firm===city*12&&p.role===4&&f.staff?.includes(uid)&&p.work&&!p.work.done&&p.work.offSite===false&&nat(p.work.last)&&p.work.last<=w.now&&w.now-p.work.last<=600000&&spot?.room===address(city,0).id+':1'&&dist([spot.x,spot.y],[704,297])<=60}
export const generatedMunicipalPostAction=a=>a?.type==='works'&&a.op==='municipal-post-generated';
// Domain action for ordinary formal employer owner. Existing model/worker
// receipt/CAS must call after scope and presence validation. Do not call from
// unrelated public endpoints. This creates a job offer, not employment.
export function publishGeneratedMunicipalPost(w,uid,a,spot,check){
 const f=w.firms?.[a.city*12],p=w.people?.[uid];check(Object.keys(a).every(k=>['type','op','scope','request','ordinal','rangeApprovalId','city','roleKey','shiftStart','shiftEnd'].includes(k))&&generatedMunicipalPostAction(a)&&/^[a-f0-9]{64}$/.test(a.scope)&&key(a.request)&&pos(a.ordinal)&&key(a.rangeApprovalId)&&nat(a.city)&&a.city<63&&nat(a.shiftStart)&&nat(a.shiftEnd)&&a.shiftStart>=w.now&&a.shiftEnd>a.shiftStart&&a.shiftEnd-a.shiftStart<=28800000&&a.shiftEnd<=w.now+86400000,'无效正式补充班次');
 check(f?.city===a.city&&f.sector===0&&f.open===true&&!f.sealed&&!f.publicOffice&&manager(w,f,p,uid,a.city,spot),'需真实在岗市政负责人到办公位');
 const x=stationFor({...w,format:2},a.city,a.roleKey);check(x&&jobAt(f,x.index)&&!f.staff.some(id=>w.people[id]?.role===x.index)&&fixedFree(w,a.city,x.index,a.shiftStart,a.shiftEnd),'实际工作位无空闲班次或已由玩家任用');
 const n=w.npcs?.[a.city*60+x.index];check(n&&!(n.coverUntil>w.tick),'既有岗位代班冲突');
 const posts=f.formalPopPosts??[];check(Array.isArray(posts)&&posts.length<128&&!posts.some(v=>v.requestId===a.request||v.ordinal===a.ordinal&&v.shiftEnd>a.shiftStart&&v.shiftStart<a.shiftEnd||v.siteId===x.station.id&&v.shiftEnd>a.shiftStart&&v.shiftStart<a.shiftEnd),'重复或同时段工作位冲突');
 f.formalPopPosts=[...posts,{requestId:a.request,employerUid:uid,managerCid:p.cid,managerGeneration:p.generation??1,ordinal:a.ordinal,rangeApprovalId:a.rangeApprovalId,roleKey:a.roleKey,siteId:x.station.id,shiftStart:a.shiftStart,shiftEnd:a.shiftEnd,issuedAt:w.now}];
 return [0,'已记录正式市政补充岗位；身份、任用与到岗仍待权威核证'];
}
async function readPost(db,q){
 if(!range(q))return null;const row=await get(db,headSQL,q.worldVersion,q.worldMs,q.epochId,q.epochAt),w=parse(row?.body);if(!w)return null;
 const firmKey=String(q.city*12),frow=await get(db,"SELECT body,revision FROM society_entities WHERE kind='firms' AND entity_id=?",firmKey),f=parse(frow?.body);
 if(f?.city!==q.city||f.sector!==0||f.open!==true||f.sealed||f.publicOffice||!nat(frow.revision)||!Array.isArray(f.formalPopPosts))return null;
 const post=f.formalPopPosts.find(v=>v.requestId===q.postReceipt&&v.employerUid===q.employerUid&&v.ordinal===q.ordinal&&v.rangeApprovalId===q.rangeApprovalId);
 if(!post||!nat(post.issuedAt)||!nat(post.shiftStart)||!nat(post.shiftEnd)||post.shiftStart<post.issuedAt||post.shiftEnd<=post.shiftStart||post.shiftEnd-post.shiftStart>28800000 )return null;
 const r=await get(db,'SELECT actor,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?',q.employerUid,q.postReceipt),cmd=parse(r?.command);
 if(r?.delta!==0||r.world_ms!==post.issuedAt||!pos(r.version)||r.version>frow.revision||!generatedMunicipalPostAction(cmd)||cmd.request!==post.requestId||cmd.ordinal!==post.ordinal||cmd.city!==q.city||cmd.roleKey!==post.roleKey||cmd.shiftStart!==post.shiftStart||cmd.shiftEnd!==post.shiftEnd||cmd.rangeApprovalId!==post.rangeApprovalId)return null;
 const x=stationFor(w,q.city,post.roleKey);if(!x||x.station.id!==post.siteId||!fixedFree(w,q.city,x.index,post.shiftStart,post.shiftEnd))return null;
 const fixed=await get(db,"SELECT body FROM society_entities WHERE kind='npcs' AND entity_id=?",String(q.city*60+x.index)),n=parse(fixed?.body);
 if(!n||n.coverUntil>w.tick||!Array.isArray(f.staff))return null;
 const human=await get(db,`SELECT count(*) n FROM json_each(?) s LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=s.value WHERE p.entity_id IS NULL OR json_type(p.body,'$.role') IS NOT 'integer' OR json_extract(p.body,'$.role')=?`,JSON.stringify(f.staff),x.index);
 if(human?.n!==0)return null;
 const employerId='formal-unit:'+await sha([q.epochId,q.epochAt,firmKey]),assignmentId='formal-generated-shift:'+await sha([q.epochId,q.epochAt,firmKey,post.siteId,post.shiftStart,post.shiftEnd,post.requestId]);
 return {...x,post,firmKey,firmRevision:frow.revision,employerId,assignmentId,scheduled:q.worldMs>=post.shiftStart&&q.worldMs<post.shiftEnd};
}
async function issue(db,q,p,m,type,data){
 const requestId='generated-duty:'+await sha([p.assignmentId,type,m.registeredCid,type==='appointment'?q.eligibilityReceipt:q.worldMs,data.duty??'']);
 const proofId='generated-duty-proof:'+await sha([p.assignmentId,type,m.overlayRevision,q.worldVersion,q.worldMs,type==='appointment'?q.eligibilityReceipt:q.motionReceiptId??null,data.duty??'']);
 const event={epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:m.populationReference,cid:m.registeredCid,generation:m.registeredGeneration,expectedRevision:m.overlayRevision,worldVersion:q.worldVersion,worldMs:q.worldMs,type,data,requestId,proofId};
 const d=await formalPopEventProofDescriptor(event,formalPopDurableAuthority);if(!d)return fail('event-proof-invalid');
 const args=[d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain,q.worldVersion,q.worldMs,q.epochId,q.epochAt,p.firmKey,p.firmRevision,q.epochId,q.epochAt,q.ordinal,d.cid,d.generation,d.expectedRevision];
 try{await db.prepare(`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(${headSQL}) AND EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=?) AND EXISTS(SELECT 1 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND source_kind='generated-npc' AND cid=? AND generation=? AND revision=?) ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING`).bind(...args).run()}catch{}
 const proof=await get(db,'SELECT * FROM society_pop_authority_proofs WHERE epoch_id=? AND epoch_at=? AND proof_id=?',d.epochId,d.epochAt,d.proofId);
 if(!proof||proof.ordinal!==d.ordinal||proof.cid!==d.cid||proof.generation!==d.generation||proof.expected_revision!==d.expectedRevision||proof.world_version!==d.worldVersion||proof.payload_hash!==d.payloadHash||proof.authority_domain!==d.authorityDomain)return fail('formal-proof-conflict');
 const r=await appendFormalPopEvent(db,event,formalPopDurableAuthority);return {...r,authorizesPay:false,authorizesDispatch:false};
}
// Historical C38 birth is authoritative only through the new approved,
// current non-revoked alias; age is derived from actual world clock, not
// archive age, model occupation, a caller field or the eligibility callback.
async function currentC38Identity(env,q,member){
 if(!member?.formalRangeAdmitted||member.registeredGeneration!==1)return null;
 try{
  const clock=await readClock(env);
  if(clock.paused!==false||!nat(clock.worldMs)||clock.worldMs<q.worldMs)return null;
  const binding=await readFormalC38Bridge(env);
  if(!binding||binding.manifest.epochId!==q.epochId||binding.manifest.epochAt!==q.epochAt||clock.worldMs<binding.manifest.sourceCutoffWorldMs)return null;
  const source=await binding.bridge.lookup({formalOrdinal:q.ordinal},identityBridgeAuthority);
  if(!source?.admitted||source.formalOrdinal!==q.ordinal||source.formalCid!==member.registeredCid||source.generation!==member.registeredGeneration||source.aliasOnly!==true||source.authorizesEmployment!==false||source.authorizesAssets!==false)return null;
  const age=ageFromC38Birth(source.sourceBirthMs,clock.worldMs);
  if(!nat(age))return null;
  return {manifestId:source.manifestId,birthMs:source.sourceBirthMs,age,clockWorldMs:clock.worldMs};
 }catch{return null}
}
export async function issueGeneratedMunicipalAppointment(env,q,{readVerifiedEligibility}={},authority){
 if(authority!==generatedMunicipalDutyAuthority||typeof readVerifiedEligibility!=='function'||!key(q?.eligibilityReceipt))return fail('server-authority-required');
 try{const db=env?.XILE_DB;if(!db?.prepare)return fail('formal-db-unavailable');const p=await readPost(db,q);if(!p||q.worldMs>=p.post.shiftEnd)return fail('actual-post-receipt-unverified');
 const identity=await readGeneratedAdmission(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal},generatedAdmissionAuthority);
 if(!identity?.formalRangeAdmitted||identity.rangeApprovalId!==q.rangeApprovalId||identity.registeredGeneration!==1)return fail('generated-range-not-admitted');
 const verified=await currentC38Identity(env,q,identity);if(!verified||verified.age<18||verified.age>130)return fail('actual-C38-adult-identity-unverified');
 const e=await readVerifiedEligibility({c38ManifestId:verified.manifestId,sourceBirthMs:verified.birthMs,authoritativeWorldMs:verified.clockWorldMs,age:verified.age,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,ordinal:q.ordinal,populationReference:identity.populationReference,cid:identity.registeredCid,generation:identity.registeredGeneration,employerId:p.employerId,roleKey:p.post.roleKey,city:q.city,siteId:p.station.id,shiftStart:p.post.shiftStart,shiftEnd:p.post.shiftEnd,receiptId:q.eligibilityReceipt});
 if(!e||e.source!=='formal-employment-eligibility'||e.committed!==true||e.qualificationVerified!==true||e.available!==true||e.accepted!==true||e.age!==verified.age||e.c38ManifestId!==verified.manifestId||e.sourceBirthMs!==verified.birthMs||e.authoritativeWorldMs!==verified.clockWorldMs||e.epochId!==q.epochId||e.epochAt!==q.epochAt||e.worldVersion!==q.worldVersion||e.worldMs!==q.worldMs||e.ordinal!==q.ordinal||e.populationReference!==identity.populationReference||e.cid!==identity.registeredCid||e.generation!==identity.registeredGeneration||e.employerId!==p.employerId||e.roleKey!==p.post.roleKey||e.city!==q.city||e.siteId!==p.station.id||e.shiftStart!==p.post.shiftStart||e.shiftEnd!==p.post.shiftEnd||e.receiptId!==q.eligibilityReceipt)return fail('actual-employment-eligibility-unverified');
 const postStillCurrent=await get(db,`SELECT 1 ok FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=? AND EXISTS(${headSQL})`,p.firmKey,p.firmRevision,q.worldVersion,q.worldMs,q.epochId,q.epochAt);if(postStillCurrent?.ok!==1)return fail('stale-approved-post-or-world');
 // C38 alias is a mandatory independent DB prerequisite, never direct lazy.
 const claim=await ensureC38GeneratedMember(env,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,worldVersion:q.worldVersion,rangeApprovalId:q.rangeApprovalId},c38IdentityLifecycleAuthority);
 if(!claim.ok||!claim.member?.materialized||claim.member.sourceKind!=='generated-npc'||claim.member.registeredCid!==identity.registeredCid||claim.member.registeredGeneration!==identity.registeredGeneration)return fail('formal-generated-identity-unavailable');
 const m=claim.member,a=m.current?.occupation;if(a)return a.assignmentId===p.assignmentId?{ok:true,replayed:true,member:m,authorizesPay:false,authorizesDispatch:false}:fail('already-appointed');
 return issue(db,q,p,m,'appointment',{employerId:p.employerId,sector:0,roleKey:p.post.roleKey,assignmentId:p.assignmentId});
 }catch{return fail('generated-appointment-unavailable')}
}
export async function issueGeneratedMunicipalAttendance(env,q,{readVerifiedMotion}={},authority){
 if(authority!==generatedMunicipalDutyAuthority||typeof readVerifiedMotion!=='function'||!key(q?.motionReceiptId)||!['on-duty','off-duty'].includes(q?.duty))return fail('server-motion-authority-required');
 try{const db=env?.XILE_DB;if(!db?.prepare)return fail('formal-db-unavailable');const p=await readPost(db,q),m=await readFormalPopMember(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal},formalPopDurableAuthority);
 if(!p||!m?.materialized||m.sourceKind!=='generated-npc'||m.current?.occupation?.assignmentId!==p.assignmentId||m.current?.occupation?.employerId!==p.employerId||m.current?.occupation?.roleKey!==p.post.roleKey||m.current?.lifeState==='incapacitated'||p.scheduled!==(q.duty==='on-duty'))return fail('formal-appointment-or-shift-unverified');
 const identity=await readGeneratedAdmission(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal},generatedAdmissionAuthority);const verified=await currentC38Identity(env,q,identity);if(!verified||verified.age<18||verified.age>130||identity.registeredCid!==m.registeredCid)return fail('current-C38-identity-unverified');
 const a=m.current.attendance;if(q.duty==='off-duty'&&a?.duty!=='on-duty'&&a?.duty!=='off-duty')return fail('prior-formal-arrival-required');if(q.duty==='off-duty'&&q.worldMs>p.post.shiftEnd+600000)return fail('departure-window-expired');if(a?.duty===q.duty)return {ok:true,replayed:true,authorizesPay:false,authorizesDispatch:false,member:m};
 const motion=await readVerifiedMotion({epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,populationReference:m.populationReference,cid:m.registeredCid,generation:m.registeredGeneration,assignmentId:p.assignmentId,siteId:p.station.id,receiptId:q.motionReceiptId});
 if(!motion||motion.source!=='authoritative-scene'||motion.committed!==true||motion.pathVerified!==true||motion.collisionVerified!==true||motion.receiptId!==q.motionReceiptId||motion.epochId!==q.epochId||motion.epochAt!==q.epochAt||motion.worldVersion!==q.worldVersion||motion.worldMs!==q.worldMs||motion.populationReference!==m.populationReference||motion.cid!==m.registeredCid||motion.generation!==m.registeredGeneration||motion.assignmentId!==p.assignmentId||motion.siteId!==p.station.id||motion.room!==p.space.room||!nat(motion.fromWorldMs)||motion.worldMs-motion.fromWorldMs<=0||motion.worldMs-motion.fromWorldMs>600000||motion.mode!=='walk'||!pos(motion.sceneRevision)||!Number.isFinite(motion.walked)||!Array.isArray(motion.points)||motion.points.length<2||motion.points.length>64||!motion.points.every(arr)||!eq(motion.from,motion.points[0])||!eq(motion.position,motion.points.at(-1)))return fail('motion-receipt-unverified');
 const map=workplaceSceneMap(p.map,p.plotId);let walked=0;
 for(let i=0;i<motion.points.length;i++){const a=motion.points[i],b=motion.points[i-1]??a,d=dist(a,b);if(d>64)return fail('movement-edge-invalid');walked+=d;const count=Math.max(1,Math.ceil(d/2));for(let j=0;j<=count;j++)if(blocker(p.space.room,b[0]+(a[0]-b[0])*j/count,b[1]+(a[1]-b[1])*j/count,map,true))return fail('movement-blocked')}
 if(walked<=0||walked>512||Math.abs(walked-motion.walked)>1e-5||q.duty==='on-duty'&&(!eq(motion.position,p.station.position)||eq(motion.from,p.station.position))||q.duty==='off-duty'&&(!eq(motion.from,p.station.position)||dist(motion.position,p.station.position)<16))return fail('workstation-arrival-departure-not-proven');
 return issue(db,q,p,m,'attendance',{assignmentId:p.assignmentId,siteId:p.station.id,duty:q.duty});
 }catch{return fail('generated-attendance-unavailable')}
}

export async function issueGeneratedMunicipalRelease(env,q,authority){
 if(authority!==generatedMunicipalDutyAuthority)return fail('server-authority-required');
 try{
  const db=env?.XILE_DB;if(!db?.prepare)return fail('formal-db-unavailable');const p=await readPost(db,q),m=await readFormalPopMember(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal},formalPopDurableAuthority);
  if(!p||!m?.materialized||q.worldMs<p.post.shiftEnd||m.sourceKind!=='generated-npc')return fail('formal-release-unverified');
  if(!m.current.occupation)return {ok:true,replayed:true,member:m,authorizesPay:false,authorizesDispatch:false};
  if(m.current.occupation.assignmentId!==p.assignmentId||m.current.attendance?.duty==='on-duty')return fail('other-appointment-or-actual-departure-needed');
  return issue(db,q,p,m,'leave',{assignmentId:p.assignmentId});
 }catch{return fail('generated-release-unavailable')}
}
// Bounded municipal read consumption: current actual posted supplementary
// shifts only; no public CID, ordinal, receipt, coordinates or owner identity.
export async function readCurrentGeneratedMunicipalPosts(env,q,{readLatestMotionReceiptId,readVerifiedMotion}={},authority){
 if(authority!==generatedMunicipalDutyAuthority||!key(q?.epochId)||!nat(q.epochAt)||!pos(q.worldVersion)||!nat(q.worldMs)||!nat(q.city)||q.city>=63)return null;
 try{
  const db=env?.XILE_DB;if(!db?.prepare)return null;
  if(!(await get(db,headSQL,q.worldVersion,q.worldMs,q.epochId,q.epochAt)))return null;
  const raw=await get(db,"SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?",String(q.city*12)),f=parse(raw?.body);
  if(!f||f.sector!==0||f.city!==q.city)return null;
  const all=f.formalPopPosts??[];
  if(!Array.isArray(all)||all.length>128)return null;
  const posts=all.filter(p=>p.shiftStart<=q.worldMs&&q.worldMs<p.shiftEnd);
  if(posts.length>2||new Set(posts.map(p=>p.siteId)).size!==posts.length)return null;
  const slots=[];
  for(const j of posts){
   const row={roleKey:j.roleKey,identity:'unverified',employment:'unknown',attendance:'unknown',confirmedOnDuty:null};
   const arg={...q,ordinal:j.ordinal,rangeApprovalId:j.rangeApprovalId,employerUid:j.employerUid,postReceipt:j.requestId},p=await readPost(db,arg);
   if(!p){slots.push(row);continue;}
   const admitted=await readGeneratedAdmission(db,{epochId:q.epochId,epochAt:q.epochAt,ordinal:j.ordinal},generatedAdmissionAuthority);
   if(!admitted?.formalRangeAdmitted){slots.push(row);continue;}
   const historical=await currentC38Identity(env,arg,admitted);if(!historical||historical.age<18||historical.age>130){slots.push(row);continue;}
   row.identity=admitted.materialized?'materialized':'range-admitted';row.employment=admitted.materialized?'not-appointed':'no-verified-appointment';
   const a=admitted.current?.occupation,d=admitted.current?.attendance;
   if(a?.assignmentId!==p.assignmentId||a?.employerId!==p.employerId){slots.push(row);continue;}
   row.employment='appointed';row.attendance='no-attendance-receipt';
   if(d?.assignmentId===p.assignmentId&&d.siteId===p.station.id&&key(d.proofReceipt)&&pos(d.revision)&&nat(d.worldMs)&&d.worldMs<=q.worldMs&&d.worldMs>=p.post.shiftStart){
    row.attendance=d.duty==='on-duty'?'recorded-on-duty-location-unknown':d.duty==='off-duty'?'recorded-off-duty':'unknown';
    if(d.duty==='on-duty'&&typeof readLatestMotionReceiptId==='function'&&typeof readVerifiedMotion==='function'){
     const motionScope={epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,populationReference:admitted.populationReference,cid:admitted.registeredCid,generation:admitted.registeredGeneration,assignmentId:p.assignmentId,siteId:p.station.id};
     const receiptId=await readLatestMotionReceiptId(motionScope);
     const m=key(receiptId)?await readVerifiedMotion({...motionScope,receiptId}):null;
     if(m&&Object.entries(motionScope).every(([k,v])=>m[k]===v)&&m.receiptId===receiptId&&m.source==='authoritative-scene'&&m.committed===true&&m.collisionVerified===true&&m.room===p.space.room&&pos(m.sceneRevision)&&eq(m.position,p.station.position)&&admitted.current?.lifeState!=='incapacitated'){row.attendance='confirmed-at-workstation';row.confirmedOnDuty=true;}
    }
   }
   slots.push(row);
  }
  if(!(await get(db,headSQL,q.worldVersion,q.worldMs,q.epochId,q.epochAt)))return null;
  return {slots,verifiedAtWorkstation:slots.filter(x=>x.confirmedOnDuty===true).length,actualGeneratedNpcOnDuty:null};
 }catch{return null}
}
