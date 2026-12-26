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

