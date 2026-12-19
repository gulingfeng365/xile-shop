import {isolatedNeutralVitalsDDL,makeIsolatedNeutralVitals} from './world63-isolated-neutral-vitals.mjs';

const tableBlock=/CREATE TABLE fixture_vital_event \([^]*?\);/;
if(!tableBlock.test(isolatedNeutralVitalsDDL))throw Error('private event fixture shape changed');
// An independently approved fixture authority must already have committed one
// coherent completion. This module does not issue marks, decide underwater
// duration, or expose the preview. The only event input of the old reducer is
// this private read-only view, evaluated inside its BEGIN IMMEDIATE transaction.
export const isolatedWaterVitalsDDL=isolatedNeutralVitalsDDL.replace(tableBlock,`
CREATE TABLE fixture_water_qualification (
 uid TEXT PRIMARY KEY,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 world_epoch TEXT NOT NULL, scope TEXT NOT NULL,opaque_session TEXT NOT NULL,
 topology TEXT NOT NULL,revision INTEGER NOT NULL,status TEXT NOT NULL);
CREATE TABLE fixture_water_completed (
 world_epoch TEXT NOT NULL,nonce TEXT NOT NULL,source_ref TEXT NOT NULL,
 uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,scope TEXT NOT NULL,
 opaque_session TEXT NOT NULL,topology TEXT NOT NULL,qualification_rev INTEGER NOT NULL,
 actor_revision INTEGER NOT NULL,clock_revision INTEGER NOT NULL,world_ms INTEGER NOT NULL,
 from_motion_ms INTEGER NOT NULL,motion_ms INTEGER NOT NULL,
 producer TEXT NOT NULL,status TEXT NOT NULL,continuous INTEGER NOT NULL CHECK(continuous IN (0,1)),
 PRIMARY KEY(world_epoch,nonce),UNIQUE(world_epoch,source_ref));
CREATE VIEW fixture_vital_event AS
 SELECT e.world_epoch,e.nonce,e.source_ref,json_object(
  'uid',e.uid,'cid',e.cid,'generation',e.generation,'worldEpoch',e.world_epoch,'scope',e.scope,
  'nonce',e.nonce,'sourceRef',e.source_ref,'source','isolated-committed-scene-v1',
  'kind','abstract-scene-hazard','actorRevision',e.actor_revision,
  'clockRevision',e.clock_revision,'worldMs',e.world_ms,'motionMs',e.motion_ms) AS packet
 FROM fixture_water_completed e
 JOIN fixture_water_qualification q
   ON q.uid=e.uid AND q.cid=e.cid AND q.generation=e.generation
   AND q.world_epoch=e.world_epoch AND q.scope=e.scope AND q.opaque_session=e.opaque_session
   AND q.topology=e.topology AND q.revision=e.qualification_rev
 WHERE e.opaque_session=fixture_pinned_water_session()
   AND e.producer='isolated-completed-water-effect-v1' AND e.status='committed'
   AND q.status='current' AND e.qualification_rev>=1 AND e.actor_revision>=1
   AND e.clock_revision>=0 AND e.world_ms>=0 AND e.from_motion_ms>=0
   AND e.motion_ms>e.from_motion_ms AND e.continuous=1;
`);
const closed=()=>({apply:()=>({ok:false,code:'authority-unavailable'})});

// Each native isolated database handle is initialized with an immutable, once
// bound trusted session. No call can add or replace the binding after install.
const used=new WeakSet();
export function initializeIsolatedWaterVitals({db,enabled=false,owner,actor,session}={}){
 if(!db||enabled!==true||!owner||typeof owner!=='object'||typeof db.function!=='function'||
    typeof session!=='string'||session.length<8||session.length>128||session!==session.trim()||used.has(db))return closed();
 used.add(db);
 db.function('fixture_pinned_water_session',{directOnly:false},()=>session);
 db.exec(isolatedWaterVitalsDDL);
 return makeIsolatedNeutralVitals({db,enabled,owner,actor});
}
