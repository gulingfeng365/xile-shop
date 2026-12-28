// Server-issued activity selections for the signed family /use service.
// Selection does not grant a key. The owner must separately confirm it.
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch-clock.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readFamily,familyCivilFence} from './world63-family-mobility-roster.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {readFamilyLicence,readUsableFamilyParking} from './world63-family-mobility-rights.mjs';
import {familyRightsFence} from './world63-family-mobility-fence.mjs';
import {planFamilyStop} from './world63-family-mobility-activities.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {readRegisteredVehicleKey} from './world63-registered-vehicle-key.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';

export const familyActivityOffice=Symbol('verified family trip and participants');
const plans='world63_family_use_plans_v1',active='world63_family_use_members_v1',closed='world63_family_use_ends_v1';
const live='world63_family_vehicle_live_v1',extensions='world63_family_use_extensions_v1';
const ok=v=>{if(!v)throw Error('家庭用车安排待核验')};
const code=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,79}$/.test(x);
const one=(db,sql,...params)=>db.prepare(sql).bind(...params).first();
const fields=['epochId','epochAt','manifestId','worldVersion','worldMs','topologyHash'];
const same=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
const actor=(family,n)=>family.members.find(m=>m.ordinal===n&&m.sourceKind==='player'&&m.lifeState==='active');
const link=m=>({ordinal:m.ordinal,cid:m.cid,generation:m.generation,revision:m.revision});
const immutable=t=>['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${t}_no_${op} BEFORE ${op} ON ${t}
 BEGIN SELECT RAISE(ABORT,'family_plan_history'); END`);
export const familyUseSchema=Object.freeze([
 `CREATE TABLE ${plans}(
  selection TEXT PRIMARY KEY NOT NULL, manifest TEXT NOT NULL,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,
  household_id TEXT NOT NULL,topology TEXT NOT NULL,owner TEXT NOT NULL,driver TEXT NOT NULL,
  vehicle_id TEXT NOT NULL, parking_revision INTEGER NOT NULL,expires INTEGER NOT NULL,
  details TEXT NOT NULL CHECK(json_valid(details)))`,
 ...immutable(plans),
 `CREATE TABLE ${active}(actor TEXT PRIMARY KEY NOT NULL,selection TEXT NOT NULL REFERENCES ${plans}(selection))`,
 `CREATE INDEX world63_family_active_use_v1 ON ${active}(selection)`,
 `CREATE TABLE ${closed}(selection TEXT PRIMARY KEY NOT NULL REFERENCES ${plans}(selection),evidence TEXT NOT NULL UNIQUE)`,
 ...immutable(closed),
 `CREATE TABLE ${extensions}(evidence TEXT PRIMARY KEY NOT NULL,selection TEXT NOT NULL REFERENCES ${plans}(selection),
  previous INTEGER NOT NULL,expires INTEGER NOT NULL CHECK(expires>previous),UNIQUE(selection,previous))`,
 ...immutable(extensions),
 `CREATE TRIGGER world63_family_use_extended_v1 BEFORE INSERT ON ${extensions} BEGIN
  SELECT RAISE(ABORT,'family_renewal_invalid') WHERE EXISTS(SELECT 1 FROM ${extensions}
    WHERE evidence=NEW.evidence OR (selection=NEW.selection AND previous=NEW.previous)) OR NOT EXISTS(
   SELECT 1 FROM ${plans} j JOIN ${live} l ON l.vehicle_id=j.vehicle_id AND l.owner=j.owner AND l.driver=j.driver
    JOIN society_world w ON w.singleton=1 WHERE j.selection=NEW.selection AND l.stage='driving'
    AND json_extract(l.detail,'$.expires')=NEW.previous AND NEW.previous<=json_extract(w.body,'$.now')
    AND json_extract(w.body,'$.now')<NEW.expires AND NOT EXISTS(SELECT 1 FROM ${closed} WHERE selection=NEW.selection));
 END`,
 `CREATE TRIGGER world63_family_use_first_v1 BEFORE INSERT ON ${plans} BEGIN
  SELECT RAISE(ABORT,'family_already_selected') WHERE EXISTS(SELECT 1 FROM ${plans} WHERE selection=NEW.selection)
   OR EXISTS(SELECT 1 FROM ${active} WHERE actor IN (NEW.owner,NEW.driver))
   OR EXISTS(SELECT 1 FROM ${live} WHERE vehicle_id=NEW.vehicle_id OR owner IN (NEW.owner,NEW.driver)
     OR driver IN (NEW.owner,NEW.driver));
 END`,
 `CREATE TRIGGER world63_family_use_take_v1 AFTER INSERT ON ${plans} BEGIN
  INSERT INTO ${active} SELECT NEW.owner,NEW.selection UNION SELECT NEW.driver,NEW.selection;
 END`,
 `CREATE TRIGGER world63_family_use_close_v1 BEFORE INSERT ON ${closed} BEGIN
  SELECT RAISE(ABORT,'family_in_use') WHERE EXISTS(SELECT 1 FROM ${closed} WHERE selection=NEW.selection OR evidence=NEW.evidence)
   OR NOT EXISTS(SELECT 1 FROM ${active} WHERE selection=NEW.selection)
   OR EXISTS(SELECT 1 FROM ${plans} j JOIN ${live} l ON l.vehicle_id=j.vehicle_id WHERE j.selection=NEW.selection)
   OR EXISTS(SELECT 1 FROM ${plans} j JOIN world63_family_vehicle_keys_v1 k ON k.vehicle_id=j.vehicle_id
    JOIN society_world w ON w.singleton=1 WHERE j.selection=NEW.selection AND k.consumed IS NULL
     AND k.expires>json_extract(w.body,'$.now'));
 END`,
 `CREATE TRIGGER world63_family_use_release_v1 AFTER INSERT ON ${closed} BEGIN
  DELETE FROM ${active} WHERE selection=NEW.selection;
 END`
]);

// Work sites are read from the original job. Other stops require an
// independently approved activity tied to this driver and this period.
export async function approveFamilyUse(env,manifestId,proof,authority){
 ok(authority===familyActivityOffice&&proof?.verified===true&&code(proof.selectionId)&&code(proof.activityRef));
 const pin=await readDispatchPin(env,manifestId,familyDispatchAuthority);
 ok(pin);
 const topology=await readFormalSceneTopology(env,pin,formalMotionContextAuthority);
 const db=env.XILE_DB,q={...pin,...topology,householdId:proof.householdId};
 ok(topology&&same(q,proof,fields));
 const family=await readFamily(db,q);ok(family);
 const {selectionId,activityRef,ownerOrdinal,driverOrdinal,vehicleInstanceId,intent,expires}=proof;
 const owner=actor(family,ownerOrdinal),driver=actor(family,driverOrdinal);
 ok(owner&&driver&&same(owner,proof.owner,['cid','generation','revision'])&&same(driver,proof.driver,['cid','generation','revision']));
 const uid=driver.sourceKey,holder=owner.sourceKey;
 const a=intent?.activity;
 const site=a&&Number.isInteger(a.city)&&Number.isInteger(a.sector)?[a.city*12+a.sector]:[];
 const [{state,version},title,licence]=await Promise.all([
  familyFleetSnapshot(db,[...new Set([holder,uid])],site,()=>({})),
  readRegisteredVehicleKey(db,{ok:true,actor:{...owner,uid:holder},epoch:{id:q.epochId,at:q.epochAt},
   clock:{worldMs:q.worldMs,paused:false},expectedVersion:q.worldVersion}),
  readFamilyLicence(db,q,driver)
 ]);
 const car=state.people[holder]?.caravan;
 ok(version===q.worldVersion&&state.now===q.worldMs&&title?.tenure==='owned'&&title.vehicleInstanceId===vehicleInstanceId&&
  car?.vehicleInstanceId===vehicleInstanceId&&car?.vehicleParking?.status==='parked'&&privatePassenger(car.model)&&
  !car.enterprise&&!car.institution&&!car.specialPermit&&!car.publicTransport&&car.firmId==null&&car.condition>0&&
  licence&&Number.isSafeInteger(expires)&&expires>q.worldMs&&expires<=Math.min(car.insuredUntil,licence.until));
 if(intent?.purpose!=='work')ok(a?.receipt===activityRef&&a.end>=expires);
 const {drive}=planFamilyStop({state,uid,car,world:q.map,intent,family});
 const bay=legalRegisteredPark(q.map,car,intent?.pose);
 ok(drive&&bay&&drive.destinationBay===bay.key);
 const parkingCity=drive.target.city,rights=[licence.evidence];
 if(bay.kind!=='depot'){
  const permit=await readUsableFamilyParking(db,{...q,city:parkingCity},bay.key,car.model);
  ok(permit&&permit.until>=expires);
  rights.push(permit.ref);
 }
 const civil=familyCivilFence(db,family),fence=familyRightsFence(q,rights);
 const label='同户成员 '+(family.members.indexOf(driver)+1);
 const data=JSON.stringify({owner:link(owner),driver:link(driver),parkingCity,activityRef,intent,label});
 ok(data.length<=4096);
 const vals=[selectionId,manifestId,q.epochId,q.epochAt,q.householdId,q.topologyHash,holder,uid,
  vehicleInstanceId,car.vehicleParking.revision,expires,data];
 try{
  const saved=await one(db,`INSERT INTO ${plans} VALUES(CASE WHEN (${civil.sql}) AND (${fence.sql}) THEN ? END,
   ?,?,?,?,?,?,?,?,?,?,?) RETURNING selection`,...civil.bind,...fence.bind,...vals);
  ok(saved);return {ok:true,replayed:false};
 }catch(error){
  const row=await one(db,'SELECT * FROM '+plans+' WHERE selection=?',selectionId);
  if(row&&JSON.stringify(Object.values(row))===JSON.stringify(vals))return {ok:true,replayed:true};
  throw error;
 }
}

export async function closeFamilyUse(env,manifestId,{selectionId,evidence},authority){
 ok(authority===familyActivityOffice&&code(selectionId)&&code(evidence));
 const db=env.XILE_DB;
 const row=await one(db,`INSERT INTO ${closed} SELECT selection,? FROM ${plans} j WHERE selection=? AND manifest=?
  AND NOT EXISTS(SELECT 1 FROM ${closed} e WHERE e.selection=j.selection) RETURNING selection`,evidence,selectionId,manifestId);
 if(row)return {ok:true,replayed:false};
 ok(await one(db,`SELECT 1 FROM ${closed} JOIN ${plans} USING(selection)
  WHERE selection=? AND evidence=? AND manifest=?`,selectionId,evidence,manifestId));
 return {ok:true,replayed:true};
}

export function assignedFamilyUse(manifestId){
 return async(env,q)=>{
  const row=await one(env.XILE_DB,`SELECT j.*,coalesce((SELECT e.expires FROM ${extensions} e WHERE e.selection=j.selection
   ORDER BY previous DESC LIMIT 1),j.expires) latest FROM ${active} a JOIN ${plans} j USING(selection)
   WHERE a.actor=? AND j.manifest=? AND j.epoch_id=? AND j.epoch_at=? AND j.household_id=? AND j.topology=?
   AND NOT EXISTS(SELECT 1 FROM ${closed} e WHERE e.selection=j.selection)`,
   q.uid,manifestId,q.epochId,q.epochAt,q.householdId,q.topologyHash);
  if(!row)return null;
  const {owner,driver,activityRef,intent,parkingCity,label}=JSON.parse(row.details);
  if(!same(q,q.uid===row.driver?driver:owner,['cid','generation','ordinal','revision']))return null;
  if(intent.activity)intent.activity.worldVersion=q.worldVersion;
  return {...q,verified:true,canUse:true,classification:'private',manifestId,selectionId:row.selection,
   activeSelection:row.selection,selectedOwner:owner,selectedDriver:driver,originRevision:row.parking_revision,
   ownerOrdinal:owner.ordinal,driverOrdinal:driver.ordinal,memberLabel:row.driver===q.uid?'本人':label,
   expires:row.latest,vehicleInstanceId:row.vehicle_id,activityRef,intent,parkingCity};
 };
}

// An expired key is never silently extended. Only an offer is appended.
// The same owner must still confirm renewal in the signed /use handler.
export async function offerFamilyRenewal(env,manifestId,proof,authority){
 const {selectionId,evidence,previous,expires}=proof??{};
 ok(authority===familyActivityOffice&&proof?.verified===true&&code(selectionId)&&code(evidence)&&
  Number.isSafeInteger(previous)&&Number.isSafeInteger(expires)&&expires>previous);
 const db=env.XILE_DB,pin=await readDispatchPin(env,manifestId,familyDispatchAuthority);
 ok(pin&&previous<=pin.worldMs&&pin.worldMs<expires);
 const ctx=await readFormalSceneTopology(env,pin,formalMotionContextAuthority);
 const row=await one(db,`SELECT j.*,json_extract(h.body,'$.caravan') vehicle FROM ${plans} j
  JOIN society_entities h ON h.entity_id=j.owner AND h.kind='people' AND h.revision<=?
  WHERE j.selection=? AND j.manifest=? AND j.epoch_id=? AND j.epoch_at=? AND j.topology=?`,
  pin.worldVersion,selectionId,manifestId,pin.epochId,pin.epochAt,ctx?.topologyHash??null);
 ok(row);
 const {intent,parkingCity,owner,driver}=JSON.parse(row.details),car=JSON.parse(row.vehicle);
 ok(car&&car.vehicleInstanceId===row.vehicle_id&&car.insuredUntil>=expires&&car.vehicleParking?.status==='driving'&&
   (intent.purpose==='work'||intent.activity?.end>=expires));
 const q={...pin,...ctx,city:parkingCity,householdId:row.household_id},family=await readFamily(db,q);ok(family);
 const member=actor(family,driver.ordinal);
 ok(same(member,driver,Object.keys(driver))&&same(actor(family,owner.ordinal),owner,Object.keys(owner)));
 const licence=await readFamilyLicence(db,q,member),bay=legalRegisteredPark(q.map,car,intent.pose);
 ok(bay&&licence&&licence.until>=expires);
 const rights=[licence.evidence];
 if(bay.kind!=='depot'){
  const permit=await readUsableFamilyParking(db,q,bay.key,car.model);
  ok(permit&&permit.until>=expires);rights.push(permit.ref);
 }
 const civil=familyCivilFence(db,family),fence=familyRightsFence(q,rights);
 try{
  await one(db,`INSERT INTO ${extensions} VALUES(CASE WHEN (${civil.sql}) AND (${fence.sql}) THEN ? END,?,?,?)
   RETURNING evidence`,...civil.bind,...fence.bind,evidence,selectionId,previous,expires);
  return {ok:true,replayed:false};
 }catch(error){
  if(await one(db,`SELECT 1 FROM ${extensions} WHERE evidence=? AND selection=? AND previous=? AND expires=?`,
    evidence,selectionId,previous,expires))return {ok:true,replayed:true};
  throw error;
 }
}
