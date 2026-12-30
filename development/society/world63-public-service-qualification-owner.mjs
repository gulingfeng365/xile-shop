// Server-only public-service assessment and application owner candidate.
// No caller flags can attest qualification; no mutation of formal member,
// attendance, wallet or world. Requires actual active generated membership,
// approved current C38 identity, a published exact job and real applicant
// choice supplied by the trusted NPC controller (no public route).
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readGeneratedAdmission,generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
import {readClock} from './worker.mjs';
export const publicServiceApplicantAuthority=Symbol('actual NPC controller voluntary choice only');
export const publicServiceQualificationAuthority=Symbol('formal employment qualification owner read');
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0,key=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160;
const get=(db,s,...args)=>db.prepare(s).bind(...args).first(),parse=s=>{try{return JSON.parse(s)}catch{return null}};
const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
const fail=code=>({ok:false,code,writes:0,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false});
const civic=[
 ['材料不足如何处理？','一次告知缺项','扣留证件','销毁材料'],
 ['亲属参与评审怎么办？','申报并回避','自行评审','隐瞒关系'],
 ['如何处理个人隐私？','必要范围授权处理','公开全部信息','任意复制'],
 ['办理事项回执怎样形成？','核验申请并如实记录','补造来源','省略审核']
];
const education=[
 ['学生未理解课程怎么办？','用例说明并核验掌握','直接给满分','忽略反馈'],
 ['试卷成绩怎样记录？','按实际答案评分','根据个人关系评分','随机填分'],
 ['学生资料应怎样处理？','仅按授权处理','随意公开','删除不利记录'],
 ['是否可以虚构到课人数？','不可以','可以以计划代替','可以用模型人数']
];
const roleSector=r=>['extra:registry-clerk','extra:public-receptionist','extra:archives-clerk'].includes(r)?0:['extra:primary-teacher','extra:secondary-teacher','extra:assistant-teacher','extra:vocational-teacher','extra:research-assistant','extra:lab-assistant','extra:school-librarian'].includes(r)?5:null;
const paperVersion='public-service-assessment-v1';
function valid(q){return q&&key(q.epochId)&&positive(q.epochAt)&&positive(q.ordinal)&&q.ordinal<=25000000&&key(q.cid)&&q.generation===1&&key(q.populationReference)&&positive(q.worldVersion)&&nat(q.worldMs)&&q.worldMs>=q.epochAt&&nat(q.city)&&q.city<63&&roleSector(q.roleKey)!==null&&key(q.siteId)&&key(q.employerId)&&key(q.employerUid)&&key(q.postReceipt)&&key(q.rangeApprovalId)&&nat(q.shiftStart)&&nat(q.shiftEnd)&&q.shiftEnd>q.shiftStart&&q.shiftEnd-q.shiftStart<=28800000&&q.worldMs<q.shiftEnd&&key(q.requestId)}
async function paper(q){const rows=roleSector(q.roleKey)===0?civic:education,seed=await sha([q.epochId,q.epochAt,q.cid,q.generation,q.postReceipt,paperVersion]);return rows.map((r,i)=>{const order=parseInt(seed.slice(2*i,2*i+2),16)%3;return {id:i,title:r[0],choices:[0,1,2].map(j=>r[1+(j-order+3)%3]),answer:order}})}
export async function readPublicServiceExam(q,authority){
 if(authority!==publicServiceApplicantAuthority||!valid(q))return null;
 return {paperVersion,questions:(await paper(q)).map(({answer,...x})=>x),qualificationGranted:false};
}
async function inspect(env,q){
 if(!valid(q)||!env?.XILE_DB?.prepare)return null;
 const db=env.XILE_DB,world=await get(db,"SELECT version,json_extract(body,'$.now') worldMs FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2"),member=await readFormalPopMember(db,q,formalPopDurableAuthority),admit=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
 if(world?.version!==q.worldVersion||world?.worldMs!==q.worldMs||member?.sourceKind!=='generated-npc'||member.current?.lifeState!=='active'||member.current?.occupation!==null||member.registeredCid!==q.cid||member.registeredGeneration!==q.generation||member.populationReference!==q.populationReference||!admit?.formalRangeAdmitted||admit.rangeApprovalId!==q.rangeApprovalId||admit.registeredCid!==q.cid)return null;
 const sector=roleSector(q.roleKey),firmKey=String(q.city*12+sector),e=await get(db,"SELECT body,revision FROM society_entities WHERE kind='firms' AND entity_id=?",firmKey),f=parse(e?.body);
 if(!f||f.city!==q.city||f.sector!==sector||f.open!==true||f.sealed||f.publicOffice||!nat(e.revision)||e.revision>q.worldVersion||!Array.isArray(f.formalPopPosts)||q.employerId!=='formal-unit:'+await sha([q.epochId,q.epochAt,firmKey]))return null;
 const post=f.formalPopPosts.filter(x=>x.requestId===q.postReceipt&&x.employerUid===q.employerUid&&x.ordinal===q.ordinal&&x.rangeApprovalId===q.rangeApprovalId&&x.roleKey===q.roleKey&&x.siteId===q.siteId&&x.shiftStart===q.shiftStart&&x.shiftEnd===q.shiftEnd);
 const receipt=await get(db,'SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?',q.employerUid,q.postReceipt),cmd=parse(receipt?.command);
 if(post.length!==1||!cmd||cmd.type!=='works'||cmd.op!==(sector===0?'municipal-post-generated':'education-post-generated')||cmd.ordinal!==q.ordinal||cmd.city!==q.city||cmd.roleKey!==q.roleKey||cmd.rangeApprovalId!==q.rangeApprovalId||cmd.shiftStart!==q.shiftStart||cmd.shiftEnd!==q.shiftEnd||cmd.request!==q.postReceipt||receipt.delta!==0||receipt.world_ms!==post[0].issuedAt||!positive(receipt.version)||receipt.version>e.revision)return null;
 const bound=await readFormalC38Bridge(env),clock=await readClock(env);
 if(!bound||clock.paused!==false||!nat(clock.worldMs)||clock.worldMs<q.worldMs||bound.manifest.epochId!==q.epochId||bound.manifest.epochAt!==q.epochAt)return null;
 const history=await bound.bridge.lookup({formalOrdinal:q.ordinal},identityBridgeAuthority);
 if(!history?.admitted||history.formalCid!==q.cid||history.generation!==q.generation||history.aliasOnly!==true||history.authorizesEmployment!==false)return null;
 const freshClock=await readClock(env),age=ageFromC38Birth(history.sourceBirthMs,freshClock.worldMs);
 if(freshClock.paused!==false||!nat(freshClock.worldMs)||freshClock.worldMs<clock.worldMs||freshClock.worldMs>=q.shiftEnd||!nat(age)||age<18||age>130)return null;
 return {sector,firmKey,firmRevision:e.revision,memberRevision:member.overlayRevision,manifestId:bound.manifestId,age,birthMs:history.sourceBirthMs,clockWorldMs:freshClock.worldMs};
}
const sql="SELECT * FROM world63_public_service_qualification_receipts WHERE epoch_id=? AND epoch_at=? AND request_id=?";
const safe=r=>({ok:true,receiptId:r.request_id,score:r.score,requested:r.requested===1,passed:r.passed===1,professionalCredentialRequired:r.sector===5,professionalCredentialVerified:r.sector===5?null:false,writes:0,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false});
export async function issuePublicServiceQualification(env,q,input,authority){
 if(authority!==publicServiceApplicantAuthority||!valid(q)||!input||Object.keys(input).sort().join(',')!=='answers,choice,choiceReceipt'||!key(input.choiceReceipt)||!['apply','decline'].includes(input.choice)||!Array.isArray(input.answers)||(input.choice==='apply'?input.answers.length!==4:input.answers.length!==0)||!input.answers.every(x=>nat(x)&&x<3))return fail('invalid-actor-choice-or-exam');
 try{
  const db=env.XILE_DB,fingerprint=await sha([q,input,paperVersion]),prior=await get(db,sql,q.epochId,q.epochAt,q.requestId);
  if(prior)return prior.payload_hash===fingerprint?{...safe(prior),replayed:true}:fail('qualification-request-conflict');
  const p=await inspect(env,q);if(!p)return fail('actual-post-identity-or-qualification-source-unverified');
  const questions=await paper(q),score=questions.reduce((s,x,i)=>s+(x.answer===input.answers[i]?1:0),0),requested=input.choice==='apply'?1:0,passed=requested&&score>=3?1:0;
  const values=[q.epochId,q.epochAt,q.requestId,q.ordinal,q.cid,q.generation,p.memberRevision,q.worldVersion,q.worldMs,p.manifestId,q.rangeApprovalId,q.employerUid,p.firmKey,p.firmRevision,q.employerId,q.postReceipt,q.city,p.sector,q.roleKey,q.siteId,q.shiftStart,q.shiftEnd,input.choiceReceipt,requested,paperVersion,score,passed,fingerprint];
  try{await db.prepare('INSERT INTO world63_public_service_qualification_receipts VALUES('+values.map(()=>'?').join(',')+')').bind(...values).run()}catch{}
  const row=await get(db,sql,q.epochId,q.epochAt,q.requestId);return row?.payload_hash===fingerprint?{...safe(row),writes:1}:fail('qualification-cas-conflict');
 }catch{return fail('qualification-source-unavailable')}
}
// Existing #688 owner contract. Revalidate current member, world, post,
// manifest, role and exact shift; no historical education becomes credential.
// Current education professional credential owner is absent; even a perfect
// foundation assessment never grants teaching/research certification.
export async function readVerifiedPublicServiceEligibility(env,q,authority){
 if(authority!==publicServiceQualificationAuthority||!key(q?.receiptId))return null;
 try{const db=env.XILE_DB,r=await get(db,sql,q.epochId,q.epochAt,q.receiptId);
 if(!r||r.sector!==0||r.passed!==1||r.requested!==1||r.paper_version!==paperVersion||r.cid!==q.cid||r.generation!==q.generation||r.ordinal!==q.ordinal||r.employer_id!==q.employerId||r.role_key!==q.roleKey||r.site_id!==q.siteId||r.city!==q.city||r.shift_start!==q.shiftStart||r.shift_end!==q.shiftEnd)return null;
 const input={...q,requestId:r.request_id,rangeApprovalId:r.range_approval_id,employerUid:r.employer_uid,postReceipt:r.post_receipt},p=await inspect(env,input);
 if(!p||p.manifestId!==r.manifest_id||p.manifestId!==q.c38ManifestId||p.age!==q.age||p.birthMs!==q.sourceBirthMs||!nat(q.authoritativeWorldMs)||p.clockWorldMs<q.authoritativeWorldMs||p.memberRevision!==r.member_revision||p.firmRevision<r.firm_revision||r.world_version>q.worldVersion||r.world_ms>q.worldMs)return null;
 return {...q,source:'formal-employment-eligibility',committed:true,qualificationVerified:true,available:true,accepted:true};
 }catch{return null}
}

// Current national formal motion owner persists only street coordinates. These
// may substantiate a last outdoor scene receipt, NEVER an interior worksite
// check-in, commute completion or payroll. Do not reinterpret x/y as room
// coordinates or use a visual presence marker to fulfill #688's callback.
export async function readPublicServiceMotionBoundary(env,q,authority){
 const unavailable={reason:'formal-street-motion-unverified',lastStreetReceipt:null,interiorAttendanceProof:null,authorizesAttendance:false,authorizesPay:false};
 if(authority!==publicServiceQualificationAuthority||!key(q?.epochId)||!positive(q.epochAt)||!positive(q.ordinal)||!positive(q.worldVersion)||!key(q.cid)||q.generation!==1)return unavailable;
 try{const db=env.XILE_DB,m=await readFormalPopMember(db,q,formalPopDurableAuthority);
 if(!m?.materialized||m.sourceKind!=='generated-npc'||m.registeredCid!==q.cid||m.registeredGeneration!==q.generation)return unavailable;
 const x=await get(db,`SELECT h.seq,h.world_version,h.world_ms,h.real_ms,h.last_request,r.kind
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r USING(epoch_id,epoch_at,subject_kind,subject_key)
 JOIN society_world w ON w.singleton=1 AND w.version=?
 WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=? AND h.cid=? AND h.generation=? AND h.world_version<=w.version
 AND r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.topology_hash=h.topology_hash AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms`,q.worldVersion,q.epochId,q.epochAt,String(q.ordinal),q.cid,q.generation);
 if(!x||!nat(x.seq)||!positive(x.world_version)||!nat(x.world_ms)||!nat(x.real_ms)||!key(x.last_request))return unavailable;
 return {reason:'street-receipt-only-interior-motion-owner-required',lastStreetReceipt:{receiptId:x.last_request,worldVersion:x.world_version,worldMs:x.world_ms,sceneRevision:x.seq,kind:x.kind},interiorAttendanceProof:null,authorizesAttendance:false,authorizesPay:false};
 }catch{return unavailable}
}
