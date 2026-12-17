import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority,checkAuthority} from './authority-read.mjs';
import {readState} from './storage.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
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
   ...(first.clock.protocol?{protocol:first.clock.protocol,motionMs:first.clock.motionMs}:{})}),
  expectedVersion:first.world.version});
}
