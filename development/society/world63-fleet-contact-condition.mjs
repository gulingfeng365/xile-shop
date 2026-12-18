import {parseFleetPlate} from '../../site/city2d-fleet.js';

// Development fixture only. Do not install in the live Worker or connect to
// client presence, DOM contact cues, the shop ledger, or production assets.
export const isolatedFleetConditionDDL=`
CREATE TABLE fixture_fleet_title (
 vehicle_id TEXT PRIMARY KEY, uid TEXT NOT NULL, city INTEGER NOT NULL,
 plate TEXT NOT NULL UNIQUE, active INTEGER NOT NULL CHECK(active IN (0,1)),
 condition INTEGER NOT NULL CHECK(condition BETWEEN 0 AND 100),
 condition_revision INTEGER NOT NULL CHECK(condition_revision>=0)
);
CREATE UNIQUE INDEX fixture_fleet_one_active_title ON fixture_fleet_title(uid) WHERE active=1;
CREATE TABLE fixture_fleet_actor (
 uid TEXT PRIMARY KEY,cid TEXT NOT NULL,generation INTEGER NOT NULL,world_epoch TEXT NOT NULL
);
CREATE TABLE fixture_fleet_motion (
 uid TEXT PRIMARY KEY,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 world_epoch TEXT NOT NULL,vehicle_id TEXT NOT NULL REFERENCES fixture_fleet_title(vehicle_id),
 control_revision INTEGER NOT NULL,frame_revision INTEGER NOT NULL,
 motion_ms INTEGER NOT NULL,level TEXT NOT NULL
);
CREATE TABLE fixture_fleet_contact (
 world_epoch TEXT NOT NULL,episode_id TEXT NOT NULL,uid TEXT NOT NULL,cid TEXT NOT NULL,
 generation INTEGER NOT NULL,vehicle_id TEXT NOT NULL REFERENCES fixture_fleet_title(vehicle_id),
 city INTEGER NOT NULL,plate TEXT NOT NULL,control_revision INTEGER NOT NULL,
 frame_revision INTEGER NOT NULL,motion_ms INTEGER NOT NULL,level TEXT NOT NULL,
 condition_after INTEGER NOT NULL,condition_revision INTEGER NOT NULL,
 PRIMARY KEY(world_epoch,episode_id),
 UNIQUE(world_epoch,vehicle_id,control_revision,frame_revision)
);
CREATE TRIGGER fixture_fleet_contact_apply
AFTER INSERT ON fixture_fleet_contact BEGIN
 UPDATE fixture_fleet_title SET condition=NEW.condition_after,condition_revision=NEW.condition_revision
 WHERE active=1 AND vehicle_id=NEW.vehicle_id AND uid=NEW.uid AND city=NEW.city AND plate=NEW.plate
 AND condition_revision=NEW.condition_revision-1;
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'fleet_condition_title_changed') END;
END;
`;

const id=value=>typeof value==='string'&&value.length>0&&value.length<=160&&value===value.trim();
const nat=value=>Number.isSafeInteger(value)&&value>=0;
const scopes=value=>id(value?.uid)&&id(value.cid)&&nat(value.generation)&&value.generation>0&&id(value.worldEpoch);
const frameOK=value=>nat(value.controlRevision)&&nat(value.frameRevision)&&nat(value.motionMs)&&
 ['surface','underpass','elevated'].includes(value.level);
const realContact=(value,episodeId)=>scopes(value)&&frameOK(value)&&id(value.vehicleId)&&
 value.episodeId===episodeId&&id(value.counterpartId)&&value.counterpartId!==value.vehicleId&&
 value.motionDisposition==='blocked-solid-contact'&&value.episodeStart===true&&
 value.counterpartKind==='solid-vehicle'&&value.counterpartLevel===value.level&&
 value.startedOverlapping===false&&value.level===value.drivingLevel&&
 parseFleetPlate(value.plate)?.city===value.city;
const denied=(code)=>({ok:false,code});

export function makeIsolatedFleetCondition({enabled=false,owner,readCommittedContact}={}){
 const configured=enabled===true&&!!owner&&typeof owner==='object'&&typeof readCommittedContact==='function';
 // The owner is an injected server service, not a publicly routable identity.
 // This function never receives damage, poses, or collision booleans from UI.
 async function applyContact(db,caller,episodeId){
  if(!configured||caller!==owner||!id(episodeId))return denied('authority-unavailable');
  let edge;
  try{edge=await readCommittedContact(episodeId)}catch{return denied('authority-unavailable')}
  if(!realContact(edge,episodeId))return denied('not-a-confirmed-contact');
  const same=[
   edge.worldEpoch,episodeId,edge.uid,edge.cid,edge.generation,edge.vehicleId,edge.city,edge.plate,
   edge.controlRevision,edge.frameRevision,edge.motionMs,edge.level
  ];
  const receipt=async()=>{
   const out=await db.prepare(`SELECT vehicle_id,city,plate,condition_after,condition_revision
    FROM fixture_fleet_contact
    WHERE world_epoch=?1 AND episode_id=?2 AND uid=?3 AND cid=?4 AND generation=?5
     AND vehicle_id=?6 AND city=?7 AND plate=?8 AND control_revision=?9 AND frame_revision=?10
     AND motion_ms=?11 AND level=?12
     AND EXISTS(SELECT 1 FROM fixture_fleet_actor a WHERE a.uid=?3 AND a.cid=?4
      AND a.generation=?5 AND a.world_epoch=?1)
     AND EXISTS(SELECT 1 FROM fixture_fleet_title t WHERE t.vehicle_id=?6 AND t.uid=?3
      AND t.city=?7 AND t.plate=?8 AND t.active=1)`).bind(...same).first();
   return out?{vehicleId:out.vehicle_id,city:out.city,plate:out.plate,
    conditionAfter:out.condition_after,conditionRevision:out.condition_revision}:null;
  };
  try{
   // Replays disclose only the already-written exact historical result to this
   // private owner. Consumers must re-read current condition, not repaint a receipt.
   const prior=await receipt();
   if(prior)return {ok:true,replay:true,receipt:prior};
   const inserted=await db.prepare(`INSERT INTO fixture_fleet_contact(
    world_epoch,episode_id,uid,cid,generation,vehicle_id,city,plate,control_revision,
    frame_revision,motion_ms,level,condition_after,condition_revision)
    SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,
     CASE WHEN t.condition>0 THEN t.condition-1 ELSE 0 END,t.condition_revision+1
    FROM fixture_fleet_title t JOIN fixture_fleet_motion m ON m.vehicle_id=t.vehicle_id AND m.uid=t.uid
    JOIN fixture_fleet_actor a ON a.uid=t.uid AND a.cid=m.cid AND a.generation=m.generation AND a.world_epoch=m.world_epoch
    WHERE t.active=1 AND t.uid=?3 AND t.vehicle_id=?6 AND t.city=?7 AND t.plate=?8
     AND t.condition_revision<9007199254740991 AND m.cid=?4 AND m.generation=?5 AND m.world_epoch=?1
     AND m.control_revision=?9 AND m.frame_revision=?10 AND m.motion_ms=?11 AND m.level=?12
    ON CONFLICT DO NOTHING`).bind(...same).run();
   const committed=await receipt();
   if(!committed)return denied('contact-stale-or-duplicate-frame');
   return {ok:true,replay:inserted?.meta?.changes!==1,receipt:committed};
  }catch{return denied('contact-commit-failed')}
 }
 async function readCondition(db,actor){
  // User-facing candidate is read-only and only for the authenticated active
  // registration. Actor scope is supplied by the caller's auth adapter, not JSON.
  if(!configured||!scopes(actor))return null;
  const row=await db.prepare(`SELECT t.vehicle_id,t.city,t.plate,t.condition,t.condition_revision
   FROM fixture_fleet_title t JOIN fixture_fleet_actor a ON a.uid=t.uid
   WHERE t.active=1 AND t.uid=?1 AND a.cid=?2 AND a.generation=?3 AND a.world_epoch=?4`)
   .bind(actor.uid,actor.cid,actor.generation,actor.worldEpoch).first();
  return row&&parseFleetPlate(row.plate)?.city===row.city?
   {vehicleId:row.vehicle_id,city:row.city,plate:row.plate,condition:row.condition,revision:row.condition_revision}:null;
 }
 return {applyContact,readCondition};
}
