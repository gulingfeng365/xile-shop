// Private, stationary airport trainer. The trainee stays at the original
// desk. The displayed jet and exercise controls use the measured aircraft,
// actual stands and a real route, but cannot carry a passenger or issue a fare.
import {metre as m} from './city2d-grid.js';
import {routeMetres} from './city2d-map-contract.js';
import {along} from './city2d-rebuild-air-geometry.js';
import {airFlight,jetAt} from './city2d-rebuild-air-jet.js';
import {runwayEnds,runway} from './city2d-rebuild-air-airfield.js';
import {jet,jetPoint,jetSeat,decisionM} from './city2d-rebuild-air-plane.js';
import {motionDuration} from './city2d-rebuild-air-kinematics.js';

const cache=new WeakMap();
const clamp=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,u)=>a+(b-a)*u;
const ease=u=>u*u*(3-2*u);
const local=(aircraft,[x,y])=>jetPoint(aircraft,[x*m,y*m]);

function timeAt(plan,distanceM){
  let a=0,b=plan.durationMs;
  for(let i=0;i<44;i++){
    const mid=(a+b)/2;
    if(jetAt(plan,mid).distanceM<distanceM)a=mid;else b=mid;
  }
  return b;
}

export function practicalMarks(plan){
  if(cache.has(plan))return cache.get(plan);
  const {marks:m}=plan;
  const at=d=>timeAt(plan,d);
  const site=plan.from,ends=runwayEnds(site);
  const out=Object.freeze({...m,standMs:0,decisionMs:at(m.liftM-runway.rotateM+decisionM),
    positiveMs:at(m.liftM+230),climbingMs:at(m.liftM+780),
    aisleMs:Math.floor((m.enrouteMs+m.lastTurnMs)/2),finalMs:at(m.touchM-750),
    stableMs:at(m.touchM-300),flareMs:at(m.touchM-50),
    departureM:ends.start,completeMs:plan.durationMs});
  cache.set(plan,out);return out;
}

// Left and right change the intercept, not the aircraft's position at
// the instant the button is pressed. Bank and sink are derived from the
// selected cubic path. Both ends meet the reference heading continuously.
export function correctApproach(plan,aircraft,trim,leg){
  const first=leg===0?750:300,last=leg===0?300:50,delta=first-last;
  const track=plan.marks.touchM-aircraft.distanceM;
  const f=clamp((first-track)/delta);
  const dy=leg===0?trim.steer:-(trim.y+trim.steer);
  const dz=leg===0?trim.pitch:-(trim.z+trim.pitch);
  const lateral=(leg===0?trim.y:trim.y+trim.steer)+dy*ease(f);
  const high=(leg===0?trim.z:trim.z+trim.pitch)+dz*ease(f);
  const slope=6*f*(1-f)/delta,curvature=6*(1-2*f)/(delta*delta);
  const point=local(aircraft,[0,lateral]);
  const pitch=Math.atan(Math.tan(aircraft.pitch)+dz*slope);
  return {...aircraft,point,pitch,elevationM:aircraft.elevationM+high,
    heading:aircraft.heading+Math.atan(dy*slope),bank:Math.atan(dy*curvature*aircraft.speedMps**2/9.81),
    verticalMps:Math.tan(pitch)*aircraft.speedMps,lateralM:lateral,highM:high};
}

const brakeS=jet.reactionS+jet.decision/jet.abortBrake;
export const rejectMs=motionDuration(brakeS);
function rejectAt(plan,f){
  const s=brakeS*f,t=Math.max(0,s-jet.reactionS);
  const d=jet.decision*s-jet.abortBrake*t*t/2;
  const a=jetAt(plan,practicalMarks(plan).decisionMs);
  return {...a,phase:'reject',point:local(a,[d,0]),
    distanceM:a.distanceM+d,speedMps:Math.max(0,jet.decision-t*jet.abortBrake)};
}
function goAround(plan,trim,f){
  const mark=practicalMarks(plan);
  const start=correctApproach(plan,jetAt(plan,mark.stableMs),trim,0);
  const d=620*f,fall=-plan.to.grade,rise=.16;
  const t=Math.min(d,130);
  const gain=fall*t+(rise-fall)*t*t/260+rise*(d-t);
  const speedMps=Math.sqrt(start.speedMps**2+2*.95*d);
  const slope=lerp(fall,rise,t/130);
  return {...start,phase:'go-around',point:local(start,[d,0]),gear:clamp((480-d)/170),
    elevationM:start.elevationM+gain,bank:0,pitch:Math.atan(slope),speedMps,verticalMps:speedMps*slope};
}

const cabinSpots={
  jump:jetSeat('cabin').point,door:[jet.doorX,0],
  ...Object.fromEntries([1,2,3,4].map(k=>['row'+k,[jetSeat(2*k).point[0],0]]))
};
export function aislePath(a,b){
  const from=cabinSpots[a],to=cabinSpots[b];
  if(!from||!to)throw Error('unregistered cabin position');
  return [from,[from[0],0],[to[0],0],to];
}
function rampPoint(site,id){
  const [x,d]=({gate:[54,216],nose:[155,172],cart:[-45,185],line:[175,216]})[id]??[];
  if(!x)throw Error('unregistered apron position');
  return [x,-site.side*site.sign*d];
}
export function crewPath(site,role,a,b){
  if(role==='cabin')return aislePath(a,b);
  if(role==='ground')return [rampPoint(site,a),rampPoint(site,b)];
  const seat=jetSeat(role);
  return [seat.point,seat.point];
}
export function crewWalkMs(site,role,a,b){
  return Math.ceil(routeMetres(crewPath(site,role,a,b))/(role==='ground'?1.4:.85)*1000);
}
export function crewPosition(site,gate,aircraft,role,a,b,f){
  const path=crewPath(site,role,a,b),p=along(path,routeMetres(path)*clamp(f));
  const ground=role==='ground';
  const base=ground?{point:gate.stand,heading:gate.heading}:aircraft;
  return {local:p.point,heading:p.heading+base.heading,point:jetPoint(base,p.point),
    elevationM:ground?site.deckM:aircraft.elevationM+jet.floor/m};
}

export function practiceAt(info,nowMs){
  const {service,from,role,node,at,preview,trim}=info;
  const plan=airFlight(service,from),q=practicalMarks(plan);
  const {durationMs,first,last,a,b}=preview;
  const f=durationMs?clamp((nowMs-at)/durationMs):1;
  let aircraft=jetAt(plan,lerp(q[first],q[last],f));
  switch(preview.control){
    case 'reject':aircraft=rejectAt(plan,f);break;
    case 'go-around':aircraft=goAround(plan,trim,f);break;
    case 'configure':aircraft={...correctApproach(plan,aircraft,trim,0),gear:0};break;
    case 'gear':aircraft={...correctApproach(plan,aircraft,trim,0),gear:f};break;
    case 'trim':aircraft=correctApproach(plan,aircraft,trim,0);break;
    case 'lock':aircraft=correctApproach(plan,aircraft,trim,1);break;
  }
  const onArrival=aircraft.distanceM>plan.lengthM/2;
  const site=onArrival?plan.to:plan.from;
  const position=crewPosition(site,onArrival?plan.b:plan.a,aircraft,role,a,b,f);
  const remainingMs=Math.max(0,at+durationMs-nowMs);
  return {node,aircraft,position,remainingMs,held:!remainingMs,siteId:site.id,
    motionRatio:durationMs?(q[last]-q[first])/durationMs:0};
}

export function practiceTrim(variant){
  const y=(variant%2?1:-1)*(4+Math.floor(variant/2)%3);
  const z=(Math.floor(variant/2)%2?1:-1)*(3+variant%3);
  return {y,z,steer:0,pitch:0};
}
export const stableTrim=q=>Math.abs(q.y+q.steer)<=1.5&&Math.abs(q.z+q.pitch)<=1.5;

// The aircraft imagery belongs to the trainer. Never put the actor at
// the projected airfield, even for a completed simulated landing.
export function projectPractice(info,nowMs){
  const airport=airFlight(info.service,info.from).from;
  const trainer=practiceAt(info,nowMs);
  return {kind:'air',stage:'trainer',phase:trainer.held?info.node:'animating',from:airport.id,
    to:airport.id,siteId:airport.id,point:airport.gatePoint,heading:-Math.PI/2,speedMps:0,
    elevationM:airport.terminalM,remainingMs:trainer.remainingMs,trainer};
}
