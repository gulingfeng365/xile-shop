// Default-off internal ordinary-player origin owner candidate. No existing HTTP
// route calls this capability; it does not widen the protected QA encounter.
// A real completed transport receipt, not the player's raw map coordinates,
// is the only source for an existing ordinary account with no motion head.
import {readAuthority} from './authority-read.mjs';
import {readState} from './storage.mjs';
import {readCommittedRailArrival} from './world63-parking-arrival-anchor.mjs';
import {formalMotionEncounterAuthority,initializeFormalPlayerMotion} from './world63-formal-motion-encounter.mjs';
export const ordinaryRailOriginAuthority=Symbol('ordinary-real-rail-exit-owner');
export const ordinaryRailOriginEnabled=(env,authority)=>authority===ordinaryRailOriginAuthority&&env?.WORLD63_ORDINARY_RAIL_FOOT_ORIGIN==='owner-approved-ordinary-rail-foot-v1';
const no=code=>({ok:false,code});
export async function initializeOrdinaryRailFoot(env,uid,authority){
 if(!ordinaryRailOriginEnabled(env,authority)||typeof uid!=='string'||!uid)return no('disabled');
 const db=env.XILE_DB,snapshot=await readAuthority(env,uid),{state,version}=await readState(db);
 if(!snapshot?.ok||snapshot.world.version!==version||!snapshot.clock||snapshot.clock.paused!==false||!Object.hasOwn(state?.people??{},uid))return no('current-actor-unavailable');
 const p=state.people[uid],arrival=await readCommittedRailArrival(env,uid,{person:p,now:snapshot.clock.worldMs,worldVersion:version});
 if(!arrival)return no('no-recent-committed-rail-arrival');
 const {proof:q,context}=arrival;
 // The real arrival is the authoritative event. This current station hall
 // sample can only attest that the caller is actually attempting its exit;
 // it supplies no coordinates to the formal movement ledger.
 const spot=await db.prepare("SELECT room,x,y,vehicle,seen FROM society_presence WHERE actor=? AND seen>?").bind(uid,Date.now()-5000).first();
 if(!spot||spot.vehicle||spot.room!==q.room||!Number.isFinite(spot.x)||!Number.isFinite(spot.y)||Math.hypot(spot.x-420,spot.y-499)>24)return no('actual-matching-station-exit-required');
 const old=await db.prepare("SELECT EXISTS(SELECT 1 FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind='player' AND subject_key=?) OR EXISTS(SELECT 1 FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind='player' AND subject_key=?) present").bind(q.epochId,q.epochAt,uid,q.epochId,q.epochAt,uid).first();
 if(old?.present)return no('existing-position-owner');
 const requestId='ordinary-rail:'+q.arrivalId;
 const result=await initializeFormalPlayerMotion(env,{uid,requestId},context,{readApprovedAnchor:async s=>s.uid===uid&&s.cid===q.actorCid&&s.generation===q.actorGeneration&&s.epochId===q.epochId&&s.epochAt===q.epochAt&&s.worldVersion===context.worldVersion?{...s,kind:'verified-arrival-anchor',receiptId:'rail-arrival:'+q.receiptId,topologyHash:q.topologyHash,position:q.position.slice()}:null},formalMotionEncounterAuthority);
 if(result.ok&&result.head?.lastRequest!==requestId)return no('existing-position-owner');
 return result
}

