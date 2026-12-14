import {assertC38SchedulerBudget,c38AttemptState} from './official-c38-ops-provider.mjs';
import {C38_LOCAL_CEILING,localC38ScheduleReady} from './official-c38-local-lane.mjs';
// Dedicated scheduled-only Worker. No fetch handler or public route. Bind only
// the three named C38Counter entrypoints, never their default challenge endpoint.
// No XILE_DB, personal data, private signing keys or ballot values required.
// UTC scheduler and quota timing are intentionally separate from 50x game time.
import {ledger,LIMITS,FRESH_MS} from '../../v40/budget/ops/quota-reservations.mjs';
import {newCanonicalPublicationClock} from './publication-gate.mjs';
import {contest,epoch,hash,need} from './official-custody-wire.mjs';
const out=status=>Object.freeze({status});
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const bindings=['XILE_COUNTER_CERTIFIER','XILE_COUNTER_PLAYER','XILE_COUNTER_POLITICAL_NPC'];
const sql=`SELECT e.id,e.chunks,c.next_part,
 CASE WHEN e.closed_by_ms IS NULL THEN 'close'
      WHEN NOT EXISTS(SELECT 1 FROM xile_ref_receipt_proof p WHERE p.election_id=e.id AND p.source='player' AND p.part=0) THEN 'player'
      WHEN coalesce(c.next_part,0)<e.chunks THEN 'npc'
      ELSE 'certify' END AS step
 FROM xile_new_referendum e
 JOIN xile_ref_publication_seal s ON s.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_owner_custody g ON g.election_id=e.id
 JOIN xile_ref_owner_plan o ON o.election_id=e.id
 LEFT JOIN xile_npc_v2_count_cursor c ON c.contest_id=e.id
 WHERE e.id GLOB 'c38-ref-*' AND e.rule='xile-next-referendum-equal-v1'
 AND e.end_ms<=? AND a.closes_at_game_ms=e.end_ms AND e.chunks BETWEEN 500 AND 2000
 AND s.clock_revision=? AND a.clock_revision=s.clock_revision AND a.utc_at_anchor=? AND a.world_at_anchor=?
 AND g.build_digest=? AND g.trust_root=? AND g.expires_utc_ms>?
 AND g.commitment=e.commitment AND g.registry=e.registry AND s.plan_digest=o.plan_digest AND a.plan_digest=o.plan_digest
 AND (c.contest_id IS NULL OR (c.commitment=e.commitment AND c.manifest=a.npc_manifest AND c.next_part<=e.chunks))
 AND NOT EXISTS(SELECT 1 FROM xile_ref_certificate y WHERE y.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked v WHERE v.election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked n WHERE n.contest_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired t WHERE t.target='trust-root' AND t.digest=g.trust_root)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired t WHERE t.target='approval-epoch' AND t.digest=g.approval_epoch)
 ORDER BY e.end_ms,e.id LIMIT 32`;
// The selector is only a hint. The receiving role revalidates the grant,
// registered signers, true close, revocations and all evidence independently.
function guard(env,local){
 const dbs=[env.XILE_ELECTION_DB,env.XILE_WORLD_DB,...(local?[]:[env.XILE_OPS_DB])];
 need(env.ENVIRONMENT==='production'&&env.XILE_C38_SCHEDULE==='enabled'&&
  hash(env.BUILD_DIGEST)&&hash(env.TRUST_ROOT)&&!env.XILE_DB&&!env.CUSTODY_ED25519_PKCS8&&
  !env.OWNER_APPROVAL_ED25519_PKCS8&&!env.XILE_PLAYER_ROLL_HMAC_HEX&&
  new Set(dbs).size===dbs.length&&dbs.every(db=>typeof db?.prepare==='function')&&
  new Set(bindings.map(k=>env[k])).size===3&&bindings.every(k=>typeof env[k]?.advance==='function'),'schedule-isolation');
}
function fresh(x,now){
 return x?.freshness==='fresh'&&['ok','warn'].includes(x.level)&&
  [x.at,x.observedAt,x.coveredThrough,x.periodEnd].every(epoch)&&
  x.coveredThrough<=x.observedAt&&x.observedAt<=x.at&&x.at<=now&&now-x.coveredThrough<FRESH_MS&&
  x.periodEnd>now&&Object.keys(LIMITS).every(k=>Number.isSafeInteger(x.projected?.[k])&&
    x.projected[k]>=0&&x.projected[k]<LIMITS[k]*0.80);
}
const next={close:0,player:1,npc:2,certify:0};
const good={close:['closed'],player:['player-recorded','player-replayed'],npc:['npc-recorded','npc-recorded-bounded'],certify:['certified']};
export async function advancePrivateC38Schedule(env,scheduledTime,expression){
 try{
  const local=env?.XILE_C38_COST_MODE===C38_LOCAL_CEILING;
  guard(env,local);
  need(epoch(scheduledTime)&&scheduledTime<=Date.now()&&Date.now()-scheduledTime<300000,'stale-trigger');
  // No ledger signing secret is bound here. Only the external trusted billing
  // ingestor can update usage; this entrypoint has no snapshot ingest path.
  const bounded=env.XILE_C38_COST_MODE==='held-ceiling-v1';
  let budget;
  if(local)await localC38ScheduleReady(env,scheduledTime,expression);
  else{
   if(bounded)await assertC38SchedulerBudget(env,target=>env.XILE_C38_LIMITS.readPlatform(target));
   budget=ledger(primary(env.XILE_OPS_DB),env.XILE_OPS_ACCOUNT);
   const account=await budget.status();
   if(!fresh(account,Date.now()))return out('budget-unavailable');
  }
  const t=await newCanonicalPublicationClock(env.XILE_WORLD_DB)();
  need(t?.rate===50&&Number.isSafeInteger(t.revision)&&t.revision>0&&
    [t.worldMs,t.serverMs,t.anchorWorldMs,t.anchorServerMs].every(epoch)&&
    t.serverMs>=t.anchorServerMs&&t.worldMs===t.anchorWorldMs+50*(t.serverMs-t.anchorServerMs),'clock');
  const list=await primary(env.XILE_ELECTION_DB).prepare(sql)
    .bind(t.worldMs,String(t.revision),t.anchorServerMs,t.anchorWorldMs,env.BUILD_DIGEST,env.TRUST_ROOT,t.serverMs).all();
  need(list?.success===true&&Array.isArray(list.results)&&list.results.length<=32,'selector');
  if(!list.results.length)return out('idle');
  const row=list.results[Math.floor(scheduledTime/60000)%list.results.length];
  need(contest(row.id)&&Object.hasOwn(next,row.step),'bad-contest');
  if(row.step==='npc'&&!local){
   // Unsettled reservations are not a reason to rerun a counted part or
   // guess an amount. Only a reconciled authority may resolve them.
   const job='civic2:'+row.id+':'+(row.next_part??0)+':';
   const states=await Promise.all([0,1].map(i=>bounded?
    c38AttemptState(env.XILE_OPS_DB,env.XILE_OPS_ACCOUNT,budget,job+i):budget.state(job+i)));
   if(states.includes('checkpointed'))return out('metering-reconciliation');
   if(states.includes('running'))return out('metering-reconciliation');
   if(states.every(x=>['finished','released','expired'].includes(x)))return out('attempts-exhausted');
  }
  // One invocation, one private call, at most one cursor transition.
  const result=await env[bindings[next[row.step]]].advance(row.id);
  if(good[row.step].includes(result?.status))return out(result.status);
  if(['metering-reconciliation','metered-overage'].includes(result?.status))return out(result.status);
  return out('deferred');
 }catch{return out('unavailable');}
}
export default {async scheduled(controller,env){
 const result=await advancePrivateC38Schedule(env,controller.scheduledTime);
 if(!['idle','closed','player-recorded','player-replayed','npc-recorded','npc-recorded-bounded','certified'].includes(result.status))
  throw Error('c38-private-schedule:'+result.status);
}};
