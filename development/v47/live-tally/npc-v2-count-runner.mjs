import {createNpcV2Receipt} from './npc-political-v2-receipt.mjs';
import {referendumReceiptBytes} from './receipt-auth.mjs';
const H=/^[a-f0-9]{64}$/, ID=/^[A-Za-z0-9_-]{1,64}$/, PART=50_000;
const CLOCK_MAX=253402271999999;
const int=(x,lo=0,hi=CLOCK_MAX)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const is=(r,x)=>typeof x==='string'&&r.test(x);
const need=(ok,msg)=>{if(!ok)throw Error('npc-v2-runner:'+msg);};
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);

const basisSql=String.raw`SELECT s.election_id id,e.registry,e.commitment,e.end_ms closes_at,e.closed_by_ms closed_at,
 a.world_at_anchor snapshot_at,b.npc_manifest manifest,b.political_population population,b.npc_plan_json plan,b.frozen_at_game_ms frozen_at,
 e.chunks,e.npc_roll registered,(v.election_id IS NOT NULL) cancelled
 FROM xile_ref_publication_seal s
 JOIN xile_ref_publication_approval a USING(election_id)
 JOIN xile_ref_basis b USING(election_id)
 JOIN xile_new_referendum e ON e.id=s.election_id
 LEFT JOIN xile_ref_publication_revoked v USING(election_id)
 WHERE s.election_id=? AND e.rule='xile-next-referendum-equal-v1'
 AND s.plan_digest=a.plan_digest AND s.clock_revision=a.clock_revision AND s.published_at_game_ms>=a.world_at_anchor
 AND s.published_at_game_ms<e.start_ms AND b.frozen_at_game_ms=s.published_at_game_ms
 AND a.opens_at_game_ms=e.start_ms AND a.closes_at_game_ms=e.end_ms
 AND a.registry=e.registry AND a.commitment=e.commitment AND a.player_registered=e.player_roll
 AND a.npc_registered=e.npc_roll AND b.player_roll_root=a.player_roll_root AND b.npc_manifest=a.npc_manifest
 AND b.political_population=a.political_population AND b.npc_plan_json=a.npc_plan_json
 AND e.chunks=json_array_length(b.npc_plan_json)`;

function validated(row,id){
 if(!row)return null;
 const {registry,commitment,manifest,population,chunks,registered,closes_at:closesAt,closed_at:closedAt,frozen_at:frozenAt,snapshot_at:snapshotAt}=row;
 need(row.id===id&&[registry,commitment,manifest].every(x=>is(H,x))&&int(population,1,100_000_000)
  &&chunks===Math.ceil(population/PART)&&int(registered,0,population)&&int(closesAt,1)&&int(frozenAt,1,closesAt-1)&&int(snapshotAt,1,frozenAt)
  &&(closedAt==null||int(closedAt,closesAt))&&(row.cancelled===0||row.cancelled===1),'inconsistent-official-basis');
 let plan;
 try{plan=JSON.parse(row.plan);}catch{need(false,'invalid-official-plan');}
 need(Array.isArray(plan)&&plan.length===chunks,'invalid-partitions');
 let total=0;
 plan=plan.map((p,part)=>{
  const first=part*PART+1,count=Math.min(PART,population-first+1);
  need(p?.first===first&&p.count===count&&int(p.registered,0,count),'invalid-partition');
  total+=p.registered;
  return Object.freeze({part,first,count,registered:p.registered});
 });
 need(total===registered,'invalid-roll-total');
 return Object.freeze({id,registry,commitment,manifest,population,closesAt,closedAt,frozenAt,snapshotAt,cancelled:row.cancelled===1,plan:Object.freeze(plan)});
}
const closed=(basis,clock)=>basis&&!basis.cancelled&&int(basis.closedAt,basis.closesAt,clock.worldMs);
const day=n=>Math.floor(n/86_400_000);

export function newNpcV2RunnerStore(db){
 need(typeof db?.prepare==='function'&&typeof db.batch==='function','trusted-d1-required');
 const basis=async id=>validated(await q(primary(db),basisSql,id).first(),id);
 async function claim({b,part,clock,budget,token,leaseMs,keyId}){
  const p=primary(db),at=clock.serverMs;
  const resume=await q(p,'SELECT next_part,key_id FROM xile_npc_v2_count_cursor WHERE contest_id=?',b.id).first();
  if(resume&&resume.key_id!==keyId)return {status:'key-mismatch'};
  if(resume&&resume.next_part!==part.part)return {status:'busy'};
  const result=await p.batch([
   q(p,`INSERT OR IGNORE INTO xile_npc_v2_count_cursor(contest_id,commitment,manifest,key_id,next_part)
    SELECT ?,?,?,?,0 WHERE ?=0 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=?)`,b.id,b.commitment,b.manifest,keyId,part.part,b.id),
   q(p,`UPDATE xile_npc_v2_count_gate
     SET token=?,contest_id=?,part=?,expires_at=?
     WHERE singleton=1 AND expires_at<=?
     AND EXISTS(SELECT 1 FROM xile_npc_v2_count_cursor WHERE contest_id=? AND commitment=? AND manifest=? AND key_id=? AND next_part=?)
     AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=?)
     AND COALESCE((SELECT reserved_units FROM xile_npc_v2_count_budget WHERE utc_day=?),0)+?<=?`,
     token,b.id,part.part,at+leaseMs,at,b.id,b.commitment,b.manifest,keyId,part.part,b.id,day(at),budget.units,budget.maxUnits),
   q(p,`INSERT INTO xile_npc_v2_count_budget(utc_day,reserved_units)
    SELECT ?,? WHERE EXISTS(SELECT 1 FROM xile_npc_v2_count_gate WHERE singleton=1 AND token=?)
    ON CONFLICT(utc_day) DO UPDATE SET reserved_units=reserved_units+excluded.reserved_units`,day(at),budget.units,token)
  ]);
  need(result?.length===3&&result.every(r=>r.success===true),'claim-unconfirmed');
  if(result[1].meta.changes===0)return {status:'deferred'};
  need(result[1].meta.changes===1&&result[2].meta.changes===1,'reservation-unconfirmed');
  return {status:'claimed'};
 }
 async function cursor(b){
  const v=await q(primary(db),'SELECT * FROM xile_npc_v2_count_cursor WHERE contest_id=?',b.id).first();
  if(!v)return 0;
  need(v.commitment===b.commitment&&v.manifest===b.manifest&&int(v.next_part,0,b.plan.length),'divergent-checkpoint');
  return v.next_part;
 }
 async function current({b,part,clock,token}){
  return !!await q(primary(db),`SELECT 1 FROM xile_npc_v2_count_gate
   WHERE token=? AND contest_id=? AND part=? AND expires_at>? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=?)`,
   token,b.id,part.part,clock.serverMs,b.id).first();
 }
 async function finish({b,part,clock,token,digest,keyId}){
  const p=primary(db);
  const result=await p.batch([
   q(p,`UPDATE xile_npc_v2_count_cursor SET next_part=next_part+1,last_digest=?
    WHERE contest_id=? AND next_part=? AND commitment=? AND manifest=? AND key_id=?
    AND EXISTS(SELECT 1 FROM xile_npc_v2_count_gate g WHERE g.token=? AND g.contest_id=? AND g.part=? AND g.expires_at>?)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=?)
    AND EXISTS(SELECT 1 FROM xile_ref_receipt_proof r JOIN xile_new_referendum_progress p USING(election_id,source,part)
      WHERE r.election_id=? AND r.source='political-npc' AND r.part=?
        AND r.progress_digest=? AND p.digest=r.progress_digest AND r.signer_key_id=?)`,
   digest,b.id,part.part,b.commitment,b.manifest,keyId,token,b.id,part.part,clock.serverMs,b.id,b.id,part.part,digest,keyId),
   q(p,`UPDATE xile_npc_v2_count_gate SET expires_at=0 WHERE token=? AND EXISTS(
    SELECT 1 FROM xile_npc_v2_count_cursor WHERE contest_id=? AND next_part=? AND last_digest=?)`,token,b.id,part.part+1,digest)
  ]);
  need(result?.length===2&&result.every(r=>r.success===true),'checkpoint-unconfirmed');
  return result[0].meta.changes===1&&result[1].meta.changes===1;
 }
 return Object.freeze({basis,cursor,claim,current,finish});
}

export function newNpcV2ReceiptSigner(keyId,privateKey){
 need(is(ID,keyId)&&privateKey?.type==='private'&&privateKey.extractable===false
  &&privateKey.algorithm?.name==='Ed25519'&&privateKey.usages?.includes('sign'),'dedicated-nonextractable-signer-required');
 return Object.freeze({keyId,async sign(body){
  need(body?.source==='political-npc','not-npc-receipt');
  const signature=hex(await crypto.subtle.sign('Ed25519',privateKey,referendumReceiptBytes(body,keyId)));
  return {format:'xile-referendum-receipt/1',keyId,signature,body};
 }});
}

// Internal bounded tick only; invoke with an allowlisted scheduled contest ID.
// Meter quantities are conservative configured units, not AWS/CF billing claims.
export function newNpcV2CountRunner({store,readClock,readBudget,entropy,model,readFrozenRoll,readVerifiedShard,readVerifiedMemory,signer,ingest,ballotVault,leaseMs=90_000}={}){
 need(['basis','cursor','claim','current','finish'].every(k=>typeof store?.[k]==='function')
  &&[readClock,readBudget,entropy?.loadForCount,model?.prepare,readFrozenRoll,readVerifiedShard,readVerifiedMemory,signer?.sign,ingest].every(f=>typeof f==='function')
  &&(ballotVault===undefined||typeof ballotVault?.seal==='function')&&is(ID,signer.keyId)&&int(leaseMs,1000,300_000),'trusted-runtime-required');
 async function clock(){
  const c=await readClock();
  need(c?.rate===50&&int(c.worldMs,1)&&int(c.serverMs,1,CLOCK_MAX-300000)&&int(c.revision,1),'invalid-world-clock');
  return c;
 }
 return async function tick(id){
  need(is(ID,id),'invalid-contest-id');
  const [b,t]=await Promise.all([store.basis(id),clock()]);
  if(!b||!closed(b,t))return {status:'not-counting'};
  const next=await store.cursor(b);
  if(next===b.plan.length)return {status:'complete'};
  const part=b.plan[next],cap=await readBudget({part:next,potentialRows:part.count,serverMs:t.serverMs});
  if(!(cap?.enabled===true&&int(cap.units,part.count,100_000_000)&&int(cap.maxUnits,cap.units,10_000_000_000)
   &&int(cap.validUntil,t.serverMs+leaseMs)&&cap.utcDay===day(t.serverMs)))return {status:'budget-unavailable'};
  const token=hex(crypto.getRandomValues(new Uint8Array(16))),leaseDeadline=t.serverMs+leaseMs,keyId=signer.keyId;
  const claim=await store.claim({b,part,clock:t,budget:cap,token,leaseMs,keyId});
  if(claim?.status!=='claimed')return {status:claim?.status==='key-mismatch'?'key-mismatch':'deferred'};
  // On interruption the lease expires and the next attempt recomputes identically
  // from pins. Do not recycle budget or prematurely clear an ambiguous lease.
  try {
   async function stillOwned(){
    const nextClock=await clock();
    return nextClock.serverMs>=t.serverMs&&nextClock.serverMs<leaseDeadline&&nextClock.worldMs>=t.worldMs
      &&nextClock.revision===t.revision&&await store.current({b,part,clock:nextClock,token})?nextClock:null;
   }
   if(!await stillOwned())return {status:'lease-lost'};
   const sealed=await entropy.loadForCount(id,b.commitment), frozen=await model.prepare(sealed);
   need(frozen?.contestId===id&&frozen.commitment===b.commitment&&frozen.registry===b.registry
    &&frozen.population===b.population&&int(frozen.frozenWorldMs,b.snapshotAt,b.frozenAt)
    &&[frozen.snapshotRoot,frozen.identityRoot,frozen.authorityPin].every(x=>is(H,x)),'sealed-entropy-basis-mismatch');
   const keys=Object.freeze({id,manifest:b.manifest,commitment:b.commitment,part:part.part,first:part.first,count:part.count,registered:part.registered,
    snapshotWorldMs:frozen.frozenWorldMs,snapshotRoot:frozen.snapshotRoot,identityRoot:frozen.identityRoot,authorityPin:frozen.authorityPin,...(frozen.sourceContext?{snapshotClockRevision:frozen.sourceContext.clockRevision}:{})});
   const proof=await readFrozenRoll(keys);
   need(proof?.verified===true&&Object.entries(keys).every(([k,v])=>proof[k]===v)&&is(H,proof.rollRoot),'unverified-frozen-roll-part');
   if(!await stillOwned())return {status:'lease-lost'};
   let archive;
   const body=await createNpcV2Receipt({frozen,shard:{...part,rollRoot:proof.rollRoot},readVerifiedShard,readVerifiedMemory,
    gameNow:async()=>{const c=await stillOwned();need(c,'count-lease-lost');return c.worldMs;},closesAt:b.closesAt,closedAt:b.closedAt,
    capturePrivateBallots:ballotVault?async payload=>{archive=await ballotVault.seal(payload);}:undefined});
   const envelope=await signer.sign(body);
   if(!await stillOwned())return {status:'lease-lost'};
   const ack=await ingest(envelope,archive);
   need(typeof ack?.accepted==='boolean'&&is(H,ack.digest),'invalid-ingest-confirmation');
   const last=await stillOwned();
   if(!last)return {status:'lease-lost'};
   return await store.finish({b,part,clock:last,token,digest:ack.digest,keyId})
    ?{status:'checkpointed',part:part.part,replayed:!ack.accepted}:{status:'checkpoint-unconfirmed'};
  }catch{
   // No seed, credentials, signature, vote direction or adapter error leaves the worker.
   return {status:'retry-pending',part:part.part};
  }
 };
}

