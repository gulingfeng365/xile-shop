// Server-side decisions from the licence office, title examiner or parking
// operator. No automatic grants, schema installation or public command.
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {parkingChargeSchema,parkingSettled} from './world63-family-mobility-parking-schema.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';

export const familyLicenceOffice=Symbol('private driving licence office');
export const familyParkingOffice=Symbol('marked parking operator');
export const familyTitleOffice=Symbol('caravan absence examiner');
export const familyPeriodOffice=Symbol('certified non-earning period for an unbanked household member');
const offices=new Map([[familyLicenceOffice,'licence'],[familyParkingOffice,'parking'],[familyTitleOffice,'vacancy'],
 [familyPeriodOffice,'nonEarner']]);
const table='world63_family_vehicle_rights_v1';
const key='epoch_id=? AND epoch_at=? AND domain=? AND resource=?';
const latest='SELECT * FROM '+table+' WHERE '+key+' ORDER BY revision DESC LIMIT 1';
const civil='m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.cid=? AND m.generation=? AND m.revision=? AND m.state_hash=?';
const cityByDistrict=new Map(populationIndexInfo().districts.map(d=>[d.district,d.city]));
export const familyRightsSchema=Object.freeze([
 `CREATE TABLE ${table}(
  evidence TEXT PRIMARY KEY NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,
  domain TEXT NOT NULL CHECK(domain IN ('licence','parking','vacancy','nonEarner')),resource TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>=1),prior TEXT,
  ordinal INTEGER NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,household_id TEXT NOT NULL,
  manifest_id TEXT NOT NULL,world_version INTEGER NOT NULL,issued_ms INTEGER NOT NULL,until_ms INTEGER NOT NULL,
  details TEXT NOT NULL CHECK(json_valid(details)),UNIQUE(epoch_id,epoch_at,domain,resource,revision),
  CHECK(until_ms>=issued_ms))`,
 `CREATE INDEX world63_family_rights_member_v1 ON ${table}(epoch_id,epoch_at,household_id,domain,ordinal)`,
 `CREATE TRIGGER world63_family_rights_append_v1 BEFORE INSERT ON ${table} BEGIN
  SELECT RAISE(ABORT,'family_right_conflict') WHERE EXISTS(SELECT 1 FROM ${table} WHERE evidence=NEW.evidence)
   OR NEW.revision<>coalesce((SELECT max(revision) FROM ${table} WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at
    AND domain=NEW.domain AND resource=NEW.resource),0)+1
   OR NEW.prior IS NOT (SELECT evidence FROM ${table} WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at
    AND domain=NEW.domain AND resource=NEW.resource ORDER BY revision DESC LIMIT 1);
 END`,
 ...['UPDATE','DELETE'].map(op=>`CREATE TRIGGER world63_family_rights_no_${op}_v1 BEFORE ${op} ON ${table}
  BEGIN SELECT RAISE(ABORT,'family_right_history'); END`),
 ...parkingChargeSchema
]);
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const requireRight=v=>{if(!v)throw Error('车辆许可或来源已变更')};
const person=m=>JSON.stringify([m.ordinal,m.cid,m.generation]);
const context=(q,domain,resource)=>[q.epochId,q.epochAt,domain,resource];
const civilArgs=(q,m)=>[q.epochId,q.epochAt,m.ordinal,m.cid,m.generation,m.revision,m.stateHash];
const active=m=>m?.lifeState==='active'&&nat(m.age)&&m.age>=18;
const current=(r,q)=>r&&r.world_version<=q.worldVersion&&r.issued_ms<=q.worldMs&&r.until_ms>q.worldMs;
const isMember=(r,m)=>r.ordinal===m.ordinal&&r.cid===m.cid&&r.generation===m.generation;
const dependent=m=>m?.lifeState==='active'&&nat(m.age)&&m.age<18;
const noPrincipal=`m.source_kind='generated-npc'
 AND NOT EXISTS(SELECT 1 FROM society_npc_economic_principals p
  WHERE p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal)
 AND NOT EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.cid=m.cid AND p.generation=m.generation)
 AND NOT EXISTS(SELECT 1 FROM users WHERE id IN (m.cid,m.source_key))`;
async function originalWithoutAccount(db,q,m){
 if(m.sourceKind!=='generated-npc'||!dependent(m))return null;
 const v=await readFormalNpcPrincipal(db,{...q,ordinal:m.ordinal},formalNpcEconomyPrincipalAuthority);
 return v.ok&&v.nativeMarketAccount===false&&v.actor===null&&v.actorRevision===null&&isMember(v,m)&&
  v.memberRevision===m.revision&&v.memberHash===m.stateHash&&v.current.household===q.householdId&&
  v.worldVersion===q.worldVersion&&v.worldMs===q.worldMs?v:null;
}
// No bank account is evidence of neither title nor earnings. Two
// independent offices must confirm their own findings before use.
async function dependentDetails(db,q,m,domain,decision){
 requireRight(decision.noPrincipal===true&&decision.memberRevision===m.revision&&decision.stateHash===m.stateHash);
 const v=await originalWithoutAccount(db,q,m);
 requireRight(v);
 const data={noPrincipal:true,memberRevision:m.revision,stateHash:m.stateHash};
 if(domain==='vacancy'){
  requireRight(decision.holderRevision===null&&decision.titleClear===true);
  return {...data,holderRevision:null,titleClear:true};
 }
 const {from,closedAt}=decision,day=86400000;
 requireRight(domain==='nonEarner'&&decision.completePeriod===true&&decision.noEarnings===true&&
  nat(from)&&nat(closedAt)&&from>=q.epochAt&&closedAt<=q.worldMs&&q.worldMs-closedAt<31*day&&
  closedAt-from>=28*day&&closedAt-from<=31*day&&decision.until<=closedAt+31*day);
 return {...data,from,closedAt,noEarnings:true};
}
function details(domain,value,map){
 if(domain==='licence')return {};
 if(domain==='vacancy'){
  requireRight(nat(value.holderRevision));
  return {holderRevision:value.holderRevision};
 }
 const {city,model,pose,monthlyCost}=value;
 requireRight(map?.at&&privatePassenger(model)&&nat(city)&&city<63&&nat(monthlyCost)&&
  Number.isSafeInteger(pose?.x)&&Number.isSafeInteger(pose.y)&&Number.isFinite(pose.angle)&&
  cityByDistrict.get(formalDistrictAtScene(pose.x,pose.y))===city);
 const bay=legalRegisteredPark(map,{city,model},pose);
 requireRight(bay?.kind==='marked-street');
 const data={city,model,pose:{x:pose.x,y:pose.y,angle:pose.angle},monthlyCost,key:bay.key};
 if(value.tariff!==undefined){
  const {payee,bill,amount,payBy,publicCode}=value.tariff??{};
  requireRight(monthlyCost>0&&payee==='treasury'&&id(bill)&&nat(amount)&&amount>0&&
   nat(payBy)&&payBy<=value.until&&typeof publicCode==='string'&&/^[A-Z0-9][A-Z0-9-]{1,15}$/.test(publicCode));
  data.tariff={payee,bill,amount,payBy,publicCode};
 }
 return data;
}

// A reviewed absence is usable only on the exact original, missing
// field. It cannot clear an existing, malformed or later record.
function missing(m){
 return m.sourceKind==='player'?`EXISTS(SELECT 1 FROM society_entities e JOIN users u ON u.id=e.entity_id
  WHERE e.kind='people' AND e.entity_id=m.source_key AND e.revision=? AND json_extract(e.body,'$.cid')=m.cid
   AND json_extract(e.body,'$.generation')=m.generation AND json_type(e.body,'$.caravan') IS NULL)`:
  `EXISTS(SELECT 1 FROM society_npc_economic_principals p WHERE p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at
   AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation AND p.actor_revision=?
   AND json_type(p.actor_json,'$.caravan') IS NULL)`;
}

// The issuer supplies an immutable source receipt and the exact predecessor.
// A valid marking by itself conveys neither a right nor physical occupancy.
export async function recordFamilyRight(db,q,decision,office){
 const domain=offices.get(office);
 requireRight(domain&&id(decision?.evidence)&&decision.verified===true&&
  (decision.prior===null||id(decision.prior))&&['issue','revoke'].includes(decision.op));
 const {ordinal,cid,generation,evidence,prior,op}=decision;
 const revoke=op==='revoke';
 requireRight(!revoke||prior!==null);
 const family=await readFamily(db,q);
 if(q.eventFamily)requireRight(sameFamilySnapshot(db,q.eventFamily,family));
 const m=family?.members.find(v=>isMember(decision,v));
 requireRight(m&&q.manifestId&&['player','generated-npc'].includes(m.sourceKind));
 const unbanked=!revoke&&(domain==='nonEarner'||domain==='vacancy'&&decision.holderRevision===null);
 const data=revoke?{}:unbanked?await dependentDetails(db,q,m,domain,decision):details(domain,decision,q.map);
 const until=revoke?q.worldMs:decision.until;
 requireRight(nat(until)&&(revoke||until>q.worldMs&&(active(m)||dependent(m)&&['vacancy','nonEarner'].includes(domain))));
 const old=prior?await get(db,'SELECT * FROM '+table+' WHERE evidence=?',prior):null;
 const resource=domain==='parking'?(revoke?old?.resource:data.key):person(m);
 requireRight(resource&&(!prior||old?.domain===domain&&old.resource===resource&&old.epoch_id===q.epochId&&old.epoch_at===q.epochAt));
 if(revoke)requireRight(isMember(old,m));
 if(!revoke&&domain==='parking'&&current(old,q))requireRight(old.household_id===q.householdId&&isMember(old,m));
 const absence=domain==='vacancy'&&!revoke&&!unbanked;
 const revision=(old?.revision??0)+1;
 const input=[evidence,...context(q,domain,resource),revision,prior,ordinal,cid,generation,q.householdId,
  q.manifestId,q.worldVersion,q.worldMs,until,JSON.stringify(data)];
 const replay=async()=>{
  const r=await get(db,'SELECT * FROM '+table+' WHERE evidence=?',evidence);
  if(!r)return null;
  requireRight(r.epoch_id===q.epochId&&r.epoch_at===q.epochAt&&r.resource===resource&&r.domain===domain&&
   r.manifest_id===q.manifestId&&r.household_id===q.householdId&&isMember(r,m)&&r.prior===prior&&
   r.details===input.at(-1)&&(revoke?r.until_ms===r.issued_ms:r.until_ms===until));
  return {evidence,revision,replayed:true};
 };
 const saved=await replay();
 if(saved)return saved;
 if(data.tariff)requireRight(data.tariff.payBy>q.worldMs);
 try{
  const row=await get(db,`INSERT INTO ${table} SELECT ${input.map(()=>'?').join(',')}
   FROM society_world w JOIN society_pop_members m ON ${civil}
   WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
    AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest WHERE manifest_id=? AND epoch_id=? AND epoch_at=?)
    AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=?)
    AND (${unbanked?noPrincipal:absence?missing(m):'1'}) RETURNING revision`,
   ...input,...civilArgs(q,m),q.worldVersion,q.worldMs,q.manifestId,q.epochId,q.epochAt,q.manifestId,...(absence?[data.holderRevision]:[]));
  requireRight(row?.revision===revision);
  return {evidence,revision,replayed:false};
 }catch(error){
  const committed=await replay();if(committed)return committed;
  throw error;
 }
}

export async function readFamilyLicence(db,q,m){
 if(!active(m))return null;
 const r=await get(db,`SELECT r.* FROM (${latest}) r JOIN society_pop_members m ON ${civil}
  JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
  WHERE json_extract(m.current_json,'$.household')=? AND json_extract(m.current_json,'$.lifeState')='active'
   AND json_extract(m.current_json,'$.age')>=18 AND r.manifest_id=?
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=r.manifest_id)`,
  ...context(q,'licence',person(m)),...civilArgs(q,m),q.worldVersion,q.worldMs,q.householdId,q.manifestId);
 if(!current(r,q)||!isMember(r,m))return null;
 return Object.freeze({valid:true,licensed:true,worldVersion:q.worldVersion,ordinal:m.ordinal,cid:m.cid,
  generation:m.generation,until:r.until_ms,evidence:r.evidence});
}

async function parking(db,q,key,model,requireSettlement){
 if(typeof key!=='string'||!privatePassenger(model))return null;
 const r=await get(db,`SELECT r.* FROM (${latest}) r JOIN society_pop_members m
  ON m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.ordinal=r.ordinal AND m.cid=r.cid AND m.generation=r.generation
  JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
  WHERE r.household_id=? AND r.manifest_id=? AND json_extract(m.current_json,'$.household')=r.household_id
   AND ${requireSettlement?parkingSettled:'1'}
   AND json_extract(m.current_json,'$.lifeState')='active'
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=r.manifest_id)`,
  ...context(q,'parking',key),q.worldVersion,q.worldMs,q.householdId,q.manifestId);
 if(!current(r,q))return null;
 const data=JSON.parse(r.details);
 if(data.key!==key||data.city!==q.city||!q.map?.at||
    legalRegisteredPark(q.map,{city:q.city,model},data.pose)?.key!==key)return null;
 return {...data,model,ref:r.evidence,householdId:q.householdId,until:r.until_ms,verified:true};
}
// Unsettled permits are visible only to the operator and planning reader.
export const readFamilyParking=(db,q,key,model)=>parking(db,q,key,model,false);
export const readUsableFamilyParking=(db,q,key,model)=>parking(db,q,key,model,true);

export async function verifiedVacancy(db,q,m,revision){
 if(revision===null){
  const r=await readDependentProof(db,q,m,'vacancy');
  return r?.data.titleClear===true&&r.data.holderRevision===null?r.evidence:null;
 }
 if(!nat(revision))return null;
 const r=await get(db,`SELECT r.* FROM (${latest}) r JOIN society_pop_members m ON ${civil}
  JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
  WHERE json_extract(m.current_json,'$.household')=r.household_id AND ${missing(m)}
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=r.manifest_id)`,
  ...context(q,'vacancy',person(m)),...civilArgs(q,m),q.worldVersion,q.worldMs,revision);
 return current(r,q)&&isMember(r,m)&&r.manifest_id===q.manifestId&&r.household_id===q.householdId&&
  JSON.parse(r.details).holderRevision===revision?r.evidence:null;
}

async function readDependentProof(db,q,m,domain){
 const v=await originalWithoutAccount(db,q,m);
 if(!v)return null;
 const r=await get(db,`SELECT r.* FROM (${latest}) r JOIN society_pop_members m ON ${civil}
  JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=?
  WHERE json_extract(m.current_json,'$.household')=r.household_id AND ${noPrincipal}
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations WHERE manifest_id=r.manifest_id)`,
  ...context(q,domain,person(m)),...civilArgs(q,m),q.worldVersion,q.worldMs);
 if(!current(r,q)||!isMember(r,m)||r.manifest_id!==q.manifestId||r.household_id!==q.householdId)return null;
 const data=JSON.parse(r.details);
 return data.noPrincipal===true&&data.memberRevision===m.revision&&data.stateHash===m.stateHash?
  {data,evidence:r.evidence,key:v.principalKey}:null;
}
export async function verifiedNonEarner(db,q,m,{from,closedAt}){
 const r=await readDependentProof(db,q,m,'nonEarner');
 if(!r||r.data.from!==from||r.data.closedAt!==closedAt||r.data.noEarnings!==true)return null;
 const paid=await get(db,`SELECT 1 FROM society_receipts INDEXED BY world63_family_monthly_receipts_v1
  WHERE actor=? AND world_ms>=? AND world_ms<? AND delta<>0 LIMIT 1`,r.key,from,closedAt);
 return paid?null:r.evidence;
}

// A principal can open without changing either the world version or
// civil member. A new account always invalidates the unbanked decision.
export function dependentFence(q,dependants){
 if(!dependants?.length)return {sql:'1',bind:[]};
 const ordinals=dependants.map(m=>m.ordinal);
 requireRight(ordinals.every(nat)&&new Set(ordinals).size===ordinals.length);
 return {sql:`(SELECT count(*) FROM json_each(?) j JOIN society_pop_members m
  ON m.epoch_id=? AND m.epoch_at=? AND m.ordinal=j.value
  WHERE json_extract(m.current_json,'$.household')=? AND ${noPrincipal})=?`,
  bind:[JSON.stringify(ordinals),q.epochId,q.epochAt,q.householdId,ordinals.length]};
}

// Adapter for the existing signed /use handler. An activity owner may
// select the participants but cannot assert their driving qualifications.
export function licensedAssignment(readAssignment){
 if(typeof readAssignment!=='function')return null;
 return async (env,q)=>{
  const plan=await readAssignment(env,q);
  if(!plan?.verified||!nat(plan.driverOrdinal)||!plan.manifestId)return null;
  const db=env.XILE_DB;
  const m=await get(db,`SELECT ordinal,cid,generation,revision,state_hash stateHash,
   json_extract(current_json,'$.age') age,json_extract(current_json,'$.lifeState') lifeState
   FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND source_kind='player'
    AND json_extract(current_json,'$.household')=?`,q.epochId,q.epochAt,plan.driverOrdinal,q.householdId);
  const licence=await readFamilyLicence(db,{...q,manifestId:plan.manifestId},m);
  // Keep cancellation available after suspension.
  return {...plan,licence};
 };
}
