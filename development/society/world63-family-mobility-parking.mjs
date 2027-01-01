import {towns} from '../../site/city2d-jobs.js';
import {readFamilyParking} from './world63-family-mobility-rights.mjs';
import {charges} from './world63-family-mobility-parking-schema.mjs';
import {readFamily,familyCivilFence,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';

export const familyParkingPaymentOffice=Symbol('verified individual NPC parking expense');
const rights='world63_family_vehicle_rights_v1';
const one=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const need=v=>{if(!v)throw Error('车位账单、授权或账户已变更')};
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,'0')).join('');
const owner=`r.epoch_id=? AND r.epoch_at=? AND r.household_id=? AND r.domain='parking'
 AND r.ordinal=? AND r.cid=? AND r.generation=? AND r.manifest_id=?`;
const args=q=>[q.epochId,q.epochAt,q.householdId,q.ordinal,q.cid,q.generation,q.manifestId];
const open=`${owner} AND r.issued_ms<=? AND json_extract(r.details,'$.tariff.payBy')>?
 AND NOT EXISTS(SELECT 1 FROM ${charges} c WHERE c.evidence=r.evidence OR c.bill=json_extract(r.details,'$.tariff.bill'))
 AND NOT EXISTS(SELECT 1 FROM ${rights} n WHERE n.epoch_id=r.epoch_id AND n.epoch_at=r.epoch_at
  AND n.domain=r.domain AND n.resource=r.resource AND n.revision>r.revision)`;

async function inspect(db,q,row){
 const {city,model}=JSON.parse(row.details);
 const right=await readFamilyParking(db,{...q,city,map:q.world??q.map},row.resource,model);
 return right?.ref===row.evidence&&right.tariff?.payee==='treasury'&&right.tariff.payBy>q.worldMs?right:null;
}
async function guardedFamily(db,q,kind){
 const family=await readFamily(db,q);
 const m=family?.members.find(x=>x.ordinal===q.ordinal&&x.cid===q.cid&&x.generation===q.generation);
 need(m&&m.sourceKind===kind&&m.age>=18&&m.lifeState==='active'&&m.stateHash===q.stateHash);
 if(q.eventFamily)need(sameFamilySnapshot(db,q.eventFamily,family));
 if(kind==='player')need(m.sourceKey===q.uid);
 else need(family.members.every(x=>x.sourceKind==='generated-npc'));
 return family;
}
// A single guarded insert posts the original receipt, debits the approved
// account and credits treasury. Never retry as a new request after a race.
async function settle(db,q,family,right,actor,kind,consent,deposit,reserve){
 const {bill,amount}=right.tariff;
 need(nat(deposit)&&nat(reserve)&&deposit-amount>=reserve);
 const request='family-park-'+await digest([kind,actor,consent,right.ref,bill,amount,reserve]);
 const civil=familyCivilFence(db,family);
 const result=await one(db,`INSERT INTO ${charges} VALUES(
  CASE WHEN (${civil.sql}) THEN ? END,?,?,?,?,?,?,?,?,?,?) RETURNING evidence`,
  ...civil.bind,right.ref,bill,actor,request,consent,kind,amount,reserve,deposit,q.worldVersion+1,q.worldMs);
 need(result?.evidence===right.ref);
}

export async function playerParkingQuotes(db,q){
 const {results}=await db.prepare(`SELECT r.evidence,r.details,r.resource FROM ${rights} r WHERE ${open}
  ORDER BY json_extract(r.details,'$.tariff.payBy'),r.evidence LIMIT 8`).bind(...args(q),q.worldMs,q.worldMs).all();
 if(!results.length)return [];
 await guardedFamily(db,q,'player');
 const quotes=[];
 for(const row of results){
  const r=await inspect(db,q,row);
  if(!r)continue;
  const {amount,payBy,publicCode}=r.tariff;
  const actionRef=await digest(['parking-fee-v1',...args(q),q.uid,q.stateHash,r.ref,r.key,r.tariff,r.until]);
  const view=Object.freeze({actionRef,amount,town:towns[r.city],publicCode,
   payWithin:payBy-q.worldMs,remaining:r.until-q.worldMs});
  quotes.push({view,async pay(ref){
   need(ref===actionRef);
   const family=await guardedFamily(db,q,'player');
   const b=await one(db,'SELECT deposit FROM bank_accounts WHERE user_id=? AND frozen=0',q.uid);
   await settle(db,q,family,r,q.uid,'player','player:'+actionRef,b?.deposit,0);
  }});
 }
 return quotes;
}

export async function parkingReplay(db,q,actionRef){
 return !!await one(db,`SELECT 1 FROM ${charges} c JOIN ${rights} r USING(evidence)
  JOIN society_receipts s USING(actor,request_id)
  WHERE ${owner} AND c.actor=? AND c.kind='player' AND c.consent=? AND s.delta=-c.amount
   AND s.version=c.version AND s.command='family-vehicle-parking'`,...args(q),q.uid,'player:'+actionRef);
}

// The signed parking operator cannot consent to a bank debit. A separate
// approved expense must name this exact right, bill, amount and reserve.
export async function payNpcParking(db,q,proof,authority){
 need(authority===familyParkingPaymentOffice&&proof?.verified===true&&proof.consent===true&&
  proof.budgetApproved===true&&proof.payee==='treasury'&&proof.sourceKind==='generated-npc'&&
  nat(proof.protectedReserve)&&nat(proof.amount)&&proof.amount>0&&typeof proof.evidence==='string'&&
  typeof proof.bill==='string'&&typeof proof.receipt==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(proof.receipt)&&
  args(q).every((v,i)=>v===args(proof)[i])&&q.worldVersion===proof.worldVersion&&q.worldMs===proof.worldMs);
 const consent='npc:'+proof.receipt;
 const posted=async()=>!!await one(db,`SELECT 1 FROM ${charges} c JOIN ${rights} r USING(evidence)
  JOIN society_receipts s USING(actor,request_id)
  WHERE ${owner} AND c.evidence=? AND c.bill=? AND c.kind='generated-npc' AND c.consent=?
   AND c.amount=? AND c.reserve=? AND s.command='npc-vehicle-parking' AND s.delta=-c.amount AND s.version=c.version`,
  ...args(q),proof.evidence,proof.bill,consent,proof.amount,proof.protectedReserve);
 if(await posted())return {replayed:true};
 try{
  const row=await one(db,`SELECT r.* FROM ${rights} r WHERE ${open} AND r.evidence=?`,
   ...args(q),q.worldMs,q.worldMs,proof.evidence);
  need(row);
  const right=await inspect(db,q,row);
  need(right&&right.tariff.bill===proof.bill&&right.tariff.amount===proof.amount);
  const family=await guardedFamily(db,q,'generated-npc');
  const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  need(v.ok&&v.nativeMarketAccount&&v.worldVersion===q.worldVersion&&v.worldMs===q.worldMs);
  await settle(db,q,family,right,v.principalKey,'generated-npc',consent,v.deposit,proof.protectedReserve);
  return {replayed:false};
 }catch(error){
  if(await posted())return {replayed:true};
  throw error;
 }
}
