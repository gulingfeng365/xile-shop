// The fixed-base trainer flies in the national coordinate frame. The
// director advises a track and energy state. It never relocates the
// aircraft onto a scheduled flight or consumes its seats.
import {seats} from './city2d-nation-data.js';
import {metre as m,pixelsPerKm} from './city2d-grid.js';
import {runwayEnds,airfieldFrame,airfieldPoint} from './city2d-rebuild-air-airfield.js';
import {jet} from './city2d-rebuild-air-plane.js';
import {airElevation} from './city2d-rebuild-air-jet.js';
import {wrapHeading,terrainEnvelope} from './city2d-rebuild-air-space.js';
import {courseBuilder,sampleSegment} from './city2d-rebuild-air-course.js';
import {immutable} from './city2d-rebuild-air-geometry.js';
import {airGrid} from './city2d-rebuild-air-grid.js';

const pi=Math.PI,twoPi=2*pi;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const cache=new WeakMap(),patterns=new WeakMap();
const axis=s=>s.sign>0?0:pi;
const marginM=8; // Include tail and wing extremities in every terrain sweep.
const approachM=6500;
export const pathLimitM=4800;

function straight(plan){
  const {parts,marks}=plan;
  const airborne=parts.filter(p=>p.startM<marks.touchM&&
    (p.phase==='takeoff-roll'||p.startM>=marks.liftM));
  return {parts:airborne,touchM:marks.touchM};
}

// A missed approach keeps the same runway. Continue down its axis, climb
// through both turns, return on the offset downwind and intercept final.
// A 1,800 m radius gives a 20° bank at the terminal speed.
function pattern(site){
  if(patterns.has(site))return patterns.get(site);
  const {turnM:r,terminal:v}=jet,h=axis(site);
  const a=airfieldPoint(site,-approachM,0),b=airfieldPoint(site,approachM,0);
  const c=courseBuilder(a,h,v);
  c.part('missed',2*approachM,v,v,1,1);
  c.arc('crosswind',pi,r);
  c.part('downwind',2*approachM,v,v,1,1);
  c.arc('base',pi,r);
  c.at(a,h);
  c.part('approach',approachM+runwayEnds(site).touch,jet.touch,v,1,.52);
  const peak=terrainEnvelope(a,b,r*2+marginM);
  const topM=Math.max(site.deckM+1300,peak+airGrid.skylineM+200);
  const route=immutable({parts:c.parts,touchM:c.travelM,topM});
  patterns.set(site,route);
  return route;
}
export function simPath(plan,goAround=false){
  if(goAround)return pattern(plan.to);
  if(!cache.has(plan))cache.set(plan,immutable(straight(plan)));
  return cache.get(plan);
}

function project(q,p){
  const {origin,heading,curve:k,lengthM}=q;
  const dx=(p[0]-origin[0])/m,dy=(p[1]-origin[1])/m;
  const cs=Math.cos(heading),sn=Math.sin(heading);
  const along=dx*cs+dy*sn,right=dy*cs-dx*sn;
  let d=along;
  if(k){
    const span=Math.abs(k)*lengthM;
    let theta=Math.atan2(k*along,1-k*right)*Math.sign(k);
    if(theta<0)theta+=twoPi;
    if(theta>span)theta=theta-span<twoPi-theta?span:0;
    d=theta/Math.abs(k);
  }
  d=clamp(d,0,lengthM);
  const a=sampleSegment(q,d);
  const u=(p[0]-a.point[0])/m,v=(p[1]-a.point[1])/m;
  const crossM=v*Math.cos(a.heading)-u*Math.sin(a.heading);
  return {...a,trackM:q.startM+d,missM:Math.hypot(u,v),crossM,d,part:q};
}
function closest(path,s){
  let best;
  for(const part of path.parts){
    // Do not intercept an overlapping final while climbing out on the
    // missed-approach axis. Both have the same pavement but different legs.
    if(s.loop){
      if(part.phase==='approach'&&s.trackM<2*approachM)continue;
      if(part.phase==='missed'&&s.trackM>3*approachM)continue;
    }
    const q=project(part,s.point);
    if(!best||q.missM<best.missM-1e-6||
      Math.abs(q.missM-best.missM)<1e-6&&Math.abs(s.trackM-q.trackM)<Math.abs(s.trackM-best.trackM))best=q;
  }
  return best;
}

function circuitElevation(site,path,loop,d){
  const climb=loop.elevationM+Math.max(0,d-loop.atM)*.18;
  const remaining=Math.max(0,path.touchM-d);
  const ramp=remaining<50?remaining**2/100:remaining-25;
  const final=site.deckM+site.grade*Math.min(ramp,6800)+Math.max(0,ramp-6800)*.065;
  const low=(a,b)=>Math.min(a,b)-Math.max(0,1-Math.abs(a-b)/140)**2*35;
  return low(path.topM,low(climb,final));
}
export function simTarget(plan,s,d){
  const path=simPath(plan,!!s.loop);
  const q=path.parts.find(t=>d>=t.startM&&d<=t.startM+t.lengthM);
  if(!q)return null;
  const p=sampleSegment(q,d-q.startM);
  const elevationM=s.loop?circuitElevation(plan.to,path,s.loop,d):airElevation(plan,d);
  return {...p,elevationM};
}
export function simGuide(plan,s){
  const path=simPath(plan,!!s.loop);
  const {part,trackM,missM,crossM,d,heading}=closest(path,s);
  const {curve,phase,profile:q}=part;
  const remainingM=path.touchM-trackM;
  const height=x=>s.loop?circuitElevation(plan.to,path,s.loop,x):airElevation(plan,x);
  const targetM=height(trackM);
  const slope=height(trackM+.5)-height(trackM-.5);
  const highM=s.elevationM-targetM;
  const {initial,final,accel,brake,peak,distance}=q;
  const pull=Math.sqrt(initial**2+2*accel*d);
  const slow=Math.sqrt(final**2+2*brake*Math.max(0,distance-d));
  const speedMps=Math.min(peak,pull,slow);
  const acceleration=pull<peak?accel:slow<peak?-brake:0;
  const speed=Math.max(40,s.speedMps);
  const bearing=heading-Math.atan2(crossM,Math.max(100,speed*4));
  const turn=wrapHeading(bearing-s.heading);
  const bank=Math.atan((speed**2*curve+speed*turn/1.6)/9.81);
  // Keep a small positive sink through the flare. Otherwise an exact
  // floating point path could skim one millimetre above the pavement.
  const flare=remainingM<55&&phase==='approach';
  const glide=slope-highM/Math.max(70,speed*(flare?1.3:4));
  const pitch=Math.atan(flare?Math.min(-.012,glide):glide);
  return {phase,trackM,remainingM,missM,crossM,highM,targetM,heading,
    speedMps,acceleration,bank,pitch,bearing:wrapHeading(bearing)};
}

export function runwayRelative(site,s){
  const [along,side]=airfieldFrame(site,s.point);
  return {along,right:site.side*site.sign*side,
    heading:wrapHeading(s.heading-axis(site)),height:s.elevationM-site.deckM};
}

// The original airport reservation protects only the low, straight axis.
// Away from it, and before a turn, include the full skyline allowance.
// All sweeps intersect the conservative 4 km height grid, including ridges
// between checkpoints and between consecutive simulation samples.
export function simFloor(plan,a,b){
  let reserved=false;
  for(const site of [plan.from,plan.to]){
    const [x,y]=seats[site.city].air;
    const inside=([u,v])=>Math.abs(u-x*pixelsPerKm)/m+marginM<=2000&&
      Math.abs(v-y*pixelsPerKm)/m+marginM<=24;
    if(inside(a)&&inside(b)){reserved=true;break}
  }
  const terrain=terrainEnvelope(a,b,marginM);
  return terrain+(reserved?8:airGrid.skylineM+4);
}
