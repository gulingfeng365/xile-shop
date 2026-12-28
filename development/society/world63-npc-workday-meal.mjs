// Isolated typed-account checkout for an off-duty employee at the employer's
// bakery. Requires a current counter encounter and a spending decision from
// the server owner. Never infer consent, presence or a discount from a job.
import {quote} from './model.mjs';
import {formalNpcEconomyPrincipalAuthority,readFormalNpcPrincipal} from './world63-formal-npc-economy-principal.mjs';

export const mealOwner=Symbol('isolated NPC checkout');
const fail=code=>({ok:false,code});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const first=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const receiptSQL=`SELECT r.delta,r.world_ms,a.firm_key FROM society_receipts r
 JOIN society_npc_economic_authorizations a ON a.principal_key=r.actor AND a.request_id=r.request_id
 WHERE r.actor=? AND r.request_id=? AND r.command='npc-meal' AND a.kind=r.command AND a.delta=r.delta`;

export async function buyWorkdayMeal(db,q,readCounter,authority){
 if(authority!==mealOwner||typeof readCounter!=='function'||!nat(q?.day)||typeof q.firmKey!=='string')
  return fail('meal-scope');
 try{
  q={...q};
  const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  if(!v.ok||!v.nativeMarketAccount||v.cid!==q.cid||v.generation!==q.generation)return fail('account-changed');
  const id='meal:'+q.day;
  const old=await first(db,receiptSQL,v.principalKey,id);
  if(old)return old.firm_key===q.firmKey?{ok:true,replayed:true,delta:old.delta}:fail('day-conflict');
  const a=v.current.attendance,j=v.current.occupation;
  if(!a||a.duty!=='off-duty'||a.assignmentId!==j?.assignmentId||j.sector!==6||
     a.revision!==v.memberRevision||a.worldMs>v.worldMs||!a.siteId||
     q.day!==Math.floor((v.worldMs+28800000)/86400000))return fail('not-off-duty');
  const row=await first(db,`SELECT f.body,f.revision,json_extract(w.body,'$.tick') tick
   FROM society_entities f JOIN society_world w ON w.singleton=1 AND w.version=?
   WHERE f.kind='firms' AND f.entity_id=? AND json_extract(w.body,'$.now')=?`,
   v.worldVersion,q.firmKey,v.worldMs);
  if(!row||!nat(row.tick))return fail('stale-shop');
  const firm=JSON.parse(row.body);
  if(firm.sector!==6||firm.open!==true||firm.sealed||!nat(firm.stock)||!firm.stock||!nat(firm.cash))
   return fail('store-unavailable');
  const price=quote(firm);
  if(!nat(price)||!price||!nat(firm.cash+price)||v.deposit<price)return fail('insufficient-funds');
  const expected=Object.freeze({epochId:v.epochId,epochAt:v.epochAt,ordinal:v.ordinal,cid:v.cid,
   generation:v.generation,memberRevision:v.memberRevision,assignmentId:a.assignmentId,siteId:a.siteId,
   worldVersion:v.worldVersion,worldMs:v.worldMs,firmKey:q.firmKey,firmRevision:row.revision,price,day:q.day});
  const proof=await readCounter(expected);
  if(!proof||proof.source!=='committed-bakery-counter'||proof.present!==true||proof.consent!==true||
     typeof proof.receiptId!=='string'||!proof.receiptId.trim()||proof.receiptId.length>160||
     !Object.keys(expected).every(k=>proof[k]===expected[k]))return fail('counter-required');
  // The callback is a locator, never proof on its own. The receipt
  // trigger checks this view again inside the atomic write batch.
  const receiptId=proof.receiptId;
  const current=await first(db,`SELECT 1 ok FROM npc_meal_current_counter
   WHERE receipt_id=? AND principal_key=? AND price=? AND firm_key=? AND firm_revision=?
    AND world_version=? AND world_ms=?`,receiptId,v.principalKey,price,q.firmKey,row.revision,v.worldVersion,v.worldMs);
  if(!current)return fail('counter-required');
  // D1 binds JS numbers as REAL. Preserve integer JSON types so the
  // trigger can compare the exact canonical actor and merchant updates.
  const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
  // All mutations use the original typed post trigger. Never retry a failed
  // batch here: the next event must reconcile its deterministic receipt.
  await db.batch([
   stmt(`INSERT INTO society_npc_economic_authorizations VALUES(?,?,?,'npc-meal',?,?,?,?,?,?,?,
    json_set(?,'$.lastMealDay',CAST(? AS INTEGER)),?,?,?,json_set(?,'$.stock',CAST(? AS INTEGER),'$.cash',CAST(? AS INTEGER),'$.lastCustomer',CAST(? AS INTEGER)))`,
    v.principalKey,id,'npc-meal:'+receiptId,-price,v.worldVersion,v.worldMs,v.memberRevision,v.memberHash,
    v.actorRevision,v.actorRaw,v.actorRaw,q.day,q.firmKey,row.revision,row.body,row.body,firm.stock-1,firm.cash+price,row.tick),
   stmt("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES(?,?,'npc-meal',?,?,?)",
    v.principalKey,id,-price,v.worldVersion+1,v.worldMs),
   stmt('UPDATE society_world SET version=version+1 WHERE singleton=1 AND version=?',v.worldVersion)
  ]);
  return {ok:true,replayed:false,delta:-price};
 }catch{return fail('meal-outcome-unconfirmed')}
}

// One NPC decision per existing counter visit. The visitor is obtained from
// the private receipt, never supplied by an HTTP client. No visit creation.
// A lost response resumes from the same daily sale or the same visit choice.
export async function advanceWorkdayMeal(db,visitId,authority){
 if(authority!==mealOwner||typeof visitId!=='string'||!visitId.trim()||visitId.length>160)
  return fail('meal-scope');
 try{
  const visit=await first(db,`SELECT t.*,p.epoch_id,p.epoch_at,p.ordinal,p.cid,p.generation,
    d.receipt_id,d.consent,d.price
    FROM npc_meal_visits t JOIN society_npc_economic_principals p USING(principal_key)
    LEFT JOIN npc_meal_decisions d USING(visit_id,principal_key) WHERE t.visit_id=?`,visitId);
  if(!visit||visit.present!==1)return fail('counter-required');
  const day=Math.floor((visit.world_ms+28800000)/86400000);
  const q={epochId:visit.epoch_id,epochAt:visit.epoch_at,ordinal:visit.ordinal,cid:visit.cid,
   generation:visit.generation,firmKey:visit.firm_key,day};
  if(visit.consent===0)return fail('meal-declined');
  return await buyWorkdayMeal(db,q,async expected=>{
   if(expected.worldVersion!==visit.world_version||expected.worldMs!==visit.world_ms||
     expected.memberRevision!==visit.member_revision||expected.assignmentId!==visit.assignment_id||
     expected.siteId!==visit.site_id||expected.firmRevision!==visit.firm_revision)return null;
   if(!visit.receipt_id){
    // The NPC buys one affordable daily meal after work. A newer visit or
    // another decision wins. A competing decision can never be overwritten.
    const receiptId='daily-meal:'+crypto.randomUUID();
    await db.prepare(`INSERT INTO npc_meal_decisions
     SELECT ?,v.visit_id,v.principal_key,?,1 FROM npc_meal_visits v
     JOIN society_world w ON w.singleton=1 AND w.version=v.world_version AND json_extract(w.body,'$.now')=v.world_ms
     JOIN society_entities f ON f.kind='firms' AND f.entity_id=v.firm_key AND f.revision=v.firm_revision
     JOIN society_npc_economic_principals p ON p.principal_key=v.principal_key
     JOIN society_pop_members m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.ordinal=p.ordinal
     WHERE v.visit_id=? AND m.cid=p.cid AND m.generation=p.generation AND m.revision=v.member_revision
      AND json_extract(m.current_json,'$.attendance.proofReceipt')=v.attendance_proof
      AND NOT EXISTS(SELECT 1 FROM npc_meal_visits z WHERE z.principal_key=v.principal_key AND z.seq>v.seq)
      AND NOT EXISTS(SELECT 1 FROM npc_meal_decisions z WHERE z.visit_id=v.visit_id)
      AND EXISTS(SELECT 1 FROM society_npc_economic_authorizations a JOIN society_receipts r
       ON r.actor=a.principal_key AND r.request_id=a.request_id AND r.command=a.kind AND r.delta=a.delta
       WHERE a.principal_key=v.principal_key AND a.member_revision=v.member_revision AND a.firm_key=v.firm_key
        AND a.kind='npc-wage' AND a.delta>0)`).bind(receiptId,expected.price,visitId).run();
   }
   const choice=await first(db,`SELECT receipt_id,price,consent FROM npc_meal_decisions
    WHERE visit_id=? AND principal_key=?`,visitId,visit.principal_key);
   if(choice?.consent!==1||choice.price!==expected.price)return null;
   return {...expected,source:'committed-bakery-counter',present:true,consent:true,receiptId:choice.receipt_id};
  },authority);
 }catch{return fail('meal-outcome-unconfirmed')}
}
