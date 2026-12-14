// Private, resumable coordinator. Never creates drafts, changes times, approves,
// casts a ballot or exposes an HTTP interface. The owner publishes the sealed job.
import {WorkflowEntrypoint, WorkerEntrypoint} from 'cloudflare:workers';
const H=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const need=(v,c)=>{if(!v)throw Error('c38-durable-release:'+c);};
const has=(p,v)=>typeof v==='string'&&p.test(v);
const denied=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const payload=e=>typeof e.payload==='string'?JSON.parse(e.payload):e.payload;
const main=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const scopeFields=['scope','worldOriginRoot','worldOriginWorldMs','worldOriginServerMs','worldOriginRevision','approvedUtcMs','historicalImport','writerPolicy','registryBoundary'];
const fromHex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const one={retries:{limit:0,delay:'1 second'},timeout:'90 seconds'};
const work={retries:{limit:1,delay:'2 seconds'},timeout:'120 seconds'};
async function draft(env,id){
 const d=await env.DRAFT_READ.readBoundDraft(id);
 need(d?.id===id&&d.kind==='referendum'&&typeof d.title==='string'&&Date.parse(d.opensAt)>Date.now()&&Date.parse(d.closesAt)>Date.parse(d.opensAt),'owner-draft-not-upcoming');
 return d;
}
async function readEffectivePlan(env,id,basis){
 const p=main(env.XILE_ELECTION_DB);
 const row=await p.prepare("SELECT x.basis_digest,x.effect_json,length(x.signature) AS sig FROM xile_c38_confirmed_policy_effect x JOIN xile_ref_national_fences f ON f.election_id=x.election_id AND f.basis_digest=x.basis_digest WHERE x.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=x.election_id)").bind(id).first();
 need(row?.basis_digest===basis&&row.sig===128&&typeof row.effect_json==='string','no-verified-policy-terms-ready');
}
export default {fetch:denied};
export class AuditActualFirstPolicyScope extends WorkflowEntrypoint{
 async run(e,step){
  const p=payload(e);need(p&&Object.keys(p).length===1&&p.mode==='verify-current-production-scope'&&e.schedule==null&&e.instanceId==='c38-first-scope-live-v1','wrong-audit-request');
  return step.do('validate actual prospective national policy scope',one,async()=>{
   const r=await this.env.SCOPE.readProjectScope(),b=r?.body;
   need(r?.keyId===this.env.SCOPE_KID&&has(H,this.env.SCOPE_PUB)&&has(SIG,r.signature)&&b&&Object.keys(b).length===scopeFields.length&&scopeFields.every(f=>Object.hasOwn(b,f))&&
    b.scope==='c38-certified-national-policy-outcomes-only/1'&&b.historicalImport==='none-before-signed-world-origin'&&has(H,b.worldOriginRoot),'wrong-scope-context');
   const bytes=new TextEncoder().encode(JSON.stringify(['xile-c38-official-political-memory-evidence/1','approve-prospective-project-scope',r.keyId,...scopeFields.map(f=>b[f])]));
   const key=await crypto.subtle.importKey('raw',fromHex(this.env.SCOPE_PUB),'Ed25519',false,['verify']);
   need(await crypto.subtle.verify('Ed25519',key,fromHex(r.signature),bytes),'scope-signature-invalid');
   return {verified:true,scope:b.scope,worldOriginRoot:b.worldOriginRoot,scopeDigest:hex(await crypto.subtle.digest('SHA-256',bytes))};
  });
 }
}
export class PrepareOfficialC38Draft extends WorkflowEntrypoint{
 async run(e,step){
  const p=payload(e);need(p&&Object.keys(p).length===2&&p.mode==='prepare-authenticated-owner-draft'&&has(ID,p.id)&&e.schedule==null&&e.instanceId==='c38-ready-'+p.id.slice(8),'invalid-owner-draft-job');
  const env=this.env,id=p.id;
  const f=await step.do('freeze owner-saved upcoming draft',work,async()=>{
   await draft(env,id);const r=await env.ROLL_PREP.freeze(id);
   need(r?.id===id&&has(H,r.basisDigest)&&r.population===25000000,'fence-unsupported');
   return {basisDigest:r.basisDigest,parts:Math.ceil(r.population/50000)};
  });
  await step.do('require actual authenticated policy interpretation',one,async()=>{await draft(env,id);const p=await env.POLICY.ensure(id);need(p?.id===id&&p.basisDigest===f.basisDigest&&p.verified===true,'policy-terms-signature-not-verified');await readEffectivePlan(env,id,f.basisDigest);return true;});
  await step.do('archive verified political memories for this frozen cutoff',work,async()=>{await draft(env,id);const r=await env.MEMORY.archive(id);need(r?.id===id&&has(H,r.memoryRoot),'policy-memory-not-archived');return {memoryRoot:r.memoryRoot};});
  await step.do('pin signed input against exact basis',work,async()=>{const r=await env.SEALER.stageInput(id);need(r?.id===id&&r.status==='input-verified'&&r.basisDigest===f.basisDigest,'wrong-signed-input');return true;});
  let ready=false,prev=-1;
  for(let attempt=0;attempt<=f.parts;attempt++){
   if(await step.do('compile real profile part '+attempt,work,async()=>{
    await draft(env,id);const r=await env.SEALER.advance(id);
    need(r?.id===id&&(r.status==='ready-for-two-role-seal'&&r.parts===f.parts||r.status==='checkpointed'&&Number.isSafeInteger(r.part)&&r.part>=0&&r.part<f.parts),'snapshot-shard-failed');
    return {done:r.status==='ready-for-two-role-seal',part:r.part??null};
   }).then(r=>{if(!r.done){need(r.part>prev,'no-snapshot-forward-progress');prev=r.part;}return r.done;})){ready=true;break;}
  }
  need(ready,'snapshot-budget-exhausted');
  const seal=await step.do('seal with two independent signers and verify',work,async()=>{
   await draft(env,id);const r=await env.SEALER.seal(id);
   need(r?.id===id&&r.status==='signed-and-sealed'&&r.parts===f.parts&&has(H,r.authorityPin)&&has(H,r.snapshotRoot),'snapshot-seal-invalid');
   return {authorityPin:r.authorityPin,snapshotRoot:r.snapshotRoot};
  });
  const staged=await step.do('locate an already-staged review package',one,async()=>{
   const r=await env.ROLL_READ.readPendingPackage(id);
   return r?.id===id&&has(H,r.manifest)?r.manifest:null;
  });
  let manifest=staged;
  for(let attempt=0;!manifest&&attempt<f.parts+8;attempt++){
   const r=await step.do('independently audit real roll part '+attempt,work,async()=>{
    await draft(env,id);const v=await env.ROLL_PREP.advance(id);
    need(v?.id===id&&['staged','checkpointed','busy'].includes(v.status),'official-roll-audit-failed');
    if(v.status==='staged')need(has(H,v.manifest),'invalid-audit-manifest');
    return {status:v.status,manifest:v.manifest??null};
   });
   if(r.status==='staged')manifest=r.manifest;
   if(r.status==='busy')await step.sleep('allow active auditor lease '+attempt,'10 seconds');
  }
  need(has(H,manifest),'roll-audit-workflow-budget-exhausted');
  return step.do('verify durable signed roll before owner review',one,async()=>{
   await draft(env,id);
   const [pkg,a]=await Promise.all([env.ROLL_READ.readPendingPackage(id),env.ROLL_READ.readUniquenessCertificate(id,manifest)]);
   need(pkg?.id===id&&pkg.manifest===manifest&&a?.id===id&&a.manifest===manifest&&a.basisDigest===f.basisDigest&&a.parts===f.parts&&Number.isSafeInteger(a.distinctRegistered)&&a.distinctRegistered>0&&has(SIG,a.signature),'no-durable-signed-roll');
   return {id,basisDigest:f.basisDigest,manifest,registeredNpc:a.distinctRegistered,authorityPin:seal.authorityPin,snapshotRoot:seal.snapshotRoot,state:'signed-verified-pending-owner-publication',published:false};
  });
 }
}

export class C38PreparationQueue extends WorkerEntrypoint{
 async fetch(){return denied();}
 async enqueue(id){
  need(arguments.length===1&&has(ID,id),'invalid-queue-id');
  const env=this.env,d=await draft(env,id);
  // Avoid freezing and compiling a draft that the explicit policy interpreter
  // cannot sign. The private writer will repeat the authenticated check.
  const checked=await env.POLICY.inspect(id);
  if(checked?.id!==id||checked.supported!==true)return {id,status:'policy-terms-needed'};
  if(Date.parse(d.opensAt)<Date.now()+120000)return {id,status:'not-enough-lead-time'};
  const name='c38-ready-'+id.slice(8),w=env.PREPARE_DRAFT;
  need(w?.create&&w?.get,'missing-persistent-provider');
  try{await w.create({id:name,params:{id,mode:'prepare-authenticated-owner-draft'}});}
  catch(e){try{await (await w.get(name)).status();}catch{throw e;}}
  return {id,status:'queued'};
 }
}
