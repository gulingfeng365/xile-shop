// Dormant read/receipt policy for the existing fictional game desk only.
// Callers must already have authenticated the ordinary player's account and
// read the server's actual character, world and committed receipt. None of
// those values may come from a browser hint. This module has no I/O or routes.
const labels=Object.freeze({hazard:'现场险情',property:'财物纠纷',help:'请求协助'});
const epochIds=new Set(['national-initial-world.formal.v1','national-initial-world.formal.v2']);
const key=/^[-a-zA-Z0-9]{8,64}$/;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/\s/.test(s);
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const own=(o,k)=>Object.hasOwn(o??{},k);
const actorFor=(world,uid)=>own(world?.people,uid)?world.people[uid]:null;

export function currentWorld63PoliceCaller(state,uid,epoch){
 if(!id(uid)||!epochIds.has(epoch?.request_id)||epoch.command!=='initial-national-world'||
    !int(epoch.world_ms)||!int(state?.now,epoch.world_ms))return null;
 const p=actorFor(state,uid),generation=own(p,'generation')?p.generation:1;
 if(!id(p?.cid)||!int(generation,1)||p.deceased===true||p.lifeStatus==='deceased'||p.incident?.stage==='dead')return null;
 return Object.freeze({uid,cid:p.cid,generation,epochId:epoch.request_id,epochAt:epoch.world_ms,now:state.now});
}

const same=(a,b)=>!!a&&!!b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation&&
 a.epochId===b.epochId&&a.epochAt===b.epochAt;
const subject=({uid,cid,generation,epochId,epochAt})=>Object.freeze({uid,cid,generation,epochId,epochAt});

function normalized(call){
 if(!int(call?.at)||!Object.values(labels).includes(call.reason)||typeof call.locationAttached!=='boolean')return null;
 const {at,reason,status,locationAttached}=call,result={at,reason,status,locationAttached};
 if(status==='review-assigned'){
  if(!locationAttached||!int(call.assignedAt,at))return null;
  result.assignedAt=call.assignedAt;
 }else if(status==='review-completed'){
  if(!locationAttached||!int(call.completedAt,at))return null;
  result.completedAt=call.completedAt;
 }else if(status!=='awaiting-review')return null;
 return result
}

// Evidence constructor for an independently verified just-committed command.
// Never backfill a historical or unscoped record from a GET, a current role
// or the untrusted action payload. Event owner, scope and receipt eventually
// need to be persisted/rechecked in the existing atomic world write.
export function bindFreshWorld63PoliceCallerReceipt({uid,before,after,committed,desk}={}){
 const old=currentWorld63PoliceCaller(before?.state,uid,before?.epoch);
 const now=currentWorld63PoliceCaller(after?.state,uid,after?.epoch);
 const stored=actorFor(after?.state,uid)?.policeCall;
 if(!same(old,now)||!int(before?.version,1)||after?.version!==before.version+1||
    committed?.actor!==uid||committed.version!==after.version||committed.delta!==0||
    typeof committed.request_id!=='string'||!key.test(committed.request_id)||
    !int(committed.world_ms,now.epochAt)||committed.world_ms!==now.now||
    stored?.at!==committed.world_ms||stored.status!=='awaiting-review')return null;
 // The role's old latest report is not proof this new command created one.
 if(actorFor(before.state,uid)?.policeCall?.at===stored.at)return null;
 let command;
 try{command=JSON.parse(committed.command)}catch{return null}
 if(command?.type!=='legal'||command.op!=='call'||command.request!==committed.request_id||
    command.kind!==stored.kind||!own(labels,stored.kind))return null;
 const accepted=normalized(desk?.call);
 if(!accepted||accepted.at!==stored.at||accepted.reason!==labels[stored.kind]||
    accepted.status!=='awaiting-review'||accepted.locationAttached!==!!stored.location)return null;
 return Object.freeze({owner:subject(now),requestId:committed.request_id,version:after.version,
  accepted:Object.freeze(accepted)});
}

const usable=(active,record)=>same(active,record?.owner)&&int(record?.accepted?.at,active.epochAt)&&
 record.accepted.at<=active.now;

// This only gates the caller's own receipt field. The already-authorized
// entry point and any independently authorized non-caller desk fields are
// untouched. Old/malformed/mismatched records are hidden, never deleted.
export function projectWorld63OwnPoliceCallerReceipt(desk,active,record){
 const {call,...rest}=desk;
 if(!usable(active,record))return rest;
 const view=normalized(call),stamp=record.accepted;
 if(!view||view.at!==stamp.at||view.reason!==stamp.reason||view.locationAttached!==stamp.locationAttached)return rest;
 return {...rest,call:view}
}

// Uses the transaction owner's original immutable receipt for this specific
// submission. It does not return the newest unrelated call as a replay.
export function replayWorld63OwnPoliceCallerReceipt(active,record,requestId){
 return typeof requestId==='string'&&key.test(requestId)&&requestId===record?.requestId&&usable(active,record)
  ?normalized(record.accepted):null
}
