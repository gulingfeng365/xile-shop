// Wiring candidate: keeps the already-authorized fictional call action and
// its discardable UI proof in the existing atomic world write. Never grants a
// role, reads an external service, or assigns/dispatches a response.
import {caseDesk} from './legal.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {bindFreshWorld63PoliceCallerReceipt,currentWorld63PoliceCaller} from './world63-owned-game-call-receipt-candidate.mjs';
import {world63GameCallForegroundRead} from './world63-owned-game-call-foreground-candidate.mjs';

export const world63BoundGameCall=Symbol('world63-bound-game-call');
export function world63BoundGameCallAllowed(compiled,env){
 return compiled===true&&env?.WORLD63_GAME_CALL_OWNERSHIP==='bound-game-receipt-v1'
}
export const isWorld63OwnGameCall=cmd=>cmd?.type==='legal'&&cmd?.op==='call';

export async function beginWorld63GameCallBinding(db,version,state,uid){
 const epoch=await readWorld63Epoch(db);
 if(!currentWorld63PoliceCaller(state,uid,epoch))return null;
 const p=state.people[uid];
 // Only what the original proof constructor uses is captured before mutation.
 const own={cid:p.cid,lifeStatus:p.lifeStatus,deceased:p.deceased,
  incident:p.incident&&{stage:p.incident.stage},policeCall:p.policeCall&&{at:p.policeCall.at}};
 if(Object.hasOwn(p,'generation'))own.generation=p.generation;
 return {epoch,version,state:{now:state.now,people:{[uid]:own}}}
}

export async function stageWorld63GameCallBinding(db,{uid,before,state,version,posted,clock}){
 // This descriptor denotes the exact original receipt SQL values, not
 // independently visible proof. The final D1 batch stores both or neither.
 const desk=await caseDesk(db,state,uid,clock,true);
 const binding=bindFreshWorld63PoliceCallerReceipt({uid,before,after:{state,version,epoch:before.epoch},
  committed:posted,desk});
 if(!binding)return false;
 state.people[uid].policeCall.ownReceipt=binding;
 return true
}

export async function readWorld63BoundGameCallDesk(db,state,version,uid,clock,formal){
 const desk=await caseDesk(db,state,uid,clock,formal);
 const {call,...others}=desk;
 const p=Object.hasOwn(state?.people??{},uid)?state.people[uid]:null;
 const receipt=p?.policeCall?.ownReceipt,epoch=await readWorld63Epoch(db);
 const active=currentWorld63PoliceCaller(state,uid,epoch);
 if(!call||!receipt||!active||typeof receipt.requestId!=='string'||
    !/^[-a-zA-Z0-9]{8,64}$/.test(receipt.requestId))return others;
 const posted=await db.prepare('SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?')
  .bind(uid,receipt.requestId).first();
 if(!posted||posted.delta!==0||posted.version!==receipt.version||
    posted.world_ms!==p.policeCall.at||posted.world_ms!==receipt.accepted?.at)return others;
 let command;
 try{command=JSON.parse(posted.command)}catch{return others}
 if(!isWorld63OwnGameCall(command)||command.request!==receipt.requestId||command.kind!==p.policeCall.kind)return others;
 const foregroundReceipt=await world63GameCallForegroundRead({db,state,version,uid,epoch,clock,receipt},desk);
 return foregroundReceipt?{...others,call:foregroundReceipt.call,foregroundReceipt}:others
}
