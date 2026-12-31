// Deterministic helicopter controls. Both host replay and rendering sample
// the same operation; a frame cannot advance, complete or redirect a flight.
import {metre} from './city2d-grid.js';
import {airGap} from './city2d-rebuild-air-geometry.js';
import {speedProfile,speedAt,radians,motionDuration,motionSeconds} from './city2d-rebuild-air-kinematics.js';
import {flightClear,padBelow,offsetM,vectorBearing,wrapHeading,rayMetres} from './city2d-rebuild-air-space.js';

const maxSpeed=235/3.6;
const eps=1e-7;
const yawLimit=radians(30),yawBrake=radians(45);
const accel=2.1,brake=2.5,verticalBrake=1.5;
const guard=ok=>{if(!ok)throw new RangeError('unavailable flight control')};
const close=(u,v)=>Math.abs(u-v)<eps;
const zero=(p,z,h)=>({point:[...p],elevationM:z,heading:h,track:h,speedMps:0,verticalMps:0,yawRps:0});
export const parkedRotor=site=>zero(site.center,site.topM,site.heading);
export const stillRotor=p=>!p.speedMps&&!p.verticalMps&&!p.yawRps;
export function touchedDown(plan,p){
  const pad=padBelow(plan,p.point);
  return pad&&stillRotor(p)&&airGap(pad.center,p.point)<eps&&close(p.elevationM,pad.topM)&&
    close(wrapHeading(p.heading-pad.heading),0)?pad:null;
}
export function rotorAnchor(p){
  const {point,elevationM,heading,track,speedMps,verticalMps,yawRps}=p;
  return {point:[...point],elevationM,heading,track,speedMps,verticalMps,yawRps};
}
export function validAnchor(plan,a){
  if(!plan||!a||!flightClear(plan,a.point,a.elevationM))return false;
  const {speedMps:s,verticalMps:v,yawRps:y,heading:h,track:t}=a;
  return [s,v,y,h,t].every(Number.isFinite)&&s>=0&&s<=maxSpeed+eps&&
    v>=-4-eps&&v<=6+eps&&Math.abs(y)<=yawLimit+eps&&
    [s,v,y].filter(n=>n!==0).length<=1&&Math.abs(t)<=Math.PI+eps&&Math.abs(h)<=Math.PI+eps;
}

function trajectory(plan,origin,command){
  guard(validAnchor(plan,origin));
  const legs=[];
  let duration=0,distanceM=0,p=rotorAnchor(origin);
  const start=rotorAnchor(p),initial=touchedDown(plan,p);
  function append(phase,axis,b,d,limit,up,down,speed=0){
    guard(flightClear(plan,b.point,b.elevationM));
    // At fixed altitude both points must be in the same convex horizontal
    // region. Vertical legs never move laterally.
    if(axis==='travel'&&p.elevationM<plan.levelM-eps){
      const site=padBelow(plan,p.point);
      guard(site&&site===padBelow(plan,b.point));
    }
    if(Math.abs(d)<1e-10&&!speed)return;
    const profile=axis==='time'?{duration:d}:speedProfile(Math.abs(d),Math.abs(speed),limit,up,down);
    const track=axis==='travel'?(airGap(p.point,b.point)>eps?vectorBearing(p.point,b.point):p.track):p.heading;
    legs.push({a:p,b,phase,axis,track,d,profile,at:duration,distanceM});
    if(axis==='travel')distanceM+=Math.abs(d);
    duration+=profile.duration;
    p=b;
  }
  function turn(h,phase='turn'){
    const h1=wrapHeading(h),delta=wrapHeading(h1-p.heading);
    append(phase,'yaw',zero(p.point,p.elevationM,h1),delta,yawLimit,radians(25),yawBrake);
  }
  function altitude(z,phase='climb',limit=6){
    const delta=z-p.elevationM;
    const speed=Math.min(limit,delta>0?6:4);
    append(phase,'vertical',zero(p.point,z,p.heading),delta,speed,Math.min(speed,1.2),Math.min(speed,verticalBrake));
  }
  function move(q,phase,speed){
    const far=p.elevationM>=plan.levelM-eps;
    append(phase,'travel',zero(q,p.elevationM,p.heading),airGap(p.point,q),speed,far?accel:.52,far?brake:.62);
  }
  function stop(){
    const {speedMps:s,verticalMps:v,yawRps:y,heading:h,point:q,elevationM:z}=p;
    // Never truncate an ongoing leg. Brake on the previous velocity axis
    // first, including when an instructor takes over or a link reconnects.
    if(s){
      const d=s*s/(2*brake);
      append('brake','travel',zero(offsetM(q,p.track,d),z,h),d,s,accel,brake,s);
    }else if(v){
      const d=v*Math.abs(v)/(2*verticalBrake);
      append('brake','vertical',zero(q,z+d,h),d,Math.abs(v),1.2,verticalBrake,v);
    }else if(y){
      const d=y*Math.abs(y)/(2*yawBrake);
      append('brake','yaw',zero(q,z,wrapHeading(h+d)),d,Math.abs(y),yawBrake,yawBrake,y);
    }
  }
  function above(){
    const site=padBelow(plan,p.point);
    guard(site);
    return site;
  }
  function lineUp(site){
    move(site.center,'centre',.65);
    turn(site.heading,'lineUp');
  }
  function finishApproach(site){
    lineUp(site);
    const d=p.elevationM-site.topM;
    if(d>14)altitude(site.topM+14,'descend',4);
    if(p.elevationM>site.topM+6)altitude(site.topM+6,'final',1.8);
  }
  function route(site){
    if(padBelow(plan,p.point)!==site){
      if(p.elevationM<plan.levelM)altitude(plan.levelM,'depart');
      turn(vectorBearing(p.point,site.center),'course');
      move(site.center,'cruise',maxSpeed);
    }
    finishApproach(site);
  }

  guard(command==='lift'?initial:!initial);
  stop();
  guard(command==='lift'||command==='hover'||!touchedDown(plan,p));
  const site=padBelow(plan,p.point),z=p.elevationM,cruise=z>=plan.levelM-eps;
  const low=site&&z<site.topM+20;
  switch(command){
    case 'lift':altitude(initial.topM+4,'liftoff',1.5);break;
    case 'hover':
      append('steady','time',zero(p.point,z,p.heading),3,1,1,1);
      break;
    case 'left':case 'right':turn(p.heading+radians(command==='left'?-30:30));break;
    case 'rise':
      if(cruise)altitude(Math.min(plan.maxM,z+100));
      else altitude(Math.min(plan.levelM,z+(low?2:50)),'climb',low?1.7:6);
      break;
    case 'lower':
      if(cruise&&!site)altitude(Math.max(plan.levelM,z-100),'descend');
      else{
        const min=above().topM+1;
        guard(z>min+eps);
        altitude(Math.max(min,z-(low?2:z-min>100?100:10)),'descend',low?1.2:4);
      }
      break;
    case 'forward':case 'back':
      move(offsetM(p.point,p.heading,(command==='back'?-1:1)*(cruise?30:.45)),'translate',cruise?7:.65);
      break;
    case 'depart':guard(z<plan.levelM);altitude(plan.levelM,'depart');break;
    case 'align':lineUp(above());break;
    case 'course':{
      guard(cruise&&airGap(p.point,plan.to.center)>.2);
      turn(vectorBearing(p.point,plan.to.center),'course');break;
    }
    case 'fast':case 'slow':{
      guard(cruise&&stillRotor(origin));
      const length=rayMetres(plan,p.point,p.heading);
      guard(length>.5);
      const target=plan.to.center,gap=airGap(p.point,target);
      const onCourse=gap>.5&&gap<=length&&airGap(offsetM(p.point,p.heading,gap),target)<eps;
      move(onCourse?target:offsetM(p.point,p.heading,length),'cruise',command==='fast'?maxSpeed:60/3.6);
      break;
    }
    case 'approach':finishApproach(above());break;
    case 'navigate':route(plan.to);break;
    case 'return':route(plan.from);break;
    case 'land':{
      const deck=above();
      guard(stillRotor(origin)&&airGap(p.point,deck.center)<=.5&&z>deck.topM&&z<=deck.topM+8+eps&&
        Math.abs(wrapHeading(p.heading-deck.heading))<=radians(5));
      lineUp(deck);
      altitude(deck.topM,'landing',.88);break;
    }
    default:guard(false);
  }
  guard(legs.length&&Number.isFinite(duration)&&duration>0);
  return {start,finish:p,legs,distanceM,duration,durationMs:motionDuration(duration),command};
}

export function rotorMotion(plan,origin,command){
  try{return trajectory(plan,origin,command)}catch(error){
    if(error instanceof RangeError)return null;
    throw error;
  }
}

// Durable operations store a validated anchor and one input. Keep animation,
// route calculations and derived presentation out of the owner record.
export const rotorOperation=(motion,at)=>({at,origin:motion.start,command:motion.command});
export function rotorAt(motion,elapsedMs){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)throw Error('invalid helicopter time');
  const t=motionSeconds(elapsedMs),remainingMs=Math.max(0,motion.durationMs-elapsedMs);
  for(const leg of motion.legs){
    if(t>=leg.at+leg.profile.duration)continue;
    const {a,axis,d,profile,phase,track}=leg;
    const p=zero(a.point,a.elevationM,a.heading),sign=Math.sign(d);
    const q=axis==='time'?{distance:0,speed:0,accel:0}:speedAt(profile,t-leg.at);
    let distanceM=leg.distanceM;
    if(axis==='vertical'){
      p.verticalMps=q.speed*sign;
      p.elevationM+=q.distance*sign;
    }else if(axis==='yaw'){
      p.yawRps=q.speed*sign;
      p.heading=wrapHeading(a.heading+q.distance*sign);p.track=p.heading;
    }else if(axis==='travel'){
      p.track=track;p.speedMps=q.speed;
      const length=Math.min(d,q.distance)*metre;
      p.point=[a.point[0]+Math.cos(track)*length,a.point[1]+Math.sin(track)*length];
      distanceM+=q.distance;
    }
    return {...p,phase,acceleration:axis==='travel'?q.accel:0,remainingMs,distanceM,complete:false};
  }
  return {...rotorAnchor(motion.finish),phase:'hold',acceleration:0,remainingMs:0,
    distanceM:motion.distanceM,complete:true};
}
