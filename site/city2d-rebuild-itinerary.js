// Schedule an actual door-to-door journey without touching traveller,
// queue or ticket state. Distances are surveyed paths, not travel radii.
// Times are estimates in the shared motion clock. Boarding remains manual.
import {compilePassage} from './city2d-rebuild-passage.js';
import {metre} from './city2d-grid.js';
import {expectRevision,requireId,requirePin,routeMetres} from './city2d-map-contract.js';
import {metroConcourse,transferAction,metroTrainAt,nextMetroDeparture} from './city2d-rebuild-metro.js';

const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(p,q)=>p[0]===q[0]&&p[1]===q[1];
const freeze=Object.freeze;
const copy=p=>freeze([...p]);
const node=(station,sign)=>sign>0?station.platform:station.returnPlatform;
const sum=(rows,field)=>rows.reduce((n,r)=>n+(r[field]??0),0);
const gateKey=g=>freeze({lineId:g.lineId,stationId:g.stationId,exitId:g.exitId});
const earlier=(a,b)=>!b||a.time<b.time||a.time===b.time&&(a.changes<b.changes||
  a.changes===b.changes&&a.walkM<b.walkM);
const reverse=segments=>freeze(segments.toReversed().map(s=>freeze({...s,a:s.b,b:s.a,fromM:s.toM,toM:s.fromM})));

function append(path,kind,points,durationMs,info={}) {
  const distanceM=routeMetres(points)+(info.liftM??0);
  const previous=path.legs.at(-1);
  if (previous&&!same(previous.points.at(-1),points[0])) throw Error('disconnected itinerary');
  const startMs=path.time,endMs=startMs+durationMs;
  const leg=freeze({...info,kind,points:freeze(points),distanceM,durationMs,startMs,endMs});
  const walkM=path.walkM+(kind==='ride'?0:distanceM-(info.liftM??0));
  return {time:endMs,changes:path.changes+Number(kind==='ride'),walkM,legs:[...path.legs,leg]};
}

function passage(path,gate,enter) {
  const segments=enter?gate.segments:reverse(gate.segments);
  return append(path,enter?'enter':'exit',enter?gate.points:gate.points.toReversed(),gate.durationMs,
    {...gateKey(gate),depthM:gate.depthM,liftM:gate.depthM,galleryDepthM:gate.galleryDepthM,segments});
}

function streetLink(path,walk,transfer=null) {
  if(walk.parts){
    for(const part of walk.parts){
      if(!part.passage)path=streetLink(path,part,transfer);
      else path=append(path,'passage',part.points,part.durationMs,{
        lineId:part.passage.id,lineName:part.passage.name,stationId:part.entry.id,exitId:part.entry.id,
        from:part.entry.id,to:part.exit.id,fromName:part.entry.name,toName:part.exit.name,
        liftM:2*part.passage.depthM,depthM:part.passage.depthM});
    }
    return path;
  }
  return append(path,transfer?'transfer':'walk',walk.points,walk.durationMs,
    {streets:walk.streets,outdoorM:walk.distanceM,...transfer});
}

function trip(path,line,from,to) {
  const d=nextMetroDeparture(line,from.id,to.id,path.time);
  if (!d) return null;
  const boardingMs=Math.max(path.time,d.openMs);
  const car=metroTrainAt(line,boardingMs,d.vehicleId);
  const arrival=metroTrainAt(line,d.alightMs,d.vehicleId);
  if (!car?.canBoard||car.runId!==d.runId||car.atStop!==from.id||
      arrival?.atStop!==to.id||arrival.doors<.8) return null;
  const boarding=node(from,d.direction),landing=node(to,arrival.direction);
  const {lineId,vehicleId,runId,direction,openMs,closeMs,departMs,arriveMs,alightMs}=d;
  const key={lineId,vehicleId,runId,from:from.id,to:to.id,direction,lineName:line.name,
    fromName:from.name,toName:to.name,headsign:d.headsign,openMs,closeMs,boardingMs,departMs,arriveMs,alightMs};
  const a=from.trackIndex,b=to.trackIndex;
  const track=a<b?line.track.slice(a,b+1):(line.returnTrack??line.track).slice(b,a+1).reverse();
  const wait=append(path,'wait',[boarding],boardingMs-path.time,key);
  const board=append(wait,'board',[boarding,copy(car.door),copy(car.point)],departMs-boardingMs,key);
  const ride=append(board,'ride',track,d.rideMs,key);
  const done=append(ride,'alight',[copy(arrival.point),copy(arrival.door),landing],alightMs-arriveMs,key);
  return {...done,line,station:to,sign:arrival.direction};
}

// Street paths can be asymmetric at old crossings. Do not reverse or
// fabricate a path if the ground owner could not verify this direction.
function surfaceReader(ground,pin,limit,speed) {
  const cache=new Map();
  return (a,b,passages=0)=>{
    // An XY lower bound plus the already surveyed passages can reject a
    // pair, never accept it. Every surviving candidate still walks the graph.
    const left=(limit-passages)*metre;
    const dx=a[0]-b[0],dy=a[1]-b[1];
    if (left<0||dx*dx+dy*dy>left*left+1e-5) return null;
    const key=a.join(',')+'/'+b.join(',');
    if (cache.has(key)) return cache.get(key);
    const route=ground.walk([...a],[...b],{...pin,limit:6000});
    if (route?.pin) expectRevision(route.pin,pin);
    cache.set(key,null);
    if (!route||route.mode!=null&&route.mode!=='walk'||!Array.isArray(route.points)||
        !route.points.length||!route.points.every(point)||!same(route.points[0],a)||!same(route.points.at(-1),b)||
        !Array.isArray(route.streets)||route.streets.some(s=>typeof s!=='string'||!s.trim())) return null;
    const distanceM=routeMetres(route.points);
    if (!Number.isFinite(route.distanceM)||Math.abs(route.distanceM-distanceM)>1e-6||distanceM>limit) return null;
    let durationMs=0;
    for (let i=1;i<route.points.length;i++) {
      const u=route.points[i-1],v=route.points[i];
      if (ground.clear&&ground.clear(u,v)!==true) return null;
      durationMs+=Math.ceil(routeMetres([u,v])/speed*1000);
    }
    const verified={distanceM,durationMs,points:route.points.map(copy),streets:freeze([...route.streets])};
    cache.set(key,verified);
    return verified;
  };
}

// Search accessible street components through measured underpasses. A
// street cost and a vertical cost both consume the traveller's access
// budget. The controller can only follow the first surface section now.
// Keep incomparable time / distance labels since lifts take real time.
function walkReader(ground,pin,limit,speed,passages=ground.passages){
  const read=surfaceReader(ground,pin,limit,speed);
  if(!passages?.length)return read;
  const tubes=passages.map(compilePassage);
  const bound=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])/metre;
  return (a,b,reserved=0)=>{
    const left=limit-reserved;
    if(bound(a,b)>left+1e-6)return null;
    let best=read(a,b,reserved);
    if(best&&best.distanceM>left)best=null;
    const queue=[{point:a,distanceM:0,durationMs:0,parts:[]}],reached=new Map();
    while(queue.length){
      const q=queue.pop();
      for(const p of tubes)for(const k of [0,1]){
        const entry=p.ends[k],exit=p.ends[1-k];
        const floor=q.distanceM+bound(q.point,entry.point)+p.distanceM+bound(exit.point,b);
        if(floor>left+1e-6||q.durationMs+p.durationMs>=(best?.durationMs??Infinity))continue;
        const first=read(q.point,entry.point);
        if(!first)continue;
        const distanceM=q.distanceM+first.distanceM+p.distanceM;
        const durationMs=q.durationMs+first.durationMs+p.durationMs;
        if(distanceM>left||durationMs>=(best?.durationMs??Infinity))continue;
        const labels=reached.get(exit.id)??[];
        if(labels.some(t=>t.distanceM<=distanceM&&t.durationMs<=durationMs))continue;
        const step={passage:p,entry,exit,points:(k?p.path.toReversed():p.path).map(copy),durationMs:p.durationMs};
        const parts=[...q.parts,first,step],next={distanceM,durationMs,point:exit.point,parts};
        labels.push(next);reached.set(exit.id,labels);
        const last=read(exit.point,b);
        if(last&&distanceM+last.distanceM<=left&&durationMs+last.durationMs<(best?.durationMs??Infinity)){
          best={distanceM:distanceM+last.distanceM,durationMs:durationMs+last.durationMs,parts:[...parts,last]};
        }
        queue.push(next);
      }
    }
    return best;
  };
}

export function planFootway({pin,from,to,ground,walkLimitM=800,walkMps=1.4}){
  requirePin(pin);
  if(ground.pin)expectRevision(ground.pin,pin);
  if(!point(from?.point)||!point(to?.point)||!Number.isFinite(walkMps)||walkMps<=0||
    !Number.isFinite(walkLimitM)||walkLimitM<=0)return null;
  const walk=walkReader(ground,pin,walkLimitM,walkMps)(from.point,to.point);
  if(!walk)return null;
  return result(streetLink({time:0,walkM:0,changes:0,legs:[]},walk),pin,0,from,to);
}

function entranceList(metro,line,station,sign) {
  return [station,...station.exits].map(g=>metro.access(line.id,station.id,g.id,sign)).filter(Boolean);
}

function approach(path,source,arrival,g,walk,limit) {
  if (!arrival) {
    const surface=walk(source,g.point,g.distanceM);
    if (!surface||surface.distanceM+g.distanceM>limit) return null;
    return passage(streetLink(path,surface),g,true);
  }
  const interior=metroConcourse(arrival,g);
  const transfer={from:gateKey(arrival),to:gateKey(g)};
  if (interior) {
    const points=[arrival.platform,...interior.map(s=>s.b)];
    const liftM=interior.reduce((n,s)=>n+Math.abs(s.fromM-s.toM),0);
    if (routeMetres(points)+liftM>limit) return null;
    const action=liftM?{actionId:transferAction(g.lineId,g.stationId),viaM:12}:{};
    return append(path,'transfer',points,sum(interior,'durationMs'),
      {...transfer,...action,segments:interior,depthM:g.depthM,liftM,outdoorM:0});
  }
  const surface=walk(arrival.point,g.point,arrival.distanceM+g.distanceM);
  if (!surface||arrival.distanceM+surface.distanceM+g.distanceM>limit) return null;
  return passage(streetLink(passage(path,arrival,false),surface,transfer),g,true);
}

function result(path,pin,startMs,from,to) {
  if (!path) return null;
  const {legs,walkM,time:arriveMs}=path;
  const first=legs.find(q=>q.kind==='enter');
  const rides=legs.filter(q=>q.kind==='ride');
  return freeze({pin,mode:first?'metro':'walk',from,to,startMs,arriveMs,durationMs:arriveMs-startMs,
    distanceM:sum(legs,'distanceM'),walkM,rideM:sum(rides,'distanceM'),liftM:sum(legs,'liftM'),
    outdoorM:sum(legs,'outdoorM'),transfers:Math.max(0,rides.length-1),
    entry:first?gateKey(first):null,legs:freeze(legs)});
}

// Time-dependent earliest-arrival search. Reaching the same physical
// landing earlier always permits waiting for a later service. Explore
// downstream stops on the same run before considering another line.
export function planItinerary({pin,currentPin=()=>pin,from,to,metro,lines,ground,passages,
  walkLimitM=800,walkMps=1.4,requireMetro=false,lineId=null,entryId=null,exitId=null}) {
  const fixed=freeze({...requirePin(pin)});
  const check=()=>expectRevision(currentPin(),fixed);
  check();
  try {
    if (!(Number.isFinite(walkLimitM)&&walkLimitM>0&&Number.isFinite(walkMps)&&walkMps>0)||
        typeof ground?.walk!=='function'||!metro) return null;
    expectRevision(metro.pin,fixed);
    if (ground.pin) expectRevision(ground.pin,fixed);
    function door(d) {
      if (!point(d?.point)) return null;
      if (d.pin) expectRevision(d.pin,fixed);
      const id=requireId(d.id);
      return freeze({id,district:d.district??null,name:d.name??id,point:copy(d.point)});
    }
    const a=door(from),b=door(to);
    if (!a||!b||a.id===b.id&&!same(a.point,b.point)) return null;
    const time=metro.clock();
    if (!time||time.paused) return null;
    const startMs=time.motionMs,walk=walkReader(ground,fixed,walkLimitM,walkMps,passages);
    const start={time:startMs,changes:0,walkM:0,legs:[]};
    // A traveller explicitly selecting a train can also check that option
    // when a shorter road has reopened. The ordinary fastest route is unchanged.
    const direct=requireMetro||lineId!=null||entryId!=null||exitId!=null?null:walk(a.point,b.point);
    let best=direct?streetLink(start,direct):null;
    const stops=[],seen=new Set();
    for (const source of lines??[]) {
      const id=typeof source==='string'?source:source.id;
      if (lineId!=null&&lineId!==id||seen.has(id)) continue;
      seen.add(id);
      const line=metro.line(id);
      if (!line) continue;
      for (const station of line.stations) for (const sign of [1,-1]) {
        const targets=line.stations.filter(s=>(s.trackIndex-station.trackIndex)*sign>0&&
          (lineId==null||exitId==null||s.id===exitId||s.exits.some(g=>g.id===exitId)));
        if (!targets.length) continue;
        const gates=entranceList(metro,line,station,sign);
        if (gates.length) stops.push({line,station,targets,gates});
      }
    }
    const queue=[start],labels=new Map();
    while (queue.length) {
      queue.sort((p,q)=>q.time-p.time||q.changes-p.changes||q.walkM-p.walkM);
      const current=queue.pop();
      if (best&&current.time>=best.time) break;
      if (current.key&&labels.get(current.key)!==current) continue;
      const arrivals=current.station?entranceList(metro,current.line,current.station,current.sign):[null];
      for (const arrival of arrivals) {
        if (arrival&&(exitId==null||arrival.exitId===exitId)) {
          const last=walk(arrival.point,b.point,arrival.distanceM);
          if (last&&arrival.distanceM+last.distanceM<=walkLimitM) {
            const candidate=streetLink(passage(current,arrival,false),last);
            if (earlier(candidate,best)) best=candidate;
          }
        }
        for (const {line,station,targets,gates} of stops) {
          if (line===current.line) continue;
          for (const gate of gates) {
            if (!arrival&&entryId!=null&&gate.exitId!==entryId) continue;
            const at=approach(current,a.point,arrival,gate,walk,walkLimitM);
            if (!at||best&&at.time>=best.time) continue;
            for (const target of targets) {
              const arrived=trip(at,line,station,target);
              if (!arrived||best&&arrived.time>=best.time) continue;
              const key=JSON.stringify([line.id,target.id,node(target,arrived.sign)]);
              if (!earlier(arrived,labels.get(key))) continue;
              arrived.key=key;
              labels.set(key,arrived);
              queue.push(arrived);
            }
          }
        }
      }
    }
    return result(best,fixed,startMs,a,b);
  } finally { check(); }
}
