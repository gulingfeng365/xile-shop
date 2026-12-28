// Projection of an already-authorized sealed pilot journey. A render frame
// is not a seat grant, bank action, collision authority or position write.
import {cabLegs} from './city2d-cab-route.js';
import {cabFareConfirmed} from './city2d-cab-dispatch.js';
import {readPublicClock} from './city2d-world-calendar.js';
import {cabDoorGeometry} from './city2d-cab-physical.js';
const scopeOk=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const finite=n=>Number.isFinite(n)&&n>=0;
const instance=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
function verifiedPlan(plan,leg){
 if(!plan||!finite(plan.start)||plan.start>leg.duration||!Number.isSafeInteger(plan.depart)||
   !Number.isSafeInteger(plan.until)||!Array.isArray(plan.waits))return false;
 let delay=0,last=plan.start-1;
 for(const w of plan.waits){
  if(!w||!finite(w.at)||w.at<=last||!leg.signals.some(s=>s.at===w.at)||
     w.arrival!==w.at-plan.start+delay||!finite(w.until)||w.until<w.arrival||w.until-w.arrival>30000)return false;
  last=w.at;delay+=w.until-w.arrival;
 }
 return plan.until===plan.depart+leg.duration-plan.start+delay;
}
export function cabMapFrame({journey:q,receipt,generation,scope,currentScope,clock,previous=null}){
 if(!scopeOk(scope)||scope!==currentScope||!q||![0,1].includes(q.index)||q.generation!==generation||
   !Number.isSafeInteger(generation)||generation<1||!['waiting','riding'].includes(q.state)||!instance(q.vehicleId)||
   q.from!==cabLegs[q.index].name||q.to!==cabLegs[1-q.index].name||typeof q.id!=='string'||!q.id||
   !cabDoorGeometry(q.index,q.boardDoor)||!cabDoorGeometry(1-q.index,q.exitDoor))return null;
 const time=readPublicClock(clock);if(!time||time.paused)return null;
 const riding=q.state==='riding',leg=cabLegs[riding?q.index:1-q.index],plan=q.plan;
 if(!verifiedPlan(plan,leg)||time.phase<plan.depart||
    (!riding&&(!finite(q.expires)||time.phase>=q.expires))||
    (riding&&!cabFareConfirmed(q,receipt)))return null;
 if(previous&&(previous.id!==q.id||previous.vehicleId!==q.vehicleId||previous.scope!==scope||previous.generation!==generation||time.phase<previous.motionMs))return null;
 const elapsed=Math.min(plan.until-plan.depart,time.phase-plan.depart);
 let t=plan.start+elapsed;
 for(const w of plan.waits){
  if(elapsed<w.arrival)break;
  if(elapsed<w.until){t=w.at;break}
  t-=w.until-w.arrival;
 }
 const path=leg.path,i=path.findIndex(p=>p[0]>=t);
 const a=i<=0?path[0]:path[i-1],b=i<0?path.at(-1):path[Math.max(1,i)];
 const r=i<0?1:i===0?0:(t-a[0])/(b[0]-a[0]);
 const vehicle={id:q.vehicleId,x:a[1]+(b[1]-a[1])*r,y:a[2]+(b[2]-a[2])*r,
  angle:Math.atan2(b[2]-a[2],b[1]-a[1]),style:'sedan',mode:q.mode};
 const ready=time.phase>=plan.until;
 return {id:q.id,vehicleId:q.vehicleId,scope,generation,motionMs:time.phase,state:q.state,vehicle,ready,
  passenger:riding?{x:vehicle.x,y:vehicle.y,aboard:true}:null,
  pickup:!riding&&ready?{x:q.boardDoor.x,y:q.boardDoor.y}:null,
  exit:riding&&ready?{from:[vehicle.x,vehicle.y],to:[q.exitDoor.x,q.exitDoor.y]}:null};
}
// The host must walk/sweep the final door connector with existing shared
// geometry. Failure does not invent a new landing point or skip arrival.
export function cabExitPath(frame,edgePassable){
 const exit=frame?.exit;
 if(!exit||!edgePassable?.(...exit.from,...exit.to))return null;
 return [exit.to.slice()];
}
