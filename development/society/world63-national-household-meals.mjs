// Private, isolated read. A personal bakery sale proves neither intake nor
// transferable food in a household pantry. Only the checkout owner can sell.
import {national} from '../../site/city2d-grid.js';
import {quote} from './model.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {residentialGrantBytes} from './world63-residential-unit-registration.mjs';
import {createFormalHouseholdPurchaseReader,familyShoppingReadAuthority} from '../commerce/formal-household-purchase-read-core.mjs';
import {firmFoodOffer,enterpriseFoodOffer,householdShoppingNeeds,planHouseholdShopping} from '../commerce/household-shopping.mjs';

export const nationalHouseholdMealsAuthority=Symbol('private national household meals read');
const flags={readOnly:true,writes:0,authorizesPayment:false,authorizesMovement:false,consumed:null};
const fail=code=>({ok:false,code,...flags});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const pos=n=>nat(n)&&n>0;
const key=k=>typeof k==='string'&&k.length>0&&k.length<=256&&k.trim()===k;
const matches=(r,q)=>Object.entries(q).every(([k,v])=>r?.[k]===v);
const first=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',residentialGrantBytes(x))),
 n=>n.toString(16).padStart(2,'0')).join('');
const pick=({ordinal,cid,generation})=>({ordinal,cid,generation});
const dayMs=86400000,offset=28800000;

async function household(db,q,readResidence){
 const {epochId,epochAt,principalKey,memberRevision,worldVersion,worldMs,homeId}=q;
 const r=structuredClone(await readResidence(q));
 if(!matches(r,{epochId,epochAt,principalKey,memberRevision,worldVersion,worldMs,homeId,verified:true,authorizesMove:false})||
  ![r.householdId,r.proofId,r.assignmentId,r.memberDigest].every(key)||!Array.isArray(r.members)||
  !r.members.length||r.members.length>4)return null;
 const {householdId,assignmentId,memberDigest,proofId}=r;
 const members=r.members.map(pick).sort((a,b)=>a.ordinal-b.ordinal);
 if(!members.every(m=>pos(m.ordinal)&&key(m.cid)&&pos(m.generation))||
  !members.some(m=>matches(q,m))||new Set(members.map(m=>m.ordinal)).size!==members.length||
  new Set(members.map(m=>m.cid)).size!==members.length)return null;
 const row=await first(db,`SELECT a.members_json,h.manifest_id FROM world63_residential_family_assignment_v1 a
  JOIN world63_c38_initial_household_receipt_v1 h USING(epoch_id,epoch_at,household_id,batch_approval_id,member_count)
  JOIN world63_c38_allocation_manifest c ON c.epoch_id=h.epoch_id AND c.epoch_at=h.epoch_at AND c.manifest_id=h.manifest_id
  WHERE a.epoch_id=? AND a.epoch_at=? AND a.home_id=? AND a.household_id=? AND a.assignment_id=?
   AND a.member_count=? AND a.member_digest=? AND a.world_version<=? AND a.world_ms<=?
   AND a.member_count=json_array_length(h.members_json)
   AND NOT EXISTS(SELECT 1 FROM json_each(a.members_json) j WHERE NOT EXISTS(
    SELECT 1 FROM world63_c38_alias_index i JOIN json_each(h.members_json) k
     ON i.source_ordinal=json_extract(k.value,'$.sourceOrdinal') AND i.formal_ordinal=json_extract(k.value,'$.ordinal')
     AND i.formal_cid=json_extract(k.value,'$.cid') AND i.generation=json_extract(k.value,'$.generation')
    WHERE i.manifest_id=h.manifest_id AND i.origin_district=h.district AND i.formal_ordinal=json_extract(j.value,'$.ordinal')
     AND i.formal_cid=json_extract(j.value,'$.cid') AND i.generation=json_extract(j.value,'$.generation')))
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations x WHERE x.manifest_id=h.manifest_id)`,
  epochId,epochAt,homeId,householdId,assignmentId,members.length,memberDigest,worldVersion,worldMs);
 if(!row||!key(row.manifest_id))return null;
 const original=JSON.parse(row.members_json);
 if(original.length!==members.length||await hash(original)!==memberDigest||
  !members.every(m=>original.some(o=>matches(o,m))))return null;
 const pin={epochId,epochAt,householdId,manifestId:row.manifest_id,worldVersion,worldMs};
 return {pin,assignmentId,memberDigest,proofId,members};
}

// Query the immutable sale and its original evidence, never today's counter
// view. A committed receipt advances the world past the counter's version.
// A different request for the same game day makes the result ambiguous.
const saleSQL=`WITH target(k,id,lo,hi) AS (VALUES(?,?,?,?))
 SELECT p.principal_key,p.actor_revision,json_extract(p.actor_json,'$.lastMealDay') meal_day,
  (p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal AND p.cid=m.cid
   AND p.generation=m.generation AND p.principal_key=t.k AND b.user_id IS NULL AND b.frozen=0
   AND b.deposit>=0 AND b.deposit=(SELECT coalesce(sum(delta),0) FROM society_receipts WHERE actor=t.k)) typed,
  EXISTS(SELECT 1 FROM users WHERE id IN(t.k,m.cid,m.source_key)) collision,
  EXISTS(SELECT 1 FROM society_receipts WHERE actor=t.k AND command='npc-meal'
   AND world_ms>=t.lo AND world_ms<t.hi AND request_id<>t.id) other_sale,
  EXISTS(SELECT 1 FROM society_npc_economic_authorizations WHERE principal_key=t.k AND kind='npc-meal'
   AND world_ms>=t.lo AND world_ms<t.hi AND request_id<>t.id) other_auth,
  m.revision,m.state_hash,r.command,r.delta,r.world_ms,r.version,a.kind,a.proof_id,a.firm_old,
  (a.kind='npc-meal' AND r.command=a.kind AND r.delta=a.delta AND r.delta<0
   AND r.world_ms=a.world_ms AND r.world_ms>=t.lo AND r.world_ms<t.hi AND r.version=a.world_version+1
   AND a.actor_revision<p.actor_revision AND a.member_revision<=m.revision
   AND a.actor_next=json_set(a.actor_old,'$.lastMealDay',CAST((r.world_ms+28800000)/86400000 AS INTEGER))
   AND coalesce(json_extract(a.actor_old,'$.lastMealDay'),-1)<json_extract(a.actor_next,'$.lastMealDay')
   AND a.firm_next=json_set(a.firm_old,'$.stock',json_extract(a.firm_old,'$.stock')-1,
    '$.cash',json_extract(a.firm_old,'$.cash')-r.delta,'$.lastCustomer',json_extract(a.firm_next,'$.lastCustomer'))
   AND json_type(a.firm_next,'$.lastCustomer')='integer' AND json_extract(a.firm_next,'$.lastCustomer')>=0
   AND d.price=-r.delta AND d.consent=1 AND v.present=1 AND v.member_revision=a.member_revision
   AND v.firm_key=a.firm_key AND v.firm_revision=a.firm_revision
   AND v.world_version=a.world_version AND v.world_ms=a.world_ms
   AND NOT EXISTS(SELECT 1 FROM npc_meal_revocations WHERE receipt_id=d.receipt_id)
   AND EXISTS(SELECT 1 FROM society_pop_events e WHERE e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at
    AND e.ordinal=m.ordinal AND e.cid=m.cid AND e.generation=m.generation AND e.event_type='attendance'
    AND e.revision=a.member_revision AND e.next_state_hash=a.member_hash AND e.proof_id=v.attendance_proof
    AND e.world_ms<=a.world_ms AND e.world_version<=a.world_version
    AND json_extract(e.next_state_json,'$.attendance.proofReceipt')=v.attendance_proof
    AND json_extract(e.next_state_json,'$.attendance.duty')='off-duty'
    AND json_extract(e.next_state_json,'$.attendance.assignmentId')=v.assignment_id
    AND json_extract(e.next_state_json,'$.attendance.siteId')=v.site_id
    AND json_extract(e.next_state_json,'$.occupation.assignmentId')=v.assignment_id
    AND json_extract(e.next_state_json,'$.occupation.sector')=6)
   AND EXISTS(SELECT 1 FROM society_npc_economic_authorizations w JOIN society_receipts pay
    ON pay.actor=w.principal_key AND pay.request_id=w.request_id AND pay.command=w.kind AND pay.delta=w.delta
    WHERE w.principal_key=a.principal_key AND w.member_revision=a.member_revision AND w.member_hash=a.member_hash
     AND w.firm_key=a.firm_key AND w.kind='npc-wage' AND w.delta>0 AND pay.version=w.world_version+1
     AND pay.version<r.version AND pay.world_ms=w.world_ms AND pay.world_ms<=r.world_ms)) proven
 FROM target t JOIN society_pop_members m ON m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.cid=? AND m.generation=?
 JOIN society_world head ON head.singleton=1 AND head.version=? AND json_extract(head.body,'$.now')=?
  AND m.world_version<=head.version AND m.last_world_ms<=json_extract(head.body,'$.now')
 LEFT JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal
 LEFT JOIN bank_accounts b ON b.npc_principal_key=p.principal_key
 LEFT JOIN society_receipts r ON r.actor=t.k AND r.request_id=t.id
 LEFT JOIN society_npc_economic_authorizations a ON a.principal_key=t.k AND a.request_id=t.id
 LEFT JOIN npc_meal_decisions d ON d.receipt_id=substr(a.proof_id,10) AND a.proof_id='npc-meal:'||d.receipt_id
  AND d.principal_key=t.k
 LEFT JOIN npc_meal_visits v ON v.visit_id=d.visit_id AND v.principal_key=t.k`;

function outcome(row,day,q){
 if(row.collision||row.other_sale||row.other_auth)return 'unverified';
 if(!row.principal_key)return row.command==null&&row.kind==null?'no-account':'unverified';
 if(row.typed!==1||!nat(row.actor_revision)||row.meal_day!=null&&(!nat(row.meal_day)||row.meal_day>day))
  return 'unverified';
 if(row.command==null&&row.kind==null)return row.meal_day===day?'unverified':'no-purchase';
 if(row.proven!==1||row.meal_day!==day||row.version>q.worldVersion||row.world_ms>q.worldMs||
  row.world_ms<q.epochAt||!pos(-row.delta))return 'unverified';
 const f=JSON.parse(row.firm_old);
 return f?.sector===6&&f.open===true&&!f.sealed&&pos(f.stock)&&nat(f.cash)&&nat(f.cash-row.delta)&&
  quote(f)===-row.delta?'purchased':'unverified';
}

async function inspect(db,q,family,day){
 const {epochId,epochAt,worldVersion,worldMs,homeId}=q;
 const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
 if(!v.ok||!v.nativeMarketAccount||!matches(v,{...pick(q),principalKey:q.principalKey,memberRevision:q.memberRevision,
  worldVersion,worldMs}))return null;
 const start=day*dayMs-offset;
 const rows=await Promise.all(family.members.map(async member=>{
  const {ordinal,cid,generation}=member,own=q.ordinal===ordinal;
  const principal='npc-economy:'+await hash([epochId,epochAt,cid,generation]);
  const pop=own?null:await readFormalPopMember(db,{epochId,epochAt,ordinal},formalPopDurableAuthority);
  if(!own&&!matches(pop,{registeredCid:cid,registeredGeneration:generation,materialized:true,sourceKind:'generated-npc'}))return null;
  const current=own?v.current:pop.current;
  if(current?.household!==family.pin.householdId||current.homeId!==homeId||current.lifeState!=='active')return null;
  const row=await first(db,saleSQL,principal,'meal:'+day,start,start+dayMs,epochId,epochAt,ordinal,cid,generation,worldVersion,worldMs);
  if(!row||row.revision!==(own?v.memberRevision:pop.overlayRevision)||row.state_hash!==await hash(current)||
   own&&(row.typed!==1||row.collision||row.principal_key!==v.principalKey||row.actor_revision!==v.actorRevision))return null;
  const status=outcome(row,day,q);
  const purchased=status==='purchased'?true:status==='no-purchase'?false:null;
  const result={ordinal,status,purchased,paid:own&&purchased?-row.delta:null};
  const person={...member,revision:row.revision,stateHash:row.state_hash,age:current.age,lifeState:current.lifeState};
  return {result,person,actor:row.actor_revision,proof:row.proof_id,version:row.version};
 }));
 if(rows.includes(null))return null;
 return {rows,adult:nat(v.current.age)&&v.current.age>=18&&v.current.age<=130,ownBalance:v.deposit};
}

// Alternative *independent* owner input, never a retry of denied commerce
// advice. The household digest here covers current revisions, not just the
// signed occupancy at the time the home was assigned.
function signedReader(family,rows,q,day,householdDayKey,readSignedNeed,readTrustedIssuer){
 if(typeof readSignedNeed!=='function'||typeof readTrustedIssuer!=='function')return null;
 const source='formal-household-shopping-budget-owner',members=rows.map(r=>r.person);
 return async(db,pin,actor,request)=>{
  const familyDigest=await hash(members.map(m=>[m.ordinal,m.cid,m.generation,m.revision,m.stateHash,m.age,m.lifeState]));
  const scope=Object.freeze({...pin,actor,familyDigest,principalKey:q.principalKey,day,householdDayKey,homeId:q.homeId,
   assignmentId:family.assignmentId,memberDigest:family.memberDigest});
  async function verified(){
   const {payload:p,signatureHex:s}=structuredClone(await readSignedNeed(scope));
   if(!matches(p,{source,committed:true,completeHousehold:true,needVerified:true,budgetVerified:true,quoteVerified:true})||
    !key(p.issuerKeyId)||!key(p.receiptId)||
    !nat(p.from)||!nat(p.to)||p.from>q.worldMs||p.to<=q.worldMs||!p.scope||typeof p.scope!=='object'||
    await hash(p.scope)!==await hash(scope)||
    !Array.isArray(p.doors)||!p.doors.length||p.doors.length>16||typeof s!=='string'||!/^[0-9a-f]{128}$/.test(s))return null;
   const issuer=await readTrustedIssuer(p.issuerKeyId,source);
   if(issuer?.valid!==true||issuer.revoked!==false||issuer.source!==source||issuer.issuerKeyId!==p.issuerKeyId||
    !await crypto.subtle.verify('Ed25519',issuer.publicKey,Uint8Array.from(s.match(/../g),x=>parseInt(x,16)),
     residentialGrantBytes(p)))return null;
   return p;
  }
  const p=await verified();
  if(!p)return null;
  const plan=createFormalHouseholdPurchaseReader({
   readFamily:()=>({pin,members}),readBudget:()=>p.budget,readHousing:()=>p.housing,
   readMealInventory:()=>p.inventory,readPresence:()=>p.presence,readDoors:()=>p.doors,
   quoteFirm:quote,firmFoodOffer,enterpriseFoodOffer,householdShoppingNeeds,planHouseholdShopping
  },familyShoppingReadAuthority);
  const result=await plan(db,pin,actor,request);
  // Only a live, same-door shop quote is accepted as a purchase proposal.
  if(result.status!=='proposed'||result.plan.doorId!==p.siteId||result.plan.total!==p.quotedPrice||
   result.plan.budget!==p.availableBudget||await hash(await verified())!==await hash(p))return null;
  return result;
 };
}

// The existing private commerce reader receives only SELECT access. No cash,
// inventory, consent or identities are taken from the calling request.
function readOnly(db){
 const wrap=s=>({bind:(...a)=>wrap(s.bind(...a)),first:()=>s.first(),all:()=>s.all()});
 return {prepare(sql){
  if(!/^\s*(SELECT|WITH)\b/i.test(sql)||/;|\b(INSERT|UPDATE|DELETE|REPLACE|CREATE|ALTER|DROP|ATTACH|PRAGMA)\b/i.test(sql))
   throw Error('read-only');
  return wrap(db.prepare(sql));
 }};
}
async function advice(db,reader,pin,q,ownBalance){
 if(!reader)return null;
 const actor=Object.freeze({...pick(q),revision:q.memberRevision});
 try{
  const a=await reader(readOnly(db),Object.freeze({...pin}),actor,Object.freeze({days:1}));
  if(!matches(a,{scope:'private-formal-household-purchase-advice',worldVersion:q.worldVersion,readOnly:true,
   settles:false,reserves:false,grantsMovement:false,coverage:'verified-current-family-inputs-and-same-door-quotes',
   needBasis:'scenario-two-meals-per-adult-one-per-child-per-game-day'})||a.plan?.status!==a.status||!nat(a.plan?.budget))return null;
  if(a.status==='nothing-needed')return {need:false,proposedUnits:0};
  const p=a.plan,line=p.lines?.[0];
  if(a.status!=='proposed'||p.worldVersion!==q.worldVersion||!key(p.doorId)||p.lines?.length!==1||
   !matches(line,{sku:'city-commodity:6',category:'food',quantity:1})||!pos(line.price)||line.cost!==line.price||
   p.total!==line.price||p.budget<p.total||p.total>ownBalance||p.remainingBudget!==p.budget-p.total)return null;
  return {need:true,proposedUnits:1};
 }catch{return null}
}

export function createNationalHouseholdMeals({env,readResidence,readApprovedNeed,readSignedNeed,readTrustedIssuer}={},authority){
 const db=env?.XILE_DB;
 const enabled=()=>national&&authority===nationalHouseholdMealsAuthority&&typeof readResidence==='function'&&
  env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&db?.prepare&&db===env.XILE_DB;
 if(!enabled())return null;
 return Object.freeze({async readHouseholdMeals(scope){
  try{
   if(!enabled())return fail('disabled');
   const {epochId,epochAt,ordinal,cid,generation,principalKey,memberRevision,worldVersion,worldMs,homeId}=scope;
   if(![ordinal,generation,memberRevision,worldVersion].every(pos)||![epochId,cid,principalKey,homeId].every(key)||
    !nat(epochAt)||!nat(worldMs)||worldMs<epochAt||!nat(worldMs+dayMs+offset))return fail('invalid-scope');
   const q=Object.freeze({epochId,epochAt,ordinal,cid,generation,principalKey,memberRevision,worldVersion,worldMs,homeId});
   const day=Math.floor((worldMs+offset)/dayMs);
   const family=await household(db,q,readResidence);
   if(!family)return fail('residence-unverified');
   const before=await inspect(db,q,family,day);
   if(!before)return fail('membership-or-account-unverified');
   const members=before.rows.map(r=>r.result);
   const confirmedPurchases=members.filter(m=>m.purchased).length;
   const unverifiedMembers=members.filter(m=>m.purchased===null).length;
   const blocked=confirmedPurchases>0||!before.adult||members.some(m=>m.status==='unverified');
   const householdDayKey=await hash(['household-meals-v1',epochId,epochAt,family.pin.householdId,day]);
   const reader=readApprovedNeed??signedReader(family,before.rows,q,day,householdDayKey,readSignedNeed,readTrustedIssuer);
   const recommendation=blocked?null:await advice(db,reader,family.pin,q,before.ownBalance);
   if(JSON.stringify(await household(db,q,readResidence))!==JSON.stringify(family)||
    JSON.stringify(await inspect(db,q,family,day))!==JSON.stringify(before)||!enabled())return fail('scope-changed');
   return {ok:true,...flags,day,householdDayKey,memberCount:members.length,confirmedPurchases,unverifiedMembers,
    members,need:recommendation?.need??null,proposedUnits:recommendation?.proposedUnits??null};
  }catch{return fail('evidence-unverified')}
 }});
}
