import {createC38OpsProvider} from './official-c38-ops-provider.mjs';
import {C38_LOCAL_CEILING,createLocalClosedC38Lane,localC38Runtime} from './official-c38-local-lane.mjs';
// Named private RPC only; never mount on Pages, fetch(), previews or public
// routes. Keep official-custody-worker.mjs as the default challenge-only fetch.
// Bind this entrypoint only to the approved scheduler. The only input is id.
// There is no sign-bytes, voter data, receipt payload, key or result RPC.
import {bytes,digest,raw,hex,hash,contest,epoch,need,challengeBytes} from './official-custody-wire.mjs';
import {custodyOwnerPinsV2,custodyOwnerReleaseBytesV2} from './official-custody-v2.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {newCivicPlayerProofProducer} from './player-proof.mjs';
import {newReceiptVerifier} from './receipt-auth.mjs';
import {newOfficialReceiptIngest} from './official-ingest.mjs';
import {newOfficialCertificateService} from './official-certificate.mjs';
import {newNpcV2CountRunner,newNpcV2RunnerStore,newNpcV2ReceiptSigner} from './npc-v2-count-runner.mjs';
import {newNpcV2PrivateBallotVault} from './npc-v2-private-ballots.mjs';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
import {newReferendumEntropy,newReferendumEntropyVault} from './referendum-entropy.mjs';
import {newSealedC38RollAdapter} from './c38-sealed-roll-adapter.mjs';
import {newOfficialC38MeteredScheduler} from './official-c38-metered-scheduler.mjs';

const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const status=value=>Object.freeze({status:value});
const verify=(k,s,m)=>crypto.subtle.importKey('raw',raw(k),'Ed25519',false,['verify'])
 .then(key=>crypto.subtle.verify('Ed25519',key,raw(s),m));
const sealed=`SELECT a.*,c.title,c.opens_at,c.closes_at,p.published_at,e.closed_by_ms,e.chunks,
 n.manifest_digest
 FROM xile_ref_publication_approval a JOIN xile_ref_publication_seal s USING(election_id)
 JOIN xile_ref_basis b USING(election_id) JOIN xile_new_referendum e ON e.id=a.election_id
 JOIN xile_ref_npc_v2_authority n ON n.contest_id=e.id
 JOIN civic_elections c ON c.id=e.id JOIN civic_publications p USING(election_id)
 JOIN civic_options y ON y.election_id=e.id AND y.id='yes' AND y.position=1 AND y.label='赞成'
 JOIN civic_options z ON z.election_id=e.id AND z.id='no' AND z.position=2 AND z.label='反对'
 WHERE e.id=? AND e.rule='xile-next-referendum-equal-v1' AND c.kind='referendum'
 AND (SELECT count(*) FROM civic_options WHERE election_id=e.id)=2
 AND c.closes_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND s.plan_digest=a.plan_digest AND s.clock_revision=a.clock_revision
 AND s.published_at_game_ms=b.frozen_at_game_ms AND s.published_at_game_ms<e.start_ms
 AND a.registry=e.registry AND a.commitment=e.commitment AND a.vault_ref=('private-entropy-v2:'||e.id)
 AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms
 AND a.player_roll_root=b.player_roll_root AND a.player_registered=e.player_roll
 AND a.npc_manifest=b.npc_manifest AND a.npc_registered=e.npc_roll
 AND a.political_population=b.political_population AND b.npc_plan_json=a.npc_plan_json
 AND e.chunks=json_array_length(b.npc_plan_json) AND e.chunks BETWEEN 500 AND 2000
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)`;
const registry=`SELECT k.* FROM xile_ref_signer k WHERE k.key_id IN (?,?,?)
 AND k.algorithm='Ed25519' AND NOT EXISTS(SELECT 1 FROM xile_ref_signer_revocation r WHERE r.key_id=k.key_id)`;
const archives=`SELECT count(*) AS n FROM xile_ref_npc_private_ballots v
 JOIN xile_ref_receipt_proof r USING(election_id,source,part,progress_digest)
 WHERE v.election_id=? AND v.source='political-npc'`;

// Rebuild the original frozen revision; never call the pre-open draft reader
// after sealing. The proof producer recomputes the HMAC over the immutable
// roll AND this revision, then verifies counts from the anonymous ballot box.
async function playerPlan(id,r){
 const civicRevision=await digest(bytes(['xile-civic-player-proof/1','civic-revision',id,'referendum',
  r.title,r.published_at,r.opens_at,r.closes_at,[['yes',1,'赞成'],['no',2,'反对']]]));
 return {electionId:id,civicRevision,registry:r.registry,commitment:r.commitment,
  playerRoll:r.player_registered,playerRollRoot:r.player_roll_root,yesOption:'yes',noOption:'no'};
}
async function importPrivate(secret){
 need(typeof secret==='string'&&/^302e020100300506032b657004220420[a-f0-9]{64}$/.test(secret),'role-secret');
 const x=raw(secret);
 try{return await crypto.subtle.importKey('pkcs8',x,'Ed25519',false,['sign']);}finally{x.fill(0);}
}
async function run(env,id,{publicPins,buildDigest,playerRollKey,npc,localLane}){
 const db=env.XILE_ELECTION_DB,world=env.XILE_WORLD_DB,owner=env.XILE_OWNER_UID;
 need(db&&world&&db!==world&&!env.XILE_DB&&!env.OWNER_APPROVAL_ED25519_PKCS8&&
  hash(buildDigest)&&env.BUILD_DIGEST===buildDigest,'isolated-runtime');
 const pins=await custodyOwnerPinsV2(publicPins,owner),k=pins.signers.find(x=>x.scope===env.SCOPE);
 need(k&&k.keyId===env.KEY_ID&&k.notBefore===env.NOT_BEFORE&&k.notAfter===env.NOT_AFTER&&
  pins.trustRoot===env.TRUST_ROOT,'role-pins');
 const grant=createPrimaryOwnerGrantReaderV2(env),clock=newCanonicalPublicationClock(world);
 const p=primary(db),[g,r,keys]=await Promise.all([grant(id),p.prepare(sealed).bind(id).first(),
  p.prepare(registry).bind(...pins.signers.map(x=>x.keyId)).all()]);
 need(r&&keys.success&&keys.results.length===3&&pins.signers.every(x=>keys.results.some(y=>x.scope===y.signer_scope&&
  x.publicKey===y.public_key&&x.keyId===y.key_id&&x.notBefore===y.not_before_utc_ms&&x.notAfter===y.not_after_utc_ms)),'unsealed-or-keys');
 need(g?.status==='enabled'&&g.id===id&&g.ownerUid===owner&&g.buildDigest===buildDigest&&g.planDigest===r.plan_digest&&
  g.registry===r.registry&&g.commitment===r.commitment&&g.npcAuthorityDigest===r.manifest_digest&&
  await verify(pins.owner.publicKey,g.ownerConfirmation,await custodyOwnerReleaseBytesV2(pins,g)),'owner-release');
 async function readClock(){
  const c=await clock(),t=Date.now();
  need(c?.source==='xile_world_now'&&c.rate===50&&String(c.revision)===r.clock_revision&&
   c.anchorServerMs===r.utc_at_anchor&&c.anchorWorldMs===r.world_at_anchor&&
   [c.serverMs,c.worldMs].every(epoch)&&c.worldMs===c.anchorWorldMs+50*(c.serverMs-c.anchorServerMs)&&
   c.worldMs>=r.closes_at_game_ms&&c.serverMs>=Date.parse(r.closes_at)&&
   r.closes_at_game_ms===c.anchorWorldMs+50*(Date.parse(r.closes_at)-c.anchorServerMs)&&
   r.opens_at_game_ms===c.anchorWorldMs+50*(Date.parse(r.opens_at)-c.anchorServerMs)&&
   (r.closed_by_ms===null||(epoch(r.closed_by_ms)&&r.closed_by_ms>=r.closes_at_game_ms&&r.closed_by_ms<=c.worldMs))&&
   c.serverMs<g.expiresAtUtcMs&&t<g.expiresAtUtcMs&&t>=g.approvedAt,'clock-or-expired');
  return c;
 }
 await readClock();
 const gameNow=async()=>(await readClock()).worldMs,utcNow=Date.now;
 const key=await importPrivate(env.CUSTODY_ED25519_PKCS8);
 const probe=challengeBytes(k.scope,k.keyId,pins.trustRoot,id,g.commitment,g.planDigest,
  hex(crypto.getRandomValues(new Uint8Array(32))));
 need(await verify(k.publicKey,hex(await crypto.subtle.sign('Ed25519',key,probe)),probe),'role-key');
 const verifier=newReceiptVerifier(pins.signers.filter(x=>x.scope!=='certifier')
  .map(x=>({source:x.scope,keyId:x.keyId,publicKey:x.publicKey})));
 const makeIngest=privateBallotVault=>newOfficialReceiptIngest({db,verifier,gameNow,utcNow,privateBallotVault,requireNpcArchive:!!privateBallotVault});
 if(k.scope==='certifier'){
  const service=newOfficialCertificateService({db,receiptVerifier:verifier,gameNow,utcNow,
   certifier:{keyId:k.keyId,publicKey:k.publicKey,sign:async msg=>{
    await readClock();
    return hex(await crypto.subtle.sign('Ed25519',key,msg));
   }}});
  if(r.closed_by_ms===null){await service.close(id);return status('closed');}
  const a=await primary(db).prepare(archives).bind(id).first();
  if(a?.n!==r.chunks)return status('awaiting-receipts');
  const result=await service.certify(id);
  return status(result.state==='certified'?'certified':'awaiting-receipts');
 }
 need(r.closed_by_ms!==null,'awaiting-close');
 if(k.scope==='player'){
  need(playerRollKey?.extractable===false,'player-roll-key');
  const producer=newCivicPlayerProofProducer({db,playerRollKey,keyId:k.keyId,signingKey:key,
   loadFrozenPlan:target=>target===id?playerPlan(id,r):null});
  const proof=await producer.issueReferendum(id);
  const result=await makeIngest()(proof);
  return status(result.accepted?'player-recorded':'player-replayed');
 }
 need(k.scope==='political-npc'&&npc&&(localLane||typeof npc.measure==='function'),'npc-source');
 const {quota,readNeed,readBudget,readApprovedPreset,readPrivatePackage,eligibility,
  entropyKey,ballotKey,ballotKeyId,readVerifiedShard,readVerifiedMemory,measure}=npc;
 need(entropyKey?.extractable===false&&entropyKey!==ballotKey,'entropy-key');
 const store=newNpcV2RunnerStore(db),ballotVault=newNpcV2PrivateBallotVault({key:ballotKey,keyId:ballotKeyId});
 const model=createNpcV2EntropyModel({readApprovedPreset,requireSourceContext:true});
 const entropy=newReferendumEntropy({db,model,vault:newReferendumEntropyVault(entropyKey),
  readCertified:async()=>null});
 const readFrozenRoll=newSealedC38RollAdapter({db,eligibility,readPrivatePackage});
 const signer=newNpcV2ReceiptSigner(k.keyId,key),ingest=makeIngest(ballotVault);
 const counter=budget=>newNpcV2CountRunner({store,readClock,entropy,model,readFrozenRoll,readVerifiedShard,
  readVerifiedMemory,signer,ingest,ballotVault,readBudget:budget});
 if(localLane){
  const b=await store.basis(id);
  need(b?.id===id&&b.plan.length===r.chunks,'local-count-basis');
  const part=await store.cursor(b);
  if(part===b.plan.length)return status('count-complete');
  return localLane.execute({id,part,rows:b.plan[part].count,run:()=>counter(localLane.readBudget)(id)});
 }
 const scheduler=newOfficialC38MeteredScheduler({quota,readNeed:async target=>{
  const b=await store.basis(id),next=await store.cursor(b),req=await readNeed(target);
  need(target===id&&req?.population===r.political_population&&req.part===next,'wrong-reservation');
  return req;
 },async runMeteredShard(ticket){
  let used=false,active=true,execution;
  const once=()=>{
   need(active&&!used&&ticket.contestId===id,'one-part');
   used=true;
   const tick=counter(async info=>{
    need(info.part===ticket.part&&info.potentialRows===ticket.expectedRows,'cursor-drift');
    return readBudget(info);
   });
   execution=tick(id);return execution;
  };
  let metric;
  try{metric=await measure(ticket,once);}finally{active=false;}
  need(used&&execution,'missing-run');
  return {hold:metric?.hold,verifiedMeter:metric?.verifiedMeter,job:metric?.job,actual:metric?.actual,result:await execution};
 }});
 const result=await scheduler(id);
 if(result.checkpointed&&result.status==='ceiling-held')return status('npc-recorded-bounded');
 return status(result.checkpointed&&result.status==='metered'?'npc-recorded':result.status);
}

// In a private service module: export {default} from './official-custody-worker.mjs';
// export const C38Counter=bindPrivateC38Counter(WorkerEntrypoint,resolvePrivate);
// Only the metered scheduler receives the named binding, not owner, Pages or game API.
// resolvePrivate is compiled trusted code. No options are accepted over RPC.
export function bindPrivateC38Counter(WorkerEntrypoint,resolvePrivate){
 return class C38Counter extends WorkerEntrypoint{
  async advance(id){
   try{
    need(arguments.length===1&&contest(id)&&this.env.ENVIRONMENT==='production'&&
     this.env.XILE_C38_COUNTER==='enabled'&&typeof resolvePrivate==='function','disabled');
    if(this.env.XILE_C38_COST_MODE===C38_LOCAL_CEILING){
     need(localC38Runtime(this.env),'local-production-limits');
     if(this.env.SCOPE==='political-npc'){
      const lane=await createLocalClosedC38Lane(this.env);
      return await run(lane.env,id,{...await resolvePrivate(lane.env),localLane:lane});
     }
     return await run(this.env,id,await resolvePrivate(this.env));
    }
    if(this.env.SCOPE==='political-npc'&&this.env.XILE_C38_COST_MODE==='held-ceiling-v1'){
     const p=await createC38OpsProvider({env:this.env,readPlatform:target=>this.env.XILE_C38_LIMITS.readPlatform(target)});
     const resources=await resolvePrivate(p.wrappedEnv);
     const npc={...resources.npc,quota:p.quota,readBudget:p.readBudget,readNeed:p.readNeed,measure:p.measure};
     return await run(p.wrappedEnv,id,{...resources,npc});
    }
    return await run(this.env,id,await resolvePrivate(this.env));
   }catch{return status('unavailable');}
  }
 };
}
