// Private integration for #997 titles and #1003 coverage. No DDL, account
// opening, activation, money, asset creation or public response in this file.
import {readFamily,familyGarage} from './world63-family-mobility.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {equivalenceScale,initialIncomeForScore,TARGET} from './world63-c38-income-distribution.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';

export const familyRegistryAuthority=Symbol('server-owned family vehicle readers');
const same=(a,b,fields)=>!!a&&!!b&&fields.every(k=>Object.hasOwn(a,k)&&a[k]===b[k]);
const context=['epochId','epochAt','worldVersion','worldMs','householdId'];
const identity=['ordinal','cid','generation','revision','stateHash'];
const kinds=['private','enterprise','institution','public','special'];
const take=(row,fields)=>Object.fromEntries(fields.map(k=>[k,row[k]]));
const match=(a,b)=>a?.length===b?.length&&a.every(m=>b.some(p=>same(m,p,identity)));
const certified=(proof,pin)=>proof?.verified===true&&same(proof,pin,context);
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const vacancyProofs=new WeakMap();
// Bind every reviewed absence to its original read. No receipt IDs or
// economic actor keys are serialized with the returned registry.
export function reviewedVacancies(record,authority){
 return authority===familyRegistryAuthority?vacancyProofs.get(record)??null:null;
}

async function readHolder(db,pin,m,typed,reviewMissing){
 const vacancy=async revision=>{
  const evidence=reviewMissing&&await reviewMissing(db,pin,m,revision);
  return evidence?{revision,caravan:null,evidence}:null;
 };
 if(m.sourceKind==='generated-npc'){
  if(!typed)return null;
  // An unopened or frozen wallet is never a no-vehicle certificate.
  const v=await readFormalNpcPrincipal(db,{epochId:pin.epochId,epochAt:pin.epochAt,ordinal:m.ordinal},
   formalNpcEconomyPrincipalAuthority);
  if(!v.ok||!same(v,pin,context.slice(0,4))||
   !same(v,m,['ordinal','cid','generation'])||v.memberRevision!==m.revision||v.memberHash!==m.stateHash||
   v.current.household!==pin.householdId)return null;
  if(v.nativeMarketAccount===false&&nonnegative(m.age)&&m.age<18)return vacancy(null);
  if(!v.nativeMarketAccount||!v.actor)return null;
  const own=await read(db,`SELECT actor_revision r FROM society_npc_economic_principals WHERE principal_key=?
    AND epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND actor_json=?`,
   v.principalKey,pin.epochId,pin.epochAt,m.ordinal,m.cid,m.generation,v.actorRaw);
  if(own?.r!==v.actorRevision)return null;
  if(!Object.hasOwn(v.actor,'caravan'))return vacancy(v.actorRevision);
  return {revision:v.actorRevision,caravan:v.actor.caravan};
 }
 if(m.sourceKind!=='player')return null;
 const row=await read(db,`SELECT e.revision,json_type(e.body,'$.caravan') kind,
   json_extract(e.body,'$.caravan') title FROM society_entities e JOIN users u ON u.id=e.entity_id
   WHERE e.kind='people' AND e.entity_id=? AND e.revision<=? AND json_extract(e.body,'$.cid')=?
   AND json_extract(e.body,'$.generation')=?`,m.sourceKey,pin.worldVersion,m.cid,m.generation);
 if(row?.kind===null)return vacancy(row.revision);
 if(!row||!['null','object'].includes(row.kind))return null;
 return {revision:row.revision,caravan:row.title?JSON.parse(row.title):null};
}

async function inspect(db,pin,family,reviewMissing,inspectTitle){
 const typed=family.members.some(m=>m.sourceKind==='generated-npc')&&
  !!(await read(db,"SELECT 1 ok FROM sqlite_master WHERE type='table' AND name='society_npc_economic_principals'"))?.ok;
 const holders=[];
 for(const m of family.members){
  const holder=await readHolder(db,pin,m,typed,reviewMissing);
  holders.push(holder?.caravan&&inspectTitle&&!await inspectTitle(db,pin,holder.caravan)?null:holder);
 }
 return holders;
}

// Market data come from the owner's actual period reader or its canonical
// score table. No deriving household income from national cell averages.
function marketFor(data,members){
 const market=data.market;
 if(!market)return null;
 const older=members.filter(m=>m.age>=14).length;
 const initial=market.scoreIncome instanceof Map?
  initialIncomeForScore(market.score,market.scoreIncome,TARGET.median,
   equivalenceScale(older,members.length-older),members.length):market.initial;
 return {...market,initial};
}

function bindTitles(members,holders,data){
 if(!Array.isArray(data?.members)||data.members.length!==members.length)return null;
 return members.map((owner,i)=>{
  const matches=data.members.filter(r=>same(r,owner,identity));
  if(matches.length!==1)throw Error('不完整的车辆核验名册');
  const proof=matches[0],holder=holders[i];
  const licensed=owner.age<18||owner.lifeState!=='active'?false:proof.licensed;
  const binding={owner,licensed,titleChecked:false};
  if(!holder)return binding;
  const c=holder.caravan;
  // Only a confirmed absence in the canonical holder row counts as zero.
  if(c===null)return {...binding,kind:'private',titleChecked:true,caravan:null};
  if(!nonnegative(owner.age)||owner.age<18||!vehicleInstanceId(c?.vehicleInstanceId)||!nonnegative(holder.revision)||
    proof.titleRevision!==holder.revision||proof.vehicleInstanceId!==c.vehicleInstanceId||
    !kinds.includes(proof.kind))return binding;
  return {...binding,kind:proof.kind,titleChecked:true,caravan:c};
 });
}

// readInputs is an internal, versioned provider of classification, licence,
// travel/parking supply, income and visible physical instance IDs. A provider
// cannot substitute a vehicle, owner, account, household count or position.
// Pass the returned function as readMobility in openFamilyCoverage.
export function createFamilyRegistry({manifestId,world,readInputs,reviewMissing,inspectTitle,familyDemand,familyVehicleTarget,offset}={},authority){
 if(authority!==familyRegistryAuthority||!world?.at||typeof readInputs!=='function'||
   typeof manifestId!=='string'||!manifestId)return null;
 return async function observe(env,query){
  const db=env.XILE_DB,pin=take(query,context),q={...pin,manifestId};
  if(query.manifestId!=null&&query.manifestId!==manifestId)return null;
  const family=await readFamily(db,q);
  if(!family||!same(family,pin,context)||query.members&&!match(family.members,query.members))return null;
  const holders=await inspect(db,q,family,reviewMissing,inspectTitle);
  const members=family.members.map(m=>take(m,[...identity,'age','lifeState']));
  const proofs=members.map((m,i)=>({...m,titleRevision:holders[i]?.revision??null,
   vehicleInstanceId:holders[i]?.caravan?.vehicleInstanceId??null}));
  // The third argument is the frozen original roster, only for the
  // server-side source reader. Never include source keys in a projection.
  const data=await readInputs(env,{...pin,members:proofs},family);
  if(!certified(data,pin))return null;
  const bindings=bindTitles(members,holders,data);
  if(!bindings)return null;
  const complete=bindings.every(v=>v.titleChecked);
  const visible=data.visibleInstances instanceof Set?data.visibleInstances:null;
  const garage=complete?familyGarage(family,bindings,world,visible):null;
  const market=marketFor(data,members);
  const subjects=bindings.map(({owner,licensed})=>({...owner,licensed}));
  let demand=null;
  if(market&&subjects.every(m=>nonnegative(m.age)&&typeof m.licensed==='boolean')){
   const input={...market,offset,householdId:pin.householdId,now:pin.worldMs,members:subjects,owned:garage?.registered};
   demand=complete?familyDemand?.(input)??null:familyVehicleTarget?.(input)??null;
   if(!complete&&demand&&(demand.gap!==null||demand.intent!==null))throw Error('未核实的产权不能用于缺口计算');
  }
  // Do not return stale facts if a civil event was appended during another
  // provider's read, even if that event did not advance the world version.
  if(JSON.stringify(holders)!==JSON.stringify(await inspect(db,q,family,reviewMissing,inspectTitle)))return null;
  const after=await readFamily(db,q);
  if(!after||!match(after.members,members))return null;
  if(garage)garage.cars=garage.cars.map(c=>take(c,['owner','householdId','id','tenure']));
  const result={...pin,verified:true,completeTitleRead:complete,garage,demand};
  if(complete)vacancyProofs.set(result,Object.freeze(holders.flatMap((h,i)=>h.evidence?
   [Object.freeze({ordinal:members[i].ordinal,evidence:h.evidence,revision:h.revision})]:[])));
  return result;
 };
}
