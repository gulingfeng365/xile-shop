import {initializeIsolatedWaterVitals} from './world63-isolated-water-vitals.mjs';

const blocked=()=>({ok:false,code:'authority-unavailable'});
const nonce=v=>typeof v==='string'&&/^[-a-zA-Z0-9]{8,100}$/.test(v);
const hooked=new WeakSet();
// Important: 6fa52a6 movement observations (even completeDeep) all have
// maySettle:false. This bridge does not accept any such DTO, even from a caller
// who owns the capability. Only an independent internal producer can precommit
// both a completed effect and its immutable motion witness. The read-only TEMP
// view feeds the existing reducer inside its own transaction, not in a prior
// async observation step. Test schema only; no producer or mutation endpoint.
const provenanceDDL=`
CREATE TABLE fixture_lake_effect_witness (
 world_epoch TEXT NOT NULL, nonce TEXT NOT NULL, source_ref TEXT NOT NULL,
 uid TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL, scope TEXT NOT NULL,
 opaque_session TEXT NOT NULL, topology TEXT NOT NULL, qualification_rev INTEGER NOT NULL,
 actor_revision INTEGER NOT NULL, commit_id TEXT NOT NULL,
 producer TEXT NOT NULL, status TEXT NOT NULL,
 protocol TEXT NOT NULL, running INTEGER NOT NULL, rate REAL NOT NULL, clock_revision INTEGER NOT NULL,
 world_ms INTEGER NOT NULL, motion_from_ms INTEGER NOT NULL, motion_at_ms INTEGER NOT NULL,
 frame_revision INTEGER NOT NULL, blocker_revision INTEGER NOT NULL,
 complete_deep INTEGER NOT NULL, continuous INTEGER NOT NULL,
 PRIMARY KEY(world_epoch,nonce), UNIQUE(world_epoch,source_ref), UNIQUE(world_epoch,commit_id));
CREATE TEMP VIEW fixture_vital_event AS
 SELECT base.world_epoch,base.nonce,base.source_ref,base.packet
 FROM main.fixture_vital_event base
 JOIN main.fixture_water_completed e
   ON e.world_epoch=base.world_epoch AND e.nonce=base.nonce AND e.source_ref=base.source_ref
 JOIN main.fixture_lake_effect_witness w
   ON w.world_epoch=e.world_epoch AND w.nonce=e.nonce AND w.source_ref=e.source_ref
   AND w.uid=e.uid AND w.cid=e.cid AND w.generation=e.generation AND w.scope=e.scope
   AND w.opaque_session=e.opaque_session AND w.topology=e.topology
   AND w.qualification_rev=e.qualification_rev AND w.actor_revision=e.actor_revision
   AND w.clock_revision=e.clock_revision AND w.world_ms=e.world_ms
   AND w.motion_from_ms=e.from_motion_ms AND w.motion_at_ms=e.motion_ms
 WHERE w.producer='isolated-water-effect-witness-v1' AND w.status='committed'
   AND w.protocol='world63-dual-phase-v1' AND w.running=1 AND w.rate=1.5
   AND length(w.commit_id) BETWEEN 8 AND 96
   AND w.frame_revision>0 AND w.blocker_revision>0
   AND w.complete_deep=1 AND w.continuous=1;
`;
export function initializeIsolatedPinnedWaterConsumer(options={}){
 const {db,enabled,owner}=options;
 if(!db||enabled!==true||!owner||typeof owner!=='object'||hooked.has(db))return {apply:blocked};
 hooked.add(db);
 let result;
 // An uninitialized disabled service or incompatible prior schema must fail
 // closed; never return the base writer if the pinned witness view failed.
 try{result=initializeIsolatedWaterVitals(options);db.exec(provenanceDDL)}catch{return {apply:blocked}}
 return {apply(caller,eventNonce){
  if(caller!==owner||!nonce(eventNonce))return blocked();
  return result.apply(caller,eventNonce);
 }};
}
