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


return {formalPopDurableAuthority,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,readFormalPopMember,materializeFormalPopMember,appendFormalPopEvent,readFormalPopDurableCounts};})();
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
return {...durable,...admission,...lazy,...owner};
}
