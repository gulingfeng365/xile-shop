// Server-only purchase plan from exact current family and official store rows.
// No transaction, reservation, movement, money change, or public route.
export const familyShoppingReadAuthority=Symbol('formal household purchasing read owners');
const fields=['epochId','epochAt','householdId','manifestId','worldVersion','worldMs'];
const id=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(s);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const pos=n=>nat(n)&&n>0;
const eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const sameScope=(p,q,actor,fd,scope)=>p?.verified===true&&p.scope===scope&&eq(p,q,fields)&&p.familyDigest===fd&&
 eq(p.actor,actor,['ordinal','cid','generation','revision'])&&id(p.proofId);
const worldSQL=`SELECT version,json_extract(body,'$.now') now FROM society_world WHERE singleton=1 AND json_valid(body) AND json_extract(body,'$.format')=2 AND version=? AND json_extract(body,'$.now')=?`;
const firmSQL=`SELECT revision,body FROM society_entities WHERE kind='firms' AND entity_id=? AND revision<=? AND json_valid(body)`;
const enterpriseSQL=`SELECT (SELECT value FROM json_each(w.body,'$.enterprises') WHERE key=?1) enterprise,(SELECT value FROM json_each(w.body,'$.development') WHERE key=?1) development FROM society_world w WHERE singleton=1 AND version=?2 AND json_extract(body,'$.now')=?3 AND json_extract(body,'$.format')=2`;
const invalid=reason=>({status:'unverified-input',reason,plan:null});
const proofValue=p=>JSON.stringify(p);
const relevantActor=m=>({ordinal:m.ordinal,cid:m.cid,generation:m.generation,revision:m.revision});
async function family(db,pin,actor,deps){
 const r=await deps.readFamily(db,pin);
 if(!r||!eq(r.pin,pin,fields)||!Array.isArray(r.members)||r.members.length<1||r.members.length>16)return null;
 if(r.members.some(m=>m.lifeState!=='active'||!nat(m.age)||m.age>130))return null;
 const a=r.members.filter(m=>eq(m,actor,['ordinal','cid','generation','revision'])&&m.age>=18);
 if(a.length!==1)return null;
 return {stamp:await digest(r.members.map(m=>[m.ordinal,m.cid,m.generation,m.revision,m.stateHash,m.age,m.lifeState])),adults:r.members.filter(m=>m.age>=18).length,children:r.members.filter(m=>m.age<18).length};
}
async function readOwnerInputs(db,pin,actor,fd,deps){
 const q={...pin,actor,familyDigest:fd};
 const [budget,housing,meals,presence]=await Promise.all([deps.readBudget(db,q),deps.readHousing(db,q),deps.readMealInventory(db,q),deps.readPresence(db,q)]);
 if(!sameScope(budget,pin,actor,fd,'formal-household-discretionary-budget-v1')||budget.actorMayPurchase!==true||budget.complete!==true||
   !nat(budget.available)||!nat(budget.optional)||budget.optional>budget.available)return {error:'household-budget-unverified'};
 if(!sameScope(housing,pin,actor,fd,'formal-current-household-housing-right-v1')||housing.active!==true||!['owned','rented','public'].includes(housing.tenure)||
   !id(housing.doorId)||!nat(housing.city)||housing.city>=63)return {error:'housing-right-unverified'};
 if(!sameScope(meals,pin,actor,fd,'formal-household-meal-stock-v1')||meals.complete!==true||!nat(meals.transferableMealUnits))return {error:'household-inventory-unverified'};
 if(!sameScope(presence,pin,actor,fd,'formal-current-actor-origin-v1')||presence.onFoot!==true||!id(presence.originId)||!nat(presence.city)||presence.city>=63||
   !pos(presence.motionRevision)||presence.city!==housing.city)return {error:'physical-origin-unverified'};
 return {budget,housing,meals,presence};
}
function validDoor(d,pin,origin){
 return d?.verified===true&&d.scope==='formal-map-door-route-v1'&&eq(d,pin,fields)&&id(d.proofId)&&
  id(d.doorId)&&d.city===origin.city&&d.lot?.plotId===d.doorId&&d.lot.city===d.city&&d.lot.use==='retail'&&!d.lot.site&&!d.lot.closed&&
  d.actualEntrance===true&&d.walkable===true&&d.route?.reachable===true&&d.route.originId===origin.originId&&d.route.doorId===d.doorId&&d.route.worldVersion===pin.worldVersion&&
  nat(d.route.metres)&&nat(d.route.arrivalMs)&&d.route.arrivalMs>=pin.worldMs&&((d.route.metres===0)===(d.route.arrivalMs===pin.worldMs))&&(d.route.metres!==0||origin.originId===d.doorId);
}
function validHours(d,pin,origin){
 // Current state alone qualifies only exact physical arrival, never an
 // estimated future route. A future window must be from the hours owner.
 if(d.route.metres===0)return d.hours==null||d.hours?.verified===true&&d.hours.scope==='formal-store-hours-v1'&&eq(d.hours,pin,fields)&&d.hours.doorId===d.doorId&&nat(d.hours.opensAt)&&nat(d.hours.closesAt)&&d.hours.opensAt<=pin.worldMs&&d.hours.closesAt>pin.worldMs;
 const h=d.hours;
 return h?.verified===true&&h.scope==='formal-store-hours-v1'&&eq(h,pin,fields)&&h.doorId===d.doorId&&id(h.proofId)&&nat(h.opensAt)&&nat(h.closesAt)&&h.opensAt<h.closesAt&&h.opensAt<=d.route.arrivalMs&&d.route.arrivalMs<h.closesAt;
}
async function sourceQuote(db,pin,d,deps){
 if(d.kind==='firm-food'){
  if(!nat(d.firmIndex)||d.firmIndex>100000)return null;
  const r=await read(db,firmSQL,String(d.firmIndex),pin.worldVersion);
  if(!r||!nat(r.revision))return null;
  const f=JSON.parse(r.body);
  if(f.city!==d.city||f.sector!==6||f.open!==true||f.sealed||!nat(f.stock)||!nat(f.cash))return null;
  const price=deps.quoteFirm(f);if(!pos(price))return null;
  const table=[];table[d.firmIndex]={...f,price};
  const offer=deps.firmFoodOffer(d.lot,d.doorId,table);
  if(!offer||offer.firm!==d.firmIndex||offer.doorId!==d.doorId||offer.price!==price||offer.stock!==f.stock)return null;
  return {offer,sourceRevision:r.revision,sourceRaw:r.body};
 }
 if(d.kind==='registered-enterprise-food'){
  const r=await read(db,enterpriseSQL,d.doorId,pin.worldVersion,pin.worldMs);
  if(!r?.enterprise||!r.development)return null;
  const e=JSON.parse(r.enterprise),s=JSON.parse(r.development);
  if(s.kind!==1||s.phase!=='open'||e.kind!==1||e.open!==true||e.sealed||!nat(e.stock)||!pos(e.price)||e.price>200)return null;
  const offer=deps.enterpriseFoodOffer(d.doorId,{[d.doorId]:e});
  if(!offer||offer.doorId!==d.doorId||offer.price!==e.price||offer.stock!==e.stock)return null;
  return {offer,sourceRevision:pin.worldVersion,sourceRaw:JSON.stringify([e,s])};
 }
 return null;
}
async function stores(db,pin,origin,fd,actor,deps){
 const ds=await deps.readDoors(db,{...pin,actor,familyDigest:fd,originId:origin.originId,city:origin.city,motionRevision:origin.motionRevision});
 if(!Array.isArray(ds)||ds.length>16)return null;
 if(new Set(ds.map(d=>d?.doorId)).size!==ds.length)return null;
 const out=[];
 for(const d of ds){
  if(!validDoor(d,pin,origin)||!validHours(d,pin,origin))continue;
  const q=await sourceQuote(db,pin,d,deps);if(!q)continue;
  out.push({doorId:d.doorId,city:d.city,worldVersion:pin.worldVersion,open:true,route:d.route,hours:d.hours?{opensAt:d.hours.opensAt,closesAt:d.hours.closesAt}:null,quotes:[q.offer],evidence:{proofId:d.proofId,sourceRevision:q.sourceRevision,sourceRaw:q.sourceRaw}});
 }
 return out;
}
export function createFormalHouseholdPurchaseReader(deps,authority){
 if(authority!==familyShoppingReadAuthority||!['readFamily','readBudget','readHousing','readMealInventory','readPresence','readDoors','quoteFirm','firmFoodOffer','enterpriseFoodOffer','householdShoppingNeeds','planHouseholdShopping'].every(k=>typeof deps?.[k]==='function'))return null;
 return async function plan(db,pin,actor,request={}){
  try{
   if(!db?.prepare||!fields.every(k=>Object.hasOwn(pin??{},k))||!id(pin.epochId)||!id(pin.householdId)||!id(pin.manifestId)||!pos(pin.worldVersion)||!pos(pin.epochAt)||!pos(pin.worldMs)||pin.worldMs<pin.epochAt||
    !pos(actor?.ordinal)||!id(actor.cid)||!pos(actor.generation)||!pos(actor.revision)||!pos(request.days)||request.days>7||!await read(db,worldSQL,pin.worldVersion,pin.worldMs))return invalid('scope-unverified');
   const a=relevantActor(actor);
   const f=await family(db,pin,a,deps);if(!f)return invalid('formal-membership-or-adult-actor-unverified');
   const v=await readOwnerInputs(db,pin,a,f.stamp,deps);if(v.error)return invalid(v.error);
   const requests=request.requests??[];
   // Only existing supported exact SKU advice; the enterprise's individual
   // prepared meal is not transferable household commodity inventory.
   if(!Array.isArray(requests)||requests.length>8||requests.some(r=>r.sku!=='enterprise-food:1'||r.category!=='food'||r.essential!==false||r.quantity!==1))return invalid('request-source-unverified');
   const needs=deps.householdShoppingNeeds({adults:f.adults,children:f.children,days:request.days,mealsOnHand:v.meals.transferableMealUnits,requests});
   if(!needs)return invalid('needs-unverified');
   const s=await stores(db,pin,v.presence,f.stamp,a,deps);if(!s||(!s.length&&needs.length))return invalid('no-current-door-stock-hours-proof');
   const candidate=deps.planHouseholdShopping({city:v.presence.city,worldVersion:pin.worldVersion,worldMs:pin.worldMs,originId:v.presence.originId,budget:v.budget.available,optionalBudget:v.budget.optional,needs,stores:s.map(({evidence,...rest})=>rest)});
   if(candidate?.status==='unverified-input')return invalid('planner-rejected-input');
   const after=await family(db,pin,a,deps);
   if(!after||after.stamp!==f.stamp||!await read(db,worldSQL,pin.worldVersion,pin.worldMs))return invalid('scope-changed');
   const v2=await readOwnerInputs(db,pin,a,f.stamp,deps);
   if(v2.error||proofValue(v2)!==proofValue(v))return invalid('owner-evidence-changed');
   const s2=await stores(db,pin,v.presence,f.stamp,a,deps);
   if(proofValue(s2)!==proofValue(s)||!await read(db,worldSQL,pin.worldVersion,pin.worldMs))return invalid('store-evidence-changed');
   if(candidate?.total>v.budget.available)return invalid('budget-mismatch');
   return {status:candidate.status,scope:'private-formal-household-purchase-advice',worldVersion:pin.worldVersion,readOnly:true,settles:false,reserves:false,grantsMovement:false,
    plan:candidate,needBasis:'scenario-two-meals-per-adult-one-per-child-per-game-day',coverage:'verified-current-family-inputs-and-same-door-quotes',wholeCommercialNetworkCoverage:false};
  }catch{return invalid('source-unverified')}
 };
}
