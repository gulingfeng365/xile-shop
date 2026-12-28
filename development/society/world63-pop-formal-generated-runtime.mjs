// Deterministic module factory from independently tested formal POP sources.
// Uses precisely the existing packed XileFormalPop657 frozen baseline resolver.
export function createFormalGeneratedRangeRuntime(baselineImports){
if(typeof baselineImports?.resolveGeneratedPopulation!=='function'||typeof baselineImports?.populationIndexInfo!=='function')throw Error('formal baseline unavailable');
const durable=(()=>{const {resolveGeneratedPopulation,populationIndexInfo}=baselineImports;
// Candidate formal POP durable server-only adapter. No public POST, proof
// issuance, migration runner or production activation. D1 proof rows must be
// created by explicitly authorized real civil/employment/life owner services.
const formalPopDurableAuthority=Symbol('verified owner formal-pop durable service');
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
async function generatedFormalCidProposal(q){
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
async function formalPopAdmissionProofDescriptor(q,authority){
 if(authority!==formalPopDurableAuthority)return null;const p=await normalizeAdmission(q);if(!p)return null;
 return {kind:'admit',epochId:p.epochId,epochAt:p.epochAt,ordinal:p.ordinal,cid:p.cid,generation:p.generation,proofId:p.proofId,
 expectedRevision:0,worldVersion:p.worldVersion,payloadHash:await hash(p),authorityDomain:p.sourceKind==='generated-npc'?'formal-generated-admission':'formal-civil-admission'};
}
async function formalPopEventProofDescriptor(q,authority){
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
async function readFormalPopMember(db,q,authority){
 if(authority!==formalPopDurableAuthority)return null;try{return (await readInternal(db,q))?.projection??null}catch{return null}
}
async function materializeFormalPopMember(db,q,authority){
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
async function commitSavedGreetingLife(db,q,authority){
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

async function prepareFormalPopEventCommit(q,member,authority){
 if(authority!==formalPopDurableAuthority)return null;
 try{
  const p=normalizeEvent(q);if(!p||member?.materialized!==true||member.epochId!==p.epochId||member.epochAt!==p.epochAt||member.ordinal!==p.ordinal||member.populationReference!==p.populationReference||member.registeredCid!==p.cid||member.registeredGeneration!==p.generation||member.overlayRevision!==p.expectedRevision||!member.current||typeof member.current!=='object')return null;
  const next=applyCurrent(member.current,p);if(!next)return null;
  const d=await formalPopEventProofDescriptor(p,authority);if(!d)return null;
  return {descriptor:d,eventArgs:[p.epochId,p.epochAt,p.ordinal,p.cid,p.generation,p.requestId,p.proofId,p.type,p.worldVersion,p.worldMs,p.expectedRevision,p.expectedRevision+1,canonical(p),d.payloadHash,await hash(member.current),canonical(next),await hash(next)]}
 }catch{return null}
}
async function appendFormalPopEvent(db,q,authority){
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
async function readFormalPopDurableCounts(db,{epochId,epochAt}={},authority){
 if(authority!==formalPopDurableAuthority||!resolveGeneratedPopulation(1,{epochId,epochAt}))return null;
 try{
  const r=await get(db,`SELECT m.baseline_population population,
   m.materialized_count materialized,m.generated_count generated,m.event_count events
   FROM society_pop_registry_meta m WHERE m.epoch_id=? AND m.epoch_at=? AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)`,epochId,epochAt);
  if(!r||r.population!==25000000||!nat(r.materialized)||r.materialized>r.population||!nat(r.generated)||r.generated>r.materialized||!nat(r.events))return null;
  return {population:r.population,materialized:r.materialized,unmaterialized:r.population-r.materialized,generatedMaterialized:r.generated,existingMaterialized:r.materialized-r.generated,events:r.events,addedPopulation:0};
 }catch{return null}
}


return {formalPopDurableAuthority,commitSavedGreetingLife,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,readFormalPopMember,materializeFormalPopMember,prepareFormalPopEventCommit,appendFormalPopEvent,readFormalPopDurableCounts};})();
const admission=(()=>{const {resolveGeneratedPopulation,populationIndexInfo}=baselineImports;const {generatedFormalCidProposal,readFormalPopMember,formalPopDurableAuthority}=durable;
// Candidate first formal NPC admission batch. Server-only; no public routes,
// no source edits, no account/asset/attendance fabrication. Existing durable state
// is sparse; persisted immutable ordinal ranges register initial generated IDs.
const generatedAdmissionAuthority=Symbol('approved formal generated admission owner');
const index=populationIndexInfo(),TARGET=600000;
const valid=(q)=>!!resolveGeneratedPopulation(1,q);
const int=n=>Number.isSafeInteger(n);
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=128;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof x==='string'?x:canonical(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const first=(db,sql,...p)=>db.prepare(sql).bind(...p).first();
const all=async(db,sql,...p)=>(await db.prepare(sql).bind(...p).all()).results;
const run=(db,sql,...p)=>db.prepare(sql).bind(...p).run();
const fail=code=>({ok:false,code});
const epochSQL=`SELECT request_id, world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const currentLegacySQL=`m.source_kind='legacy-npc' AND (EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation) OR (EXISTS(SELECT 1 FROM society_entities s WHERE s.kind='npcs' AND s.entity_id=m.source_key AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased') AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1)) AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND (l.cid=m.cid AND l.source_key<>m.source_key OR l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation)))`;
async function readAdmissionOccupied(db,q,authority){
 if(authority!==generatedAdmissionAuthority||!valid(q))return null;
 const r=await first(db,epochSQL);if(r?.request_id!==q.epochId||r.world_ms!==q.epochAt)return null;
 const rows=await all(db,`SELECT m.ordinal,m.cid,m.generation,m.source_kind sourceKind,CASE WHEN ${currentLegacySQL} THEN 1 ELSE 0 END verifiedLegacy FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? ORDER BY m.ordinal LIMIT 20001`,q.epochId,q.epochAt);
 if(!rows||rows.length>20000||rows.some(m=>m.sourceKind==='generated-npc'))return null;
 return rows;
}
// Input is server-verified snapshot only. Unlinked old source NPCs never count
// as extra population and never acquire guessed ordinals. All occupied slots
// are skipped; only verified current linked legacy NPCs reduce the target.
function planGeneratedAdmission(q,occupied){
 if(!valid(q)||!Array.isArray(occupied)||occupied.length>20000)throw Error('invalid-scope');
 let old=0,previous=0;
 const sorted=[...occupied].sort((a,b)=>a.ordinal-b.ordinal);
 for(const m of sorted){
  if(!int(m.ordinal)||m.ordinal<=previous||m.ordinal>index.population||!key(m.cid)||!int(m.generation)||m.generation<1||!['legacy-npc','player'].includes(m.sourceKind)||![0,1].includes(m.verifiedLegacy)||m.verifiedLegacy&&m.sourceKind!=='legacy-npc')throw Error('invalid-occupied-snapshot');
  old+=m.verifiedLegacy;previous=m.ordinal;
 }
 const generated=TARGET-old;
 if(generated<0)throw Error('target-exceeded');
 const occupiedBlocks=new Set(),districts=[];
 // Occupied ordinals never acquire guessed family links. Skip their entire
 // existing 15-member model block to avoid selecting partial old households.
 for(const x of sorted){const d=resolveGeneratedPopulation(x.ordinal,q);const info=index.districts.find(r=>r.district===d.baselineDistrict);occupiedBlocks.add(info.district+':'+Math.floor((x.ordinal-info.ordinalFirst)/15))}
 let cumulative=0,prior=0,total=0;
 const familySizes=[3,2,4,1,5];
 for(const d of index.districts){
  cumulative+=d.population;const cumulativeQuota=Math.floor(cumulative*generated/index.population);
  const quota=cumulativeQuota-prior;prior=cumulativeQuota;
  const full=Math.floor(quota/15),remainder=quota%15,blockCount=Math.floor(d.population/15),used=new Set(),ranges=[];
  let state=2166136261;for(const ch of d.district)state=Math.imul(state^ch.charCodeAt(0),16777619)>>>0;
  if(!state)state=1;
  function take(){
   for(let tries=0;tries<blockCount*2+64;tries++){
    state^=state<<13;state^=state>>>17;state^=state<<5;
    const block=Math.floor((state>>>0)*blockCount/4294967296);
    if(!used.has(block)&&!occupiedBlocks.has(d.district+':'+block)){used.add(block);return block}
   }
   for(let block=0;block<blockCount;block++)if(!used.has(block)&&!occupiedBlocks.has(d.district+':'+block)){used.add(block);return block}
   throw Error('district-family-capacity-insufficient');
  }
  for(let k=0;k<full;k++){const first=d.ordinalFirst+15*take();ranges.push([first,first+14]);total+=15}
  if(remainder){
   const first=d.ordinalFirst+15*take();
   let best=null;
   for(let mask=1;mask<32;mask++){
    let sum=0,segments=0,last=false;
    for(let k=0;k<5;k++){const on=!!(mask&(1<<k));if(on){sum+=familySizes[k];if(!last)segments++}last=on}
    if(sum===remainder&&(!best||segments<best.segments))best={mask,segments};
   }
   if(!best)throw Error('exact-family-quota-unavailable');
   let off=0;for(let k=0;k<5;k++){if(best.mask&(1<<k)){ranges.push([first+off,first+off+familySizes[k]-1]);total+=familySizes[k]}off+=familySizes[k]}
  }
  ranges.sort((a,b)=>a[0]-b[0]);const merged=[];
  for(const r of ranges){const last=merged.at(-1);if(last&&last[1]+1===r[0])last[1]=r[1];else merged.push(r)}
  districts.push({originDistrict:d.district,ordinalFirst:d.ordinalFirst,ordinalLast:d.ordinalLast,ranges:merged});
 }
 if(total!==generated||cumulative!==25000000)throw Error('population-conservation');
 return {epochId:q.epochId,epochAt:q.epochAt,target:TARGET,baselinePopulation:index.population,verifiedLinkedOld:old,generated,districts,occupied:sorted};
}
function flattenGeneratedAdmissionRanges(plan){return plan.districts.flatMap(d=>d.ranges.map(([first,last])=>({originDistrict:d.originDistrict,first,last})))}
async function describeGeneratedAdmissionApproval(db,q,authority){
 if(authority!==generatedAdmissionAuthority||!key(q?.approvalId)||!key(q?.operatorUid)||!int(q?.worldVersion)||q.worldVersion<1)return null;
 try{
  const occupied=await readAdmissionOccupied(db,q,authority);if(!occupied)return null;
  const world=await first(db,'SELECT version FROM society_world WHERE singleton=1 AND json_extract(body,\'$.format\')=2');
  if(!int(world?.version)||world.version<q.worldVersion)return null;
  const plan=planGeneratedAdmission(q,occupied);
  const known=await all(db,`SELECT cid FROM (SELECT json_extract(body,'$.cid') cid FROM society_entities WHERE kind IN ('people','npcs') AND json_type(body,'$.cid')='text' UNION SELECT cid FROM society_pop_legacy_identity WHERE epoch_id=? AND epoch_at=? UNION SELECT cid FROM society_pop_members WHERE epoch_id=? AND epoch_at=?) ORDER BY cid LIMIT 20001`,q.epochId,q.epochAt,q.epochId,q.epochAt);
  if(!known||known.length>20000)return null;
  plan.knownCids=known.map(r=>r.cid);
  const sourceRows=await all(db,`SELECT kind,source_key,cid,generation FROM (
   SELECT kind,entity_id source_key,json_extract(body,'$.cid') cid,json_extract(body,'$.generation') generation FROM society_entities WHERE kind IN ('people','npcs')
   UNION ALL SELECT 'legacy-registry',source_key,cid,generation FROM society_pop_legacy_identity WHERE epoch_id=? AND epoch_at=?
  ) ORDER BY kind,source_key LIMIT 20001`,q.epochId,q.epochAt);
  if(!sourceRows||sourceRows.length>20000)return null;
  plan.sourceIdentitySnapshot=sourceRows.map(r=>[r.kind,r.source_key,r.cid??null,r.generation??null]);
  const planJson=canonical(plan);
  if(new TextEncoder().encode(planJson).byteLength>1800000)return null;
  return {epochId:q.epochId,epochAt:q.epochAt,approvalId:q.approvalId,operatorUid:q.operatorUid,worldVersion:q.worldVersion,planJson,planHash:await digest(planJson),generated:plan.generated,verifiedLinkedOld:plan.verifiedLinkedOld,rangeCount:flattenGeneratedAdmissionRanges(plan).length};
 }catch{return null}
}
// Only an independently authorized owner service may create the proof row,
// AFTER an exact snapshot/legacy CID collision sweep and explicit approval.
// This function consumes the proof, it does not mint it or mutate source rows.
async function activateGeneratedAdmission(db,q,authority){
 if(authority!==generatedAdmissionAuthority)return fail('owner-authority-required');
 try{
  const prior=await first(db,`SELECT p.approval_id,p.plan_hash FROM society_pop_generated_policy p WHERE p.epoch_id=? AND p.epoch_at=? AND EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=p.epoch_id AND x.world_ms=p.epoch_at) AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND json_extract(w.body,'$.format')=2)`,q.epochId,q.epochAt);
  if(prior)return prior.approval_id===q.approvalId&&prior.plan_hash===q.planHash?{ok:true,replayed:true,writes:0}:fail('immutable-policy-conflict');
  const d=await describeGeneratedAdmissionApproval(db,q,authority);
  if(!d||d.planHash!==q.planHash)return fail('approval-snapshot-mismatch');
  const receipt=await run(db,`INSERT INTO society_pop_generated_policy(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,generated_count,linked_old_count)
   VALUES(?,?,?,?,?,?,?,?,?)`,d.epochId,d.epochAt,d.approvalId,d.operatorUid,d.worldVersion,d.planJson,d.planHash,d.generated,d.verifiedLinkedOld);
  if(receipt?.success===false)throw Error('D1 rejected');
  return {ok:true,replayed:false,generated:d.generated,verifiedLinkedOld:d.verifiedLinkedOld,rangeCount:d.rangeCount};
 }catch{
  try{const prior=await first(db,`SELECT p.approval_id,p.plan_hash FROM society_pop_generated_policy p WHERE p.epoch_id=? AND p.epoch_at=? AND EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=p.epoch_id AND x.world_ms=p.epoch_at) AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND json_extract(w.body,'$.format')=2)`,q.epochId,q.epochAt);
   return prior?.approval_id===q.approvalId&&prior.plan_hash===q.planHash?{ok:true,replayed:true,writes:null,receiptRecovered:true}:fail('approval-conflict');
  }catch{return {ok:false,code:'approval-receipt-unavailable',writes:null}}
 }
}
async function readGeneratedAdmission(db,q,authority){
 if(authority!==generatedAdmissionAuthority)return null;
 try{
  const base=resolveGeneratedPopulation(q?.ordinal,q);if(!base)return null;
  const shard=await first(db,`SELECT r.origin_district,r.ranges_json,p.approval_id,p.plan_hash,p.world_version
  FROM society_pop_generated_ranges r JOIN society_pop_generated_policy p USING(epoch_id,epoch_at) WHERE r.epoch_id=? AND r.epoch_at=? AND r.origin_district=?`,q.epochId,q.epochAt,base.baselineDistrict);
  if(!shard)return null;
  const intervals=JSON.parse(shard.ranges_json);let lo=0,hi=intervals.length-1,pair=null;
  while(lo<=hi){const mid=(lo+hi)>>1,r=intervals[mid];if(q.ordinal<r[0])hi=mid-1;else if(q.ordinal>r[1])lo=mid+1;else{pair=r;break}}
  if(!pair)return null;const range={...shard,first:pair[0],last:pair[1]};
  const cid=await generatedFormalCidProposal(q);
  const row=await first(db,`SELECT 1 ok, EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=? AND z.epoch_at=? AND z.ordinal=?) stored WHERE EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=? AND x.world_ms=?)
   AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=? AND json_extract(w.body,'$.format')=2)
   AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE kind IN ('npcs','people') AND json_type(body,'$.cid')='text' AND json_extract(body,'$.cid')=?)
   AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity s WHERE s.epoch_id=? AND s.epoch_at=? AND s.cid=?)
   AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND (m.ordinal=? OR m.cid=?) AND (m.ordinal<>? OR m.cid<>? OR m.source_kind<>'generated-npc' OR m.generation<>1 OR m.source_key<>?))`,
   q.epochId,q.epochAt,q.ordinal,q.epochId,q.epochAt,range.world_version,cid,q.epochId,q.epochAt,cid,q.epochId,q.epochAt,q.ordinal,cid,q.ordinal,cid,base.populationReference);
  if(row?.ok!==1)return null;
  const stored=row.stored===1;
  const member=stored?await readFormalPopMember(db,q,formalPopDurableAuthority):null;
  if(stored&&!member)return null;
  return {...base,epochId:q.epochId,epochAt:q.epochAt,registeredCid:cid,registeredGeneration:1,formalRangeAdmitted:true,rangeId:range.plan_hash+':'+range.first,rangeApprovalId:range.approval_id,rangeRevision:1,originDistrict:range.origin_district,materialized:!!member,overlayRevision:member?.overlayRevision??null,sourceKind:member?.sourceKind??'generated-npc',current:member?.current??{...base.current,reason:'formal-range-identity-no-state-overlay'},addedPopulation:0};
 }catch{return null}
}
async function readGeneratedAdmissionCounts(db,q,authority){
 if(authority!==generatedAdmissionAuthority||!valid(q))return null;
 try{
  const p=await first(db,`SELECT p.generated_count,p.linked_old_count,p.approval_id, (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.source_kind='generated-npc') materialized,
  (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=p.epoch_id AND l.epoch_at=p.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=l.epoch_id AND m.epoch_at=l.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=l.source_key AND m.cid=l.cid AND m.generation=l.generation)) unlinked,
  (SELECT count(*) FROM society_entities s WHERE s.kind='npcs' AND s.entity_id<>'32' AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=s.entity_id)) raw_unlinked
  , (SELECT count(*) FROM society_entities s WHERE s.kind='npcs') legacy_sources
  , (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=p.epoch_id AND l.epoch_at=p.epoch_at) legacy_mappings
  , (SELECT count(*) FROM society_pop_legacy_current l WHERE l.epoch_id=p.epoch_id AND l.epoch_at=p.epoch_at) legacy_verified
  , (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND ${currentLegacySQL}) legacy_links
  FROM society_pop_generated_policy p WHERE p.epoch_id=? AND p.epoch_at=? AND EXISTS(SELECT 1 FROM (${epochSQL}) x WHERE x.request_id=p.epoch_id AND x.world_ms=p.epoch_at) AND EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version>=p.world_version AND json_extract(w.body,'$.format')=2)`,q.epochId,q.epochAt);
  if(!p||p.generated_count+p.linked_old_count!==TARGET||p.materialized>p.generated_count)return null;
  return {population:25000000,firstBatchTarget:TARGET,generatedRangeAdmitted:p.generated_count,verifiedLinkedOldAtApproval:p.linked_old_count,unlinkedLegacyIdentityRecords:p.unlinked,rawUnlinkedNpcSourceRows:p.raw_unlinked,legacySourceRows:p.legacy_sources,legacyMappedRecords:p.legacy_mappings,legacyCurrentVerified:p.legacy_verified,legacyPermanentOrdinalLinks:p.legacy_links,generatedStateMaterialized:p.materialized,outsideFirstBatchBaseline:25000000-TARGET,actualDuty:null,addedPopulation:0,rangeApprovalId:p.approval_id};
 }catch{return null}
}

return {generatedAdmissionAuthority,readAdmissionOccupied,planGeneratedAdmission,flattenGeneratedAdmissionRanges,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,readGeneratedAdmissionCounts};})();
const lazy=(()=>{const {readGeneratedAdmission,readGeneratedAdmissionCounts,generatedAdmissionAuthority}=admission;const {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority,readFormalPopDurableCounts}=durable;
// Candidate: formal 600k range identity read bridge and sparse admission owner.
// No HTTP POST or production migration here. GET never writes. Civil/work
// event owners must invoke the server-only symbol only for a real business event.
const generatedMaterializationAuthority=Symbol('formal verified generated NPC business owner');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const failure=(code,proofMayHaveCommitted=false)=>({ok:false,code,writes:0,proofMayHaveCommitted});
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const run=(db,sql,...args)=>db.prepare(sql).bind(...args).run();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const headSQL=`SELECT 1 ok FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)`;
const proofSQL=`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2)
 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)
 AND EXISTS(SELECT 1 FROM society_pop_generated_policy p JOIN society_pop_generated_ranges r USING(epoch_id,epoch_at),json_each(r.ranges_json) x
 WHERE p.epoch_id=? AND p.epoch_at=? AND p.approval_id=? AND p.plan_hash=? AND r.origin_district=? AND ? BETWEEN json_extract(x.value,'$[0]') AND json_extract(x.value,'$[1]'))
 ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING`;
async function readProof(db,p){return get(db,'SELECT kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain FROM society_pop_authority_proofs WHERE epoch_id=? AND epoch_at=? AND proof_id=?',p.epochId,p.epochAt,p.proofId)}
const sameProof=(r,p)=>r?.kind===p.kind&&r.ordinal===p.ordinal&&r.cid===p.cid&&r.generation===p.generation&&r.expected_revision===p.expectedRevision&&r.world_version===p.worldVersion&&r.payload_hash===p.payloadHash&&r.authority_domain===p.authorityDomain;
// Business owner requests first materialization for an already-approved identity.
// No client-proposed CID/source/occupation/household is accepted. Same stable
// identity, approval and exact world head determine one durable request. A
// separate domain proof is still required for every state-changing event.
async function ensureAdmittedGeneratedMember(db,q,authority){
 if(authority!==generatedMaterializationAuthority)return failure('server-authority-required');
 if(!q||!nat(q.ordinal)||!nat(q.epochAt)||!key(q.epochId)||!nat(q.worldVersion)||q.worldVersion===0||!key(q.rangeApprovalId)||Object.keys(q).some(k=>!['ordinal','epochId','epochAt','worldVersion','rangeApprovalId'].includes(k)))return failure('invalid-request');
 let proofAttempted=false,memberAttempted=false;
 try{
  const head=()=>get(db,headSQL,q.worldVersion,q.epochId,q.epochAt);
  if((await head())?.ok!==1)return failure('stale-formal-head');
  const source=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
  if(!source?.formalRangeAdmitted||source.rangeApprovalId!==q.rangeApprovalId||source.registeredGeneration!==1)return failure('range-not-approved');
  if(source.materialized)return {ok:true,replayed:true,writes:0,member:source};
  const rangeHash=source.rangeId.split(':')[0];
  if(!/^[a-f0-9]{64}$/.test(rangeHash))return failure('invalid-range-receipt');
  const unique=await hash(['world63-generated-lazy-v1',q.epochId,q.epochAt,q.ordinal,q.worldVersion,q.rangeApprovalId,rangeHash]);
  const admission={epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:source.populationReference,sourceKind:'generated-npc',sourceKey:source.populationReference,sourceRevision:0,cid:source.registeredCid,generation:1,worldVersion:q.worldVersion,requestId:'lazy-'+unique,proofId:'lazy-proof-'+unique};
  const p=await formalPopAdmissionProofDescriptor(admission,formalPopDurableAuthority);
  if(!p)return failure('invalid-admission-proof');
  proofAttempted=true;
  try{await run(db,proofSQL,p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain,q.worldVersion,q.epochId,q.epochAt,q.epochId,q.epochAt,q.rangeApprovalId,rangeHash,source.originDistrict,q.ordinal)}
  catch{/* D1 response may have been lost; exact proof read decides */ }
  const receipt=await readProof(db,p);
  if(!sameProof(receipt,p)||(await head())?.ok!==1)return failure('proof-unavailable-or-stale-head',true);
  memberAttempted=true;
  const result=await materializeFormalPopMember(db,admission,formalPopDurableAuthority);
  if(!result.ok)return {...result,proofMayHaveCommitted:true};
  const fresh=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
  if(!fresh?.materialized||fresh.rangeApprovalId!==q.rangeApprovalId||fresh.registeredCid!==p.cid)return {ok:false,code:'materialized-state-unverified',writes:null,receiptCommitUnknown:true};
  return {...result,member:fresh};
 }catch{return memberAttempted?{ok:false,code:'materialization-receipt-unavailable',writes:null,receiptCommitUnknown:true,proofMayHaveCommitted:true}:failure('source-unavailable',proofAttempted)}
}
// Apply only after ordinary signed population-index read succeeded. No legacy
// or player CID returned; the generated range replaces only generated base
// resident identity. Persisted domain state is separate from initial model.
async function attachAdmittedPopulationIndex(db,result,authority){
 if(authority!==generatedAdmissionAuthority||!result?.readOnly||!nat(result.worldVersion)||!nat(result.epochAt)||!key(result.epochId))return null;
 const scope={epochId:result.epochId,epochAt:result.epochAt};
 try{
  const counts=await readGeneratedAdmissionCounts(db,scope,authority);
  if(!counts)return result; // prior version/no approved policy; unchanged shape
  const durable=await readFormalPopDurableCounts(db,scope,formalPopDurableAuthority);
  if(!durable||durable.generatedMaterialized!==counts.generatedStateMaterialized)return null;
  const resident=result.resident?await readGeneratedAdmission(db,{...scope,ordinal:result.resident.ordinal},authority):null;
  if((await get(db,headSQL,result.worldVersion,scope.epochId,scope.epochAt))?.ok!==1)return null;
  return {...result,formalGeneratedAdmission:{...counts,formalStateEvents:durable.events,formalStateMaterializedAll:durable.materialized},identityBasis:'frozen-index-and-approved-generated-range',
   ...(result.resident?{resident:resident??{...result.resident,formalRangeAdmitted:false,formalAdmissionStatus:'not-admitted-or-unverified'}}:{})};
 }catch{return null}
}

return {generatedMaterializationAuthority,ensureAdmittedGeneratedMember,attachAdmittedPopulationIndex};})();
const owner=(()=>{const {generatedAdmissionAuthority:A,activateGeneratedAdmission,readGeneratedAdmissionCounts}=admission;const {readFormalPopDurableCounts,formalPopDurableAuthority}=durable;
// Formal 600k initial range activation owner route. No public writes or proof
// creation. Scope is server configuration pinned to an independently swept
// exact approval plan in the existing formal D1. Only signed owner may click.
const generatedAdmissionOwnerPath='/api/world/world63/pop-generated-admit';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(error,status)=>Response.json({error},{status,headers});
const nat=x=>Number.isSafeInteger(x)&&x>=0,key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function scopeOf(env){
 if(env?.WORLD63_POP_GENERATED_ROLLOUT!=='owner-approved-generated-admission-v1')return null;
 try{const s=JSON.parse(env.WORLD63_POP_GENERATED_SCOPE);
 if(!s||Object.keys(s).some(k=>!['epochId','epochAt','approvalId','planHash','worldVersion','target'].includes(k))||!['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(s.epochId)||!nat(s.epochAt)||!key(s.approvalId)||!hex(s.planHash)||!nat(s.worldVersion)||s.worldVersion===0||s.target!==600000)return null;
 return s}catch{return null}
}
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const row=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
async function state(db,s,uid){
 const p=await row(db,`SELECT w.version currentVersion,EXISTS(SELECT 1 FROM society_pop_generated_approvals a WHERE a.epoch_id=? AND a.epoch_at=? AND a.approval_id=? AND a.operator_uid=? AND a.world_version=? AND a.plan_hash=? AND length(a.collision_sweep_sha)=64 AND json_extract(a.plan_json,'$.target')=600000) proofReady
 FROM society_world w WHERE w.singleton=1 AND w.version>=? AND json_extract(w.body,'$.format')=2 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)`,s.epochId,s.epochAt,s.approvalId,uid,s.worldVersion,s.planHash,s.worldVersion,s.epochId,s.epochAt);
 if(!p)return null;
 const counts=await readGeneratedAdmissionCounts(db,s,A);
 if(counts&&counts.rangeApprovalId!==s.approvalId)return null;
 const durable=await readFormalPopDurableCounts(db,s,formalPopDurableAuthority);
 if(!durable)return null;
 return {proofReady:p.proofReady===1,currentWorldVersion:p.currentVersion,approvedWorldVersion:s.worldVersion,
  active:!!counts,counts:counts?{...counts,formalStateEvents:durable.events,formalStateMaterializedAll:durable.materialized}:null,target:600000};
}
function page(s,st){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
 const safe=JSON.stringify({approvalId:s.approvalId,planHash:s.planHash,approvedWorldVersion:s.worldVersion}).replaceAll('<','\\u003c');
 const enabled=st.proofReady&&st.active;
 const body=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>全国人口正式范围准入</title><style>body{font:18px system-ui;max-width:54rem;margin:auto;padding:1rem}button{min-height:3rem;max-width:100%;font:inherit}p{overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>
 <h1>正式全国人口首批范围准入</h1><p>固定目标：600,000 个正式身份。不会重复叠加2,500万基础人口，也不批量生成个人宽行、岗位、工资或资产。</p><p>已批准来源版本：<strong>${st.approvedWorldVersion}</strong>；当前正式世界版本：<strong>${st.currentWorldVersion}</strong></p>
 <p>独立全量CID碰撞扫证明：<strong>${st.proofReady?'已绑定':'待准备'}</strong>。正式准入：<strong>${st.active?'已激活':'未激活'}</strong></p>
 <button id="activate" ${enabled?'':'disabled'}>核验既有批准范围60万正式身份</button><p id="status" role="status">${st.active?'已激活，可按此按钮仅核验既有批准；本页打开不写入。':'该在线入口不创建或激活新范围。'}</p>
 <script nonce="${nonce}">const config=${safe};const b=document.getElementById('activate'),status=document.getElementById('status');b.onclick=async()=>{b.disabled=true;status.textContent='正在核验既有准入…';try{const r=await fetch(location.pathname,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(config)});const j=await r.json();if(!r.ok||!j.ok){status.textContent='未确认准入：'+(j.error||j.code||r.status);b.disabled=false;return}const c=j.state.counts;status.textContent='正式准入已确认 '+(c.generatedRangeAdmitted+c.verifiedLinkedOldAtApproval).toLocaleString('zh-CN')+'；生成身份 '+c.generatedRangeAdmitted.toLocaleString('zh-CN')+'，批准时已关联旧人 '+c.verifiedLinkedOldAtApproval+'，实际物化 '+c.generatedStateMaterialized+'。';}catch{status.textContent='响应未确认。刷新本页读取真实状态再决定是否重试。';}};</script></html>`;
 return new Response(body,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':`default-src 'none';script-src 'nonce-${nonce}';style-src 'unsafe-inline';connect-src 'self';base-uri 'none';frame-ancestors 'none';form-action 'none'`}})
}
async function world63GeneratedAdmissionOwner(request,env,authorizeWorld63){
 const url=new URL(request.url),s=scopeOf(env);if(url.pathname!==generatedAdmissionOwnerPath||!s)return reply('正式人口范围未开放。',404);
 if(!['GET','POST'].includes(request.method))return reply('仅允许读取和经批准激活。',405);
 try{
  if(!key(env.XILE_OWNER_UID)||typeof authorizeWorld63!=='function'||!env.XILE_DB?.prepare)return reply('正式人口准入暂不可用。',503);
  const uid=await authorizeWorld63(request,env);if(typeof uid!=='string')return uid;
  if(uid!==env.XILE_OWNER_UID)return reply('仅站长可操作正式范围准入。',403);
  const st=await state(env.XILE_DB,s,uid);if(!st)return reply('正式来源或范围状态已变化。',409);
  if(request.method==='GET')return request.headers.get('accept')?.includes('text/html')?page(s,st):Response.json({state:st},{headers});
  if(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json')return reply('请在本站激活已批准范围。',403);
  const bytes=await request.text();if(bytes.length>1024)return reply('无效批准请求。',400);
  let q;try{q=JSON.parse(bytes)}catch{return reply('无效批准请求。',400)}
  if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).length!==3||q.approvalId!==s.approvalId||q.planHash!==s.planHash||q.approvedWorldVersion!==s.worldVersion)return reply('仅允许激活精确批准范围。',400);
  if(!st.proofReady||!st.active)return reply('该页面只核验既有正式批准，不创建新范围。',409);
  const result=await activateGeneratedAdmission(env.XILE_DB,{...s,operatorUid:uid},A);
  if(!result.ok||!result.replayed)return Response.json({error:result.code??'unexpected-new-activation',code:result.code??'unexpected-new-activation'},{status:409,headers});
  const after=await state(env.XILE_DB,s,uid);
  if(!after?.active||after.counts.generatedRangeAdmitted+after.counts.verifiedLinkedOldAtApproval!==600000)return reply('准入提交状态尚未核实，请刷新读取。',503);
  return Response.json({ok:true,replayed:!!result.replayed,state:after},{headers});
 }catch{return reply('正式人口准入暂不可用。',503)}
}

return {generatedAdmissionOwnerPath,world63GeneratedAdmissionOwner};})();
const appendRead=(()=>{const generatedTrancheAuthority=Symbol('verified formal append tranche owner');const P=25000000,OLD=600000,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0,first=(db,s,...a)=>db.prepare(s).bind(...a).first();
const epochSql="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 ORDER BY version DESC LIMIT 1";
async function oldHead(db,epochId,epochAt){
 const x=await first(db,`SELECT w.version,e.request_id epoch_id,e.world_ms epoch_at,p.plan_hash,p.generated_count,p.linked_old_count,p.world_version
 FROM society_world w CROSS JOIN (${epochSql}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`);
 return x&&x.epoch_id===epochId&&x.epoch_at===epochAt&&x.generated_count===OLD&&x.linked_old_count===0&&x.version>=x.world_version&&H(x.plan_hash)?x:null;
}
const bitExpr="((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?3-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?3-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?3-s.ordinal_first)%8)%4))&1=1";
async function readActiveGeneratedTrancheMembership(db,{epochId,epochAt,ordinal,originDistrict,generation=1,worldVersion}={},authority){
 if(authority!==generatedTrancheAuthority||!S(epochId)||!N(epochAt)||!N(ordinal)||ordinal<1||ordinal>P||generation!==1||originDistrict!==undefined&&!S(originDistrict)||worldVersion!==undefined&&!N(worldVersion))return null;
 try{
  const h=await oldHead(db,epochId,epochAt);if(!h||worldVersion!==undefined&&h.version!==worldVersion)return null;
  const r=await first(db,`WITH a AS (SELECT v.activation_id,v.approval_id,t.tranche_id,t.bitmap_root,t.old_range_plan_hash FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope t USING(tranche_id) WHERE v.epoch_id=?1 AND v.epoch_at=?2 AND v.world_version<=?4 AND t.old_range_plan_hash=?5 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations x WHERE x.approval_id=v.approval_id)),
   s AS (SELECT q.origin_district,q.ordinal_first,q.ordinal_last,q.bitmap_blob FROM society_pop_append_tranche_shards q WHERE q.tranche_id=(SELECT tranche_id FROM a) AND q.ordinal_first<=?3 ORDER BY q.ordinal_first DESC LIMIT 1)
   SELECT a.activation_id,a.approval_id,a.tranche_id,a.bitmap_root,s.origin_district FROM a CROSS JOIN s WHERE ?3 BETWEEN s.ordinal_first AND s.ordinal_last AND (${bitExpr})`,epochId,epochAt,ordinal,h.version,h.plan_hash);
  const after=await oldHead(db,epochId,epochAt);if(!r||!after||after.version!==h.version||after.plan_hash!==h.plan_hash||originDistrict!==undefined&&originDistrict!==r.origin_district||await first(db,'SELECT revocation_id FROM society_pop_append_tranche_revocations WHERE approval_id=?',r.approval_id))return null;
  return {trancheId:r.tranche_id,approvalId:r.approval_id,activationId:r.activation_id,scopeHash:r.tranche_id,bitmapRoot:r.bitmap_root,originDistrict:r.origin_district,epochId,epochAt,ordinal,generation:1,worldVersion:h.version,formalRangeAdmitted:true,source:'append-only-tranche-v1',addedPopulation:0,writes:0};
 }catch{return null}
}
async function readGeneratedTrancheCounts(db,{epochId,epochAt}={},authority){
 if(authority!==generatedTrancheAuthority)return null;try{const h=await oldHead(db,epochId,epochAt);if(!h)return null;const a=await first(db,'SELECT t.tranche_id,t.selected_count,t.total_admitted,t.bitmap_root,EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) revoked FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope t USING(tranche_id) WHERE v.epoch_id=? AND v.epoch_at=? AND t.old_range_plan_hash=? AND v.world_version<=?',epochId,epochAt,h.plan_hash,h.version);return {epochId,epochAt,existingAdmitted:OLD,newAdmitted:a?.selected_count??0,totalAdmitted:a?.total_admitted??OLD,scopeHash:a?.tranche_id??null,bitmapRoot:a?.bitmap_root??null,newMaterializationOpen:!!a&&!a.revoked,revoked:!!a?.revoked,addedPopulation:0,writes:0}}catch{return null}
}
return {generatedTrancheAuthority,readActiveGeneratedTrancheMembership,readGeneratedTrancheCounts};})();
const unified=(()=>{const {populationIndexInfo,resolveGeneratedPopulation}=baselineImports;const {readGeneratedAdmission,generatedAdmissionAuthority}=admission;const {generatedFormalCidProposal,readFormalPopMember,formalPopDurableAuthority}=durable;const {readActiveGeneratedTrancheMembership,readGeneratedTrancheCounts,generatedTrancheAuthority}=appendRead;
// Independent read-only compatibility adapter for R551 first-range and #742
// separately signed initial append tranche. No write, activation, alias, motion,
// employment, scene or public route capability. National owner may integrate.
const unifiedGeneratedAdmissionAuthority=Symbol('unified generated population read only');
const P=25000000,TARGET=600000,N=n=>Number.isSafeInteger(n)&&n>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=160,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const first=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const epochSql="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const districts=populationIndexInfo().districts,byDistrict=new Map(districts.map(d=>[d.district,d]));
async function head(db,epochId,epochAt){
 if(!S(epochId)||!N(epochAt))return null;
 const h=await first(db,`SELECT w.version,e.request_id epoch_id,e.world_ms epoch_at,p.generated_count,p.linked_old_count,p.plan_hash,p.approval_id,p.world_version FROM society_world w CROSS JOIN (${epochSql}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`);
 return h&&h.epoch_id===epochId&&h.epoch_at===epochAt&&N(h.version)&&h.version>=h.world_version&&N(h.generated_count)&&N(h.linked_old_count)&&h.generated_count+h.linked_old_count===TARGET&&H(h.plan_hash)&&S(h.approval_id)?h:null
}
const sameHead=(a,b)=>!!a&&!!b&&a.epoch_id===b.epoch_id&&a.epoch_at===b.epoch_at&&a.version===b.version&&a.plan_hash===b.plan_hash&&a.generated_count===b.generated_count&&a.linked_old_count===b.linked_old_count;
const tables=['scope','shards','approvals','activations','revocations'],requiredSchema=new Map([
 ...tables.map(x=>['society_pop_append_tranche_'+x,'table']),['society_pop_append_identity_snapshot_v1','view'],['society_pop_append_tranche_ordinal','index'],
 ...['scope_insert','shard_insert','approval_insert','activation_insert','revocation_insert'].map(x=>['society_pop_append_'+x,'trigger']),
 ...tables.flatMap(x=>['update','delete'].map(a=>['society_pop_append_'+x+'_immutable_'+a,'trigger']))
]);
async function appendSchema(db){
 const names=[...requiredSchema.keys()],rows=await all(db,"SELECT name,type FROM sqlite_master WHERE name IN ("+names.map(()=>'?').join(',')+")",...names);
 if(rows.length===0)return 'absent';
 return rows.length===requiredSchema.size&&rows.every(r=>requiredSchema.get(r.name)===r.type)?'present':'incomplete';
}
async function originalMembership(db,h,base){
 const r=await first(db,'SELECT ranges_json FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=? AND origin_district=?',h.epoch_id,h.epoch_at,base.baselineDistrict);
 if(!r)throw Error('old range unavailable');const d=byDistrict.get(base.baselineDistrict),rows=JSON.parse(r.ranges_json);if(!Array.isArray(rows))throw Error('invalid old ranges');let last=d.ordinalFirst-1;
 for(const pair of rows){if(!Array.isArray(pair)||pair.length!==2||!N(pair[0])||!N(pair[1])||pair[0]<=last||pair[0]<d.ordinalFirst||pair[1]<pair[0]||pair[1]>d.ordinalLast)throw Error('invalid old interval');last=pair[1]}
 let l=0,u=rows.length-1;while(l<=u){let m=(l+u)>>1,r=rows[m];if(base.ordinal<r[0])u=m-1;else if(base.ordinal>r[1])l=m+1;else return true}return false
}
function appendStatusFromCounts(c){return c?.scopeHash?{scopeHash:c.scopeHash,revoked:c.revoked,open:c.newMaterializationOpen,newAdmitted:c.newAdmitted,totalAdmitted:c.totalAdmitted}:null}
const sameAppend=(a,b)=>a===null&&b===null||!!a&&!!b&&a.scopeHash===b.scopeHash&&a.revoked===b.revoked&&a.open===b.open&&a.newAdmitted===b.newAdmitted&&a.totalAdmitted===b.totalAdmitted;
// One final SQLite statement observes world version and append revocation in
// the same snapshot. No stale combination of separate final head/status reads.
async function finalAppendCheckpoint(db,h,status){
 const r=await first(db,`SELECT w.version,e.request_id epoch_id,e.world_ms epoch_at,p.generated_count,p.linked_old_count,p.plan_hash,p.approval_id,p.world_version,
 v.activation_id,t.tranche_id,t.selected_count,t.total_admitted,EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id) revoked
 FROM society_world w CROSS JOIN (${epochSql}) e JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 LEFT JOIN society_pop_append_tranche_activations v ON v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 LEFT JOIN society_pop_append_tranche_scope t ON t.tranche_id=v.tranche_id AND t.old_range_plan_hash=p.plan_hash AND v.world_version<=w.version
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND p.epoch_id=? AND p.epoch_at=?`,h.epoch_id,h.epoch_at);
 if(!sameHead(h,r)||r.activation_id&&!r.tranche_id)return false;
 const next=r.tranche_id?{scopeHash:r.tranche_id,revoked:r.revoked===1,open:r.revoked!==1,newAdmitted:r.selected_count,totalAdmitted:r.total_admitted}:null;
 return sameAppend(status,next)
}
// Historical range receipt only for a revoked, previously activated scope.
// Never resolve a draft/unapproved scope or authorize new materialization.
async function retainedRevokedMembership(db,h,base){
 const r=await first(db,`WITH a AS (SELECT v.activation_id,v.approval_id,t.tranche_id,t.bitmap_root FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope t USING(tranche_id)
 WHERE v.epoch_id=?1 AND v.epoch_at=?2 AND v.world_version<=?4 AND t.old_range_plan_hash=?5 AND EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations x WHERE x.approval_id=v.approval_id)),
 s AS (SELECT q.origin_district,q.ordinal_first,q.ordinal_last,q.bitmap_blob FROM society_pop_append_tranche_shards q WHERE q.tranche_id=(SELECT tranche_id FROM a) AND q.ordinal_first<=?3 ORDER BY q.ordinal_first DESC LIMIT 1)
 SELECT a.activation_id,a.approval_id,a.tranche_id,a.bitmap_root,s.origin_district FROM a CROSS JOIN s WHERE ?3 BETWEEN s.ordinal_first AND s.ordinal_last
 AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?3-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?3-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?3-s.ordinal_first)%8)%4))&1=1`,h.epoch_id,h.epoch_at,base.ordinal,h.version,h.plan_hash);
 return r&&r.origin_district===base.baselineDistrict?{trancheId:r.tranche_id,scopeHash:r.tranche_id,approvalId:r.approval_id,activationId:r.activation_id,bitmapRoot:r.bitmap_root,originDistrict:r.origin_district}:null
}
async function appendIdentity(db,h,base,membership,revoked){
 const q={epochId:h.epoch_id,epochAt:h.epoch_at,ordinal:base.ordinal},cid=await generatedFormalCidProposal(q);if(!S(cid))return null;
 // Same formal namespace collision barriers as the R551 first-range reader,
 // plus a conflicting C38 alias ordinal/CID/generation check (no PN reads).
 const row=await first(db,`SELECT 1 ok, EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=?1 AND z.epoch_at=?2 AND z.ordinal=?3) stored
 WHERE NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('npcs','people') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE ((m.epoch_id=?1 AND m.epoch_at=?2 AND m.ordinal=?3) OR m.cid=?4) AND (m.epoch_id<>?1 OR m.epoch_at<>?2 OR m.ordinal<>?3 OR m.cid<>?4 OR m.generation<>1 OR m.source_kind<>'generated-npc' OR m.source_revision<>0 OR m.source_key<>?5 OR m.population_ref<>?5))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=?4 OR a.formal_ordinal=?3) AND (a.formal_cid<>?4 OR a.formal_ordinal<>?3 OR a.generation<>1))`,q.epochId,q.epochAt,q.ordinal,cid,base.populationReference);
 if(row?.ok!==1)return null;const member=row.stored===1?await readFormalPopMember(db,q,formalPopDurableAuthority):null;
 if(row.stored===1&&(!member||member.registeredCid!==cid||member.registeredGeneration!==1||member.sourceKind!=='generated-npc'||member.populationReference!==base.populationReference))return null;
 const materialized=!!member;
 return {...base,epochId:q.epochId,epochAt:q.epochAt,worldVersion:h.version,registeredCid:cid,registeredGeneration:1,
  // Revocation preserves registered reservation and previously durable state.
  // Never hand a revoked unmaterialized identity to legacy lazy callers as admitted.
  formalRangeAdmitted:!revoked||materialized,registeredRangeAdmitted:true,materializationOpen:!revoked,admissionSource:'append-only-tranche-v1',admissionStatus:revoked?(materialized?'append-revoked-materialized':'append-revoked-unmaterialized'):'append-active',
  rangeId:membership.scopeHash+':'+membership.originDistrict,rangeApprovalId:membership.approvalId,rangePlanHash:membership.scopeHash,baseRangePlanHash:h.plan_hash,rangeRevision:1,
  trancheId:membership.trancheId,activationId:membership.activationId,bitmapRoot:membership.bitmapRoot,originDistrict:membership.originDistrict,materialized,overlayRevision:member?.overlayRevision??null,sourceKind:member?.sourceKind??'generated-npc',
  current:member?.current??{...base.current,reason:revoked?'formal-append-revoked-no-state-overlay':'formal-append-range-no-state-overlay'},addedPopulation:0,writes:0};
}
// Existing first-range durable members only: a world tick cannot invalidate a
// cryptographically verified overlay when every relevant immutable/fresh row
// still matches in one SQLite statement. No implicit write or new admission.
const stableCanonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(stableCanonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stableCanonical(x[k])).join(',')+'}'):JSON.stringify(x);
async function stableMaterializedFirstCheckpoint(db,h,base,old){
 if(!old.materialized||old.sourceKind!=='generated-npc'||old.registeredGeneration!==1||!N(old.overlayRevision)||old.overlayRevision<1||old.populationReference!==base.populationReference||old.rangeApprovalId!==h.approval_id||!S(old.registeredCid)||!old.current)return null;
 const prefix=h.plan_hash+':';if(typeof old.rangeId!=='string'||!old.rangeId.startsWith(prefix))return null;
 const firstOrdinal=Number(old.rangeId.slice(prefix.length));if(!N(firstOrdinal)||firstOrdinal<1||old.rangeId!==prefix+firstOrdinal)return null;
 const current=stableCanonical(old.current),stateHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(current))),b=>b.toString(16).padStart(2,'0')).join('');
 const row=await first(db,`SELECT w.version FROM society_world w CROSS JOIN (${epochSql}) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN society_pop_generated_ranges r ON r.epoch_id=p.epoch_id AND r.epoch_at=p.epoch_at AND r.origin_district=?3
 JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=?4
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2
 AND w.version>=?5 AND w.version>=p.world_version AND w.version>=m.world_version
 AND p.plan_hash=?6 AND p.approval_id=?7 AND p.generated_count=?8 AND p.linked_old_count=?9 AND p.world_version=?10
 AND EXISTS(SELECT 1 FROM json_each(r.ranges_json) j WHERE json_type(j.value,'$[0]')='integer' AND json_type(j.value,'$[1]')='integer' AND json_extract(j.value,'$[0]')=?11 AND ?4 BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]'))
 AND m.cid=?12 AND m.generation=1 AND m.source_kind='generated-npc' AND m.source_revision=0 AND m.source_key=?13 AND m.population_ref=?13 AND m.revision=?14 AND m.state_hash=?15 AND m.current_json=?16
 AND ((m.revision=1 AND m.last_request IS NULL) OR (m.revision>1 AND EXISTS(SELECT 1 FROM society_pop_events ev WHERE ev.epoch_id=m.epoch_id AND ev.epoch_at=m.epoch_at AND ev.ordinal=m.ordinal AND ev.request_id=m.last_request AND ev.revision=m.revision AND ev.next_state_hash=m.state_hash AND ev.world_ms=m.last_world_ms)))
 AND NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('npcs','people') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members x WHERE x.cid=m.cid AND (x.epoch_id<>m.epoch_id OR x.epoch_at<>m.epoch_at OR x.ordinal<>m.ordinal))
 AND EXISTS(SELECT 1 FROM world63_c38_alias_index a JOIN world63_c38_allocation_manifest b USING(manifest_id) WHERE a.formal_cid=m.cid AND a.formal_ordinal=m.ordinal AND a.generation=1 AND a.origin_district=r.origin_district AND b.epoch_id=m.epoch_id AND b.epoch_at=m.epoch_at AND b.range_plan_hash=p.plan_hash AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=b.manifest_id))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=m.cid OR a.formal_ordinal=m.ordinal) AND (a.formal_cid<>m.cid OR a.formal_ordinal<>m.ordinal OR a.generation<>1 OR a.origin_district<>r.origin_district))`,h.epoch_id,h.epoch_at,base.baselineDistrict,base.ordinal,h.version,h.plan_hash,h.approval_id,h.generated_count,h.linked_old_count,h.world_version,firstOrdinal,old.registeredCid,base.populationReference,old.overlayRevision,stateHash,current);
 return N(row?.version)&&row.version>=h.version?row.version:null
}
// Existing active append members only: preserve exact snapshot identity/alias,
// scope, signed activation and bit membership despite unrelated world ticks.
// No new materialization, no revoked scope fallback, and no write authority.
async function stableMaterializedAppendCheckpoint(db,h,base,counts,membership){
 const status=appendStatusFromCounts(counts),d=byDistrict.get(base.baselineDistrict);
 if(!status?.open||status.revoked||!H(status.scopeHash)||!H(counts.bitmapRoot)||!d||counts.existingAdmitted!==h.generated_count||!N(status.newAdmitted)||status.totalAdmitted!==h.generated_count+status.newAdmitted)return null;
 const q={epochId:h.epoch_id,epochAt:h.epoch_at,ordinal:base.ordinal},cid=await generatedFormalCidProposal(q);
 if(!S(cid))return null;
 const member=await readFormalPopMember(db,q,formalPopDurableAuthority);
 if(!member?.materialized||member.registeredCid!==cid||member.registeredGeneration!==1||member.sourceKind!=='generated-npc'||member.populationReference!==base.populationReference||!N(member.overlayRevision)||member.overlayRevision<1||!member.current)return null;
 const current=stableCanonical(member.current),stateHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(current))),b=>b.toString(16).padStart(2,'0')).join('');
 const r=await first(db,`SELECT w.version,v.activation_id,v.approval_id,t.tranche_id,t.bitmap_root,s.origin_district
 FROM society_world w CROSS JOIN (${epochSql}) e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms
 JOIN society_pop_append_tranche_activations v ON v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=v.tranche_id AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals ap ON ap.approval_id=v.approval_id AND ap.tranche_id=t.tranche_id
 JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id AND s.origin_district=?3
 JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=?4
 JOIN world63_c38_allocation_manifest c ON c.manifest_id=t.c38_manifest_id AND c.epoch_id=p.epoch_id AND c.epoch_at=p.epoch_at
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=?1 AND e.world_ms=?2
 AND w.version>=?5 AND w.version>=p.world_version AND w.version>=v.world_version AND w.version>=m.world_version
 AND p.plan_hash=?6 AND p.approval_id=?7 AND p.generated_count=?8 AND p.linked_old_count=?9 AND p.world_version=?10
 AND t.tranche_id=?11 AND t.bitmap_root=?12 AND t.selected_count=?13 AND t.total_admitted=?14 AND t.old_range_plan_hash=p.plan_hash
 AND c.range_plan_hash=p.plan_hash AND c.allocation_hash=t.old_allocation_hash AND c.district_ranges_hash=t.old_range_hash
 AND ap.expected_world_version=v.world_version
 AND (?15 IS NULL OR v.approval_id=?15) AND (?16 IS NULL OR v.activation_id=?16)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=c.manifest_id)
 AND s.ordinal_first=?17 AND s.ordinal_last=?18 AND ?4 BETWEEN s.ordinal_first AND s.ordinal_last AND typeof(s.bitmap_blob)='blob'
 AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((?4-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((?4-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((?4-s.ordinal_first)%8)%4))&1=1
 AND EXISTS(SELECT 1 FROM society_pop_generated_ranges f WHERE f.epoch_id=p.epoch_id AND f.epoch_at=p.epoch_at AND f.origin_district=s.origin_district AND NOT EXISTS(SELECT 1 FROM json_each(f.ranges_json) j WHERE ?4 BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')))
 AND m.cid=?19 AND m.generation=1 AND m.source_kind='generated-npc' AND m.source_revision=0 AND m.source_key=?20 AND m.population_ref=?20 AND m.revision=?21 AND m.state_hash=?22 AND m.current_json=?23
 AND ((m.revision=1 AND m.last_request IS NULL) OR (m.revision>1 AND EXISTS(SELECT 1 FROM society_pop_events ev WHERE ev.epoch_id=m.epoch_id AND ev.epoch_at=m.epoch_at AND ev.ordinal=m.ordinal AND ev.request_id=m.last_request AND ev.revision=m.revision AND ev.next_state_hash=m.state_hash AND ev.world_ms=m.last_world_ms)))
 AND NOT EXISTS(SELECT 1 FROM society_entities x WHERE x.kind IN ('npcs','people') AND json_type(x.body,'$.cid')='text' AND json_extract(x.body,'$.cid')=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=m.cid)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members x WHERE x.cid=m.cid AND (x.epoch_id<>m.epoch_id OR x.epoch_at<>m.epoch_at OR x.ordinal<>m.ordinal))
 AND EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE a.manifest_id=c.manifest_id AND a.formal_cid=m.cid AND a.formal_ordinal=m.ordinal AND a.generation=1 AND a.origin_district=s.origin_district)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=m.cid OR a.formal_ordinal=m.ordinal) AND (a.manifest_id<>c.manifest_id OR a.formal_cid<>m.cid OR a.formal_ordinal<>m.ordinal OR a.generation<>1 OR a.origin_district<>s.origin_district))`,h.epoch_id,h.epoch_at,base.baselineDistrict,base.ordinal,h.version,h.plan_hash,h.approval_id,h.generated_count,h.linked_old_count,h.world_version,status.scopeHash,counts.bitmapRoot,status.newAdmitted,status.totalAdmitted,membership?.approvalId??null,membership?.activationId??null,d.ordinalFirst,d.ordinalLast,cid,base.populationReference,member.overlayRevision,stateHash,current);
 if(!N(r?.version)||r.version<h.version||!S(r.activation_id)||!S(r.approval_id)||r.tranche_id!==status.scopeHash||r.bitmap_root!==counts.bitmapRoot||r.origin_district!==base.baselineDistrict)return null;
 return {...base,epochId:q.epochId,epochAt:q.epochAt,worldVersion:r.version,registeredCid:cid,registeredGeneration:1,
  formalRangeAdmitted:true,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'append-only-tranche-v1',admissionStatus:'append-active',
  rangeId:r.tranche_id+':'+r.origin_district,rangeApprovalId:r.approval_id,rangePlanHash:r.tranche_id,baseRangePlanHash:h.plan_hash,rangeRevision:1,
  trancheId:r.tranche_id,activationId:r.activation_id,bitmapRoot:r.bitmap_root,originDistrict:r.origin_district,materialized:true,overlayRevision:member.overlayRevision,sourceKind:member.sourceKind,
  current:member.current,addedPopulation:0,writes:0};
}
async function readUnifiedGeneratedAdmission(db,{epochId,epochAt,ordinal,originDistrict,generation=1,worldVersion}={},authority){
 if(authority!==unifiedGeneratedAdmissionAuthority||generation!==1||!N(ordinal)||ordinal<1||ordinal>P||originDistrict!==undefined&&!byDistrict.has(originDistrict)||worldVersion!==undefined&&!N(worldVersion))return null;
 try{
  const q={epochId,epochAt,ordinal},base=resolveGeneratedPopulation(ordinal,q);if(!base||originDistrict!==undefined&&originDistrict!==base.baselineDistrict)return null;
  const h=await head(db,epochId,epochAt);if(!h||worldVersion!==undefined&&worldVersion!==h.version)return null;
  const old=await readGeneratedAdmission(db,q,generatedAdmissionAuthority);
  if(old){if(old.originDistrict!==base.baselineDistrict||old.registeredGeneration!==1)return null;
   const observed=await head(db,epochId,epochAt);let readVersion=h.version;
   if(!sameHead(h,observed)){if(worldVersion!==undefined||!old.materialized)return null;readVersion=await stableMaterializedFirstCheckpoint(db,h,base,old);if(readVersion===null)return null;}
   return {...old,worldVersion:readVersion,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'first-batch-range-v1',admissionStatus:'first-range-active',rangePlanHash:h.plan_hash,baseRangePlanHash:h.plan_hash,addedPopulation:0,writes:0}}
  // A failed first-range identity check is not permission to fall through.
  if(await originalMembership(db,h,base))return null;
  if(await appendSchema(db)!=='present')return null;
  const counts=await readGeneratedTrancheCounts(db,{epochId,epochAt},generatedTrancheAuthority),status=appendStatusFromCounts(counts);if(!counts||!status)return null;
  let m,revoked=status.revoked;
  if(status.open&&!revoked)m=await readActiveGeneratedTrancheMembership(db,{...q,originDistrict:base.baselineDistrict,generation,worldVersion:h.version},generatedTrancheAuthority);
  else if(revoked&&!status.open)m=await retainedRevokedMembership(db,h,base);
  const stableAppend=()=>worldVersion===undefined&&status.open&&!revoked?stableMaterializedAppendCheckpoint(db,h,base,counts,m):null;
  if(!m||m.scopeHash!==status.scopeHash||m.originDistrict!==base.baselineDistrict)return !m?await stableAppend():null;
  const identity=await appendIdentity(db,h,base,m,revoked);if(!identity)return null;
  if(!await finalAppendCheckpoint(db,h,status))return identity.materialized?await stableAppend():null;
  return identity;
 }catch{return null}
}
// Aggregate only structural durable identity rows, not authoritative duty or
// a cryptographic re-verification of every overlay. Individual reads above
// perform actual shared durable-state verification. Raw conflicts are exposed.
const validGeneratedRow="m.source_kind='generated-npc' AND m.generation=1 AND m.source_revision=0 AND m.source_key=m.population_ref AND m.population_ref=('world63-pop-index-v1:'||m.epoch_id||':'||m.epoch_at||':'||printf('%08d',m.ordinal)) AND length(m.cid)=72 AND substr(m.cid,1,8)='npc-cid-' AND substr(m.cid,9) NOT GLOB '*[^0-9a-f]*'";
const legacyCurrent="m.source_kind='legacy-npc' AND (EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation) OR (EXISTS(SELECT 1 FROM society_entities s WHERE s.kind='npcs' AND s.entity_id=m.source_key AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased') AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1)) AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND (l.cid=m.cid AND l.source_key<>m.source_key OR l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation)))";
async function legacyCounts(db,h,d){
 const e=[h.epoch_id,h.epoch_at];
 if(d){const x=await first(db,`SELECT count(*) n FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal BETWEEN ? AND ? AND ${legacyCurrent}`,...e,d.ordinalFirst,d.ordinalLast);return {legacySourceRows:null,rawUnlinkedNpcSourceRows:null,legacyMappedRecords:null,legacyCurrentVerified:null,unlinkedLegacyIdentityRecords:null,legacyPermanentOrdinalLinks:x.n,geographyKnownOnlyForVerifiedOrdinalLinks:true}}
 const r=await first(db,`WITH e(epoch_id,epoch_at) AS(VALUES(?,?)) SELECT
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs') legacy_sources,
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs' AND s.entity_id<>'32' AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=s.entity_id)) raw_unlinked,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_mapped,
 (SELECT count(*) FROM society_pop_legacy_current l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_verified,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=l.epoch_id AND m.epoch_at=l.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=l.source_key AND m.cid=l.cid AND m.generation=l.generation)) unlinked,
 (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND ${legacyCurrent}) links FROM e`,...e);
 return {legacySourceRows:r.legacy_sources,rawUnlinkedNpcSourceRows:r.raw_unlinked,legacyMappedRecords:r.legacy_mapped,legacyCurrentVerified:r.legacy_verified,unlinkedLegacyIdentityRecords:r.unlinked,legacyPermanentOrdinalLinks:r.links,geographyKnownOnlyForVerifiedOrdinalLinks:true}
}
const memberBit="((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((m.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((m.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((m.ordinal-s.ordinal_first)%8)%4))&1=1";
async function readUnifiedGeneratedCounts(db,{epochId,epochAt,originDistrict,worldVersion,includeDistricts=false}={},authority){
 if(authority!==unifiedGeneratedAdmissionAuthority||originDistrict!==undefined&&!byDistrict.has(originDistrict)||worldVersion!==undefined&&!N(worldVersion)||typeof includeDistricts!=='boolean')return null;
 try{
  const h=await head(db,epochId,epochAt);if(!h||worldVersion!==undefined&&h.version!==worldVersion)return null;
  const d=originDistrict?byDistrict.get(originDistrict):null,ds=d?[d]:districts;
  const schema=await appendSchema(db);if(schema==='incomplete')return null;
  const counts=schema==='present'?await readGeneratedTrancheCounts(db,{epochId,epochAt},generatedTrancheAuthority):{existingAdmitted:h.generated_count,newAdmitted:0,totalAdmitted:h.generated_count,scopeHash:null,revoked:false,newMaterializationOpen:false};
  if(!counts||counts.existingAdmitted!==h.generated_count)return null;const status=appendStatusFromCounts(counts);
  // JSON aggregation over 39k original intervals, indexed ordinal lookups only.
  const shardCoverage=await first(db,'SELECT count(*) n FROM society_pop_generated_ranges WHERE epoch_id=? AND epoch_at=?'+(d?' AND origin_district=?':''),epochId,epochAt,...(d?[d.district]:[]));if(shardCoverage?.n!==ds.length)return null;
  const a=await all(db,`WITH i AS(SELECT r.origin_district,r.epoch_id,r.epoch_at,CAST(json_extract(j.value,'$[0]') AS INTEGER) a,CAST(json_extract(j.value,'$[1]') AS INTEGER) b FROM society_pop_generated_ranges r JOIN json_each(r.ranges_json) j WHERE r.epoch_id=? AND r.epoch_at=? ${d?'AND r.origin_district=?':''})
   SELECT i.origin_district,sum(i.b-i.a+1) admitted,sum((SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=i.epoch_id AND m.epoch_at=i.epoch_at AND m.ordinal BETWEEN i.a AND i.b AND ${validGeneratedRow})) materialized FROM i GROUP BY i.origin_district`,epochId,epochAt,...(d?[d.district]:[]));
  const old=new Map(a.map(r=>[r.origin_district,r]));if(old.size!==a.length||a.some(r=>!byDistrict.has(r.origin_district)||!N(r.admitted)||!N(r.materialized)))return null;
  let b=[];if(status){
   b=await all(db,`SELECT s.origin_district,s.selected_count admitted,(SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ${validGeneratedRow} AND (${memberBit})) materialized
    FROM society_pop_append_tranche_shards s WHERE s.tranche_id=? ${d?'AND s.origin_district=?':''}`,epochId,epochAt,status.scopeHash,...(d?[d.district]:[]));
   if(b.length!==ds.length)return null;
  }
  const append=new Map(b.map(r=>[r.origin_district,r]));if(append.size!==b.length||b.some(r=>!byDistrict.has(r.origin_district)||!N(r.admitted)||!N(r.materialized)))return null;
  const regions=ds.map(x=>{const o=old.get(x.district)??{admitted:0,materialized:0},n=append.get(x.district)??{admitted:0,materialized:0},total=o.admitted+n.admitted;
   if(total>x.population||o.materialized>o.admitted||n.materialized>n.admitted)throw Error('count inconsistency');
   return {originDistrict:x.district,baselinePopulation:x.population,firstRangeAdmitted:o.admitted,appendRangeAdmitted:n.admitted,registeredRangeTotal:total,outsideRegisteredRange:x.population-total,appendMaterializationOpenCount:status?.open?n.admitted:0,firstRangeMaterializedRows:o.materialized,appendMaterializedRows:n.materialized,classifiedGeneratedMaterializedRows:o.materialized+n.materialized}});
  const fields=['baselinePopulation','firstRangeAdmitted','appendRangeAdmitted','registeredRangeTotal','outsideRegisteredRange','appendMaterializationOpenCount','firstRangeMaterializedRows','appendMaterializedRows','classifiedGeneratedMaterializedRows'];const sum=Object.fromEntries(fields.map(k=>[k,regions.reduce((n,x)=>n+x[k],0)]));
  if(!d&&(sum.baselinePopulation!==P||sum.firstRangeAdmitted!==h.generated_count||sum.appendRangeAdmitted!==counts.newAdmitted||sum.registeredRangeTotal!==counts.totalAdmitted))return null;
  const raw=await first(db,`SELECT count(*) n FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='generated-npc' ${d?'AND ordinal BETWEEN ? AND ?':''}`,epochId,epochAt,...(d?[d.ordinalFirst,d.ordinalLast]:[]));
  if(!N(raw?.n)||raw.n<sum.classifiedGeneratedMaterializedRows)return null;const legacy=await legacyCounts(db,h,d);
  const finalSchema=await appendSchema(db);if(finalSchema!==schema)return null;
  if(schema==='present'){if(!await finalAppendCheckpoint(db,h,status))return null}
  else if(!sameHead(h,await head(db,epochId,epochAt)))return null;
  return {...sum,epochId,epochAt,worldVersion:h.version,originDistrict:d?.district??null,firstBatchTarget:TARGET,firstBatchLinkedLegacyAtApproval:h.linked_old_count,appendSchema:schema,appendScopeHash:status?.scopeHash??null,appendRevoked:status?.revoked??false,appendNewMaterializationOpen:status?.open??false,
   rawGeneratedMaterializedRows:raw.n,unclassifiedGeneratedMaterializedRows:raw.n-sum.classifiedGeneratedMaterializedRows,materializedRowsStructurallyClassifiedOnly:true,actualDuty:null,legacy,addedPopulation:0,writes:0,...(!d&&includeDistricts?{districts:regions}:{})};
 }catch{return null}
}

return {unifiedGeneratedAdmissionAuthority,readUnifiedGeneratedAdmission,readUnifiedGeneratedCounts};})();
const publicRead=(()=>{const {generatedAdmissionAuthority,readGeneratedAdmission}=admission;const {formalPopDurableAuthority,readFormalPopDurableCounts,generatedFormalCidProposal,readFormalPopMember}=durable;const {populationIndexInfo,resolveGeneratedPopulation}=baselineImports;const {unifiedGeneratedAdmissionAuthority,readUnifiedGeneratedAdmission,readUnifiedGeneratedCounts}=unified;
// Public read adapter: existing signed endpoint only. No writes, no new route.
const S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const get=(db,sql,...params)=>db.prepare(sql).bind(...params).first(),all=async(db,sql,...params)=>(await db.prepare(sql).bind(...params).all()).results;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const scopeMarker=async(db,q)=>{
 const tables=await all(db,"SELECT name FROM sqlite_master WHERE type='table' AND name IN ('society_pop_append_tranche_scope','society_pop_append_tranche_shards','society_pop_append_tranche_approvals','society_pop_append_tranche_activations','society_pop_append_tranche_revocations')");
 if(!tables.length)return null;if(tables.length!==5)throw Error('incomplete append schema');
 return await get(db,"SELECT v.tranche_id,a.bitmap_root,EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) revoked FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope a USING(tranche_id) WHERE v.epoch_id=? AND v.epoch_at=?",q.epochId,q.epochAt);
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function residentProjection(x){
 if(!x)return null;
 const current=x.materialized?x.current:null;
 return {ordinal:x.ordinal,baselineDistrict:x.baselineDistrict,originDistrict:x.originDistrict,registeredGeneration:x.registeredGeneration,
  ...(x.formalRangeAdmitted?{registeredCid:x.registeredCid}:{}),formalRangeAdmitted:x.formalRangeAdmitted,registeredRangeAdmitted:x.registeredRangeAdmitted,
  materializationOpen:x.materializationOpen,admissionSource:x.admissionSource,admissionStatus:x.admissionStatus,materialized:x.materialized,overlayRevision:x.overlayRevision??null,
  current:{age:Number.isFinite(current?.age)?current.age:null,lifeState:typeof current?.lifeState==='string'?current.lifeState:null,reason:x.materialized?'verified-sparse-state-projection':'no-formal-state-overlay'},addedPopulation:0};
}
const snapshotTables=['scope','shards','approvals','activations','revocations'],snapshotSchema=new Map([
 ...snapshotTables.map(x=>['society_pop_append_tranche_'+x,'table']),['society_pop_append_identity_snapshot_v1','view'],['society_pop_append_tranche_ordinal','index'],
 ...['scope_insert','shard_insert','approval_insert','activation_insert','revocation_insert'].map(x=>['society_pop_append_'+x,'trigger']),
 ...snapshotTables.flatMap(x=>['update','delete'].map(a=>['society_pop_append_'+x+'_immutable_'+a,'trigger']))
]);
const snapshotSchemaSQL="SELECT name,type FROM sqlite_master WHERE name IN ("+[...snapshotSchema].map(()=>'?').join(',')+")";
const snapshotEpochSQL="SELECT request_id epoch_id,world_ms epoch_at,version FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const snapshotHeadSQL=`WITH e AS(${snapshotEpochSQL}) SELECT w.version,json_extract(w.body,'$.now') processed,json_extract(w.body,'$.tick') tick,e.epoch_id,e.epoch_at,p.plan_hash,p.generated_count,p.linked_old_count,p.world_version policy_version,p.approval_id first_approval,
 m.manifest_id,m.allocation_hash,m.district_ranges_hash,m.range_plan_hash historical_plan_hash,EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id) historical_revoked,
 v.activation_id,v.approval_id,v.world_version activation_version,s.tranche_id,s.scope_kind,s.epoch_id append_epoch_id,s.epoch_at append_epoch_at,s.old_range_plan_hash,s.old_range_hash,s.old_allocation_hash append_allocation_hash,s.c38_manifest_id append_manifest_id,s.bitmap_root,s.selected_count,s.total_admitted,a.approval_id matching_approval,
 EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id) revoked
 FROM society_world w CROSS JOIN e JOIN society_pop_generated_policy p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at JOIN world63_c38_allocation_manifest m ON m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at
 LEFT JOIN society_pop_append_tranche_activations v ON v.epoch_id=e.epoch_id AND v.epoch_at=e.epoch_at LEFT JOIN society_pop_append_tranche_scope s ON s.tranche_id=v.tranche_id
 LEFT JOIN society_pop_append_tranche_approvals a ON a.approval_id=v.approval_id AND a.tranche_id=v.tranche_id WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.epoch_id=? AND e.epoch_at=?`;
const snapshotMemberValid="m.source_kind='generated-npc' AND m.generation=1 AND m.source_revision=0 AND m.source_key=m.population_ref AND m.population_ref=('world63-pop-index-v1:'||m.epoch_id||':'||m.epoch_at||':'||printf('%08d',m.ordinal)) AND length(m.cid)=72 AND substr(m.cid,1,8)='npc-cid-' AND substr(m.cid,9) NOT GLOB '*[^0-9a-f]*'";
const snapshotMemberBit="((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((m.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((m.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((m.ordinal-s.ordinal_first)%8)%4))&1=1";
const snapshotRangesSQL=`WITH e AS(${snapshotEpochSQL}),
 old_i AS(SELECT r.origin_district,r.epoch_id,r.epoch_at,r.ordinal_first,r.ordinal_last,CAST(json_extract(j.value,'$[0]') AS INTEGER) a,CAST(json_extract(j.value,'$[1]') AS INTEGER) b
 FROM society_pop_generated_ranges r CROSS JOIN e LEFT JOIN json_each(r.ranges_json) j WHERE r.epoch_id=e.epoch_id AND r.epoch_at=e.epoch_at AND e.epoch_id=? AND e.epoch_at=?),
 old AS(SELECT i.origin_district,i.epoch_id,i.epoch_at,i.ordinal_first,i.ordinal_last,coalesce(sum(i.b-i.a+1),0) admitted,
 sum(CASE WHEN i.a IS NULL THEN 0 ELSE (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=i.epoch_id AND m.epoch_at=i.epoch_at AND m.ordinal BETWEEN i.a AND i.b AND ${snapshotMemberValid}) END) materialized,
 sum(CASE WHEN i.a IS NULL AND i.b IS NULL THEN 0 WHEN i.a IS NULL OR i.b IS NULL OR i.a<i.ordinal_first OR i.b>i.ordinal_last OR i.b<i.a THEN 1 ELSE 0 END) invalid
 FROM old_i i GROUP BY i.origin_district,i.epoch_id,i.epoch_at,i.ordinal_first,i.ordinal_last),
 newer AS(SELECT s.origin_district,s.ordinal_first,s.ordinal_last,s.selected_count admitted,
 (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=v.epoch_id AND m.epoch_at=v.epoch_at AND m.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ${snapshotMemberValid} AND (${snapshotMemberBit})) materialized
 FROM society_pop_append_tranche_activations v JOIN e ON e.epoch_id=v.epoch_id AND e.epoch_at=v.epoch_at JOIN society_pop_append_tranche_shards s USING(tranche_id))
 SELECT o.origin_district,o.ordinal_first,o.ordinal_last,o.admitted first_admitted,o.materialized first_materialized,o.invalid,n.ordinal_first append_first,n.ordinal_last append_last,n.admitted append_admitted,n.materialized append_materialized FROM old o LEFT JOIN newer n USING(origin_district) ORDER BY o.ordinal_first`;
const snapshotRawSQL=`WITH e AS(${snapshotEpochSQL}) SELECT (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.source_kind='generated-npc') raw_generated,
 (SELECT count(*) FROM society_pop_append_tranche_shards s JOIN society_pop_append_tranche_activations v USING(tranche_id) WHERE v.epoch_id=e.epoch_id AND v.epoch_at=e.epoch_at) append_shards
 FROM e WHERE e.epoch_id=? AND e.epoch_at=?`;

const legacyCurrent="m.source_kind='legacy-npc' AND (EXISTS(SELECT 1 FROM society_pop_legacy_current l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND l.source_key=m.source_key AND l.cid=m.cid AND l.generation=m.generation) OR (EXISTS(SELECT 1 FROM society_entities s WHERE s.kind='npcs' AND s.entity_id=m.source_key AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid AND json_type(s.body,'$.generation')='integer' AND json_extract(s.body,'$.generation')=m.generation AND COALESCE(json_extract(s.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(s.body,'$.lifeStatus'),'')<>'deceased') AND (SELECT count(*) FROM society_entities s WHERE s.kind IN ('people','npcs') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=m.cid)=1)) AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=m.epoch_id AND l.epoch_at=m.epoch_at AND (l.cid=m.cid AND l.source_key<>m.source_key OR l.source_key=m.source_key AND (l.cid<>m.cid OR l.generation<>m.generation)))";

const publicLegacySQL=`WITH e(epoch_id,epoch_at) AS(VALUES(?,?)) SELECT
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs') legacy_sources,
 (SELECT count(*) FROM society_entities s WHERE s.kind='npcs' AND s.entity_id<>'32' AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=s.entity_id)) raw_unlinked,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_mapped,
 (SELECT count(*) FROM society_pop_legacy_current l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at) legacy_verified,
 (SELECT count(*) FROM society_pop_legacy_identity l WHERE l.epoch_id=e.epoch_id AND l.epoch_at=e.epoch_at AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=l.epoch_id AND m.epoch_at=l.epoch_at AND m.source_kind='legacy-npc' AND m.source_key=l.source_key AND m.cid=l.cid AND m.generation=l.generation)) unlinked,
 (SELECT count(*) FROM society_pop_members m WHERE m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at AND ${legacyCurrent}) links FROM e`;
async function publicAppendIdentity(db,h,base,membership,revoked){
 const q={epochId:h.epoch_id,epochAt:h.epoch_at,ordinal:base.ordinal},cid=await generatedFormalCidProposal(q);if(!S(cid))return null;
 // Same formal namespace collision barriers as the R551 first-range reader,
 // plus a conflicting C38 alias ordinal/CID/generation check (no PN reads).
 const row=await get(db,`SELECT 1 ok, EXISTS(SELECT 1 FROM society_pop_members z WHERE z.epoch_id=?1 AND z.epoch_at=?2 AND z.ordinal=?3) stored
 WHERE NOT EXISTS(SELECT 1 FROM society_entities s WHERE s.kind IN ('npcs','people') AND json_type(s.body,'$.cid')='text' AND json_extract(s.body,'$.cid')=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=?4)
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE ((m.epoch_id=?1 AND m.epoch_at=?2 AND m.ordinal=?3) OR m.cid=?4) AND (m.epoch_id<>?1 OR m.epoch_at<>?2 OR m.ordinal<>?3 OR m.cid<>?4 OR m.generation<>1 OR m.source_kind<>'generated-npc' OR m.source_revision<>0 OR m.source_key<>?5 OR m.population_ref<>?5))
 AND NOT EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=?4 OR a.formal_ordinal=?3) AND (a.formal_cid<>?4 OR a.formal_ordinal<>?3 OR a.generation<>1))`,q.epochId,q.epochAt,q.ordinal,cid,base.populationReference);
 if(row?.ok!==1)return null;const member=row.stored===1?await readFormalPopMember(db,q,formalPopDurableAuthority):null;
 if(row.stored===1&&(!member||member.registeredCid!==cid||member.registeredGeneration!==1||member.sourceKind!=='generated-npc'||member.populationReference!==base.populationReference))return null;
 const materialized=!!member;
 return {...base,epochId:q.epochId,epochAt:q.epochAt,worldVersion:h.version,registeredCid:cid,registeredGeneration:1,
  // Revocation preserves registered reservation and previously durable state.
  // Never hand a revoked unmaterialized identity to legacy lazy callers as admitted.
  formalRangeAdmitted:!revoked||materialized,registeredRangeAdmitted:true,materializationOpen:!revoked,admissionSource:'append-only-tranche-v1',admissionStatus:revoked?(materialized?'append-revoked-materialized':'append-revoked-unmaterialized'):'append-active',
  rangeId:membership.scopeHash+':'+membership.originDistrict,rangeApprovalId:membership.approvalId,rangePlanHash:membership.scopeHash,baseRangePlanHash:h.plan_hash,rangeRevision:1,
  trancheId:membership.trancheId,activationId:membership.activationId,bitmapRoot:membership.bitmapRoot,originDistrict:membership.originDistrict,materialized,overlayRevision:member?.overlayRevision??null,sourceKind:member?.sourceKind??'generated-npc',
  current:member?.current??{...base.current,reason:revoked?'formal-append-revoked-no-state-overlay':'formal-append-range-no-state-overlay'},addedPopulation:0,writes:0};
}

// Public query only. All aggregate counts and requested ordinal membership
// are captured in a single committed SQLite batch. Ordinary world ticks are
// not identity changes, and may advance after the snapshot.
const H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const schemaOk=rows=>rows.length===snapshotSchema.size&&rows.every(r=>snapshotSchema.get(r.name)===r.type);
const scopeKeys=['epoch_id','epoch_at','plan_hash','generated_count','linked_old_count','first_approval','manifest_id','allocation_hash','district_ranges_hash','historical_plan_hash','historical_revoked','activation_id','approval_id','tranche_id','scope_kind','old_range_plan_hash','old_range_hash','bitmap_root','selected_count','total_admitted','revoked'];
const sameScope=(a,b)=>!!a&&!!b&&b.version>=a.version&&scopeKeys.every(k=>a[k]===b[k]);
function validHead(h,q){
 return h&&N(h.version)&&h.version>=q.worldVersion&&N(h.processed)&&h.epoch_id===q.epochId&&h.epoch_at===q.epochAt&&H(h.plan_hash)&&N(h.generated_count)&&N(h.linked_old_count)&&h.generated_count+h.linked_old_count===600000&&N(h.policy_version)&&h.policy_version<=h.version&&S(h.first_approval)&&H(h.manifest_id)&&H(h.allocation_hash)&&H(h.district_ranges_hash)&&h.historical_plan_hash===h.plan_hash&&h.historical_revoked===0&&S(h.activation_id)&&S(h.approval_id)&&h.matching_approval===h.approval_id&&N(h.activation_version)&&h.activation_version<=h.version&&H(h.tranche_id)&&H(h.bitmap_root)&&['all-complement','historical-selected-subset'].includes(h.scope_kind)&&h.append_epoch_id===q.epochId&&h.append_epoch_at===q.epochAt&&h.old_range_plan_hash===h.plan_hash&&h.old_range_hash===h.district_ranges_hash&&h.append_allocation_hash===h.allocation_hash&&h.append_manifest_id===h.manifest_id&&N(h.selected_count)&&h.selected_count>0&&h.total_admitted===h.generated_count+h.selected_count&&h.total_admitted<=25000000&&[0,1].includes(h.revoked);
}
const stampSQL=`SELECT m.cid,m.generation,m.source_kind,m.revision,m.state_hash FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=?`;
const membershipSQL=`WITH q(epoch_id,epoch_at,ordinal,district) AS(VALUES(?,?,?,?))
 SELECT EXISTS(SELECT 1 FROM society_pop_generated_ranges r JOIN json_each(r.ranges_json) j CROSS JOIN q WHERE r.epoch_id=q.epoch_id AND r.epoch_at=q.epoch_at AND r.origin_district=q.district AND q.ordinal BETWEEN json_extract(j.value,'$[0]') AND json_extract(j.value,'$[1]')) old_member,
 EXISTS(SELECT 1 FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_shards s USING(tranche_id) CROSS JOIN q WHERE v.epoch_id=q.epoch_id AND v.epoch_at=q.epoch_at AND s.origin_district=q.district AND q.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((q.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((q.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((q.ordinal-s.ordinal_first)%8)%4))&1=1) append_member FROM q`;
const publicMetaSQL='SELECT materialized_count materialized,generated_count generated,event_count events,baseline_population population FROM society_pop_registry_meta WHERE epoch_id=? AND epoch_at=?';
const legacyFields={legacy_sources:'legacySourceRows',raw_unlinked:'rawUnlinkedNpcSourceRows',legacy_mapped:'legacyMappedRecords',legacy_verified:'legacyCurrentVerified',unlinked:'unlinkedLegacyIdentityRecords',links:'legacyPermanentOrdinalLinks'};
const fields=['baselinePopulation','firstRangeAdmitted','appendRangeAdmitted','registeredRangeTotal','activeRangeTotal','retainedRangeTotal','outsideRegisteredRange','firstRangeMaterializedRows','appendMaterializedRows','rawGeneratedMaterializedRows','unclassifiedGeneratedMaterializedRows'];
function publicCounts(h,rows,raw){
 const ds=populationIndexInfo().districts;if(rows.length!==ds.length||ds.length!==296||raw?.append_shards!==296||!N(raw.raw_generated))return null;
 const totals=Object.fromEntries(fields.map(k=>[k,0])),regions=new Map();
 for(let i=0;i<rows.length;i++){
  const r=rows[i],d=ds[i],o=r.first_admitted,a=r.append_admitted,om=r.first_materialized,am=r.append_materialized;
  if(r.origin_district!==d.district||r.ordinal_first!==d.ordinalFirst||r.ordinal_last!==d.ordinalLast||r.append_first!==r.ordinal_first||r.append_last!==r.ordinal_last||r.invalid!==0||![o,a,om,am].every(N)||o+a>d.population||om>o||am>a)return null;
  const z={baselinePopulation:d.population,firstRangeAdmitted:o,appendRangeAdmitted:a,registeredRangeTotal:o+a,activeRangeTotal:o+(h.revoked?0:a),retainedRangeTotal:o+a,outsideRegisteredRange:d.population-o-a,firstRangeMaterializedRows:om,appendMaterializedRows:am,rawGeneratedMaterializedRows:om+am,unclassifiedGeneratedMaterializedRows:0,actualDuty:null};
  regions.set(d.district,z);for(const k of fields)totals[k]+=z[k]
 }
 if(totals.baselinePopulation!==25000000||totals.firstRangeAdmitted!==h.generated_count||totals.appendRangeAdmitted!==h.selected_count||totals.registeredRangeTotal!==h.total_admitted||totals.rawGeneratedMaterializedRows!==raw.raw_generated)return null;
 return {totals:{...totals,actualDuty:null},regions}
}
async function attachUnifiedPublicPopulationIndex(db,result,authority,legacyAttach){
 if(authority!==generatedAdmissionAuthority||!result?.readOnly||!natural(result.worldVersion)||!natural(result.epochAt)||typeof result.epochId!=='string')return null;
 const q={epochId:result.epochId,epochAt:result.epochAt,worldVersion:result.worldVersion},e=[q.epochId,q.epochAt];
 try{
  const prior=await scopeMarker(db,q);
  if(!prior){const original=await legacyAttach(db,result,authority);return same(prior,await scopeMarker(db,q))?original:null}
  const names=[...snapshotSchema.keys()],ord=result.resident?.ordinal??0,district=result.resident?.baselineDistrict??'';
  const statements=[[snapshotHeadSQL,e],[snapshotRangesSQL,e],[snapshotRawSQL,e],[publicLegacySQL,e],[publicMetaSQL,e],[snapshotSchemaSQL,names],[membershipSQL,[...e,ord,district]],[stampSQL,[...e,ord]]];
  const batch=await db.batch(statements.map(([sql,args])=>db.prepare(sql).bind(...args)));
  if(batch.length!==statements.length||batch.some(x=>!x||x.success===false||!Array.isArray(x.results)||x.meta?.changes||x.meta?.rows_written))return null;
  const [headRows,ranges,rawRows,legacyRows,metaRows,schema,memberRows,stampRows]=batch.map(x=>x.results),h=headRows[0],raw=rawRows[0],lm=legacyRows[0],m=metaRows[0],membership=memberRows[0],stamp=stampRows[0]??null;
  if(headRows.length!==1||!validHead(h,q)||h.tranche_id!==prior.tranche_id||h.bitmap_root!==prior.bitmap_root||h.revoked!==prior.revoked||!schemaOk(schema)||!lm||!m||!Object.keys(legacyFields).every(k=>N(lm[k]))||!N(m.materialized)||!N(m.generated)||!N(m.events)||m.population!==25000000||m.generated>m.materialized||m.materialized>m.population)return null;
  const c=publicCounts(h,ranges,raw);if(!c||m.generated!==c.totals.rawGeneratedMaterializedRows)return null;
  let resident=null,legacyResident=null;
  if(ord){
   if(!membership||![0,1].includes(membership.old_member)||![0,1].includes(membership.append_member)||membership.old_member+membership.append_member>1)return null;
   if(membership.old_member){
    legacyResident=await readGeneratedAdmission(db,{...q,ordinal:ord},authority);
    if(!legacyResident||legacyResident.originDistrict!==district)return null;
    resident={...legacyResident,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'first-batch-range-v1',admissionStatus:'first-range-active'};
   }else if(membership.append_member){
    const base=resolveGeneratedPopulation(ord,q);if(!base||base.baselineDistrict!==district)return null;
    resident=await publicAppendIdentity(db,h,base,{scopeHash:h.tranche_id,trancheId:h.tranche_id,approvalId:h.approval_id,activationId:h.activation_id,bitmapRoot:h.bitmap_root,originDistrict:district},!!h.revoked);
    if(!resident)return null;
   }
   if(resident&&(resident.materialized!==!!stamp||stamp&&(resident.registeredCid!==stamp.cid||resident.registeredGeneration!==stamp.generation||resident.overlayRevision!==stamp.revision)))return null;
   if(!same(stamp,await get(db,stampSQL,...e,ord)))return null;
  }
  const final=await get(db,snapshotHeadSQL,...e);if(!validHead(final,q)||!sameScope(h,final))return null;
  const legacy=Object.fromEntries(Object.entries(legacyFields).map(([k,v])=>[v,lm[k]]));
  const d=result.district?.district,dc=d&&c.regions.get(d);if(d&&!dc)return null;
  return {...result,formalGeneratedAdmission:{population:c.totals.baselinePopulation,firstBatchTarget:600000,generatedRangeAdmitted:h.generated_count,verifiedLinkedOldAtApproval:h.linked_old_count,...legacy,
   generatedStateMaterialized:c.totals.firstRangeMaterializedRows,outsideFirstBatchBaseline:25000000-600000,actualDuty:null,addedPopulation:0,rangeApprovalId:h.first_approval,formalStateEvents:m.events,formalStateMaterializedAll:m.materialized},
   identityBasis:'frozen-index-and-approved-generated-range',...(result.resident?{resident:legacyResident??{...result.resident,formalRangeAdmitted:false,formalAdmissionStatus:'not-admitted-or-unverified'}}:{}),
   unifiedGeneratedAdmission:{...c.totals,snapshotBasis:'single-committed-d1-read-batch-v1',asOfWorldVersion:h.version,asOfWorldMs:h.processed,scopeHash:h.tranche_id,bitmapRoot:h.bitmap_root,appendRevoked:!!h.revoked,appendMaterializationOpen:!h.revoked,
    ...(dc?{district:{originDistrict:d,...dc}}:{}),...(result.resident?{resident:residentProjection(resident)}:{}),addedPopulation:0,writes:0}};
 }catch{return null}
}


return {attachUnifiedPublicPopulationIndex};})();
const appendLazy=(()=>{const {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority}=unified;const {ensureAdmittedGeneratedMember,generatedMaterializationAuthority}=lazy;const {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority}=durable;
// Server-only append range lazy materialization. Original first range delegates unchanged.
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const failure=(code,proofMayHaveCommitted=false)=>({ok:false,code,writes:0,proofMayHaveCommitted});
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const run=(db,sql,...args)=>db.prepare(sql).bind(...args).run();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const headSQL=`SELECT 1 ok FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)`;
const proofSQL=`INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain)
 SELECT ?,?,?,?,?,?,?,?,?,?,? FROM (SELECT ? epoch_id,? epoch_at,? ordinal,? tranche_id,? approval_id,? activation_id,? bitmap_root) q
 WHERE EXISTS(SELECT 1 FROM society_world w WHERE singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2)
 AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=? AND e.world_ms=?)
 AND EXISTS(SELECT 1 FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id) JOIN society_pop_append_tranche_approvals z ON z.approval_id=v.approval_id AND z.tranche_id=t.tranche_id JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id JOIN world63_c38_allocation_manifest f ON f.manifest_id=t.c38_manifest_id AND f.epoch_id=t.epoch_id AND f.epoch_at=t.epoch_at AND f.range_plan_hash=t.old_range_plan_hash AND f.allocation_hash=t.old_allocation_hash WHERE t.tranche_id=q.tranche_id AND t.epoch_id=q.epoch_id AND t.epoch_at=q.epoch_at AND v.approval_id=q.approval_id AND v.activation_id=q.activation_id AND t.bitmap_root=q.bitmap_root AND v.epoch_id=t.epoch_id AND v.epoch_at=t.epoch_at AND q.ordinal BETWEEN s.ordinal_first AND s.ordinal_last AND ((instr('0123456789ABCDEF',substr(hex(substr(s.bitmap_blob,CAST((q.ordinal-s.ordinal_first)/8 AS INTEGER)+1,1)),CASE WHEN ((q.ordinal-s.ordinal_first)%8)<4 THEN 2 ELSE 1 END,1))-1)>>(((q.ordinal-s.ordinal_first)%8)%4))&1=1 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations k WHERE k.approval_id=v.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations k WHERE k.manifest_id=f.manifest_id))
 ON CONFLICT(epoch_id,epoch_at,proof_id) DO NOTHING`;
async function readProof(db,p){return get(db,'SELECT kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain FROM society_pop_authority_proofs WHERE epoch_id=? AND epoch_at=? AND proof_id=?',p.epochId,p.epochAt,p.proofId)}
const sameProof=(r,p)=>r?.kind===p.kind&&r.ordinal===p.ordinal&&r.cid===p.cid&&r.generation===p.generation&&r.expected_revision===p.expectedRevision&&r.world_version===p.worldVersion&&r.payload_hash===p.payloadHash&&r.authority_domain===p.authorityDomain;
// Business owner requests first materialization for an already-approved identity.
// No client-proposed CID/source/occupation/household is accepted. Same stable
// identity, approval and exact world head determine one durable request. A
// separate domain proof is still required for every state-changing event.
async function ensureUnifiedGeneratedMember(db,q,authority){
 if(authority!==generatedMaterializationAuthority)return failure('server-authority-required');
 if(!q||!nat(q.ordinal)||!nat(q.epochAt)||!key(q.epochId)||!nat(q.worldVersion)||q.worldVersion===0||!key(q.rangeApprovalId)||Object.keys(q).some(k=>!['ordinal','epochId','epochAt','worldVersion','rangeApprovalId'].includes(k)))return failure('invalid-request');
 let proofAttempted=false,memberAttempted=false;
 try{
  const head=()=>get(db,headSQL,q.worldVersion,q.epochId,q.epochAt);
  if((await head())?.ok!==1)return failure('stale-formal-head');
  const source=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority);
  if(!source||source.admissionSource==='first-batch-range-v1')return ensureAdmittedGeneratedMember(db,q,authority);
  if(source.admissionSource!=='append-only-tranche-v1'||!source.formalRangeAdmitted||!source.materializationOpen||source.rangeApprovalId!==q.rangeApprovalId||source.registeredGeneration!==1)return failure('range-not-approved');
  if(source.materialized)return {ok:true,replayed:true,writes:0,member:source};
  const rangeHash=source.rangeId.split(':')[0];
  if(!/^[a-f0-9]{64}$/.test(rangeHash))return failure('invalid-range-receipt');
  const unique=await hash(['world63-generated-append-lazy-v1',q.epochId,q.epochAt,q.ordinal,q.worldVersion,q.rangeApprovalId,rangeHash]);
  const admission={epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:source.populationReference,sourceKind:'generated-npc',sourceKey:source.populationReference,sourceRevision:0,cid:source.registeredCid,generation:1,worldVersion:q.worldVersion,requestId:'lazy-'+unique,proofId:'lazy-proof-'+unique};
  const p=await formalPopAdmissionProofDescriptor(admission,formalPopDurableAuthority);
  if(!p)return failure('invalid-admission-proof');
  proofAttempted=true;
  try{await run(db,proofSQL,p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain,q.epochId,q.epochAt,q.ordinal,source.trancheId,q.rangeApprovalId,source.activationId,source.bitmapRoot,q.worldVersion,q.epochId,q.epochAt)}
  catch{/* D1 response may have been lost; exact proof read decides */ }
  const receipt=await readProof(db,p);
  if(!sameProof(receipt,p)||(await head())?.ok!==1)return failure('proof-unavailable-or-stale-head',true);
  memberAttempted=true;
  const result=await materializeFormalPopMember(db,admission,formalPopDurableAuthority);
  if(!result.ok)return {...result,proofMayHaveCommitted:true};
  const fresh=await readUnifiedGeneratedAdmission(db,q,unifiedGeneratedAdmissionAuthority);
  if(!fresh?.materialized||fresh.rangeApprovalId!==q.rangeApprovalId||fresh.registeredCid!==p.cid)return {ok:false,code:'materialized-state-unverified',writes:null,receiptCommitUnknown:true};
  return {...result,member:fresh};
 }catch{return memberAttempted?{ok:false,code:'materialization-receipt-unavailable',writes:null,receiptCommitUnknown:true,proofMayHaveCommitted:true}:failure('source-unavailable',proofAttempted)}
}

return {ensureUnifiedGeneratedMember};})();
return {...durable,...admission,...lazy,...owner,...unified,...appendLazy,attachAdmittedPopulationIndex:(db,result,authority)=>publicRead.attachUnifiedPublicPopulationIndex(db,result,authority,lazy.attachAdmittedPopulationIndex)};
}
