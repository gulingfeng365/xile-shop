import {positive,natural,label} from './protocol.mjs';
import {sameActor} from './access.mjs';

export const requestId=s=>typeof s==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(s);
const pending=Object.freeze({state:'pending'});
const locked=Object.freeze({state:'denied'});
// The actor comes from the authenticated host, not the network message.
// Absence of a row cannot tell a cancelled request from one still in flight.
// The host must bind the original request to the same world/epoch and life:
// R849 indexes by account and request only. A current login alone is not proof.
export function societyReceipt({db,authorize,belongs}){
 if(!db?.prepare||typeof authorize!=='function'||typeof belongs!=='function')throw Error('receipt owner');
 return async function lookup(c,command){
  if(!requestId(command?.request)||!label(command.type)||c.closed)return locked;
  const actor={...c.actor},body=JSON.stringify(command),id=command.request;
  if(!label(actor.world)||!label(actor.epoch)||!label(actor.alias)||!positive(actor.life))return locked;
  const active=()=>!c.closed&&sameActor(actor,c.actor)&&actor.owner===c.actor.owner;
  try{
   const uid=await authorize(c);
   if(!active()||typeof uid!=='string'||!uid)return locked;
   const row=await db.prepare('SELECT command,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?')
    .bind(uid,id).first();
   if(!active()||await authorize(c)!==uid||!active())return locked;
   if(!row)return pending;
   if(!positive(row.version)||!natural(row.world_ms))return pending;
   if(await belongs({actor,uid,id,version:row.version,worldMs:row.world_ms})!==true||
    !active()||await authorize(c)!==uid||!active())return locked;
   if(row.command!==body)return {state:'conflict',actionId:id};
   return {state:'settled',actionId:id,version:row.version,worldMs:row.world_ms};
  }catch{return active()?pending:locked}
 };
}

// Ephemeral observations only. A pending result cannot certify a sale or
// clear a previous operation. Re-read the owner's current state on success.
export async function reconcile(c,command,{lookup,refresh}){
 const actor={...c.actor},request=command?.request;
 const active=()=>!c.closed&&sameActor(actor,c.actor)&&actor.owner===c.actor.owner&&command?.request===request;
 if(!requestId(request)||!active())return locked;
 let result;
 try{result=await lookup(c,command)}catch{return active()?pending:locked}
 if(!active())return locked;
 if(result.state!=='settled'||!requestId(command.request)||result.actionId!==command.request||
   !positive(result.version)||c.closed)return result.state==='settled'?pending:result;
 try{
  const current=await refresh(c,result);
  if(!active())return locked;
  if(!current||!positive(current.version)||current.version<result.version)return pending;
  return {...result,asOf:current.version};
 }catch{return pending}
}

// Whitelist a public progress indicator. The owner has already decided
// whether there is a queue/action and whether it may be displayed. Do not
// disclose counters, stock, debit, request ID, outcome or private equipment.
export function checkoutPose(approved,pose,viewer,now){
 if(!pose||!positive(pose.version)||!label(pose.alias)||!natural(pose.at)||!natural(now)||
    !natural(pose.until)||pose.at>now||pose.until<=now||pose.until-pose.at>12000||
    !['waiting','checkout','leaving'].includes(pose.phase)||approved(viewer,pose)!==true||
    pose.room!==viewer.room||pose.world!==viewer.world||pose.epoch!==viewer.epoch)return null;
 const {alias,version,at,until,phase}=pose;
 return {alias,version,at,until,phase};
}
