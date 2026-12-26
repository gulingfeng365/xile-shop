// Candidate formal POP durable server-only adapter. No public POST, proof
// issuance, migration runner or production activation. D1 proof rows must be
// created by explicitly authorized real civil/employment/life owner services.
import {resolveGeneratedPopulation,populationIndexInfo} from './world63-pop-generated-index.mjs';
export const formalPopDurableAuthority=Symbol('verified owner formal-pop durable service');
const districts=new Set(populationIndexInfo().districts.map(d=>d.district));
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const cidValid=x=>key(x)&&!x.startsWith('world63-pop-index-')&&!/^(?:npc-pilot|local-pilot|pop-pilot|synthetic):/.test(x);
const natKey=x=>typeof x==='string'&&/^(0|[1-9][0-9]*)$/.test(x)&&nat(Number(x))&&String(Number(x))===x;
const fail=code=>({ok:false,code,writes:0});
const committedButUnverified=code=>({ok:false,code,writes:null,receiptCommitUnknown:true});
const charmap=new TextEncoder();
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',charmap.encode(typeof x==='string'?x:canonical(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const get=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const run=(db,sql,...a)=>db.prepare(sql).bind(...a).run();
const scope=q=>resolveGeneratedPopulation(q?.ordinal,{epochId:q?.epochId,epochAt:q?.epochAt});
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
// A transport error after commit is not proof of a failed transaction.
// Confirm the durable exact receipt before declaring a conflict or retry.
async function commitOrRecover(db,sql,args,confirm){
 try{const r=await run(db,sql,...args);if(r?.success===false)throw Error('store-rejected');return {ok:true,recovered:false};}
 catch{try{return await confirm()?{ok:true,recovered:true}:{ok:false,uncertain:false}}catch{return {ok:false,uncertain:true}}}
}

const domains={residence:'formal-residence',household:'formal-household',appointment:'formal-employment',leave:'formal-employment',attendance:'formal-attendance','life-state':'formal-lifecycle'};
export async function generatedFormalCidProposal(q){
 const b=scope(q);return b?'npc-cid-'+await hash(['world63-pop-formal-generated-cid-v1',b.populationReference]):null;
}
async function normalizeAdmission(q){
 const b=scope(q);
 if(!b||q.populationReference!==b.populationReference||!key(q.requestId)||!key(q.proofId)||!positive(q.worldVersion)||!cidValid(q.cid)||!positive(q.generation)||!key(q.sourceKey)||!nat(q.sourceRevision)||
 !['legacy-npc','player','generated-npc'].includes(q.sourceKind))return null;
 if(q.sourceKind==='legacy-npc'&&(!natKey(q.sourceKey)||q.sourceKey==='32'))return null;
 if(q.sourceKind==='generated-npc'&&(q.sourceKey!==b.populationReference||q.sourceRevision!==0||q.generation!==1||q.cid!==await generatedFormalCidProposal(q)))return null;
 return {epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:b.populationReference,sourceKind:q.sourceKind,sourceKey:q.sourceKey,sourceRevision:q.sourceRevision,cid:q.cid,generation:q.generation,requestId:q.requestId,proofId:q.proofId,worldVersion:q.worldVersion};
}
const eventKeys={
 residence:['district','homeId'],household:['householdId'],appointment:['employerId','sector','roleKey','assignmentId'],
 leave:['assignmentId'],attendance:['assignmentId','siteId','duty'],'life-state':['lifeState','age']
};
function normalizeEvent(q){
 const b=scope(q);
 if(!b||q.populationReference!==b.populationReference||!key(q.requestId)||!key(q.proofId)||!positive(q.worldVersion)||!positive(q.expectedRevision)||!cidValid(q.cid)||!positive(q.generation)||!nat(q.worldMs)||q.worldMs<q.epochAt||!Object.hasOwn(domains,q.type)||
 !q.data||typeof q.data!=='object'||Array.isArray(q.data)||Object.keys(q.data).some(k=>!eventKeys[q.type].includes(k)||q.data[k]===undefined))return null;
 const d=q.data;
 switch(q.type){
 case 'residence':if(!districts.has(d.district)||!key(d.homeId))return null;break;
 case 'household':if(!key(d.householdId))return null;break;
 case 'appointment':if(!key(d.employerId)||!nat(d.sector)||d.sector>=12||!key(d.roleKey)||!key(d.assignmentId))return null;break;
 case 'leave':if(!key(d.assignmentId))return null;break;
 case 'attendance':if(!key(d.assignmentId)||!key(d.siteId)||!['on-duty','off-duty'].includes(d.duty))return null;break;
 case 'life-state':if(!['active','injured','recovering','incapacitated'].includes(d.lifeState)||d.age!=null&&(!nat(d.age)||d.age>130))return null;break;
 }
 return {epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:b.populationReference,cid:q.cid,generation:q.generation,requestId:q.requestId,proofId:q.proofId,expectedRevision:q.expectedRevision,worldMs:q.worldMs,worldVersion:q.worldVersion,type:q.type,data:{...d}};
}
// Proof descriptors are intended for an independently authorized domain adapter
// to persist AFTER it has actually validated the real source receipt. This
// module never writes/approves a proof or fabricates its source.
export async function formalPopAdmissionProofDescriptor(q,authority){
 if(authority!==formalPopDurableAuthority)return null;const p=await normalizeAdmission(q);if(!p)return null;
 return {kind:'admit',epochId:p.epochId,epochAt:p.epochAt,ordinal:p.ordinal,cid:p.cid,generation:p.generation,proofId:p.proofId,
 expectedRevision:0,worldVersion:p.worldVersion,payloadHash:await hash(p),authorityDomain:p.sourceKind==='generated-npc'?'formal-generated-admission':'formal-civil-admission'};
}
export async function formalPopEventProofDescriptor(q,authority){
 if(authority!==formalPopDurableAuthority)return null;const p=normalizeEvent(q);if(!p)return null;
 return {kind:'event',epochId:p.epochId,epochAt:p.epochAt,ordinal:p.ordinal,cid:p.cid,generation:p.generation,proofId:p.proofId,expectedRevision:p.expectedRevision,
 worldVersion:p.worldVersion,payloadHash:await hash(p),authorityDomain:domains[p.type]};
}
function applyCurrent(current,p){
 const d=p.data,c={...current,reason:'formal-materialized-event-overlay'},revision=p.expectedRevision+1;
 switch(p.type){
 case 'residence':c.district=d.district;c.homeId=d.homeId;break;
 case 'household':c.household=d.householdId;break;
 case 'appointment':if(c.occupation)return null;c.occupation={employerId:d.employerId,sector:d.sector,roleKey:d.roleKey,assignmentId:d.assignmentId};c.attendance=null;break;
 case 'leave':if(c.occupation?.assignmentId!==d.assignmentId)return null;c.occupation=null;c.attendance=null;break;
 case 'attendance':if(c.occupation?.assignmentId!==d.assignmentId||c.lifeState==='incapacitated'&&d.duty==='on-duty')return null;
  c.attendance={assignmentId:d.assignmentId,siteId:d.siteId,duty:d.duty,worldMs:p.worldMs,proofReceipt:p.proofId,revision};break;
 case 'life-state':c.lifeState=d.lifeState;if(d.age!=null){if(c.age!=null&&d.age<c.age)return null;c.age=d.age}if(c.lifeState==='incapacitated')c.attendance=null;break;
 default:return null;
 }
 return c;
}
const currentMemberSQL=`SELECT m.* FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=?
 AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version>=m.world_version)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.cid=m.cid AND (m.source_kind<>'legacy-npc' OR l.source_key<>m.source_key))
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND m.source_kind='legacy-npc' AND l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation))
 AND (m.source_kind<>'player' OR EXISTS(SELECT 1 FROM users u WHERE u.id=m.source_key))
 AND ((m.source_kind='generated-npc' AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid))
 OR (m.source_kind='legacy-npc' AND EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation))
 OR (m.source_kind IN ('legacy-npc','player') AND EXISTS(SELECT 1 FROM society_entities s WHERE s.kind=CASE WHEN m.source_kind='player' THEN 'people' ELSE 'npcs' END AND s.entity_id=m.source_key
 AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased')
 AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1))`;
async function readInternal(db,q){
 const base=scope(q);if(!base)return null;
 const m=await get(db,currentMemberSQL,q.epochId,q.epochAt,q.ordinal);
 if(!m||m.population_ref!==base.populationReference||!cidValid(m.cid)||!positive(m.generation)||!positive(m.revision)||!nat(m.last_world_ms))return null;
 const current=parse(m.current_json);if(!current||await hash(current)!==m.state_hash)return null;
 if(m.revision>1){
  const event=await get(db,'SELECT revision,next_state_hash,world_ms FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND request_id=?',q.epochId,q.epochAt,q.ordinal,m.last_request);
  if(!event||event.revision!==m.revision||event.next_state_hash!==m.state_hash||event.world_ms!==m.last_world_ms)return null;
 }else if(m.last_request!==null)return null;
 return {m,projection:{...base,epochId:q.epochId,epochAt:q.epochAt,registeredCid:m.cid,registeredGeneration:m.generation,materialized:true,
  current,overlayRevision:m.revision,sourceKind:m.source_kind,addedPopulation:0}};
}
export async function readFormalPopMember(db,q,authority){
 if(authority!==formalPopDurableAuthority)return null;try{return (await readInternal(db,q))?.projection??null}catch{return null}
}
export async function materializeFormalPopMember(db,q,authority){
 if(authority!==formalPopDurableAuthority)return fail('server-authority-required');
 try{
  const p=await normalizeAdmission(q);if(!p)return fail('invalid-admission');
  const h=await hash(p),prior=await get(db,'SELECT registration_hash,ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND registration_request=?',p.epochId,p.epochAt,p.requestId);
  if(prior){const existing=await readInternal(db,p);return prior.registration_hash===h&&prior.ordinal===p.ordinal&&existing?{ok:true,replayed:true,writes:0,member:existing.projection}:fail('admission-replay-conflict')}
  const base=scope(p),current={...base.current,lifeState:null,reason:'formal-materialized-event-overlay'},stateHash=await hash(current);
  const receipt=await commitOrRecover(db,`INSERT INTO society_pop_members(epoch_id,epoch_at,ordinal,population_ref,source_kind,source_key,source_revision,cid,generation,registration_request,admission_proof,registration_hash,world_version,revision,current_json,state_hash,last_world_ms,last_request)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,NULL)`,[p.epochId,p.epochAt,p.ordinal,p.populationReference,p.sourceKind,p.sourceKey,p.sourceRevision,p.cid,p.generation,p.requestId,p.proofId,h,p.worldVersion,canonical(current),stateHash,p.epochAt],async()=>{
    const q=await get(db,'SELECT registration_hash,ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND registration_request=?',p.epochId,p.epochAt,p.requestId);return q?.registration_hash===h&&q.ordinal===p.ordinal});
  if(!receipt.ok)return receipt.uncertain?committedButUnverified('admission-receipt-unavailable'):fail('admission-cas-or-proof-conflict');
  let existing;try{existing=await readInternal(db,p)}catch{}return existing?{ok:true,replayed:receipt.recovered,writes:receipt.recovered?null:1,receiptRecovered:receipt.recovered,member:existing.projection}:committedButUnverified('post-admission-state-unverified');
 }catch{return fail('admission-cas-or-proof-conflict')}
}
// Single transaction for the first life event of a previously saved physical
// greeting. The existing durable admission/event guards still gate every row.
// Only an exact immutable greeting, existing signed alias, old range policy
// and current formal actor/epoch/version may create this member and event.
export async function commitSavedGreetingLife(db,q,authority){
 if(authority!==formalPopDurableAuthority||!q||!key(q.requestId)||!key(q.encounterProof)||!key(q.actorUid)||!key(q.actorCid)||!positive(q.actorGeneration)||!key(q.manifestId)||!key(q.rangeApprovalId)||!key(q.rangeHash)||!nat(q.sourceBirthMs)||!nat(q.observedAge)||q.observedAge>130||!nat(q.encounterWorldMs)||!positive(q.worldVersion))return fail('encounter-life-authority');
 try{
  const b=scope(q);if(!b||q.populationReference!==b.populationReference||q.generation!==1||q.cid!==await generatedFormalCidProposal(q))return fail('encounter-life-identity');
  const eventRequest='life:'+q.encounterProof;const prev=await readInternal(db,q);
  if(prev){const evt=await get(db,"SELECT 1 ok FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND request_id=? AND ordinal=? AND cid=? AND generation=1 AND event_type='life-state'",q.epochId,q.epochAt,eventRequest,q.ordinal,q.cid);
   if(evt?.ok===1)return {ok:true,replayed:true,lifeEventCommitted:true,revision:prev.m.revision};
   if(prev.m.cid===q.cid&&prev.m.generation===1&&prev.projection.current.lifeState!=null)return {ok:true,priorLifeStatePreserved:true,lifeEventCommitted:false,revision:prev.m.revision};
   return {...fail('encounter-member-already-exists'),member:prev.projection};
  }
  const unique=await hash(['formal-saved-greeting-admit-v1',q.epochId,q.epochAt,q.ordinal,q.requestId,q.worldVersion]);
  const admission=await normalizeAdmission({...q,sourceKind:'generated-npc',sourceKey:b.populationReference,sourceRevision:0,requestId:'greet-admit:'+unique,proofId:'greet-admit-proof:'+unique});
  if(!admission)return fail('encounter-admission-invalid');
  const ap=await formalPopAdmissionProofDescriptor(admission,authority);
  const epInput={...q,requestId:eventRequest,proofId:'life-proof:'+await hash(['saved-greeting-v1',q.encounterProof,q.worldVersion]),expectedRevision:1,worldMs:q.encounterWorldMs,type:'life-state',data:{lifeState:'active',age:q.observedAge}};
  const ep=normalizeEvent(epInput),evp=await formalPopEventProofDescriptor(epInput,authority);
  const current={...b.current,lifeState:null,reason:'formal-materialized-event-overlay'},priorHash=await hash(current),next=ep&&applyCurrent(current,ep);
  if(!ap||!ep||!evp||!next)return fail('encounter-event-invalid');
  const guard=`EXISTS(SELECT 1 FROM world63_formal_encounter_receipts e JOIN world63_c38_allocation_manifest m ON m.manifest_id=e.manifest_id AND m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at
   JOIN world63_c38_alias_index a ON a.manifest_id=m.manifest_id AND a.formal_ordinal=e.ordinal AND a.formal_cid=e.npc_cid AND a.generation=1
   JOIN society_pop_generated_policy p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.plan_hash=m.range_plan_hash
   JOIN society_pop_generated_ranges g ON g.epoch_id=p.epoch_id AND g.epoch_at=p.epoch_at AND g.origin_district=a.origin_district
   JOIN society_world w ON w.singleton=1
   JOIN users u ON u.id=e.actor_uid JOIN society_entities actor ON actor.kind='people' AND actor.entity_id=u.id
   WHERE e.epoch_id=? AND e.epoch_at=? AND e.request_id=? AND e.proof_id=? AND e.actor_uid=? AND e.actor_cid=? AND e.actor_generation=? AND e.ordinal=? AND e.npc_cid=? AND e.npc_generation=1 AND e.manifest_id=? AND e.source_birth_ms=? AND e.observed_age=? AND e.world_ms=?
   AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')>=e.world_ms AND w.version>=e.world_version
   AND p.approval_id=? AND p.plan_hash=? AND EXISTS(SELECT 1 FROM json_each(g.ranges_json) z WHERE e.ordinal BETWEEN json_extract(z.value,'$[0]') AND json_extract(z.value,'$[1]'))
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)
   AND json_extract(actor.body,'$.cid')=e.actor_cid AND json_extract(actor.body,'$.generation')=e.actor_generation AND COALESCE(json_extract(actor.body,'$.deceased'),0)=0 AND COALESCE(json_extract(actor.body,'$.suspended'),0)=0 AND COALESCE(json_extract(actor.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(actor.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(actor.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence') AND COALESCE(json_extract(actor.body,'$.tram'),0)=0 AND COALESCE(json_extract(actor.body,'$.railJourney'),0)=0)`;
  const args=[q.epochId,q.epochAt,q.requestId,q.encounterProof,q.actorUid,q.actorCid,q.actorGeneration,q.ordinal,q.cid,q.manifestId,q.sourceBirthMs,q.observedAge,q.encounterWorldMs,q.worldVersion,q.rangeApprovalId,q.rangeHash];
  const proof=p=>db.prepare("INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE "+guard+" ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING").bind(p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain,...args);
  const member=db.prepare("INSERT INTO society_pop_members(epoch_id,epoch_at,ordinal,population_ref,source_kind,source_key,source_revision,cid,generation,registration_request,admission_proof,registration_hash,world_version,revision,current_json,state_hash,last_world_ms,last_request) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,NULL)").bind(admission.epochId,admission.epochAt,admission.ordinal,admission.populationReference,admission.sourceKind,admission.sourceKey,admission.sourceRevision,admission.cid,admission.generation,admission.requestId,admission.proofId,ap.payloadHash,admission.worldVersion,canonical(current),priorHash,admission.epochAt);
  const event=db.prepare("INSERT INTO society_pop_events(epoch_id,epoch_at,ordinal,cid,generation,request_id,proof_id,event_type,world_version,world_ms,expected_revision,revision,payload_json,payload_hash,prior_state_hash,next_state_json,next_state_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(ep.epochId,ep.epochAt,ep.ordinal,ep.cid,ep.generation,ep.requestId,ep.proofId,ep.type,ep.worldVersion,ep.worldMs,ep.expectedRevision,2,canonical(ep),evp.payloadHash,priorHash,canonical(next),await hash(next));
  try{const r=await db.batch([proof(ap),member,proof(evp),event]);if(!r.every(x=>x.success!==false))throw Error('encounter batch rejected')}catch{}
  // Response loss and transaction conflict are distinguished by the exact
  // durable original life receipt (world-version-dependent proof may vary).
  const done=await get(db,"SELECT 1 ok FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND request_id=? AND ordinal=? AND cid=? AND generation=1 AND event_type='life-state' AND world_ms=?",q.epochId,q.epochAt,eventRequest,q.ordinal,q.cid,q.encounterWorldMs);
  const materialized=done?.ok===1?await readInternal(db,q):null;
  return materialized?{ok:true,lifeEventCommitted:true,revision:materialized.m.revision}:{...fail('encounter-atomic-life-conflict'),recoverable:true};
 }catch{return {...fail('encounter-atomic-life-unavailable'),recoverable:true}}
}

// Pure server-only preparation for a domain owner that must atomically
// commit its own verified proof and this canonical event. The existing
// database trigger still checks exact current identity/revision/state hash,
// world version, proof payload/domain and consumes the proof upon commit.
export async function prepareFormalPopEventCommit(q,member,authority){
 if(authority!==formalPopDurableAuthority)return null;
 try{
  const p=normalizeEvent(q);if(!p||member?.materialized!==true||member.epochId!==p.epochId||member.epochAt!==p.epochAt||member.ordinal!==p.ordinal||member.populationReference!==p.populationReference||member.registeredCid!==p.cid||member.registeredGeneration!==p.generation||member.overlayRevision!==p.expectedRevision||!member.current||typeof member.current!=='object')return null;
  const next=applyCurrent(member.current,p);if(!next)return null;
  const d=await formalPopEventProofDescriptor(p,authority);if(!d)return null;
  return {descriptor:d,eventArgs:[p.epochId,p.epochAt,p.ordinal,p.cid,p.generation,p.requestId,p.proofId,p.type,p.worldVersion,p.worldMs,p.expectedRevision,p.expectedRevision+1,canonical(p),d.payloadHash,await hash(member.current),canonical(next),await hash(next)]}
 }catch{return null}
}
export async function appendFormalPopEvent(db,q,authority){
 if(authority!==formalPopDurableAuthority)return fail('server-authority-required');
 try{
  const p=normalizeEvent(q);if(!p)return fail('invalid-event');
  const h=await hash(p),prior=await get(db,'SELECT payload_hash,ordinal,revision FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND request_id=?',p.epochId,p.epochAt,p.requestId);
  const existing=await readInternal(db,p);if(!existing||existing.m.cid!==p.cid||existing.m.generation!==p.generation)return fail('identity-unverified');
  if(prior)return prior.payload_hash===h&&prior.ordinal===p.ordinal?{ok:true,replayed:true,writes:0,revision:prior.revision,member:existing.projection}:fail('event-replay-conflict');
  if(existing.m.revision!==p.expectedRevision||existing.m.last_world_ms>p.worldMs)return fail('stale-member-revision');
  const next=applyCurrent(existing.projection.current,p);if(!next)return fail('invalid-state-transition');
  const receipt=await commitOrRecover(db,`INSERT INTO society_pop_events(epoch_id,epoch_at,ordinal,cid,generation,request_id,proof_id,event_type,world_version,world_ms,expected_revision,revision,payload_json,payload_hash,prior_state_hash,next_state_json,next_state_hash)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,[p.epochId,p.epochAt,p.ordinal,p.cid,p.generation,p.requestId,p.proofId,p.type,p.worldVersion,p.worldMs,p.expectedRevision,p.expectedRevision+1,canonical(p),h,existing.m.state_hash,canonical(next),await hash(next)],async()=>{
    const q=await get(db,'SELECT payload_hash,ordinal,revision FROM society_pop_events WHERE epoch_id=? AND epoch_at=? AND request_id=?',p.epochId,p.epochAt,p.requestId);return q?.payload_hash===h&&q.ordinal===p.ordinal&&q.revision===p.expectedRevision+1});
  if(!receipt.ok)return receipt.uncertain?committedButUnverified('event-receipt-unavailable'):fail('event-cas-or-proof-conflict');
  let out;try{out=await readInternal(db,p)}catch{}return out?{ok:true,replayed:receipt.recovered,writes:receipt.recovered?null:1,receiptRecovered:receipt.recovered,revision:p.expectedRevision+1,member:out.projection}:committedButUnverified('post-event-state-unverified');
 }catch{return fail('event-cas-or-proof-conflict')}
}
export async function readFormalPopDurableCounts(db,{epochId,epochAt}={},authority){
 if(authority!==formalPopDurableAuthority||!resolveGeneratedPopulation(1,{epochId,epochAt}))return null;
 try{
  const r=await get(db,`SELECT m.baseline_population population,
   m.materialized_count materialized,m.generated_count generated,m.event_count events
   FROM society_pop_registry_meta m WHERE m.epoch_id=? AND m.epoch_at=? AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)`,epochId,epochAt);
  if(!r||r.population!==25000000||!nat(r.materialized)||r.materialized>r.population||!nat(r.generated)||r.generated>r.materialized||!nat(r.events))return null;
  return {population:r.population,materialized:r.materialized,unmaterialized:r.population-r.materialized,generatedMaterialized:r.generated,existingMaterialized:r.materialized-r.generated,events:r.events,addedPopulation:0};
 }catch{return null}
}

