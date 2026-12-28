import {familyCivilFence} from './world63-family-mobility-roster.mjs';
import {verifiedNonEarner} from './world63-family-mobility-rights.mjs';
import {FamilyOfferDeclined} from './world63-family-mobility-declined.mjs';
// Private read shared by the original market and the national assessment.
// Calling code verifies the closed payroll interval. No missing period is
// turned into salary. An empty complete interval is a real zero.
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const day=86400000;
const ok=(v,msg='家庭实际工资期间不可用')=>{if(!v)throw Error(msg)};

// Only receipts in a complete approved interval count. Household savings,
// sale proceeds, trial budgets, transfers and loan principal are not wages.
export async function readFamilyWagePeriod(db,family,terms){
 familyCivilFence(db,family); // Verify the caller supplied the actual frozen roster for this DB.
 const q=family;
 ok(Number.isSafeInteger(terms?.from)&&terms.from>=q.epochAt&&Number.isSafeInteger(terms.closedAt)&&
   terms.closedAt<=q.worldMs&&q.worldMs-terms.closedAt<31*day&&
   terms.closedAt-terms.from>=28*day&&terms.closedAt-terms.from<=31*day);
 const receipts=[],dependants=[];
 for(const m of family.members){
  const npc=m.sourceKind==='generated-npc';
  const actor=npc?(await read(db,`SELECT principal_key k FROM society_npc_economic_principals
   WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=?`,
   q.epochId,q.epochAt,m.ordinal,m.cid,m.generation))?.k:m.sourceKey;
  const changes=await read(db,`SELECT 1 changed FROM society_pop_events WHERE epoch_id=? AND epoch_at=?
    AND ordinal=? AND event_type='household' AND world_ms>? LIMIT 1`,q.epochId,q.epochAt,m.ordinal,terms.from);
  ok(!changes,'家庭构成在结算期内已变更');
  if(npc&&!actor&&Number.isSafeInteger(m.age)&&m.age>=0&&m.age<18){
   const period=await verifiedNonEarner(db,q,m,terms);
   if(!period)throw new FamilyOfferDeclined('未开户成员当期收入待核实');
   dependants.push({ordinal:m.ordinal,period});
   continue;
  }
  ok(actor);
  const {results}=await db.prepare(`SELECT r.request_id,r.command,r.delta,r.version FROM society_receipts r
    INDEXED BY world63_family_monthly_receipts_v1 WHERE actor=? AND world_ms>=? AND world_ms<?
    AND version<=? AND delta<>0 ORDER BY world_ms,version LIMIT 2049`)
   .bind(actor,terms.from,terms.closedAt,q.worldVersion).all();
  ok(results.length<=2048);
  for(const r of results){
   if(r.delta<=0)continue;
   if(npc){
    if(r.command!=='npc-wage')continue;
    ok(await read(db,`SELECT 1 ok FROM society_npc_economic_authorizations WHERE principal_key=? AND request_id=?
      AND kind='npc-wage' AND delta=? AND world_version=?`,actor,r.request_id,r.delta,r.version-1));
   }else{
    let action;
    try{action=JSON.parse(r.command)}catch{continue}
    if(!['pay','dutyPay','handover','cancel'].includes(action?.type)&&!(action?.type==='quit'&&action.settle===true))continue;
   }
   ok(Number.isSafeInteger(r.delta));
   receipts.push({id:JSON.stringify([m.ordinal,r.request_id]),cid:m.cid,generation:m.generation,
    kind:'payroll',amount:r.delta,verified:true,committed:true});
  }
 }
 return {unit:'game-month',periodComplete:true,closedAt:terms.closedAt,receipts,...(dependants.length?{dependants}:{})};
}
