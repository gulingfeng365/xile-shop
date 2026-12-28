// Private server composition only. No request route, position input, general
// proof minter, billing, or public write entry point is installed here.
import {consumeApricotBoardObservation} from './world63-bus-continuous-evidence.mjs';
import {readWorld63SceneAuthority} from './world63-scene-authority.mjs';
import {keepConfirmedApricotRide,describeConfirmedApricotRide,settleConfirmedApricotArrival} from './confirmed-bus-rides.mjs';
const fail=code=>({ok:false,code});

export async function sessionActor(request,env){
  const view=await readWorld63SceneAuthority(request,env);
  if(!view.ok)return view;
  const {actor,epoch,clock,expectedVersion}=view;
  // Incidents/detention remain excluded, as with the existing private ride
  // reader. The checked state below will not be reused after the world changes.
  const state=await env.XILE_DB.prepare(`SELECT COALESCE(p.body,json_extract(w.body,?)) AS person
   FROM society_world w LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=? AND p.revision<=w.version
   WHERE w.singleton=1 AND w.version=?`).bind('$.people."'+actor.uid+'"',actor.uid,expectedVersion).first();
  if(!state?.person)return fail('state-changed');
  const person=JSON.parse(state.person);
  if(person.cid!==actor.cid||(person.generation??1)!==actor.generation)return fail('state-changed');
  // The dormant seat owner must never start a parallel trip around the
  // existing ordinary runtime's current ride, rail, tram or driving state.
  // This does not create, overwrite or clear any legacy/ordinary busRide.
  if(['busRide','ride','railJourney','metro2Journey','tram','coastRide','serverDrive','flight'].some(k=>person[k]))return fail('existing-transport-active');
  if(person.incident||['custody','criminalHold','sentence'].includes(person.armory?.case?.stage))
   return fail('character-unavailable');
  return {ok:true,...actor,clock,epoch,expectedVersion,worldEpoch:epoch.id+':'+epoch.at};
 }
export function sharedConfirmedBusSeat({route,verifiedCurb,observeBoarding,fencedArrival,step,place}={}){
 const run=operation=>async (request,env,id)=>{
  try{
   const actor=await sessionActor(request,env);
   if(!actor.ok)return actor;
   const result=await operation(env.XILE_DB,actor,id);
   // For reads, the caller should not render a stale seat after world CAS changes.
   if(operation===describe){
    const guard=await env.XILE_DB.prepare('SELECT version FROM society_world WHERE singleton=1 AND version=?')
     .bind(actor.expectedVersion).first();
    if(!guard)return fail('state-changed');
   }
   return result;
  }catch{return fail('ride-unavailable')}
 };
 const describe=(db,actor)=>describeConfirmedApricotRide(db,actor,{route,verifiedCurb});
 return {
  // The boarding ID is server-owned and the verifier is a private dependency,
  // not serialized capability or request body. A timetable reading is not it.
  acceptVerifiedBoarding:run(async(db,actor,id)=>{
   if(typeof id!=='string'||!/^[a-zA-Z0-9:_-]{1,128}$/.test(id))return fail('boarding-unproved');
   // A successful commit consumes the foot cursor. A retried request must
   // look up that exact receipt instead of requiring the retired cursor.
   const replay=await db.prepare(`SELECT lease_id,delivered_motion_ms FROM world63_confirmed_bus_rides
    WHERE boarding_receipt=? AND uid=? AND cid=? AND generation=? AND world_epoch=?
    AND route_key=? AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)`)
    .bind(id,actor.uid,actor.cid,actor.generation,actor.worldEpoch,route.key,actor.expectedVersion).first();
   if(replay)return {ok:true,leaseId:replay.lease_id,replay:true,closed:replay.delivered_motion_ms!==null};
   return keepConfirmedApricotRide(db,actor,id,{route,
   readVerifiedBoarding:()=>consumeApricotBoardObservation(actor,id,{observeBoarding,route,verifiedCurb})});
  }),
  describe:run(describe),
  place:run((db,actor)=>place(db,actor)),
  step:run((db,actor,intent)=>step(db,actor,intent)),
  // Private progression hook, not callable by a browser endpoint or Cron here.
  advanceVerifiedTransit:run(async (db,actor)=>{
   const next=await describe(db,actor);
   if(!next.ok||next.state!=='arrived')return next;
   const result=await settleConfirmedApricotArrival(db,actor,{route,verifiedCurb,fencedArrival});
   return result.ok?{...result,motionApplied:true}:result;
  }),
  commitArrival:run((db,actor)=>settleConfirmedApricotArrival(db,actor,{route,verifiedCurb,fencedArrival}))
 };
}
