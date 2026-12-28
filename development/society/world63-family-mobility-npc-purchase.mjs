// Internal scheduler only. A pending trip is not a sale. The NPC must
// reach the real counter and remain there through the bank transaction.
import {readMarketSelection,marketFence,takeStock,familyMarketOffice} from './world63-family-mobility-market.mjs';
import {familyCivilFence} from './world63-family-mobility-roster.mjs';
import {quoteDealerFunding,openDealerNote} from './world63-family-mobility-credit.mjs';
import {familyTrade} from './world63-family-mobility.mjs';
import {npcDealerFoot} from './world63-family-mobility-npc-walk.mjs';
import {writeState} from './storage.mjs';

export const familyNpcBuyer=Symbol('approved NPC market scheduler');
const requireValid=x=>{if(!x)throw Error('NPC 购车证据无效')};
const read=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
async function settled(db,q,approval){
 const row=await read(db,`SELECT r.version,r.delta,a.epoch_id,a.epoch_at,a.cid,a.generation,p.ordinal FROM
  world63_family_stock_sales_v1 s JOIN world63_family_vehicle_checkout_v1 a USING(actor,request_id)
  JOIN society_receipts r USING(actor,request_id)
  JOIN society_npc_economic_principals p ON p.principal_key=s.actor
  WHERE s.approval=? AND r.command='npc-vehicle-buy'`,approval);
 if(!row)return null;
 requireValid(row.epoch_id===q.epochId&&row.epoch_at===q.epochAt&&row.cid===q.cid&&
  row.generation===q.generation&&row.ordinal===q.ordinal);
 return {ok:true,replayed:true,version:row.version,delta:row.delta};
}
function prepareNpcSale(db,s,foot){
 const {context:q,family,state,npc:v,chosen:c,plan,approval,deposit,service}=s;
 const {uid,epochId,epochAt,householdId,worldVersion,worldMs}=q;
 const request='family-npc-'+c.quoteRef;
 requireValid(v?.principalKey===uid&&v.current.attendance?.duty!=='on-duty');
 const dealer=state.districts[q.city],p=s.payment;
 if(p)requireValid(p.kind==='dealer'&&Number.isSafeInteger(dealer.dealer)&&dealer.dealer>=p.principal+p.floor);
 const price=familyTrade(state,{...q,family},c.order);
 // The lender advances only its existing cash. Full purchase taxes and
 // title price remain on the native invoice. No deposit is manufactured.
 if(p)dealer.dealer-=p.principal;
 const delta=price+(p?.principal??0);
 const car=state.people[uid].caravan;
 requireValid(price===-c.total&&delta<0&&deposit+delta>=(p?.reserve??0)&&car.vehicleParking.key===c.delivery&&car.model===c.model&&
  Number.isSafeInteger(state.treasury)&&state.treasury>=0&&Number.isSafeInteger(state.districts[q.city].dealer)&&
  state.districts[q.city].dealer>=0);
 const civil=familyCivilFence(db,family),market=marketFence(q,s);
 const auth=db.prepare(`INSERT INTO world63_family_npc_orders_v1 VALUES(
  CASE WHEN (${civil.sql}) AND (${market.sql}) AND (${foot.sql}) THEN ? END,
  ?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...civil.bind,...market.bind,...foot.bind,
  uid,request,approval,worldVersion,worldMs,v.memberRevision,v.memberHash,v.actorRevision,v.actorRaw,deposit,-delta,
  JSON.stringify(car),foot.arrival);
 const posting=db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(uid,request,'npc-vehicle-buy',delta,worldVersion+1,worldMs);
 // Only the canonical district lot, serial and treasury are written by
 // writeState. The original typed actor is updated by the bank trigger.
 const writes=writeState(db,{...state,people:{},firms:[]},worldVersion+1);
 const audit=db.prepare(`INSERT INTO world63_family_vehicle_checkout_v1 VALUES(
  ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,(SELECT json_extract(p.actor_json,'$.caravan.vehicleInstanceId')
  FROM society_npc_economic_principals p JOIN bank_accounts b ON b.npc_principal_key=p.principal_key
  JOIN society_world w ON w.singleton=1 AND w.version=? JOIN society_receipts r ON r.actor=p.principal_key
  WHERE p.principal_key=? AND r.request_id=? AND r.delta=? AND r.version=w.version AND r.world_ms=?
   AND p.actor_revision=? AND b.deposit=? AND b.frozen=0
   AND json_extract(p.actor_json,'$.caravan.vehicleInstanceId')=?
   AND json_extract(p.actor_json,'$.caravan.vehicleParking.key')=?))`)
  .bind(uid,request,epochId,epochAt,householdId,v.cid,v.generation,c.quoteRef,plan.basisRef,
   plan.householdRevision,service,plan.necessitySlot,c.bayRightRef,c.operatingEstimateRef,c.model,c.total,
   worldVersion+1,uid,request,delta,worldMs,v.actorRevision+1,deposit+delta,car.vehicleInstanceId,c.delivery);
 const batch=[auth,posting,...writes,audit,takeStock(db,s,uid,request)];
 if(p)batch.push(openDealerNote(db,s,request,car));
 return {batch,delta,version:worldVersion+1};
}
// Complete the expensive monthly ledger and household inspection before
// the final arrival sample. A ticket is local to this database and world
// head. All mutable evidence is fenced again inside the actual posting.
export async function stageNpcPurchase(db,q,approval,authority){
 requireValid(authority===familyNpcBuyer&&typeof approval==='string'&&approval.length<=128);
 const saved=await settled(db,q,approval);
 if(saved)return {confirm:async()=>saved};
 try{
  const s=await readMarketSelection(db,q,approval,familyMarketOffice,args=>quoteDealerFunding(db,q,args));
  requireValid(s.npc&&s.npc.current.attendance?.duty!=='on-duty');
  const confirm=async()=>{
   try{
    const foot=await npcDealerFoot(db,s.context,s.chosen.model);
    const {batch,delta,version}=prepareNpcSale(db,{...s,state:structuredClone(s.state)},foot);
    await db.batch(batch);
    return {ok:true,replayed:false,version,delta};
   }catch(error){
    const prior=await settled(db,q,approval);
    if(prior)return prior;
    throw error;
   }
  };
  return Object.freeze({confirm});
 }catch(error){
  const prior=await settled(db,q,approval);
  if(prior)return {confirm:async()=>prior};
  throw error;
 }
}
export async function purchaseForNpc(db,q,approval,authority){
 const ticket=await stageNpcPurchase(db,q,approval,authority);
 return ticket.confirm();
}
