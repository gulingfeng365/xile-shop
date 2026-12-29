// Fixed-base regional-jet simulator. No seat, registration, time credit or
// flight state is shared with the working fleet. The public controls drive
// a fixed-step model which the owner independently replays on every save.
import {clip} from './city2d-rebuild-physics.js';
import {metre as m} from './city2d-grid.js';
import {airfieldPoint,runway,runwayEnds} from './city2d-rebuild-air-airfield.js';
import {jet} from './city2d-rebuild-air-plane.js';
import {wrapHeading} from './city2d-rebuild-air-space.js';
import {radians} from './city2d-rebuild-air-kinematics.js';
import {simGuide,runwayRelative,simFloor,pathLimitM} from './city2d-rebuild-air-guidance.js';

export const simTickMs=100; // world ms per deterministic physics sample
export const simTickLimit=600;
export const simExercises=Object.freeze(['departure','final']);
export const simKeys=Object.freeze({
  left:1,right:2,up:4,down:8,more:16,less:32,brake:64,gear:128,aid:256,toga:512,level:1024,flare:2048
});
export const simAid=Object.freeze({course:1,height:2,speed:4,gear:8,all:15});
const {course,height,speed,gear,all}=simAid,k=simKeys;
const symbols='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const dt=simTickMs/1000;
export const simFrameLimit=54000;
const terminal=['landed','aborted','failed'];
export const simFinished=s=>terminal.includes(s.status);
const clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
const slew=(x,target,rate)=>x+clamp(target-x,-rate*dt,rate*dt);
const axis=(n,a,b)=>Number(!!(n&a))-Number(!!(n&b));
const maxRoll=radians(36),minPitch=radians(-15),maxPitch=radians(15),g=9.81;
const guideLimit=radians(31);
const availableThrust=3.38;
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<4096&&
  (n&3)!==3&&(n&12)!==12&&(n&48)!==48;
const requireSim=(ok,reason)=>{if(!ok)throw Error(reason)};

export function simEncode(n){
  requireSim(valid(n),'invalid simulator command');
  return symbols[n>>6]+symbols[n&63];
}
export function simDecode(text){
  requireSim(typeof text==='string'&&text.length>0&&text.length<=simTickLimit*2&&
    text.length%2===0,'invalid simulation window');
  const controls=[];
  for(let i=0;i<text.length;i+=2){
    const a=symbols.indexOf(text[i]),b=symbols.indexOf(text[i+1]),flags=a*64+b;
    requireSim(a>=0&&b>=0&&valid(flags),'unknown simulator input');
    controls.push(flags);
  }
  return controls;
}

export function simSeed(plan,exercise='departure'){
  requireSim(plan?.dispatch.ok&&simExercises.includes(exercise),'missing training route');
  const final=exercise==='final',field=final?plan.to:plan.from;
  const {start,touch}=runwayEnds(field);
  const range=2400,slope=field.grade;
  const altitude=field.deckM+(final?(range-25)*slope:0);
  const phase=final?'approach':'line-up',angle=final?-Math.atan(slope):0;
  const speedMps=final?Math.sqrt(jet.touch**2+2*.52*range):0;
  const trackM=final?plan.marks.touchM-range:plan.marks.liftM-runway.rotateM;
  return {
    frame:0,status:final?'flight':'ready',phase,reason:null,
    point:airfieldPoint(field,final?touch-range:start,0),heading:field.sign>0?0:Math.PI,
    elevationM:altitude,speedMps,verticalMps:speedMps*Math.sin(angle),pitch:angle,bank:0,
    trackM,distanceM:0,topM:altitude,gear:1,gearDown:true,throttle:0,thrust:0,
    pitchTarget:angle,spoiler:0,aid:all,manualTicks:0,loop:null,goArounds:0,touchdown:null,
    fuelKg:final?180:plan.dispatch.fuelKg
  };
}

function emergency(s,reason){
  // Freeze the last safe position, not an extrapolated collision point.
  return {...s,status:'failed',frame:s.frame+1,reason};
}
function alignment(site,q){
  const {along,right,heading}=runwayRelative(site,q);
  const cs=Math.abs(Math.cos(heading)),sn=Math.abs(Math.sin(heading));
  const body=Math.max(jet.nose,jet.tail)/m,wing=jet.wing/m;
  return Math.abs(right)+cs*wing+sn*body<runway.widthM/2&&
    Math.abs(along)+sn*wing+cs*body<site.lengthM/2;
}
function gearAct(q,command,guide,plan){
  const down=q.status!=='flight',low=q.elevationM-plan.from.deckM<8&&!q.loop&&
    guide.trackM<plan.marks.liftM+100;
  if(down)q.gearDown=true;
  else if(command&k.gear){
    if(q.gearDown?!low:q.speedMps<=100){
      q.gearDown=!q.gearDown;q.aid&=~gear;
    }
  }else if(q.aid&gear){
    q.gearDown=!!low||guide.remainingM<3300&&q.speedMps<=95;
  }
  q.gear=slew(q.gear,Number(q.gearDown),.32);
}

export function canGoAround(plan,s){
  if(s.status!=='flight'||s.phase!=='approach')return false;
  const target=runwayRelative(plan.to,s);
  return target.height>=14&&target.along>= -3800&&target.along<0&&Math.abs(target.right)<=100;
}
function climbOut(plan,s,q){
  if(!canGoAround(plan,s))return false;
  const target=runwayRelative(plan.to,s);
  q.loop={atM:6500+target.along,elevationM:s.elevationM};
  q.trackM=q.loop.atM;q.goArounds++;
  q.phase='missed';q.aid=all;q.throttle=1;
  return true;
}

// Pilot input breaks only the corresponding director channel. Heading
// uses coordinated turns, pitch is the flight-path angle in this game.
// No control writes a position, distance, speed, altitude or arrival.
function pilot(s,q,guide,command){
  const roll=axis(command,k.right,k.left),elevator=axis(command,k.up,k.down);
  const power=axis(command,k.more,k.less);
  const flying=q.status==='flight';
  if(command&k.aid)q.aid=q.aid===all?0:all;
  if(power){
    q.aid&=~speed;
    q.throttle=clamp(s.throttle+power*dt*.42,0,1);
  }
  if(roll)q.aid&=~course;
  if(elevator){
    q.aid&=~height;
    q.pitchTarget=clamp(s.pitchTarget+elevator*dt*radians(5.2),minPitch,maxPitch);
  }
  if(command&k.level){
    q.aid&=~height;
    q.pitchTarget=0;
  }
  if(command&k.flare&&guide.phase==='approach'&&guide.remainingM<180)q.aid|=height;
  if(q.aid&height)q.pitchTarget=clamp(guide.pitch,minPitch,maxPitch);
  if(command&k.brake){
    q.aid&=~speed;q.throttle=0;
  }
  if(q.aid!==all)q.manualTicks++;
  if(!flying){
    const angular=roll*radians(3);
    const hold=q.aid&course?clamp(wrapHeading(guide.heading-s.heading),-.07,.07):angular;
    q.heading=wrapHeading(s.heading+dt*hold*clamp(s.speedMps/4,0,1));
    q.bank=0;q.pitch=0;
    return;
  }
  const aim=q.aid&course?clamp(guide.bank,-guideLimit,guideLimit):roll*maxRoll;
  q.bank=slew(s.bank,aim,radians(18));
  q.pitch=slew(s.pitch,q.pitchTarget,radians(6.2));
  const turn=g*Math.tan((s.bank+q.bank)*.5)/Math.max(25,s.speedMps);
  q.heading=wrapHeading(s.heading+turn*dt);
}

function energy(s,q,guide,command){
  const v=s.speedMps,flying=q.status==='flight',rolling=q.status==='landing';
  const brakes=!!(command&k.brake);
  const drag=.18+.000058*v*v+.20*q.gear+.12*Math.abs(q.bank);
  const weight=g*Math.sin(q.pitch);
  let spoilers=0;
  if(q.aid&speed){
    if(flying){
      const target=guide.speedMps;
      const effort=drag+weight+guide.acceleration+(target-v)*.5;
      q.throttle=clamp(effort/availableThrust,0,1);
      spoilers=clamp(-effort/2.4,0,1);
    }else q.throttle=rolling?0:1;
  }
  if(flying&&brakes)spoilers=1;
  q.thrust=slew(s.thrust,q.throttle,.85);
  q.spoiler=slew(s.spoiler,spoilers,1.8);
  let a=q.thrust*availableThrust-drag-weight-2.4*q.spoiler;
  if(!flying&&(brakes||rolling&&(q.aid&speed))){
    const maximum=rolling?jet.brake:jet.abortBrake;
    a=Math.min(-maximum,a);
  }
  q.speedMps=Math.max(0,v+a*dt);
  q.fuelKg=Math.max(0,s.fuelKg-(.05+.15*q.thrust)*dt);
}

function translate(s,q){
  const angle=(s.pitch+q.pitch)*.5;
  const speed=(s.speedMps+q.speedMps)*.5;
  const step=speed*dt*Math.cos(angle);
  const heading=s.heading+wrapHeading(q.heading-s.heading)*.5;
  q.point=[s.point[0]+Math.cos(heading)*step*m,s.point[1]+Math.sin(heading)*step*m];
  q.distanceM=s.distanceM+step;
  q.verticalMps=q.speedMps*Math.sin(q.pitch);
  q.elevationM=s.elevationM+speed*dt*Math.sin(angle);
  q.topM=Math.max(s.topM,q.elevationM);
}

function roll(plan,s,q,command){
  const home=q.status==='roll';
  if(!alignment(home?plan.from:plan.to,q))return emergency(s,'runway');
  const rotate=q.aid&height?q.distanceM>=runway.rotateM:q.pitchTarget>radians(2);
  if(home&&q.speedMps>=jet.rotate&&rotate){
    q.status='flight';q.phase='climb';
    return q;
  }
  if(q.speedMps===0&&(s.speedMps>0||command&k.brake)){
    q.status=home?'aborted':'landed';
    q.phase='parked';q.throttle=0;q.thrust=0;
  }
  return q;
}
function touchdown(plan,s,q){
  if(!alignment(plan.to,q))return emergency(s,'runway');
  const r=runwayRelative(plan.to,q);
  if(q.gear<1)return emergency(s,'gear');
  if(Math.abs(q.bank)>radians(6)||Math.abs(r.heading)>radians(8))return emergency(s,'alignment');
  if(q.speedMps>56||q.speedMps<36)return emergency(s,'touch-speed');
  if(q.verticalMps< -2.8)return emergency(s,'sink');
  q.touchdown={rightM:r.right,alongM:r.along,speedMps:q.speedMps,sinkMps:-q.verticalMps};
  q.elevationM=plan.to.deckM;
  q.verticalMps=q.pitch=q.bank=0;
  q.status='landing';q.phase='landing-roll';
  return q;
}

function flight(plan,s,q,guide){
  if(q.speedMps<33)return emergency(s,'stall');
  if(q.speedMps>230||q.gear>.1&&q.speedMps>110)return emergency(s,'overspeed');
  if(q.elevationM>8800)return emergency(s,'ceiling');
  if(guide.missM>pathLimitM)return emergency(s,'airspace');
  let ground;
  try{ground=simFloor(plan,s.point,q.point)}
  catch{return emergency(s,'airspace')}
  if(Math.min(s.elevationM,q.elevationM)<ground)return emergency(s,'terrain');
  const destination=guide.phase==='approach';
  if(destination&&q.elevationM<=plan.to.deckM)return touchdown(plan,s,q);
  // Check both complete elevated decks including taxiways. A low circuit
  // cannot slip through a terminal after leaving the original approach.
  for(const field of [plan.from,plan.to]){
    if(Math.min(s.elevationM,q.elevationM)>field.deckM+4||!clip(field.deck,s.point,q.point,8*m))continue;
    if(q.elevationM<field.deckM||!alignment(field,q))return emergency(s,'runway');
    const tipM=Math.abs(Math.sin(q.bank))*jet.wing/m;
    if(q.elevationM+jet.floor/m-tipM<=field.deckM)return emergency(s,'alignment');
  }
  if(destination&&runwayRelative(plan.to,q).along>=plan.to.lengthM/2)return emergency(s,'missed');
  q.phase=guide.phase==='takeoff-roll'?'climb':guide.phase;
  return q;
}

export function simAdvance(plan,s,command=0){
  requireSim(valid(command)&&!simFinished(s),'inactive simulator');
  const q={...s,frame:s.frame+1};
  if(q.frame>=simFrameLimit||s.fuelKg<=0)return emergency(s,'fuel');
  if(q.status==='ready'){
    if(!(command&(k.toga|k.more))){
      if(command&k.aid)q.aid=s.aid===all?0:all;
      return q;
    }
    q.status='roll';q.phase='takeoff-roll';
  }
  if(command&k.toga){
    if(!climbOut(plan,s,q)){
      q.throttle=1;
      if(s.status==='flight')q.aid&=~speed;
    }
  }
  const guide=simGuide(plan,q);
  q.trackM=guide.trackM;
  pilot(s,q,guide,command);
  gearAct(q,command,guide,plan);
  energy(s,q,guide,command);
  translate(s,q);
  if(q.status==='flight')return flight(plan,s,q,guide);
  return roll(plan,s,q,command);
}

export function simReplay(plan,anchor,inputs){
  let current=anchor;
  for(const flags of simDecode(inputs))current=simAdvance(plan,current,flags);
  return current;
}
