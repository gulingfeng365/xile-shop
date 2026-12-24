import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority,checkAuthority} from './authority-read.mjs';
import {readState} from './storage.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {validWorld63} from './world63-boundary.mjs';

const fail=code=>Object.freeze({ok:false,code});
const validId=value=>typeof value==='string'&&value.length>0&&value.length<=128&&!/\s/.test(value);

// Private consumer context for proofs derived from the shared server simulation.
// This is not a position proof, receipt or a write route. Opening the map or
// uploading presence never creates a CID. A future transaction must still
// recheck its own proof, epoch and world-version CAS when writing.
export async function readWorld63SceneAuthority(request,env){
 let uid;
 try{uid=await authorizeWorld63(request,env)}catch{return fail('identity-unavailable')}
 if(typeof uid!=='string')return fail(uid?.status===401?'sign-in-required':'identity-unavailable');
 let epoch,finalEpoch,head,first;
 try{
  first=await readAuthority(env,uid);
  if(!first.ok)return fail(first.code);
  const permission=checkAuthority(first);
  if(!permission.ok)return fail(permission.code);
  if(!Number.isSafeInteger(first.clock.revision))return fail('clock-revision-required');
  epoch=await readWorld63Epoch(env.XILE_DB);
  if(!epoch)return fail('epoch-required');
  head=await readState(env.XILE_DB);
  finalEpoch=await readWorld63Epoch(env.XILE_DB);
  const current=await authorizeWorld63(request,env);
  if(current!==uid)return fail('session-changed');
  const last=await readAuthority(env,uid);
  if(!last.ok)return fail(last.code);
  if(last.clock.paused||last.clock.revision!==first.clock.revision||
     last.clock.protocol!==first.clock.protocol||last.clock.rate!==first.clock.rate||
     last.clock.worldMs<first.clock.worldMs||last.clock.motionMs<first.clock.motionMs)
   return fail('clock-changed');
  if(last.world.version!==head.version||last.world.processedMs!==head.state?.now)
   return fail('state-changed');
 }catch{return fail('state-unavailable')}
 if(!finalEpoch||epoch.request_id!==finalEpoch.request_id||epoch.world_ms!==finalEpoch.world_ms||
    first.world.version!==head.version||first.world.processedMs!==head.state?.now)
  return fail('state-changed');
 if(!validWorld63(head.state))return fail('state-invalid');
 const person=Object.hasOwn(head.state.people??{},uid)?head.state.people[uid]:null;
 if(!person)return fail('character-required');
 const generation=person.generation??1;
 if(!validId(person.cid)||!Number.isSafeInteger(generation)||generation<1)return fail('character-unbound');
 if(person.deceased===true||person.lifeStatus==='deceased'||person.incident?.stage==='dead')
  return fail('character-unavailable');
 return Object.freeze({ok:true,actor:Object.freeze({uid,cid:person.cid,generation}),
  epoch:Object.freeze({id:epoch.request_id,at:epoch.world_ms}),
  clock:Object.freeze({worldMs:first.clock.worldMs,revision:first.clock.revision,rate:first.clock.rate,paused:false,
   ...(first.clock.protocol===dualPhaseV1?{protocol:dualPhaseV1,motionMs:first.clock.motionMs}:{})}),
  expectedVersion:first.world.version});
}

// Private boundary. Neither this result nor a browser position can issue a
// seat, move a parked car or establish a collision. Keep the record on server.
export async function readSceneFrame(request,env,previous=null){
 const frame=await readWorld63SceneAuthority(request,env);
 if(!frame.ok)return frame;
 if(frame.clock.protocol!==dualPhaseV1)return fail('motion-clock-required');
 if(previous){
  const {actor:a,epoch:e,clock:c}=previous;
  if(previous.ok!==true||a?.uid!==frame.actor.uid||a.cid!==frame.actor.cid||
     a.generation!==frame.actor.generation||e?.id!==frame.epoch.id||e.at!==frame.epoch.at)
   return fail('scene-changed');
  if(c?.protocol!==dualPhaseV1||c.revision!==frame.clock.revision||c.rate!==frame.clock.rate||
     !(frame.expectedVersion>=previous.expectedVersion)||!(frame.clock.worldMs>=c.worldMs)||
     !(frame.clock.motionMs>c.motionMs))return fail('scene-discontinuity')
 }
 return frame
}
