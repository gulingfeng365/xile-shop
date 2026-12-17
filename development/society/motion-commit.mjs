// Internal commit boundary for frames produced by a trusted game simulation.
// This module is not a fetch handler. Browser movement hints, IDs or effects
// do not themselves certify a frame, a collision or a durable loss.
import {readState,writeState} from './storage.mjs';
import {readClock} from './worker.mjs';
export const motionFrameId=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,95}$/.test(id);
const signature='motion.authoritative.frame.v1';
const MAX_ATTEMPTS=4;

export function createMotionCommit({resolveFrame,applyFrame}){
 if(typeof resolveFrame!=='function'||typeof applyFrame!=='function')
  throw new TypeError('authoritative frame and reducer needed');
 return async function commitMotionFrame(env,frameId){
  if(!motionFrameId(frameId))return {ok:false,code:'invalid-frame-id'};
  const db=env.XILE_DB,request='motion:v1:'+frameId;
  for(let n=0;n<MAX_ATTEMPTS;n++){
   const clock=await readClock(env);
   if(clock.paused)return {ok:false,code:'paused'};
   const row=await readState(db);
   if(!row.version||!row.state||row.state.now>clock.worldMs)
    return {ok:false,code:'world-not-ready'};
   const old=await db.prepare('SELECT command,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?')
      .bind('',request).first();
   if(old){
    if(old.command!==signature)return {ok:false,code:'receipt-conflict'};
    if(old.version>row.version)continue; // State and receipt reads may straddle another writer.
    return {ok:true,replayed:true,version:old.version,worldMs:old.world_ms};
   }
   // The trust boundary is the injected server-owned resolver. No client-supplied
   // event object, target, speed, impact amount or coordinate crosses this API.
   const verified=await resolveFrame(frameId,structuredClone(row.state),
    Object.freeze({worldMs:clock.worldMs,revision:clock.revision,version:row.version}));
   if(!verified||verified.eventId!==frameId||verified.revision!==clock.revision||
      verified.baseVersion!==row.version||!Number.isSafeInteger(verified.worldMs)||
      verified.worldMs<row.state.now||verified.worldMs>clock.worldMs)
     return {ok:false,code:'unverified-frame'};
   const next=structuredClone(row.state);
   const outcome=await applyFrame(next,verified);
   if(!outcome?.ok||outcome.changed!==true)return {ok:false,code:outcome?.code??'no-effect'};
   // Last authoritative read protects a concurrent pause/revision change.
   // There is no input to set or advance the public clock.
   const finalClock=await readClock(env);
   if(finalClock.paused)return {ok:false,code:'paused'};
   if(finalClock.revision!==clock.revision||finalClock.worldMs<verified.worldMs)
    return {ok:false,code:'clock-changed'};
   if(next.now!==row.state.now)return {ok:false,code:'invalid-reducer'};
   const version=row.version+1;
   try{
    await db.batch([
     db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
       .bind('',request,signature,0,version,verified.worldMs),
     ...writeState(db,next,version,row.previous)
    ]);
   }catch(e){
    if(/society_conflict|UNIQUE constraint/.test(String(e.message)))continue;
    throw e
   }
   return {ok:true,replayed:false,version,worldMs:verified.worldMs};
  }
  return {ok:false,code:'state-busy'};
 };
}
