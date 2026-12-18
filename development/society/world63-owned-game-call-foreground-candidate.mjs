// Dormant, server-side, read-only projection for the fictional game desk.
// Caller already authenticated uid and captured state/version/epoch and
// original transaction evidence; none can come from a browser or a GET repair.
import {caseDesk} from './legal.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {currentWorld63PoliceCaller,projectWorld63OwnPoliceCallerReceipt} from './world63-owned-game-call-receipt-candidate.mjs';

const tag='world63-owned-game-call-foreground-v1';
export async function world63GameCallForegroundRead({db,uid,state,version,epoch,clock,receipt}={},trustedDesk){
 const current=currentWorld63PoliceCaller(state,uid,epoch);
 if(!current||!Number.isSafeInteger(version)||version<1||!Number.isSafeInteger(receipt?.version)||
    receipt.version<1||receipt.version>version||!Number.isSafeInteger(clock?.worldMs)||clock.worldMs<state.now||
    typeof clock.paused!=='boolean'||typeof receipt.requestId!=='string')return null;
 const oldView=trustedDesk??await caseDesk(db,state,uid,clock,true);
 const {call}=projectWorld63OwnPoliceCallerReceipt(oldView,current,receipt);
 if(!call||Math.max(call.assignedAt??0,call.completedAt??0)>state.now)return null;
 const scope=await world63VisualReturnScope(db,uid,state.people[uid],epoch);
 if(!scope)return null;
 const input=JSON.stringify([tag,current.uid,current.cid,current.generation,current.epochId,current.epochAt,
  receipt.requestId,receipt.version,receipt.accepted.at]);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
 const pin=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 // Recheck one trusted version/epoch read after the async projection. Never
 // seal a known-obsolete snapshot when the authorized world moved meanwhile.
 const head=await db.prepare(`SELECT w.version,r.request_id,r.command,r.world_ms FROM society_world w
  JOIN society_receipts r ON r.actor='' AND r.delta=0 AND
  ((r.request_id='national-initial-world.formal.v1' AND r.version=1) OR
   (r.request_id='national-initial-world.formal.v2' AND r.version=2))
  WHERE w.singleton=1 ORDER BY r.version DESC LIMIT 1`).first();
 if(head?.version!==version||head.request_id!==current.epochId||head.world_ms!==current.epochAt||
    head.command!=='initial-national-world')return null;
 return Object.freeze({tag,pin,scope,version,call:Object.freeze(call)});
}
