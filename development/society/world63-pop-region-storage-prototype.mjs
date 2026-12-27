// SOURCE-ONLY synthetic storage architecture experiment. No official route,
// no private identity calls, no canonical write capability, no production grants.
export const regionalPrototypeAuthority=Symbol('synthetic regional storage owner');
const canonicalAuthorities=new WeakSet(),shardAuthorities=new WeakMap();
const nat=x=>Number.isSafeInteger(x)&&x>=0,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),key=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,128}$/.test(x);
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const row=(db,s,...a)=>db.prepare(s).bind(...a).first(),rows=x=>x?.success===true&&Array.isArray(x.results)?x.results:null;
const deny=code=>({ok:false,code,canonicalWrites:0,rightsAuthority:false,activeActorsAdded:0}),good=(code,extra={})=>({ok:true,code,canonicalWrites:0,rightsAuthority:false,activeActorsAdded:0,...extra});
export const syntheticCid=(scope,ordinal)=>sha(['synthetic-region-cid-v1',scope,ordinal]);
export const syntheticReceiptId=(scope,r)=>sha(['synthetic-region-source-receipt-v1',scope,r.region_id,r.first_ordinal,r.n]);
export const syntheticSourceDigest=(scope,r,actors)=>sha(['synthetic-region-qualified-source-v1',scope,r.receipt_id,actors.map(a=>[a.ordinal,a.cid,a.adult])]);
export function syntheticAdultHex(actors){const b=new Uint8Array(Math.ceil(actors.length/8));actors.forEach((a,i)=>{if(a.adult===1)b[i>>3]|=1<<(i%8)});return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')}
const regionKeys=['region_id','first_ordinal','last_ordinal'],receiptKeys=['receipt_id','region_id','first_ordinal','n','source_digest','adult_hex'];
const scopeKeys=['scope_id','scope_digest','approved_count','authority_public_key_hex','issued_ms','expires_ms'];
const hexBytes=x=>Uint8Array.from(x.match(/../g).map(x=>parseInt(x,16))),asHex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''),sigHex=x=>typeof x==='string'&&/^[a-f0-9]{128}$/.test(x);
const attestationMessage=(pin,q)=>new TextEncoder().encode(JSON.stringify(['synthetic-regional-source-attestation-v1',pin.scope_digest,...receiptKeys.map(k=>q[k])]));
export const syntheticScopeDigest=(s,regions,receipts)=>sha(['synthetic-regional-scope-v1',s.scope_id,s.approved_count,s.authority_public_key_hex,s.issued_ms,s.expires_ms,regions.map(r=>regionKeys.map(k=>r[k])),receipts.map(r=>receiptKeys.map(k=>r[k]))]);
const active=(p,t)=>nat(t)&&p.issued_ms<=t&&t<p.expires_ms;
const scopeSQL='SELECT * FROM prototype_scope WHERE scope_id=?';
const revSQL=`SELECT count(*) n FROM prototype_revocation x WHERE (x.kind='scope' AND x.target=?1) OR (x.kind='region' AND EXISTS(SELECT 1 FROM prototype_region r WHERE r.scope_id=?1 AND r.region_id=x.target)) OR (x.kind='receipt' AND EXISTS(SELECT 1 FROM prototype_source_receipt q WHERE q.scope_id=?1 AND q.receipt_id=x.target))`;
const receiptSQL='SELECT * FROM prototype_source_receipt WHERE receipt_id=?';
const maskValid=r=>typeof r.adult_hex==='string'&&/^[a-f0-9]+$/.test(r.adult_hex)&&r.adult_hex.length===2*Math.ceil(r.n/8)&&(!(r.n%8)||parseInt(r.adult_hex.slice(-2),16)<(1<<(r.n%8)));
async function validatePlan(pin,rr,qq){
 if(!Array.isArray(rr)||rr.length<2||rr.length>16||!Array.isArray(qq)||!qq.length||qq.length>4096)return false;
 if(new Set(rr.map(r=>r.region_id)).size!==rr.length||new Set(qq.map(q=>q.receipt_id)).size!==qq.length)return false;
 let total=0,priorEnd=-1;
 for(const r of rr){if(!same(r,pin,['scope_id'])||!key(r.region_id)||!nat(r.first_ordinal)||r.first_ordinal<1||!nat(r.last_ordinal)||r.last_ordinal<r.first_ordinal||r.first_ordinal<=priorEnd)return false;priorEnd=r.last_ordinal;
  let cursor=r.first_ordinal;const local=qq.filter(q=>q.region_id===r.region_id);
  for(const q of local){if(!same(q,pin,['scope_id'])||!hex(q.receipt_id)||q.first_ordinal!==cursor||!nat(q.n)||q.n<1||q.n>512||cursor+q.n-1>r.last_ordinal||!hex(q.source_digest)||!maskValid(q)||q.receipt_id!==await syntheticReceiptId(pin.scope_id,q))return false;cursor+=q.n;total+=q.n}
  if(cursor!==r.last_ordinal+1)return false;
 }
 return total===pin.approved_count&&qq.every(q=>rr.some(r=>r.region_id===q.region_id))&&await syntheticScopeDigest(pin,rr,qq)===pin.scope_digest;
}
// Only these SELECT statements are reachable through this authority.
// Synthetic fixture code may independently seed/revoke the canonical DB.
// Regional code receives immutable plan/proof objects, never its DB binding.
export function createSyntheticCanonicalAuthority({db,pin,privateSigningKey,now=()=>Date.now(),beforeSourceRead=async()=>{}}={}){
 const verifiedPlans=new WeakSet(),verifiedProofs=new WeakSet();
 const validPin=Object.isFrozen(pin)&&key(pin.scope_id)&&hex(pin.scope_digest)&&hex(pin.authority_public_key_hex)&&nat(pin.approved_count)&&pin.approved_count>0&&nat(pin.issued_ms)&&nat(pin.expires_ms)&&pin.expires_ms>pin.issued_ms;
 const live=(s,v)=>validPin&&same(s,pin,scopeKeys)&&active(pin,now())&&v?.n===0;
 async function readPlan(a){if(a!==regionalPrototypeAuthority||!validPin||!active(pin,now()))return null;
  try{const out=await db.batch([db.prepare(scopeSQL).bind(pin.scope_id),db.prepare('SELECT * FROM prototype_region WHERE scope_id=? ORDER BY first_ordinal').bind(pin.scope_id),db.prepare('SELECT * FROM prototype_source_receipt WHERE scope_id=? ORDER BY first_ordinal').bind(pin.scope_id),db.prepare(revSQL).bind(pin.scope_id)]),[s,rr,qq,z]=out.map(rows);
   if(!live(s?.[0],z?.[0])||!await validatePlan(pin,rr,qq)||!active(pin,now()))return null;
   const plan=Object.freeze({pin,regions:Object.freeze(rr.map(Object.freeze)),receipts:Object.freeze(qq.map(Object.freeze))});verifiedPlans.add(plan);return plan;
  }catch{return null}}
 let importedPublicKey;
 async function verifySignature(signature,q){if(!validPin||!sigHex(signature))return false;try{importedPublicKey??=crypto.subtle.importKey('raw',hexBytes(pin.authority_public_key_hex),{name:'Ed25519'},false,['verify']);return await crypto.subtle.verify({name:'Ed25519'},await importedPublicKey,hexBytes(signature),attestationMessage(pin,q))}catch{return false}}
 const known=(plan,q)=>verifiedPlans.has(plan)&&plan.receipts.includes(q)&&active(pin,now());
 async function readFresh(plan,q,a){
  if(a!==regionalPrototypeAuthority||!known(plan,q))return false;
  try{const out=await db.batch([db.prepare(scopeSQL).bind(pin.scope_id),db.prepare(receiptSQL).bind(q.receipt_id),db.prepare(revSQL).bind(pin.scope_id)]),[s,r,z]=out.map(rows);
   return live(s?.[0],z?.[0])&&same(r?.[0],q,['scope_id',...receiptKeys])&&active(pin,now());
  }catch{return false}
 }
 async function readReceipt(plan,q,a){if(a!==regionalPrototypeAuthority||!known(plan,q))return null;
  try{await beforeSourceRead(q);const out=await db.batch([db.prepare(scopeSQL).bind(pin.scope_id),db.prepare(receiptSQL).bind(q.receipt_id),db.prepare('SELECT ordinal,cid,adult,region_id,receipt_id FROM prototype_qualified_actor WHERE receipt_id=? ORDER BY ordinal').bind(q.receipt_id),db.prepare(revSQL).bind(pin.scope_id)]),[s,r,actors,z]=out.map(rows);
   if(!live(s?.[0],z?.[0])||!same(r?.[0],q,['scope_id',...receiptKeys])||actors?.length!==q.n||actors.some((x,i)=>x.ordinal!==q.first_ordinal+i||x.region_id!==q.region_id||x.receipt_id!==q.receipt_id||!hex(x.cid)||![0,1].includes(x.adult))||new Set(actors.map(x=>x.cid)).size!==q.n)return null;
   const expected=await Promise.all(actors.map(x=>syntheticCid(pin.scope_id,x.ordinal)));
   if(actors.some((x,i)=>x.cid!==expected[i])||await syntheticSourceDigest(pin.scope_id,q,actors)!==q.source_digest||syntheticAdultHex(actors)!==q.adult_hex||!active(pin,now()))return null;
   // Sign only a currently validated exact source receipt with the single
   // authority's synthetic private key; no key is exported to region stores.
   const signature=asHex(await crypto.subtle.sign({name:'Ed25519'},privateSigningKey,attestationMessage(pin,q)));
   if(!await verifySignature(signature,q)||!active(pin,now()))return null;
   const proof=Object.freeze({receipt:q,sourceDigest:q.source_digest,adultHex:q.adult_hex,attestation:signature});verifiedProofs.add(proof);return proof;
  }catch{return null}}
 const authority=Object.freeze({readPlan,readFresh,readReceipt,verifyAttestation:async(signature,plan,q,a)=>a===regionalPrototypeAuthority&&known(plan,q)&&await verifySignature(signature,q),verifyReceipt:(proof,plan,q,a)=>a===regionalPrototypeAuthority&&known(plan,q)&&verifiedProofs.has(proof)&&proof.receipt===q});canonicalAuthorities.add(authority);return authority;
}
const jobKeys=['job_id','scope_id','scope_digest','region_id','approval_count','expires_ms'];
const leaseKeys=['receipt_id','job_id','region_id','scope_digest','lease_id','first_ordinal','n','source_digest','adult_hex','issued_ms','expires_ms'];
const stageKeys=['receipt_id','job_id','region_id','scope_digest','lease_id','source_digest','first_ordinal','n','adult_hex','source_attestation','state_digest','staged_ms'];
const outcomeKeys=['receipt_id','job_id','region_id','scope_digest','state_digest','n','observed_ms'];
const jobSQL='SELECT * FROM prototype_region_job WHERE job_id=?';
const leaseSQL='SELECT * FROM prototype_region_lease WHERE receipt_id=?';
const stageSQL='SELECT * FROM prototype_region_stage WHERE receipt_id=?';
const outcomeSQL='SELECT * FROM prototype_region_outcome WHERE receipt_id=?';
const makeJob=async(plan,region)=>({job_id:await sha(['synthetic-regional-job-v1',plan.pin.scope_digest,region.region_id]),scope_id:plan.pin.scope_id,scope_digest:plan.pin.scope_digest,region_id:region.region_id,approval_count:region.last_ordinal-region.first_ordinal+1,expires_ms:plan.pin.expires_ms});
const makeLease=async(job,q,t)=>({receipt_id:q.receipt_id,job_id:job.job_id,region_id:job.region_id,scope_digest:job.scope_digest,lease_id:await sha(['synthetic-region-lease-v1',job.job_id,q.receipt_id]),first_ordinal:q.first_ordinal,n:q.n,source_digest:q.source_digest,adult_hex:q.adult_hex,issued_ms:t,expires_ms:Math.min(job.expires_ms,t+600000)});
const makeStage=async(q,l,t,signature)=>({receipt_id:q.receipt_id,job_id:l.job_id,region_id:l.region_id,scope_digest:l.scope_digest,lease_id:l.lease_id,source_digest:q.source_digest,first_ordinal:q.first_ordinal,n:q.n,adult_hex:q.adult_hex,source_attestation:signature,state_digest:await sha(['synthetic-regional-staged-state-v1',l.scope_digest,l.region_id,l.receipt_id,l.source_digest,l.adult_hex,l.n,signature]),staged_ms:t});
const makeOutcome=(s,t)=>({receipt_id:s.receipt_id,job_id:s.job_id,region_id:s.region_id,scope_digest:s.scope_digest,state_digest:s.state_digest,n:s.n,observed_ms:t});
async function validLocal(q,j,l,s,o,canonical,plan,a){return !!l&&!!s&&!!o&&nat(l.issued_ms)&&nat(l.expires_ms)&&nat(s.staged_ms)&&nat(o.observed_ms)&&l.issued_ms<=s.staged_ms&&s.staged_ms<=o.observed_ms&&o.observed_ms<l.expires_ms&&same(l,await makeLease(j,q,l.issued_ms),leaseKeys)&&await canonical.verifyAttestation(s.source_attestation,plan,q,a)&&same(s,await makeStage(q,l,s.staged_ms,s.source_attestation),stageKeys)&&same(o,makeOutcome(s,o.observed_ms),outcomeKeys)}
export function createRegionalStorageShard({db,regionId,physicalDbId,canonical,now=()=>Date.now(),writeNative=(_,fn)=>fn(),afterStage=async()=>{}}={}){
 const binding=async()=>same(await row(db,'SELECT * FROM prototype_region_binding WHERE singleton=?',1),{region_id:regionId,physical_db_id:physicalDbId},['region_id','physical_db_id']);
 const insert=(table,fields,v)=>writeNative(table,()=>db.prepare('INSERT INTO '+table+' VALUES('+fields.map(()=>'?').join(',')+')').bind(...fields.map(k=>v[k])).run());
 async function localSnapshot(q){const all=await db.batch([db.prepare(leaseSQL).bind(q.receipt_id),db.prepare(stageSQL).bind(q.receipt_id),db.prepare(outcomeSQL).bind(q.receipt_id)]);const [l,s,o]=all.map(rows);if(!l||!s||!o)throw Error('unknown local snapshot');return [l[0],s[0],o[0]]}
 async function run(a){if(a!==regionalPrototypeAuthority||!canonicalAuthorities.has(canonical)||!key(regionId)||!key(physicalDbId))return deny('unauthorized');
  try{if(!await binding())return deny('wrong-physical-region');const plan=await canonical.readPlan(a),region=plan?.regions.find(r=>r.region_id===regionId);if(!region)return deny('scope-unavailable');
   const job=await makeJob(plan,region),old=await row(db,jobSQL,job.job_id);
   if(old&&!same(old,job,jobKeys))return deny('job-pin-conflict');
   if(!old){try{const x=await insert('prototype_region_job',jobKeys,job);if(x?.success!==true||x.meta?.changes!==1)return deny('job-response-unknown')}catch{return deny('job-response-unknown')}}
   let covered=0;
   for(const q of plan.receipts.filter(x=>x.region_id===regionId)){
    if(!await canonical.readFresh(plan,q,a))return deny('scope-revoked-before-reservation');
    const [l0,s0,o0]=await localSnapshot(q);
    if(l0||s0||o0){if(await validLocal(q,job,l0,s0,o0,canonical,plan,a)&&await canonical.readFresh(plan,q,a)){covered+=q.n;continue}return deny('unresolved-receipt-no-resubmit')}
    const lease=await makeLease(job,q,now());if(lease.expires_ms<=lease.issued_ms)return deny('lease-expired');
    try{const z=await insert('prototype_region_lease',leaseKeys,lease);if(z?.success!==true||z.meta?.changes!==1)return deny('reservation-response-unknown-no-source')}catch{return deny('reservation-response-unknown-no-source')}
    const proof=await canonical.readReceipt(plan,q,a);if(!canonical.verifyReceipt(proof,plan,q,a))return deny('source-unavailable-no-resubmit');
    const stamp=now();if(stamp>=lease.expires_ms)return deny('lease-expired');
    const stage=await makeStage(q,lease,stamp,proof.attestation);
    try{const z=await insert('prototype_region_stage',stageKeys,stage);if(z?.success!==true||z.meta?.changes!==1)return deny('stage-response-unknown')}catch{const saved=await row(db,stageSQL,q.receipt_id);if(!same(saved,stage,stageKeys))return deny('stage-response-unknown')}
    await afterStage(q);
    // Cross-database revocation cannot atomically fence a local physical
    // staging write. Therefore this is evidence-only and fails closed on
    // every fresh qualification check and final aggregate projection.
    if(!await canonical.readFresh(plan,q,a)||now()>=lease.expires_ms)return deny('staged-scope-no-longer-active');
    const outcome=makeOutcome(stage,now());
    try{const z=await insert('prototype_region_outcome',outcomeKeys,outcome);if(z?.success!==true||z.meta?.changes!==1)return deny('outcome-response-unknown')}catch{const saved=await row(db,outcomeSQL,q.receipt_id);if(!same(saved,outcome,outcomeKeys))return deny('outcome-response-unknown')}
    if(!await canonical.readFresh(plan,q,a))return deny('outcome-scope-no-longer-active');covered+=q.n;
   }
   return good('regional-stage-covered',{regionId,covered,scopeDigest:plan.pin.scope_digest});
  }catch{return deny('region-result-unknown-no-resubmit')}
 }
 async function readLocal(plan,a){if(a!==regionalPrototypeAuthority)return null;
  try{if(!await binding())return null;const region=plan.regions.find(r=>r.region_id===regionId);if(!region)return null;
   const job=await makeJob(plan,region),qq=plan.receipts.filter(q=>q.region_id===regionId),out=await db.batch([db.prepare(jobSQL).bind(job.job_id),...['lease','stage','outcome'].map(t=>db.prepare('SELECT * FROM prototype_region_'+t+' WHERE job_id=? ORDER BY receipt_id').bind(job.job_id))]),[j,ls,ss,os]=out.map(rows);
   if(!same(j?.[0],job,jobKeys)||ls?.length!==qq.length||ss?.length!==qq.length||os?.length!==qq.length)return null;
   for(const q of qq){if(!await validLocal(q,job,ls.find(x=>x.receipt_id===q.receipt_id),ss.find(x=>x.receipt_id===q.receipt_id),os.find(x=>x.receipt_id===q.receipt_id),canonical,plan,a))return null}
   return {regionId,physicalDbId,scopeDigest:plan.pin.scope_digest,job,leases:ls,stages:ss,outcomes:os,covered:qq.reduce((n,q)=>n+q.n,0)};
  }catch{return null}}
 const shard=Object.freeze({regionId,physicalDbId,run,readLocal});shardAuthorities.set(shard,canonical);return shard;
}
export async function aggregateRegionalStorage({canonical,shards},a){
 if(a!==regionalPrototypeAuthority||!canonicalAuthorities.has(canonical)||!Array.isArray(shards)||shards.some(s=>shardAuthorities.get(s)!==canonical)||new Set(shards.map(s=>s.regionId)).size!==shards.length||new Set(shards.map(s=>s.physicalDbId)).size!==shards.length)return deny('duplicate-region-or-db');
 const plan=await canonical.readPlan(a);if(!plan||shards.length!==plan.regions.length||plan.regions.some(r=>!shards.some(s=>s.regionId===r.region_id)))return deny('exact-regions-unavailable');
 const proofs=await Promise.all(shards.map(s=>s.readLocal(plan,a)));if(proofs.some((p,i)=>!p||p.regionId!==shards[i].regionId||p.physicalDbId!==shards[i].physicalDbId||p.scopeDigest!==plan.pin.scope_digest))return deny('regional-proof-incomplete');
 const stages=proofs.flatMap(p=>p.stages).sort((x,y)=>x.first_ordinal-y.first_ordinal);if(stages.length!==plan.receipts.length||new Set(stages.map(x=>x.receipt_id)).size!==stages.length||stages.some((x,i)=>x.receipt_id!==plan.receipts[i].receipt_id||x.region_id!==plan.receipts[i].region_id||i&&x.first_ordinal<=stages[i-1].first_ordinal+stages[i-1].n-1))return deny('cross-region-overlap-or-attribution');
 const n=stages.reduce((n,s)=>n+s.n,0),aggregateDigest=await sha(['synthetic-region-aggregate-v1',plan.pin.scope_digest,stages.map(s=>[s.region_id,s.receipt_id,s.state_digest,s.n])]);
 const final=await canonical.readPlan(a);if(!final||final.pin.scope_digest!==plan.pin.scope_digest||n!==plan.pin.approved_count)return deny('final-authority-revoked-or-changed');
 return good('synthetic-aggregate-proof',{covered:n,scopeDigest:plan.pin.scope_digest,aggregateDigest,regionCount:proofs.length,receiptCount:stages.length,proofs,stagingOnly:true});
}
