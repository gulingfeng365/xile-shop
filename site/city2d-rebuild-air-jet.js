// One continuously parameterised movement from its allocated stand to
// the next stand. The dispatcher and both flight views replay this same
// trajectory. Service and terminal IDs are the only route inputs.
import {airAirport,airDestination,airGate} from './city2d-rebuild-air-airport.js';
import {airfieldPoint,runway,runwayEnds} from './city2d-rebuild-air-airfield.js';
import {immutable} from './city2d-rebuild-air-geometry.js';
import {jet,jetDispatch,rollAccel,brakeRollM} from './city2d-rebuild-air-plane.js';
import {tangentPlan,courseBuilder,courseAt} from './city2d-rebuild-air-course.js';
import {terrainEnvelope} from './city2d-rebuild-air-space.js';

const pi=Math.PI;
const plans=new Map(),clearM=6500;
const signOf=site=>site.side*site.sign;
const axis=site=>site.sign>0?0:pi;
const at=(site,x,y=0)=>airfieldPoint(site,x,y);

function depart(c,site,door,marks){
  const {taxi,taxiMax,rotate,terminal}=jet,h=axis(site),s=signOf(site);
  const ends=runwayEnds(site);
  c.part('taxi-out',8,taxi,taxi,1,1.2);
  c.arc('taxi-out',s*pi/2,9);
  c.arc('taxi-out',-s*pi/2,9);
  c.part('taxi-out',door.x-26-ends.start,taxi,taxiMax,1.1,1.2);
  c.at(at(site,ends.start,runway.taxiM),h+pi);
  marks.runwayInMs=c.elapsedMs;
  c.arc('line-up',s*pi,runway.taxiM/2);
  c.at(at(site,ends.start),h);
  marks.rollMs=c.elapsedMs;
  c.part('takeoff-roll',runway.rotateM,rotate,rotate,rollAccel,1);
  c.at(at(site,ends.rotate),h);
  marks.liftM=c.travelM;marks.liftMs=c.elapsedMs;
  c.part('climb',clearM-ends.rotate,terminal,terminal,1.1,1);
  c.at(at(site,clearM),h);
  marks.clearMs=c.elapsedMs;
}
function airborne(c,site,marks){
  const final=at(site,-clearM),h=axis(site);
  const tangent=tangentPlan(c.point,c.heading,final,h,jet.turnM);
  c.arc('outbound',tangent.before,jet.turnM);
  marks.enrouteMs=c.elapsedMs;
  c.part('enroute',tangent.straightM,jet.terminal,jet.cruise,1.45,1.15);
  marks.lastTurnMs=c.elapsedMs;
  c.arc('inbound',tangent.after,jet.turnM);
  c.at(final,h);
}
function arrive(c,site,door,marks){
  const {taxi,taxiMax,touch}=jet,h=axis(site),s=signOf(site);
  const ends=runwayEnds(site);
  marks.approachMs=c.elapsedMs;
  c.part('approach',clearM+ends.touch,touch,jet.terminal,1,.52);
  c.at(at(site,ends.touch),h);
  marks.touchMs=c.elapsedMs;marks.touchM=c.travelM;
  const reaction=jet.reactionS*touch;
  c.part('landing-roll',reaction,touch,touch,1,1);
  c.part('brake',brakeRollM,12,touch,1,jet.brake);
  c.part('rollout',ends.end-ends.touch-reaction-brakeRollM,taxi,12,1,1.2);
  c.at(at(site,ends.end),h);
  c.arc('turn-off',s*pi,runway.taxiM/2);
  marks.runwayOutMs=c.elapsedMs;
  c.at(at(site,ends.end,runway.taxiM),h+pi);
  c.part('taxi-in',ends.end-door.x-26,taxi,taxiMax,1.1,1.2);
  c.arc('taxi-in',-s*pi/2,9);
  c.arc('taxi-in',s*pi/2,9);
  c.part('taxi-in',8,0,taxi,1,1);
  c.at(door.stand,door.heading);
}

const smoothMin=(a,b,k=120)=>Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/(4*k);
function incline(distance,grade,ramp,change,limit){
  if(distance<=ramp)return grade*distance*distance/(2*ramp);
  const base=grade*(distance-ramp/2);
  if(distance<=change)return base;
  const delta=distance-change;
  return base+(limit-grade)*(delta<1600?delta**2/3200:delta-800);
}
export function airElevation(plan,distanceM){
  const up=distanceM-plan.marks.liftM,down=plan.marks.touchM-distanceM;
  if(up<=0)return plan.from.deckM;
  if(down<=0)return plan.to.deckM;
  const initial=plan.from.deckM+incline(up,.2,120,6900,.085);
  const final=plan.to.deckM+incline(down,plan.to.grade,50,6800,.065);
  return smoothMin(smoothMin(initial,final),plan.cruiseM);
}

export function airFlight(service,fromId){
  const destination=airDestination(service,fromId);
  if(!destination)return null;
  const key=service+'/'+fromId;
  if(plans.has(key))return plans.get(key);
  const from=airAirport(fromId),to=airAirport(destination);
  const a=airGate(fromId,service),b=airGate(destination,service);
  const c=courseBuilder(a.stand,a.heading),marks={};
  depart(c,from,a,marks);airborne(c,to,marks);arrive(c,to,b,marks);
  const airborneM=marks.touchM-marks.liftM;
  const east=to.center[0]>=from.center[0];
  const peakM=terrainEnvelope(from.center,to.center,10500);
  const basic=Math.max(peakM+400,Math.min(6500,1400+airborneM/45));
  const cruiseM=Math.ceil(basic/500)*500+(east?250:0);
  const dispatch=jetDispatch(from,to,airborneM);
  if(!dispatch.ok)throw Error('aircraft not cleared for '+key);
  const plan=immutable({service,from,to,a,b,marks,airborneM,cruiseM,dispatch,
    lengthM:c.travelM,durationMs:c.elapsedMs,parts:c.parts});
  plans.set(key,plan);return plan;
}

export function jetAt(plan,elapsedMs){
  const x=courseAt(plan,elapsedMs),d=x.distanceM;
  const up=d-plan.marks.liftM,down=plan.marks.touchM-d;
  const airborne=up>0&&down>0;
  const elevationM=airElevation(plan,d);
  const slope=airborne?(airElevation(plan,d+.5)-airElevation(plan,d-.5)):0;
  const pitch=Math.atan(slope);
  const bank=airborne?Math.atan(x.speedMps**2*x.curve/9.81):0;
  const gear=Math.max(0,Math.min(1,Math.max((520-up)/260,(3100-down)/550)));
  const complete=elapsedMs>=plan.durationMs;
  const phase=complete?'parked':x.phase;
  return {...x,phase,elevationM,pitch,bank,gear,airborne,complete,
    verticalMps:x.speedMps*slope,distanceLeftM:Math.max(0,plan.lengthM-d)};
}
