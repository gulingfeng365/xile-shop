import {packVerifiedStationProof,unpackAuthenticatedStationProof} from './official-station-proof-codec.mjs';
// Private, post-close, metered task. One checkpoint per invocation. No vote is
// generated here. Reconstruct the original signed ballot commitment from the
// encrypted ordinal archive and the independently frozen residence projection.
import {canonicalNpcV2Preset} from './npc-political-v2-receipt.mjs';
import {createVersionedStationPartitionCompiler} from './official-r-launch-partitions-v2.mjs';
const need=(x,m)=>{if(!x)throw Error('npc-station-proof:'+m)};
const int=(n,max=253402271999999)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const h=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const toBytes=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',bytes(x)));
const label='xile-npc-station-proof/1',source='political-npc';
const bins=['registered','yes','no','invalid','blank'];
const match=(a,b)=>bins.every(k=>int(a[k],50000)&&a[k]===b[k]);
const zero=()=>({registered:0,yes:0,no:0,invalid:0,blank:0});
const proofSQL=`SELECT p.counted_ms,p.digest,p.registered,p.yes,p.no,p.invalid,p.blank,
 r.signed_payload_json,r.payload_digest,r.ballot_root,r.signer_key_id,r.signature,k.public_key,
 a.key_id,a.first_ordinal,a.ordinal_count,a.context_digest,a.nonce,a.ciphertext
 FROM xile_new_referendum_progress p
 JOIN xile_new_referendum e ON e.id=p.election_id
 JOIN xile_ref_receipt_proof r USING(election_id,source,part)
 JOIN xile_ref_signer k ON k.key_id=r.signer_key_id AND k.signer_scope=p.source AND k.algorithm='Ed25519'
 LEFT JOIN xile_ref_signer_revocation v ON v.key_id=k.key_id
 JOIN xile_ref_npc_private_ballots a ON a.election_id=p.election_id AND a.source=p.source AND a.part=p.part
 JOIN xile_ref_station_plan d ON d.election_id=e.id AND d.plan_root=?
 WHERE e.id=? AND e.registry=? AND e.commitment=? AND e.closed_by_ms=? AND e.closed_by_ms>=e.end_ms
 AND p.part=? AND p.source='political-npc' AND p.counted_ms>=e.closed_by_ms
 AND r.progress_digest=p.digest AND a.progress_digest=p.digest
 AND r.verified_at_utc_ms>=k.not_before_utc_ms AND r.verified_at_utc_ms<k.not_after_utc_ms
 AND (v.key_id IS NULL OR r.verified_at_utc_ms<v.revoked_at_utc_ms)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)`;
const listSQL=`SELECT c.part,c.payload,c.mac,c.progress_digest
 FROM xile_ref_npc_station_proof c JOIN xile_ref_npc_private_ballots a USING(election_id,source,part,progress_digest)
 JOIN xile_ref_receipt_proof r USING(election_id,source,part,progress_digest)
 JOIN xile_new_referendum_progress p USING(election_id,source,part)
 JOIN xile_ref_signer k ON k.key_id=r.signer_key_id AND k.signer_scope=c.source AND k.algorithm='Ed25519'
 LEFT JOIN xile_ref_signer_revocation v ON v.key_id=k.key_id
 WHERE c.election_id=? AND c.plan_root=? AND c.part>? AND c.source='political-npc'
 AND p.digest=c.progress_digest AND r.verified_at_utc_ms>=k.not_before_utc_ms AND r.verified_at_utc_ms<k.not_after_utc_ms
 AND (v.key_id IS NULL OR r.verified_at_utc_ms<v.revoked_at_utc_ms)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=c.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=c.election_id)
 ORDER BY c.part LIMIT 16`;
const statement=(db,q,...args)=>db.prepare(q).bind(...args);
const captured=({id,registry,commitment,planRoot,closedAt})=>Object.freeze({id,registry,commitment,planRoot,closedAt});
const isContext=(x,c)=>['id','registry','commitment','planRoot'].every(k=>x?.[k]===c[k]);
export function createNpcStationContributions({db,readVerifiedPartitionPlan,readPrivatePackage,readApprovedCrosswalk,directory,
 eligibility,verifier,privateBallotVault,entropy,model,readWorldClock,checkpointKey}={}){
 need([db?.prepare,readVerifiedPartitionPlan,readPrivatePackage,readApprovedCrosswalk,eligibility?.readPart,
  verifier?.verifiedReceipt,privateBallotVault?.open,entropy?.loadForCount,model?.prepare,readWorldClock].every(f=>typeof f==='function')
  &&checkpointKey?.type==='secret'&&checkpointKey.extractable===false&&checkpointKey.algorithm.name==='HMAC'
  &&checkpointKey.algorithm.hash?.name==='SHA-256'&&checkpointKey.algorithm.length>=256
  &&['sign','verify'].every(k=>checkpointKey.usages.includes(k)),'missing-private-bindings');
 const primary=()=>db.withSession?db.withSession('first-primary'):db;
 async function basis(ctx){
  const plan=await readVerifiedPartitionPlan(ctx);
  need(plan?.verified===true&&plan.scope==='official-station-partitions'&&isContext(plan,ctx)
   &&h(plan.partitionRoot)&&h(plan.npcManifest)&&h(plan.crosswalkRoot)&&Array.isArray(plan.parts),'missing-sealed-partitions');
  const entries=new Map();
  for(const p of plan.parts)if(p.source===source){
   need(int(p.part,1999)&&!entries.has(p.part)&&h(p.rollRoot)&&h(p.memberRoot),'unverified-part');
   entries.set(p.part,p);
  }
  return {plan,entries};
 }
 async function computeVerifiedPart(context,part){
  const ctx=captured(context),{id,registry,commitment,planRoot,closedAt}=ctx;
  const {plan,entries}=await basis(ctx),p=entries.get(part);
  need(p&&int(closedAt),'wrong-part');
  const r=await statement(primary(),proofSQL,planRoot,id,registry,commitment,closedAt,part).first();
  need(r&&int(r.counted_ms)&&r.counted_ms>=closedAt&&typeof r.signed_payload_json==='string'&&r.signed_payload_json.length<=8192,'missing-closed-receipt');
  const verified=await verifier.verifiedReceipt({format:'xile-referendum-receipt/1',keyId:r.signer_key_id,signature:r.signature,body:JSON.parse(r.signed_payload_json)});
  const z=verified?.evidence,b=verified?.body;
  need(b?.electionId===id&&b.source===source&&b.part===part&&b.registry===registry&&b.commitment===commitment
   &&b.ballotRoot===r.ballot_root&&b.counts.registered===p.registered&&match(b.counts,r)&&z?.progressDigest===r.digest
   &&z.algorithm==='Ed25519'&&z.keyId===r.signer_key_id&&z.publicKey===r.public_key&&z.payloadDigest===r.payload_digest,'bad-signed-receipt');
  const clock=await readWorldClock();
  need(clock?.rate===50&&int(clock.worldMs)&&clock.worldMs>=r.counted_ms,'clock');
  const frozen=await model.prepare(await entropy.loadForCount(id,commitment));
  need(frozen?.contestId===id&&frozen.registry===registry&&frozen.commitment===commitment
   &&(await canonicalNpcV2Preset(frozen)).commitment===commitment
   &&r.first_ordinal===part*50000+1&&r.ordinal_count===Math.min(50000,frozen.population-r.first_ordinal+1),'wrong-frozen-context');
  const compiler=await createVersionedStationPartitionCompiler({id,registry,commitment,mappingVersion:plan.mappingVersion,npcManifest:plan.npcManifest,readPrivatePackage,readApprovedCrosswalk,directory,eligibility});
  const bits=await privateBallotVault.open({receipt:b,count:r.ordinal_count,archive:{format:'xile-npc-ordinal-ballot/1',keyId:r.key_id,
    first:r.first_ordinal,count:r.ordinal_count,contextDigest:r.context_digest,nonce:r.nonce,cipher:r.ciphertext}});
  const ballots=[],byStation=new Map(p.stations.map(s=>[s.id,zero()]));
  try{
   const projection=await compiler.projectPart(part,(row,station)=>{
    const i=row.ordinal-r.first_ordinal;
    need(int(i,r.ordinal_count-1),'ordinal');
    const code=(bits[i>>2]>>>((i&3)*2))&3;
    need(row.eligible===(code!==0),'misplaced-ballot');
    if(!code)return;
    const c=byStation.get(station);
    need(c,'unexpected-station');
    c.registered++;c.yes+=Number(code===2);c.no+=Number(code===3);
    ballots.push([row.cid,['','abstain','yes','no'][code]]);
   });
   need(projection.crosswalkRoot===plan.crosswalkRoot&&projection.memberRoot===p.memberRoot
    &&p.stations.every(s=>byStation.get(s.id).registered===s.registered),'frozen-membership-diverged');
   need(await sha(['xile-fictional-npc-v2-receipt','ballot',frozen.seed,commitment,part,ballots])===b.ballotRoot,'ballot-root-mismatch');
  }finally{bits.fill(0);ballots.length=0;}
  const stations=p.stations.map(s=>({id:s.id,counts:byStation.get(s.id)}));
  const sums=zero();for(const {counts} of stations)for(const k of bins)sums[k]+=counts[k];
  need(match(sums,b.counts),'receipt-diverged');
  const evidenceRoot=await sha([label,ctx,plan.partitionRoot,p.rollRoot,p.memberRoot,z.progressDigest,z.payloadDigest,z.signature,
    r.key_id,r.context_digest,r.nonce,r.ciphertext,stations]);
  return {plan,proof:{...ctx,part,source,verified:true,verifiedAt:r.counted_ms,memberRoot:p.memberRoot,rollRoot:p.rollRoot,
    partitionRoot:plan.partitionRoot,progressDigest:z.progressDigest,evidenceRoot,counts:b.counts,stations}};
 }
 async function verifyPart(context,part){return (await computeVerifiedPart(context,part)).proof;}
 async function checkpointPart(context,part){
  const {plan,proof:x}=await computeVerifiedPart(context,part);
  const payload=packVerifiedStationProof(x,plan);
  need(payload.length<=32768,'proof-size');
  const mac=hex(await crypto.subtle.sign('HMAC',checkpointKey,bytes([label,payload])));
  const ack=await statement(primary(),`INSERT INTO xile_ref_npc_station_proof
   (election_id,source,part,plan_root,progress_digest,payload,mac) VALUES(?,?,?,?,?,?,?)`,
   x.id,source,x.part,x.planRoot,x.progressDigest,payload,mac).run();
  need(ack?.success===true&&[0,1].includes(ack.meta?.changes),'write-unconfirmed');
  return {part,replayed:ack.meta.changes===0};
 }
 // Combine with the independent player stream in the privileged reconciler.
 async function* readVerifiedContributions(context){
  const ctx=captured(context),{plan,entries}=await basis(ctx),d=primary();
  let after=-1;
  while(after<1999){
   const batch=await statement(d,listSQL,ctx.id,ctx.planRoot,after).all();
   need(batch?.success===true&&Array.isArray(batch.results)&&batch.results.length<=16,'bad-checkpoint-page');
   for(const r of batch.results){
    const part=entries.get(r.part);
    need(part&&r.part>after&&h(r.mac)&&typeof r.payload==='string'&&r.payload.length<=32768
     &&await crypto.subtle.verify('HMAC',checkpointKey,toBytes(r.mac),bytes([label,r.payload])),'invalid-checkpoint');
    const x=unpackAuthenticatedStationProof(r.payload,plan);
    need(x?.verified===true&&isContext(x,ctx)&&x.closedAt===ctx.closedAt&&x.source===source&&x.part===r.part
     &&x.progressDigest===r.progress_digest&&x.partitionRoot===plan.partitionRoot&&x.rollRoot===part.rollRoot
     &&x.memberRoot===part.memberRoot&&x.counts?.registered===part.registered,'stale-proof');
    after=r.part;yield x;
   }
   if(batch.results.length<16)break;
  }
 }
 return Object.freeze({verifyPart,checkpointPart,readVerifiedContributions});
}


