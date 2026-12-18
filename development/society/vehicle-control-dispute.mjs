// Fictional state only. Not wired to a public command: facts must come from
// the game server (authenticated role, vehicle session, operator review).
// A character match key is not authentication and cannot be supplied by the UI.
import {fleet,parseFleetPlate,permitted} from '../../site/city2d-fleet.js';

const road='road-private';
const limits={pendingMs:30_000,leaseMs:60_000};
const modes=new Set([road,'road-taxi','road-bus','coach','tram','metro','rail','boat','air']);
const actorScope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const eventID=s=>typeof s==='string'&&/^[a-z0-9-]{8,64}$/.test(s);
const safe=n=>Number.isSafeInteger(n)&&n>=0;

// The authenticated account is resolved before this function. The registered
// title does not imply a live car instance, an NPC in it, or any new authority.
export function ordinaryRoadTitle(state,uid,scope){
 const p=typeof uid==='string'&&Object.hasOwn(state?.people??{},uid)?state.people[uid]:null;
 const title=p?.caravan,now=state?.now;
 if(!actorScope(scope)||!safe(now)||!title||p.suspended||p.incident||p.ride||
   title.model!==0||fleet[title.model]?.[4]!=='sedan'||!permitted(title.model,p,state.firms?.[p.firm]))return null;
 const plate=parseFleetPlate(title.plate);
 const expires=title.rentedUntil===undefined?title.insuredUntil:title.rentedUntil;
 if(plate?.city!==title.city||!safe(title.purchased)||title.purchased>now||!safe(expires)||expires<=now)return null;
 return Object.freeze({actorScope:scope,key:JSON.stringify([title.city,title.model,title.plate,title.purchased]),mode:road,expires});
}

const fail=(existing,code)=>({changed:false,code,record:existing??null});
const reaction=Object.freeze({
 pending:'review-queued',
 'declined':'driver-declined',
 'released':'normal-service-unaffected',
 controlled:'operator-approved-handoff'
});
function written(record,phase,now,extra={}){
 const history=[...(record.history??[]),{phase,at:now}].slice(-4);
 const next={...record,...extra,phase,revision:record.revision+1,updatedAt:now,reaction:reaction[phase],history};
 return {changed:true,code:phase,record:next};
}
function sameRole(record,checked){
 return record?.actorScope===checked.actorScope&&record.vehicleKey===checked.vehicle?.key;
}
function matchesVehicle(checked){
 const v=checked.vehicle;
 return actorScope(checked.actorScope)&&safe(checked.now)&&safe(v?.revision)&&
  typeof v.key==='string'&&v.key.length>0&&v.key.length<=150&&modes.has(v.mode)
}
function eligible(checked){
 const {vehicle:v,title,now}=checked;
 return v.mode===road&&title?.mode===road&&title.actorScope===checked.actorScope&&title.key===v.key&&title.expires>now;
}
function matchesReview(record,checked){
 const {vehicle:v,review}=checked;
 return review?.caseId===record.caseId&&review.actorScope===record.actorScope&&
   review.vehicleKey===record.vehicleKey&&review.vehicleRevision===v.revision&&
   safe(review.at)&&review.at>=record.updatedAt&&review.at<=checked.now;
}
function operatorHandoff(record,checked){
 const v=checked.vehicle;
 return checked.atVehicle===true&&v.stationary===true&&v.activeService===false&&v.occupants===0&&v.npcCurrentDriver===true&&
   checked.review?.phase==='approved'&&matchesReview(record,checked);
}

// No title, route, fare, driver or occupant object is modified. Only this
// fictional review/lease record can change. An absent server fact denies.
export function transitionVehicleControl(record,command,checked){
 if(!checked||!matchesVehicle(checked)||checked.paused!==false)return fail(null,'unverified-scene');
 if(record&&!sameRole(record,checked))return fail(null,'unverified-scene');
 const {vehicle:v,now}=checked;
 if(record&&(!safe(record.updatedAt)||now<record.updatedAt))return fail(record,'stale');
 if(command?.op==='open'){
  if(record||!eventID(checked.newCaseId)||checked.atVehicle!==true)return fail(record,'unverified-scene');
  const item={caseId:checked.newCaseId,actorScope:checked.actorScope,vehicleKey:v.key,mode:v.mode,
   vehicleRevision:v.revision,revision:0,openedAt:now};
  return written(item,eligible(checked)&&v.npcCurrentDriver===true?'pending':'declined',now);
 }
 if(!record||command?.caseId!==record.caseId||command.revision!==record.revision)return fail(record,'stale');
 if(command.op==='release'&&['pending','controlled'].includes(record.phase))
  return written(record,'released',now,{leaseUntil:null});
 if(command.op!=='resolve'||record.phase!=='pending')return fail(record,'stale');
 if(!eligible(checked)||v.revision!==record.vehicleRevision||now-record.openedAt>limits.pendingMs)
  return written(record,'declined',now);
 if(!operatorHandoff(record,checked))
  return checked.review?.phase==='declined'&&matchesReview(record,checked)
   ?written(record,'declined',now):fail(record,'awaiting-operator');
 return written(record,'controlled',now,{leaseUntil:Math.min(now+limits.leaseMs,checked.title.expires)});
}

// A read never borrows previous account, vehicle revision or expired rights.
// The returned narrow projection contains no player/NPC identifiers or title.
export function vehicleControlStatus(record,checked){
 if(!record||!checked||!matchesVehicle(checked)||!sameRole(record,checked))return null;
 const active=record.phase==='controlled'&&checked.paused===false&&checked.atVehicle===true&&eligible(checked)&&
  checked.now>=record.updatedAt&&checked.now<record.leaseUntil&&record.vehicleRevision===checked.vehicle.revision&&
  checked.vehicle.activeService===false&&checked.vehicle.occupants===0;
 return {caseId:record.caseId,phase:record.phase==='controlled'&&!active?'released':record.phase,
  reaction:record.phase==='controlled'&&!active?reaction.released:record.reaction,active};
}
