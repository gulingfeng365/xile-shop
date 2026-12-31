// Recovery of an interrupted exit of the *existing isolated* cab owner.
// Browser storage is merely a pending intent. It cannot authorize a fare,
// arrival, vehicle, actor, or position. Require the latest owner GET and the
// exact approved side-door receipt before recovering the local visual route.
import {cabLegs} from './city2d-cab-route.js';
import {cabFareConfirmed} from './city2d-cab-dispatch.js';
import {cabDoorGeometry,cabStopPose} from './city2d-cab-physical.js';
const key='xl32.cab.pilot.pendingExit.v2';
const scopeOk=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const named=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s===s.trim()&&!/\s/.test(s);
const whole=n=>Number.isSafeInteger(n)&&n>=0;
const point=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&Number.isFinite(a?.x)&&Number.isFinite(a?.y);
const quote=q=>Object.fromEntries(['id','mode','city','from','to','vehicleId','quoteId','fare'].map(k=>[k,q[k]]));
function read(storage){
 try{const q=JSON.parse(storage().getItem(key));return q&&typeof q==='object'?q:null}catch{return null}
}
export function clearPilotCabExit(storage){try{storage().removeItem(key)}catch{}}
export function hasPilotCabExit(storage,scope){const q=read(storage);return !!q&&scopeOk(scope)&&q.scope===scope}
function sameQuote(m,q,r){
 return q?.id===m.quote?.id&&cabFareConfirmed(m.quote,r)&&r.receiptId===m.receipt&&
  (!q.state||q.state==='riding'&&q.generation===m.generation&&cabFareConfirmed(q,r)&&point(q.exitDoor,m.door)&&q.plan?.until===m.until);
}
export function rememberPilotCabExit(storage,scope,data,frame,request){
 const q=data?.journey,r=data?.receipt;
 if(!scopeOk(scope)||data?.pilot!==true||data.scope!==scope||!q||q.state!=='riding'||![0,1].includes(q.index)||
  q.generation!==data.generation||!whole(q.generation)||q.generation<1||!named(request)||
  q.from!==cabLegs[q.index].name||q.to!==cabLegs[1-q.index].name||!cabFareConfirmed(q,r)||
  !cabDoorGeometry(1-q.index,q.exitDoor)||!whole(q.plan?.until)||frame?.scope!==scope||frame.generation!==q.generation||
  frame.id!==q.id||frame.vehicleId!==q.vehicleId||frame.state!=='riding'||!frame.ready||
  frame.exit?.to?.[0]!==q.exitDoor.x||frame.exit?.to?.[1]!==q.exitDoor.y)return null;
 const previous=read(storage);
 if(previous?.scope===scope&&previous.generation===q.generation&&previous.index===q.index&&
  named(previous.request)&&sameQuote(previous,q,r))return previous.request;
 const m={scope,generation:q.generation,index:q.index,quote:quote(q),receipt:r.receiptId,request,
  door:{x:q.exitDoor.x,y:q.exitDoor.y},until:q.plan.until};
 try{storage().setItem(key,JSON.stringify(m));return read(storage)?.request===request?request:null}catch{return null}
}
export function pendingPilotCabExit(storage,scope,data,now){
 const m=read(storage);if(!m||!data)return null;
 const reject=()=>{clearPilotCabExit(storage);return null};
 if(!scopeOk(scope)||m.scope!==scope||data.pilot!==true||data.scope!==scope||m.generation!==data.generation||
   !whole(m.generation)||m.generation<1||![0,1].includes(m.index)||!named(m.request)||!named(m.receipt)||
   m.quote?.from!==cabLegs[m.index].name||m.quote?.to!==cabLegs[1-m.index].name||
   !cabDoorGeometry(1-m.index,m.door)||!whole(m.until))return reject();
 if(data.journey)return sameQuote(m,data.journey,data.receipt)?null:reject();
 const a=data.arrival,r=data.receipt;
 if(!a||!r||!sameQuote(m,a,r)||a.id!==m.quote.id||a.generation!==m.generation||
   a.to!==m.quote.to||a.arrivalRequest!==m.request||a.receiptId!==m.receipt||a.vehicleId!==m.quote.vehicleId||
   !whole(a.motionMs)||a.motionMs<m.until||!point(a.point,m.door)||
   !point(a.stationPoint,cabLegs[1-m.index].point))return reject();
 if(!whole(now)||now<a.motionMs)return null;
 if(now-a.motionMs>120000)return reject();
 const pose=cabStopPose(1-m.index);if(!pose)return reject();
 const vehicle={id:m.quote.vehicleId,x:pose.x,y:pose.y,angle:pose.heading,style:'sedan',mode:m.quote.mode};
 return {id:a.id,index:m.index,door:{...m.door},scope,generation:m.generation,vehicleId:vehicle.id,
  frame:{id:a.id,vehicleId:vehicle.id,scope,generation:m.generation,motionMs:a.motionMs,state:'riding',vehicle,ready:true,
   passenger:{x:vehicle.x,y:vehicle.y,aboard:true},exit:{from:[vehicle.x,vehicle.y],to:[m.door.x,m.door.y]}}};
}
// Do not recover from a completely unrelated place or an unauthorised scene.
// The original saved walking point or a point beside the surveyed same ride
// suffices, but never replaces the existing map host's collision/door check.
export function pilotCabRecoveryOrigin(proof,feet){
 if(!proof||!Array.isArray(feet)||feet.length!==2||!feet.every(Number.isFinite))return false;
 const [x,y]=feet;
 const near=(u,v)=>Math.hypot(x-u,y-v)<29;
 const start=cabLegs[proof.index]?.point;
 if(!start)return false;
 if(near(start.x,start.y)||near(proof.door.x,proof.door.y))return true;
 const path=cabLegs[proof.index].path;
 for(let i=1;i<path.length;i++){
  const [,ax,ay]=path[i-1],[,bx,by]=path[i],dx=bx-ax,dy=by-ay,d=dx*dx+dy*dy;
  const f=d?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/d)):0;
  if(near(ax+dx*f,ay+dy*f))return true;
 }
 return false;
}
