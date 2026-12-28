// Only the existing owning Worker may instantiate this internal bridge with
// a real lease directory and authenticated private Area transport.
// No route, binding, migration, scheduling or default activation here.
import {authorizeWorld63} from '../../society/world63-auth-entry.mjs';
import {hash} from '../../society/worker.mjs';
import {readAuthority} from '../../society/authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from '../../society/world63-pop-formal-local-scene-feed.mjs';
import {readVerifiedFormalObserver,formalMotionEncounterAuthority} from '../../society/world63-formal-motion-encounter.mjs';
import {createOwnerProofReader,createOwnerGrantBridge} from './owner-bridge.mjs';
export function createFormalRealtimeOwner({directory,transport,wall=Date.now}){
 const reader=createOwnerProofReader({
  authorize:authorizeWorld63,hash,wall,
  readContext:async(env,uid)=>readFormalMotionContext(env,uid,await readAuthority(env,uid),formalMotionContextAuthority),
  readObserver:(env,uid,q)=>readVerifiedFormalObserver(env.XILE_DB,uid,q,formalMotionEncounterAuthority,false)
 });
 return createOwnerGrantBridge({reader,directory,transport,wall});
}
