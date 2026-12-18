// Private server composition only. No request route, position input, general
// proof minter, billing, or public write entry point is installed here.
import {consumeApricotBoardObservation} from './world63-bus-continuous-evidence.mjs';
import {readWorld63SceneAuthority} from './world63-scene-authority.mjs';
import {keepConfirmedApricotRide,describeConfirmedApricotRide,settleConfirmedApricotArrival} from './confirmed-bus-rides.mjs';
const fail=code=>({ok:false,code});

export function sharedConfirmedBusSeat({route,verifiedCurb,observeBoarding,fencedArrival}={}){
 async function sessionActor(request,env){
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
  if(person.incident||['custody','criminalHold','sentence'].includes(person.armory?.case?.stage))
   return fail('character-unavailable');
  return {ok:true,...actor,clock,epoch,expectedVersion,worldEpoch:epoch.id+':'+epoch.at};
 }
 const run=operation=>async (request,env,id)=>{
  try{
   const actor=await sessionActor(request,env);
   if(!actor.ok)return actor;
   const result=await operation(env.XILE_DB,actor,id);
   // For reads, the caller should not render a stale seat after world CAS changes.
   if(operation===describe||result.replay===true){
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
  acceptVerifiedBoarding:run((db,actor,input)=>{
   // Private intent envelope; old server callers without one must still prove each retry.
   const id=typeof input==='string'?input:input?.eventId,intent=typeof input==='string'?undefined:input?.intent;
   if(typeof input!=='string'&&intent===undefined)return fail('not-admitted');
   return keepConfirmedApricotRide(db,actor,id,{route,intent,
    readVerifiedBoarding:()=>consumeApricotBoardObservation(actor,id,{observeBoarding,route,verifiedCurb})})
  }),
  describe:run(describe),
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
