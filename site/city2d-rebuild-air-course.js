// Analytic straight and constant-radius arcs in the national coordinate
// system. An airport movement starts at a measured stand. It ends at the
// next stand without snapping the aircraft to a street marker.
import {metre as m} from './city2d-grid.js';
import {airGap} from './city2d-rebuild-air-geometry.js';
import {offsetM,vectorBearing,wrapHeading} from './city2d-rebuild-air-space.js';
import {motionDuration,motionSeconds,speedProfile,speedAt} from './city2d-rebuild-air-kinematics.js';

const pi=Math.PI,tau=2*pi,eps=1e-7;
const check=(ok,why)=>{if(!ok)throw Error(why)};
const positive=x=>(x%tau+tau)%tau;
const polar=(center,r,h)=>offsetM(center,h,r);
const turnAngle=(a,b,s)=>{
  const delta=positive(s*(b-a));
  return delta>tau-1e-8?0:s*delta;
};

// For each pair of departure and arrival turn sides, derive the common
// tangent analytically. Choose the shortest feasible flyable trajectory.
export function tangentPlan(a,h,b,g,r){
  const options=[];
  for(const first of [-1,1])for(const last of [-1,1]){
    const c=polar(a,r,h+first*pi/2),d=polar(b,r,g+last*pi/2);
    const span=airGap(c,d),cross=(first-last)*r;
    if(span<=Math.abs(cross)+eps)continue;
    const course=wrapHeading(vectorBearing(c,d)+Math.asin(cross/span));
    const before=turnAngle(h,course,first),after=turnAngle(course,g,last);
    const straightM=Math.sqrt(span**2-cross**2);
    const lengthM=straightM+r*(Math.abs(before)+Math.abs(after));
    options.push({before,course,straightM,after,lengthM});
  }
  const selected=options.sort((l,r)=>l.lengthM-r.lengthM)[0];
  check(selected,'no airway tangent');return selected;
}

export function sampleSegment(part,distanceM){
  const d=Math.min(part.lengthM,Math.max(0,distanceM)),{origin,heading,curve}=part;
  if(!curve)return {point:offsetM(origin,heading,d),heading};
  const a=heading+curve*d;
  const dx=(Math.sin(a)-Math.sin(heading))/curve,dy=(Math.cos(heading)-Math.cos(a))/curve;
  return {point:[origin[0]+dx*m,origin[1]+dy*m],heading:wrapHeading(a)};
}

export function courseBuilder(point,heading,speed=0){
  const parts=[];
  let elapsedMs=0,travelM=0;
  function part(phase,lengthM,end,limit,accel,brake,curve=0){
    check(Number.isFinite(lengthM)&&lengthM>=0,'invalid runway leg');
    if(lengthM<eps){
      check(Math.abs(end-speed)<eps,'zero distance speed change');return;
    }
    const profile=speedProfile(lengthM,speed,limit,accel,brake,end);
    const durationMs=motionDuration(profile.duration);
    const row={phase,origin:point,heading,curve,lengthM,profile,
      startM:travelM,startMs:elapsedMs,endMs:elapsedMs+durationMs};
    const finish=sampleSegment(row,lengthM);
    point=finish.point;heading=finish.heading;speed=end;
    elapsedMs+=durationMs;travelM+=lengthM;
    parts.push(row);
  }
  function arc(phase,angle,r){
    check(Number.isFinite(angle)&&r>0&&speed>0,'invalid flight turn');
    part(phase,Math.abs(angle)*r,speed,speed,1,1,Math.sign(angle)/r);
  }
  function at(target,direction){
    check(airGap(point,target)<1e-5&&Math.abs(wrapHeading(heading-direction))<eps,
      'air corridor endpoints disagree');
  }
  return {part,arc,at,parts,get elapsedMs(){return elapsedMs},get travelM(){return travelM},
    get heading(){return heading},get point(){return point}};
}

export function courseAt(plan,elapsedMs){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)throw Error('invalid air course time');
  const {parts}=plan;
  const row=parts.find(s=>elapsedMs<s.endMs)??parts.at(-1);
  const motion=speedAt(row.profile,motionSeconds(elapsedMs-row.startMs));
  const {point,heading}=sampleSegment(row,motion.distance);
  const distanceM=row.startM+motion.distance;
  return {point,heading,distanceM,phase:row.phase,speedMps:motion.speed,curve:row.curve,
    phaseLeftMs:Math.max(0,row.endMs-elapsedMs),remainingMs:Math.max(0,plan.durationMs-elapsedMs)};
}

// Conservative terrain tests can use a short chord and add the maximum
// arc sagitta to the swept horizontal margin.
export function segmentPieces(row,stepM=250){
  const n=Math.ceil(row.lengthM/stepM),length=row.lengthM/n;
  const delta=Math.abs(row.curve*length),slack=delta?(1-Math.cos(delta/2))/Math.abs(row.curve):0;
  const out=[];
  for(let i=0;i<n;i++){
    const startM=length*i,endM=length*(i+1);
    out.push({from:sampleSegment(row,startM).point,to:sampleSegment(row,endM).point,
      a:row.startM+startM,b:row.startM+endM,slack});
  }
  return out;
}
