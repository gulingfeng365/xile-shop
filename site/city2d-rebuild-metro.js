// A reversible train on each independent candidate track. The same motion
// clock and doorway geometry drive the train, platform board and passenger.
// No account, fare, employment, ticket or seat state is written here.
import {metre} from './city2d-grid.js';
import {metro2Dwell} from './city2d-corridors.js';
import {railMotionProtocol} from './city2d-rail-resume.js';
import {transitSize,nearestTransitDoorSlot,transitDoorAccess} from './city2d-vehicles.js';
import {expectRevision,requireId,requirePin,routeMetres} from './city2d-map-contract.js';

const [carLength,carWidth]=transitSize['地铁'];
const aperture=nearestTransitDoorSlot('地铁',0);
const dwellMs=metro2Dwell/50; // historical timetable ticks to public motion ms
const doorMs=500,openMs=doorMs*.8,turnMs=5000;
const acceleration=.7,limit=60/3.6,walkMps=1.4,liftMps=2,liftDoorsMs=4000;
const validTime=n=>Number.isFinite(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER;
const point=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const equal=(a,b)=>point(a)&&point(b)&&gap(a,b)<1e-6;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const freeze=Object.freeze;
const copy=p=>{if(!point(p))throw Error('invalid metro point');return freeze([...p]);};
const axis=p=>freeze(p.map(copy));
const compiled=new WeakMap();
// Paths and segments are immutable attributes of one compiled gate. Timed
// passage receipts and an actor's progress always belong to a fresh visit.
const passages=new WeakMap(),gateOwners=new WeakMap();
export const transferAction=(lineId,stationId)=>'transfer:'+lineId+':'+stationId;
function transferLinks(station,id){
  const links=new Set();
  return freeze(station.transfers.map(t=>{
    const {lineId,stationId,lineName,stationName,viaM}=t;
    for(const value of [lineId,stationId,lineName,stationName])requireId(value);
    const key=transferAction(lineId,stationId);
    if(lineId===id||lineId.includes(':')||stationId.includes(':')||viaM!==12||links.has(key))
      throw Error('invalid station interchange');
    links.add(key);
    if(t.via!==undefined&&(!Array.isArray(t.via)||t.via.length>16))throw Error('invalid interchange path');
    return freeze({lineId,stationId,lineName,stationName,viaM,shaft:copy(t.shaft),
      ...(t.via===undefined?{}:{via:axis([...t.via])})});
  }));
}

// Index of the last element whose key does not exceed x.
function before(list,x,key) {
  let a=0,b=list.length;
  while (a+1<b) {
    const i=(a+b)>>1;
    if (key(list[i])<=x) a=i;
    else b=i;
  }
  return a;
}

function chainPoint(track,distances,at) {
  const i=Math.min(track.length-2,before(distances,at,x=>x));
  const t=(at-distances[i])/(distances[i+1]-distances[i]);
  return track[i].map((x,k)=>x+(track[i+1][k]-x)*t);
}

function angleAt(track,distances,at) {
  const radius=carLength/(2*metre);
  const a=chainPoint(track,distances,at-radius),b=chainPoint(track,distances,at+radius);
  return Math.atan2(b[1]-a[1],b[0]-a[0]);
}

// Speed limits at bends followed by forward acceleration and backward
// braking passes. Each straight between vertices then has at most three
// phases: accelerate, cruise, brake. Reverse travel reads the same profile.
function section(track,d,start,end) {
  const caps=[0];
  for (let i=start+1;i<end;i++) {
    const [a,b,c]=[track[i-1],track[i],track[i+1]];
    const turn=Math.acos(clamp(((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/
      (gap(a,b)*gap(b,c)),-1,1));
    if (turn>Math.PI-.001) throw Error('metro track reverses outside terminal');
    const radius=Math.min(carLength/metre,d[i]-d[i-1],d[i+1]-d[i])/Math.max(turn,1e-8);
    const approach=Math.sqrt(caps.at(-1)**2+2*acceleration*(d[i]-d[i-1]));
    caps.push(Math.min(limit,Math.sqrt(.9*radius),approach));
  }
  caps.push(0);
  for (let i=end-1;i>start;i--) {
    const brake=Math.sqrt(caps[i-start+1]**2+2*acceleration*(d[i+1]-d[i]));
    caps[i-start]=Math.min(caps[i-start],brake);
  }
  let seconds=0,at=d[start];
  const phases=[];
  function add(time,speed,a) {
    if (time<=1e-9) return;
    phases.push({start:seconds,at,speed,a});
    at+=speed*time+a*time*time/2;
    seconds+=time;
  }
  for (let i=start;i<end;i++) {
    const length=d[i+1]-d[i],u=caps[i-start],v=caps[i-start+1];
    const peak=Math.min(limit,Math.sqrt(acceleration*length+(u*u+v*v)/2));
    const up=(peak-u)/acceleration,down=(peak-v)/acceleration;
    add(up,u,acceleration);
    add((length-(peak+u)*up/2-(peak+v)*down/2)/peak,peak,0);
    add(down,peak,-acceleration);
  }
  if (!phases.length||Math.abs(at-d[end])>1e-5) throw Error('metro length mismatch');
  const durationMs=Math.ceil(seconds*1000);
  return {durationMs,position(ms){
    const t=clamp(ms/durationMs,0,1)*seconds;
    const p=phases[before(phases,t,q=>q.start)],dt=t-p.start;
    return {at:p.at+p.speed*dt+p.a*dt*dt/2,speed:Math.max(0,p.speed+p.a*dt)*seconds*1000/durationMs};
  }};
}

// The stopping node is the alignment of a real door slot, not an opening
// drawn in the middle of a window. Both driving cabs reverse on the same
// footprint. Changing direction does not flip the car at the terminal.
function carriage(p,angle,platform=null) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const x=p[0]-aperture.u*c,y=p[1]-aperture.u*s;
  const shape={point:p,carCenter:[x,y],angle,doorU:aperture.u,door:null,side:null};
  if (!platform) return shape;
  const lateral=(platform[1]-p[1])*c-(platform[0]-p[0])*s;
  const side=Math.sign(lateral);
  const door=transitDoorAccess({x,y,angle,doorU:aperture.u},'地铁',side);
  if (!door||Math.abs(lateral)<=carWidth/2+8||
      gap(platform,[door.thresholdX,door.thresholdY])>=44) throw Error('metro platform misses door');
  return {...shape,side,door:[door.thresholdX,door.thresholdY]};
}

function entrance(source,station) {
  const {depthM=null,galleryDepthM=null}=source;
  const gate={id:requireId(source.id),name:requireId(source.name),point:copy(source.point),
    platform:copy(source.platform),depthM,galleryDepthM,shaft:null,access:null};
  if (depthM!=null&&!validTime(depthM) || station&&(!equal(gate.platform,station.platform)||
      depthM!==station.depthM)) throw Error('invalid metro entrance');
  if (source.access) {
    const path=axis(source.access);
    gate.access=path;
    gate.shaft=copy(source.shaft??(path.length>2?path[1]:path[0]));
    if (!equal(path[0],gate.point)||!equal(path.at(-1),gate.platform)||
        !path.some(p=>equal(p,gate.shaft))) throw Error('invalid metro access path');
    const first=path.findIndex(p=>equal(p,gate.shaft));
    if (galleryDepthM!=null && (path.length<4||first<1||first>=path.length-2||
        !validTime(galleryDepthM)||galleryDepthM<=0||galleryDepthM>=depthM))
      throw Error('invalid metro gallery');
  } else if (station||galleryDepthM!=null) throw Error('missing metro access path');
  return gate;
}

export function compileMetroLine(source) {
  if (compiled.has(source)) return source;
  if (source?.mode!=='地铁'||!Array.isArray(source.track)||source.track.length<2||
      !Array.isArray(source.stations)||source.stations.length<2) throw Error('invalid metro line');
  const id=requireId(source.id),name=requireId(source.name),district=requireId(source.district);
  const track=axis(source.track),returnTrack=source.returnTrack?axis(source.returnTrack):null;
  if (returnTrack && (returnTrack.length!==track.length || !equal(track[0],returnTrack[0]) ||
      !equal(track.at(-1),returnTrack.at(-1)))) throw Error('disconnected metro turnout');
  const distancesFor=points=>{
    const values=[0];
    for (let i=1;i<points.length;i++) {
      const delta=gap(points[i-1],points[i])/metre;
      if (!(delta>0)||!Number.isFinite(delta)) throw Error('invalid metro track segment');
      values.push(values.at(-1)+delta);
    }
    return values;
  };
  const distances=distancesFor(track),back=returnTrack?distancesFor(returnTrack):distances;
  const index=new Map(),sections=[],returns=[];
  let last=-1;
  const stations=freeze(source.stations.map((s,i)=>{
    const k=s.trackIndex;
    if (!Number.isSafeInteger(k)||k<=last||k>=track.length||i===0&&k!==0||
        i===source.stations.length-1&&k!==track.length-1||index.has(s.id))
      throw Error('invalid metro station order');
    if (i) {
      sections.push(section(track,distances,last,k));
      returns.push(returnTrack?section(returnTrack,back,last,k):sections.at(-1));
    }
    last=k;
    const station={...entrance(s),trackIndex:k,atM:distances[k]};
    if(s.hub!=null)station.hub=requireId(s.hub);
    if(s.transfers!=null)station.transfers=transferLinks(s,id);
    const exits=new Set([station.id]);
    station.exits=freeze((s.exits??[]).map(source=>{
      const exit=entrance(source,station);
      if (exits.has(exit.id)) throw Error('duplicate metro entrance');
      exits.add(exit.id);
      return freeze(exit);
    }));
    const shared=k===0||k===track.length-1||!returnTrack;
    station.returnPlatform=shared||!s.returnPlatform?station.platform:copy(s.returnPlatform);
    station.returnAccess=shared||!s.returnAccess?station.access:axis(s.returnAccess);
    station.returnAtM=back[k];
    if (station.returnAccess && (!equal(station.returnAccess[0],station.point)||
        !equal(station.returnAccess.at(-1),station.returnPlatform))) throw Error('invalid return access');
    index.set(station.id,i);
    return freeze(station);
  }));
  const slots=[],directions=new Map(),n=stations.length;
  const minimum=source.headwayMs??180000;
  if (!Number.isSafeInteger(minimum)||minimum<60000) throw Error('invalid metro headway');
  // A short shuttle can traverse the entire circuit before its next slot.
  // Split that slack between both terminal dwell periods. Riders can board
  // during the hold, and the train remains physically stopped throughout.
  const roundTrip=[...sections,...returns].reduce((ms,part)=>ms+part.durationMs+dwellMs,0);
  const slack=Math.max(0,minimum-roundTrip);
  let cycleMs=0;
  for (const sign of [1,-1]) {
    const runStart=cycleMs;
    for (let i=sign>0?0:n-1;i+sign>=0&&i+sign<n;i+=sign) {
      const j=i+sign,part=(sign>0?sections:returns)[Math.min(i,j)];
      const hold=cycleMs===runStart?(sign>0?Math.floor(slack/2):Math.ceil(slack/2)):0;
      const due=cycleMs,depart=due+dwellMs+hold,until=depart+part.durationMs;
      const slot={i,j,sign,part,runStart,due,depart,until,open:due+(due===runStart?turnMs:openMs)};
      slots.push(slot);
      directions.set(sign*(i+1),slot);
      cycleMs=until;
    }
  }
  if (!Number.isSafeInteger(cycleMs)) throw Error('invalid metro cycle');
  const count=returnTrack?Math.max(1,Math.floor(cycleMs/minimum)):1;
  const vehicles=freeze(Array.from({length:count},(_,i)=>freeze({
    id:requireId(id+'/train/'+(i+1)),offset:Math.floor(i*cycleMs/count)
  })));
  const line=freeze({id,name,district,mode:source.mode,track,returnTrack,stations,cycleMs,vehicles,
    headwayMs:Math.floor(cycleMs/count),lengthM:distances.at(-1),returnLengthM:back.at(-1),vehicleId:vehicles[0].id});
  for (const s of stations) {
    carriage(track[s.trackIndex],angleAt(track,distances,s.atM),s.platform);
    if (returnTrack) carriage(returnTrack[s.trackIndex],angleAt(returnTrack,back,s.returnAtM),s.returnPlatform);
  }
  compiled.set(line,{index,distances,back,slots,directions});
  if (count>1 && !separatedFleet(line)) throw Error('unsafe metro separation');
  return line;
}

const runKey=(line,base,slot)=>line.id+'/'+(slot.sign>0?'out/':'back/')+(base+slot.runStart);
function timing(line,slot,base,vehicleId) {
  return {lineId:line.id,vehicleId,runId:runKey(line,base,slot),direction:slot.sign,
    dueMs:base+slot.due,departMs:base+slot.depart,openMs:base+slot.open,closeMs:base+slot.depart-openMs};
}

function serviceAt(line,motionMs,vehicle) {
  const {slots,distances,back}=compiled.get(line);
  const base=Math.floor((motionMs-vehicle.offset)/line.cycleMs)*line.cycleMs+vehicle.offset;
  const t=motionMs-base,slot=slots[before(slots,t,q=>q.due)];
  const from=line.stations[slot.i],to=line.stations[slot.j];
  const outbound=slot.sign>0,path=outbound?line.track:line.returnTrack??line.track;
  const d=outbound?distances:back,docked=t<slot.depart;
  const travel=outbound?t-slot.depart:slot.until-t;
  const {at,speed}=docked?{at:d[from.trackIndex],speed:0}:slot.part.position(travel);
  const p=docked?[...path[from.trackIndex]]:chainPoint(path,d,at);
  const angle=angleAt(path,d,at);
  return {base,t,slot,from,to,docked,at,speed,p,angle,path,d};
}

export function metroTrainAt(line,motionMs,vehicleId=line.vehicleId) {
  const vehicle=line.vehicles.find(v=>v.id===vehicleId);
  if (!vehicle || !validTime(motionMs)) return null;
  const {base,t,slot,from,to,docked,at,speed,p,angle}=serviceAt(line,motionMs,vehicle);
  const platform=slot.sign>0?from.platform:from.returnPlatform;
  const body=carriage(p,angle,docked?platform:null);
  const doors=docked?clamp(Math.min(t-slot.due,slot.depart-t)/doorMs,0,1):0;
  return {...timing(line,slot,base,vehicleId),...body,motionMs,from:from.id,to:to.id,
    atStop:docked?from.id:null,docked,doors,canBoard:doors>=.8&&t>=slot.open,
    turning:docked&&t<slot.open&&slot.due===slot.runStart,
    speedKmh:speed*3.6,atM:at,arriveMs:base+slot.until};
}

export function nextMetroDeparture(line,from,to,motionMs) {
  if (!validTime(motionMs)) return null;
  const {index,directions}=compiled.get(line);
  const i=index.get(from),j=index.get(to);
  if (i==null||j==null||i===j) return null;
  const sign=Math.sign(j-i),slot=directions.get(sign*(i+1));
  const end=directions.get(sign*(j-sign+1));
  const target=line.stations[sign>0?line.stations.length-1:0];
  let best;
  for (const v of line.vehicles) {
    let base=Math.floor((motionMs-v.offset)/line.cycleMs)*line.cycleMs+v.offset;
    if (base+slot.depart-openMs<motionMs) base+=line.cycleMs;
    if (best && best.dueMs<=base+slot.due) continue;
    const times=timing(line,slot,base,v.id),arriveMs=base+end.until;
    best={...times,from,to,headsign:target.name,arriveMs,alightMs:arriveMs+openMs,
      canBoard:motionMs>=times.openMs&&motionMs<=times.closeMs,
      waitMs:Math.max(0,times.openMs-motionMs),rideMs:arriveMs-times.departMs};
  }
  return best;
}

// Every car follows the same clock with a fixed phase offset. Check each
// distinct relative phase over the entire circuit, including both shared
// turnouts. A midpoint interval is discarded only if the two swept bodies
// are provably apart even after the speed and heading change allowance.
const radius=Math.hypot(carLength/2+Math.abs(aperture.u),carWidth/2);
function sweepBounds(q,motion) {
  const {p,angle,path,d,at}=q,c=Math.cos(angle),s=Math.sin(angle);
  const offset=carLength/(2*metre);
  const chord=gap(chainPoint(path,d,at-offset),chainPoint(path,d,at+offset));
  const rotation=chord>2*motion?Math.asin(2*motion/chord):Math.PI;
  return {x:p[0]-c*aperture.u,y:p[1]-s*aperture.u,c,s,
    pad:motion+2*radius*Math.sin(rotation/2)+metre/4};
}
function clearOnAxis(a,b,c,s) {
  const reach=q=>Math.abs(q.c*c+q.s*s)*carLength/2+Math.abs(q.c*s-q.s*c)*carWidth/2+q.pad;
  return Math.abs((a.x-b.x)*c+(a.y-b.y)*s)>reach(a)+reach(b);
}
function separatedFleet(line) {
  const {slots}=compiled.get(line),first=line.vehicles[0];
  function clear(delta,lo,hi) {
    const mid=(lo+hi)/2,motion=(hi-lo)*limit*metre/2000;
    const p=serviceAt(line,mid,first),q=serviceAt(line,mid+delta,first);
    if (gap(p.p,q.p)>2*(radius+motion+metre/4)) return true;
    const a=sweepBounds(p,motion),b=sweepBounds(q,motion);
    if (clearOnAxis(a,b,a.c,a.s)||clearOnAxis(a,b,-a.s,a.c)||
        clearOnAxis(a,b,b.c,b.s)||clearOnAxis(a,b,-b.s,b.c)) return true;
    if (hi-lo<=1) return false;
    return clear(delta,lo,mid)&&clear(delta,mid,hi);
  }
  const deltas=new Set();
  for (const a of line.vehicles) for (const b of line.vehicles) if (b.offset>a.offset) {
    const gap=b.offset-a.offset;
    deltas.add(Math.min(gap,line.cycleMs-gap));
  }
  for (const delta of deltas) {
    const cuts=new Set([0,line.cycleMs]);
    for (const q of slots) {
      cuts.add(q.due);
      cuts.add((q.due+line.cycleMs-delta)%line.cycleMs);
    }
    const points=[...cuts].sort((a,b)=>a-b);
    for (let i=1;i<points.length;i++) if (!clear(delta,points[i-1],points[i])) return false;
  }
  return true;
}

const stationAt=(line,id)=>line?.stations[compiled.get(line).index.get(id)];
const platformAt=(station,direction)=>direction>0?station.platform:station.returnPlatform;
const near=(target,p)=>point(p)&&gap(target,p)<=16;
const sumMs=segments=>segments.reduce((sum,s)=>sum+s.durationMs,0);

function walkStep(a,b,depthM) {
  return freeze({kind:'walking',a,b,fromM:depthM,toM:depthM,
    durationMs:Math.ceil(gap(a,b)/metre/walkMps*1000)});
}

function liftStep(shaft,fromM,toM) {
  return freeze({kind:'lift',a:shaft,b:shaft,fromM,toM,
    durationMs:liftDoorsMs+Math.ceil(Math.abs(toM-fromM)/liftMps*1000)});
}

function reverseSteps(segments) {
  return freeze([...segments].reverse().map(s=>freeze({...s,a:s.b,b:s.a,fromM:s.toM,toM:s.fromM})));
}

// A gallery crosses the tracks above platform level. Its two shafts have
// separate doors and travel times. Never collapse a vertical leg to XY.
function accessPlan(line,id,exitId,direction=1) {
  const station=stationAt(line,id);
  const gate=exitId==null||exitId===id?station:station?.exits.find(e=>e.id===exitId);
  if (!gate?.access||gate.depthM==null) return null;
  const platform=platformAt(station,direction);
  const points=equal(platform,gate.platform)?gate.access:gate===station?station.returnAccess:null;
  if (!points) return null;
  const cache=passages.get(gate),face=points===gate.access?0:1;
  if(cache?.[face])return cache[face];
  const {depthM,shaft,galleryDepthM}=gate,steps=[];
  const first=points.findIndex(p=>equal(p,shaft));
  if (first<0) return null;
  let depth=0;
  for (let i=0;i<points.length;i++) {
    if (i) steps.push(walkStep(points[i-1],points[i],depth));
    if (i===first||galleryDepthM!=null&&i===points.length-2) {
      const next=i===first?galleryDepthM??depthM:depthM;
      if (depth!==next) steps.push(liftStep(points[i],depth,next));
      depth=next;
    }
  }
  const horizontalM=routeMetres(points);
  const plan=freeze({lineId:line.id,stationId:id,exitId:gate.id,point:gate.point,platform,shaft,points,
    depthM,galleryDepthM,horizontalM,distanceM:horizontalM+depthM,durationMs:sumMs(steps),
    segments:freeze(steps)});
  gateOwners.set(plan,{line,station});
  const plans=cache??[];
  plans[face]=plan;
  if(!cache)passages.set(gate,plans);
  return plan;
}

// Only an exact reverse describes the same two-way passage. A bend is a
// measured point on the walk, never a suggestion to cut across a foundation.
function corridorSteps(a,b,forward,back){
  if(forward.length!==back.length||!forward.every(([x,y],i)=>{
    const q=back[back.length-i-1];
    return x===q[0]&&y===q[1];
  }))return null;
  if(equal(a,b))return forward.length?null:[];
  const path=[a,...forward,b],steps=[];
  if(routeMetres(path)>300+1e-6)return null;
  const side=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));
  for(let k=1;k<path.length;k++){
    const p=path[k-1],q=path[k],r=path[k-2];
    if(equal(p,q)||r&&!side(r,p,q)&&(p[0]-r[0])*(q[0]-p[0])+(p[1]-r[1])*(q[1]-p[1])<=0)return null;
    for(let j=1;j<k-1;j++){
      const u=path[j-1],v=path[j];
      if(p.some((_,i)=>Math.max(p[i],q[i])<Math.min(u[i],v[i])||Math.min(p[i],q[i])>Math.max(u[i],v[i])))continue;
      if(side(p,q,u)*side(p,q,v)<=0&&side(u,v,p)*side(u,v,q)<=0)return null;
    }
    steps.push(walkStep(p,q,12));
  }
  return steps;
}

// The reviewed connection joins two main shafts at 12 m. Reuse every
// measured platform leg, including the second lift on a gallery station.
// An identical shaft saves the horizontal walk, never either lift ride.
function markedConcourse(a,b) {
  const left=gateOwners.get(a),right=gateOwners.get(b);
  if(!left||!right||left.line.district!==right.line.district||a.lineId===b.lineId||
     a.exitId!==a.stationId||b.exitId!==b.stationId)return null;
  function half(plan,source,target) {
    const link=source.station.transfers?.find(t=>t.lineId===target.line.id&&t.stationId===target.station.id);
    if(!link||link.lineName!==target.line.name||link.stationName!==target.station.name||
       !equal(link.shaft,target.station.shaft)||!equal(plan.platform,source.station.platform)||
       !equal(source.station.platform,source.station.returnPlatform))return null;
    const k=plan.segments.findIndex(s=>s.kind==='lift'),first=plan.segments[k];
    if(!first||first.fromM!==0||first.toM<=link.viaM||!equal(first.a,plan.shaft))return null;
    return {via:link.via??[],steps:[liftStep(plan.shaft,link.viaM,first.toM),...plan.segments.slice(k+1)]};
  }
  const out=half(a,left,right),into=half(b,right,left);
  if(!out||!into)return null;
  const corridor=corridorSteps(a.shaft,b.shaft,out.via,into.via);
  return corridor&&freeze([...reverseSteps(out.steps),...corridor,...into.steps]);
}

export function metroConcourse(a,b) {
  if (!a||!b) return null;
  if(gateOwners.get(a)?.station.transfers||gateOwners.get(b)?.station.transfers)
    return markedConcourse(a,b);
  // Legacy, unmarked single-landing geometry is still understood by the
  // offline route auditor. It never authorizes a station action.
  if(a.depthM!==b.depthM)return null;
  if (equal(a.platform,b.platform)) return freeze([]);
  if (!equal(a.shaft,b.shaft)||a.galleryDepthM!=null||b.galleryDepthM!=null) return null;
  const below=plan=>plan.segments.filter(s=>s.kind==='walking'&&s.fromM===plan.depthM);
  return freeze([...reverseSteps(below(a)),...below(b)]);
}

function atProgress(job,now) {
  let dt=now-job.startedMs;
  if (dt<0) return null;
  for (const s of job.segments) {
    if (dt>=s.durationMs) { dt-=s.durationMs;continue; }
    const dwell=s.kind==='lift'?liftDoorsMs:0;
    const t=clamp((dt-dwell/2)/(s.durationMs-dwell),0,1);
    return {status:s.kind,point:s.a.map((v,k)=>v+t*(s.b[k]-v)),depthM:s.fromM+t*(s.toM-s.fromM),
      remainingMs:job.readyMs-now};
  }
  return {status:'ready',point:job.end,depthM:job.endDepthM,remainingMs:0};
}

function beside(train,p) {
  if (!train.door||!point(p)||gap(train.door,p)>=44) return false;
  const [x,y]=train.point;
  return ((p[1]-y)*Math.cos(train.angle)-(p[0]-x)*Math.sin(train.angle))*train.side>carWidth/2+8;
}

const departureKeys=['lineId','vehicleId','runId','from','to','departMs','arriveMs','direction'];
const receiptKeys=[...departureKeys,'boardedMs','revision','manifestDigest','ticketId','seatId'];
const accessKeys=['kind','lineId','stationId','exitId','startedMs','readyMs','revision','manifestDigest'];
const transferKeys=['kind','lineId','stationId','fromLineId','fromStationId','viaM','startedMs','readyMs','revision','manifestDigest'];
const landingKeys=[...receiptKeys,'status','arrivedMs','arrivalDirection'];
const matches=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);

// Save only the clocks and identities needed to reconcile a previous
// admission. A point, mesh, interpolated progress or path is never proof.
export function metroVisitProof(value) {
  const keys=value?.kind==='transfer'?transferKeys:value?.kind==='enter'||value?.kind==='exit'?accessKeys:
    value?.status==='alighted'?landingKeys:value?.status==='riding'?[...receiptKeys,'status']:null;
  if (!keys||keys.some(k=>value[k]===undefined)) return null;
  return freeze(Object.fromEntries(keys.map(k=>[k,value[k]])));
}

// One controller per passenger, with an arbitrary number of lines. A saved
// receipt cannot grant authority. readAccepted, when supplied, is a separate
// trusted transport-owner read. No saved clock or position is ever sampled.
export function createRebuildMetro({pin,currentPin=()=>pin,lines,clock,walk,readAccepted,resolveLine,canTransfer}) {
  const fixed=freeze({...requirePin(pin)});
  const check=()=>expectRevision(currentPin(),fixed);
  const read=fn=>(...args)=>{ check();try { return fn(...args); } finally { check(); } };
  const all=new Map();
  check();
  for (const source of lines) {
    const l=compileMetroLine(source);
    if (all.has(l.id)) throw Error('duplicate metro line');
    all.set(l.id,l);
  }
  let last=-1,intent=null,active=null,arrival=null,job=null;
  const stamp={revision:fixed.revision,manifestDigest:fixed.manifestDigest};
  const time=()=>{
    const c=clock();
    check();
    if (c?.protocol!==railMotionProtocol||typeof c.paused!=='boolean'||
        !validTime(c.motionMs)||c.motionMs<last) return null;
    last=c.motionMs;
    return c;
  };
  const running=()=>{
    const c=time();
    return !c||c.paused?null:c.motionMs;
  };
  // A signed-in host resolves only this landing's reviewed neighbours.
  // Reject missing, foreign and misidentified lines before exposing a lift.
  const line=read(id=>{
    if(!all.has(id)&&resolveLine){
      const source=resolveLine(id);
      if(source?.id===id)all.set(id,compileMetroLine(source));
    }
    return all.get(id)??null;
  });
  const sample=(l,c,id)=>{
    const t=metroTrainAt(l,c.motionMs,id);
    if (t) t.paused=c.paused;
    if (t&&c.paused) t.canBoard=false;
    return t;
  };
  const train=read((id,vehicleId)=>{
    const l=all.get(id),c=time();
    return l&&c?sample(l,c,vehicleId):null;
  });
  const trains=read(id=>{
    const l=all.get(id),c=time();
    return l&&c?l.vehicles.map(v=>sample(l,c,v.id)):[];
  });
  const preview=read((id,from,to)=>{
    const l=all.get(id),c=time();
    if (!l||!c) return [];
    return (to==null?[l.stations[0].id,l.stations.at(-1).id]:[to])
      .map(target=>nextMetroDeparture(l,from,target,c.motionMs)).filter(Boolean)
      .map(d=>c.paused?{...d,canBoard:false}:d).sort((a,b)=>a.departMs-b.departMs);
  });
  const access=read((id,sid,exitId,direction=1)=>accessPlan(all.get(id),sid,exitId,direction));
  const observe=read(()=>{
    const c=time();
    return c?freeze({protocol:c.protocol,motionMs:c.motionMs,paused:c.paused}):null;
  });
  const passage=(kind,plan,startedMs)=>{
    const entering=kind==='enter';
    return freeze({...plan,...stamp,kind,startedMs,readyMs:startedMs+plan.durationMs,
      segments:entering?plan.segments:reverseSteps(plan.segments),
      end:entering?plan.platform:plan.point,endDepthM:entering?plan.depthM:0});
  };
  // Once a platform has been reached, an unrelated caller-supplied
  // coordinate cannot replace it. A transfer or exit must happen first.
  const atLanding=(id,sid,p)=>{
    if (arrival) return arrival.lineId===id&&arrival.to===sid&&equal(arrival.point,p);
    if (intent) return intent.lineId===id&&intent.from===sid&&
      equal(platformAt(stationAt(all.get(id),sid),intent.direction),p);
    return true;
  };
  const begin=(kind,id,sid,p,exitId)=>{
    const now=running(),plan=access(id,sid,exitId),entering=kind==='enter';
    if (now==null||active||job&&now<job.readyMs||!plan||!near(entering?plan.point:plan.platform,p))
      return null;
    if (job&&(entering?job.kind!=='exit':job.kind==='exit'||job.lineId!==id||
        (job.stationId??job.from)!==sid||!equal(job.end,plan.platform))) return null;
    if (entering?arrival||intent:!atLanding(id,sid,plan.platform)) return null;
    intent=arrival=null;
    job=passage(kind,plan,now);
    return job;
  };
  const enter=read((...args)=>begin('enter',...args));
  const exit=read((...args)=>begin('exit',...args));
  const accessAt=read(token=>{
    const c=time();
    return job&&job===token&&(job.kind!=='transfer'||job.viaM===12)&&c?atProgress(job,c.motionMs):null;
  });
  function connection(fromLineId,fromStationId,lineId,stationId,startedMs){
    const a=line(fromLineId),b=line(lineId);
    if(!a||!b||a.district!==b.district||!validTime(startedMs))return null;
    const s=stationAt(a,fromStationId),t=stationAt(b,stationId);
    if(!s||!t||!s.transfers||!t.transfers)return null;
    const segments=markedConcourse(accessPlan(a,s.id),accessPlan(b,t.id));
    if(!segments||canTransfer&&(canTransfer(a,s)!==true||canTransfer(b,t)!==true))return null;
    const durationMs=sumMs(segments),readyMs=startedMs+durationMs;
    if(!validTime(readyMs)||!durationMs)return null;
    const horizontalM=segments.reduce((n,r)=>n+gap(r.a,r.b)/metre,0);
    const liftM=segments.reduce((n,r)=>n+Math.abs(r.fromM-r.toM),0);
    return freeze({...stamp,kind:'transfer',fromLineId,fromStationId,lineId,stationId,
      fromName:s.name,toName:t.name,viaM:12,startedMs,readyMs,durationMs,segments,
      depthM:Math.max(s.depthM,t.depthM),horizontalM,distanceM:horizontalM+liftM,
      end:t.platform,endDepthM:t.depthM});
  }
  // The caller can select a public action, not supply a route or a token.
  // Departure has to be earned through entry, alighting, or the completion
  // of a previous transfer. A pending wait is cancelled when leaving.
  const connections=read((id,sid,p)=>{
    const s=stationAt(all.get(id),sid),c=time();
    if(!c||active||!s?.transfers?.length||!equal(p,s.platform)||!atLanding(id,sid,p)||
       !(arrival||intent||job&&job.kind!=='exit'&&job.lineId===id&&job.stationId===sid&&
         job.readyMs<=c.motionMs&&equal(p,job.end)))return [];
    return s.transfers.filter(t=>connection(id,sid,t.lineId,t.stationId,c.motionMs));
  });
  const interchange=read((id,sid,p,action)=>{
    const target=connections(id,sid,p).find(t=>transferAction(t.lineId,t.stationId)===action);
    const now=running();
    if(!target||now==null)return null;
    const next=connection(id,sid,target.lineId,target.stationId,now);
    if(!next)return null;
    arrival=intent=null;
    return job=next;
  });
  const wait=read((id,from,to,p,runId)=>{
    const now=running(),l=all.get(id);
    if (now==null||active||!l||job&&(now<job.readyMs||job.kind==='exit'||
        job.lineId!==id||(job.stationId??job.from)!==from)) return null;
    const d=nextMetroDeparture(l,from,to,now);
    if (!d||runId!=null&&runId!==d.runId) return null;
    const platform=platformAt(stationAt(l,from),d.direction);
    if (!near(platform,p)||!atLanding(id,from,platform)) return null;
    arrival=job=null;
    intent=freeze({...stamp,...d,status:'waiting'});
    return intent;
  });
  const receipt=(d,boardedMs)=>freeze({...stamp,...d,status:'riding',boardedMs,ticketId:null,seatId:null});
  const board=read((waiting,p)=>{
    const now=running();
    if (now==null||active||!intent||intent!==waiting) return null;
    const {lineId,from,to,vehicleId}=intent,l=all.get(lineId);
    const d=nextMetroDeparture(l,from,to,now),t=metroTrainAt(l,now,vehicleId);
    if (!d?.canBoard||!matches(d,intent,departureKeys)||!t?.canBoard||t.atStop!==from||
        t.runId!==d.runId||!beside(t,p)||!near(platformAt(stationAt(l,from),d.direction),p)) return null;
    active=receipt(d,now);
    intent=null;
    return active;
  });
  const ride=read(saved=>{
    const c=time();
    if (!c||!matches(saved,active,receiptKeys)||c.motionMs<active.boardedMs) return null;
    const l=all.get(active.lineId),t=sample(l,c,active.vehicleId);
    // A terminal changes run ID as its incoming car turns around. Stay on
    // that car until an actual open door, even after a missed alighting.
    const ready=!c.paused&&t.atStop===active.to&&c.motionMs>=active.arriveMs&&t.doors>=.8;
    return {...active,status:ready?'ready-to-alight':'riding',train:t,point:t.point,
      remainingMs:Math.max(0,active.arriveMs-c.motionMs)};
  });
  const alight=read(saved=>{
    const state=ride(saved);
    if (state?.status!=='ready-to-alight') return null;
    const t=state.train,l=all.get(active.lineId),p=platformAt(stationAt(l,active.to),t.direction);
    if (!beside(t,p)) return null;
    arrival=freeze({...active,status:'alighted',point:p,arrivedMs:t.motionMs,arrivalDirection:t.direction});
    active=null;
    return arrival;
  });
  const originalRide=(live,l,c)=>{
    if (!l||!c||live.boardedMs>c.motionMs) return null;
    const d=nextMetroDeparture(l,live.from,live.to,live.boardedMs);
    if (!d?.canBoard) return null;
    const original=receipt(d,live.boardedMs);
    return matches(live,original,receiptKeys)?original:null;
  };
  async function recover(saved,mode) {
    check();
    try {
      if (!saved) return null;
      if (mode==='ride'&&active) return ride(saved);
      if (mode==='passage'&&job&&matches(saved,job,accessKeys)) return job;
      if (mode==='transfer'&&job&&matches(saved,job,transferKeys)) return job;
      if (mode==='landing'&&arrival&&matches(saved,arrival,landingKeys)) return arrival;
      if (!readAccepted||active||arrival||intent||job) return null;
      let live;
      try { live=await readAccepted(fixed); } catch { return null; }
      check();
      if (live?.pin) expectRevision(live.pin,fixed);
      const keys=mode==='transfer'?transferKeys:mode==='passage'?accessKeys:mode==='landing'?landingKeys:receiptKeys;
      if (active||arrival||intent||job||!matches(saved,live,keys)) return null;
      const l=all.get(live.lineId),c=time();
      if (!c||!l) return null;
      if(mode==='transfer'){
        if(live.startedMs>c.motionMs)return null;
        const original=connection(live.fromLineId,live.fromStationId,live.lineId,live.stationId,live.startedMs);
        if(!matches(live,original,transferKeys))return null;
        return job=original;
      }
      if (mode==='passage') {
        if (!['enter','exit'].includes(live.kind)||!validTime(live.startedMs)||live.startedMs>c.motionMs)
          return null;
        const plan=accessPlan(l,live.stationId,live.exitId);
        if (!plan) return null;
        const original=passage(live.kind,plan,live.startedMs);
        if (!matches(live,original,accessKeys)) return null;
        job=original;
        return job;
      }
      const original=originalRide(live,l,c);
      if (!original) return null;
      if (mode==='landing') {
        if (live.status!=='alighted'||!validTime(live.arrivedMs)||live.arrivedMs>c.motionMs||
            live.arrivedMs<original.arriveMs) return null;
        const t=metroTrainAt(l,live.arrivedMs,original.vehicleId);
        if (t.atStop!==original.to||t.doors<.8||t.direction!==live.arrivalDirection) return null;
        const p=platformAt(stationAt(l,original.to),t.direction);
        if (!beside(t,p)) return null;
        arrival=freeze({...original,status:'alighted',point:p,arrivedMs:t.motionMs,arrivalDirection:t.direction});
        return arrival;
      }
      if (live.status!=='riding') return null;
      active=original;
      return ride(original);
    } finally { check(); }
  }
  const resume=saved=>recover(saved,'ride');
  const resumeAccess=saved=>recover(saved,saved?.kind==='transfer'?'transfer':saved?.status==='alighted'?'landing':'passage');

  // Reuse a surveyed common shaft, or take the verified street route
  // between the actual exit and entry. Matching display names alone never
  // establishes a common station or a walkable connection.
  async function transfer(previous,id,from,to,{exitId,entryId}={}) {
    check();
    try {
      const now=running(),l=all.get(id);
      if (now==null||!l||!arrival||arrival!==previous||active||intent||job) return null;
      const d=nextMetroDeparture(l,from,to,now);
      if (!d) return null;
      const a=accessPlan(all.get(previous.lineId),previous.to,exitId,previous.arrivalDirection);
      const b=accessPlan(l,from,entryId,d.direction);
      if (!a||!b) return null;
      let segments=metroConcourse(a,b),streets=[],outdoorM=0;
      if (!segments) {
        let surface=[];
        if (!equal(a.point,b.point)) {
          if (!walk) return null;
          const path=await walk([...a.point],[...b.point],fixed);
          check();
          if (path?.pin) expectRevision(path.pin,fixed);
          if (!Array.isArray(path?.points)||!path.points.every(point)||!equal(path.points[0],a.point)||
              !equal(path.points.at(-1),b.point)||!Number.isFinite(path.distanceM)||
              Math.abs(routeMetres(path.points)-path.distanceM)>1e-6||!Array.isArray(path.streets)||
              !path.streets.every(x=>typeof x==='string'&&x.trim())) return null;
          const points=axis(path.points);
          surface=points.slice(1).map((p,i)=>walkStep(points[i],p,0));
          streets=[...path.streets];
          outdoorM=path.distanceM;
        }
        segments=[...reverseSteps(a.segments),...surface,...b.segments];
      }
      const startedMs=running();
      if (startedMs==null||arrival!==previous||active||intent||job) return null;
      const durationMs=sumMs(segments),readyMs=startedMs+durationMs;
      const distanceM=segments.reduce((sum,s)=>sum+(s.kind==='lift'?Math.abs(s.fromM-s.toM):gap(s.a,s.b)/metre),0);
      job=freeze({...stamp,kind:'transfer',lineId:id,from,to,startedMs,durationMs,readyMs,
        segments:freeze(segments),end:b.platform,endDepthM:b.depthM,streets:freeze(streets),outdoorM,distanceM,
        departure:freeze(nextMetroDeparture(l,from,to,readyMs))});
      arrival=null;
      return job;
    } finally { check(); }
  }
  const transferAt=read(token=>{
    const c=time();
    if (!c||job!==token||job?.kind!=='transfer') return null;
    const q=atProgress(job,c.motionMs),ready=q.status==='ready';
    return {...q,phase:q.status,status:ready?'ready-to-wait':'transferring',
      departure:ready?preview(job.lineId,job.from,job.to)[0]:job.departure};
  });
  check();
  return freeze({pin:fixed,clock:observe,line,train,trains,preview,access,enter,exit,accessAt,wait,board,ride,alight,resume,resumeAccess,transfer,transferAt,connections,interchange});
}
