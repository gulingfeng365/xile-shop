// A suggestion owns no position. Only measured paths that begin at the
// current feet can be passed to the existing collision-aware walking guide.
// Boarding, changing lines and stepping out always remain explicit actions.
import {linkApproachGround} from './city2d-rebuild-link-ground.js';
import {firstLeg,walkLabel} from './city2d-rebuild-guide.js';
import {planFootway} from './city2d-rebuild-itinerary.js';
import {routeMetres} from './city2d-map-contract.js';
import {createRebuildMetro} from './city2d-rebuild-metro.js';
import {isLinkPoint,samePoint,metresBetween} from './city2d-rebuild-link-motion.js';

const still=(session,p)=>session.scene()==='street'&&!session.locked()&&samePoint(session.street(),p);
// A converted sign retains its original public access. Use both surveyed
// pavement segments, not a diagonal to a door across the parking edge.
function feederApproach(station,start,ground){
  const {anchor,approach,point}=station;
  if(station.source!=='rural'||![anchor,approach,point].every(isLinkPoint)||
    !(samePoint(start,anchor)||samePoint(start,approach)))return ground;
  const points=[start,approach,point].filter((p,i,a)=>!i||!samePoint(a[i-1],p));
  const route={points,distanceM:routeMetres(points),streets:[]};
  return {...ground,walk:(a,b,options)=>{
    if(samePoint(a,start)&&samePoint(b,point))return route;
    return ground.walk(a,b,options);
  }};
}
export async function stopApproach(session,station,insideM=0,{walkOnly=false}={}){
  if(!isLinkPoint(station?.point)||!Number.isFinite(insideM)||insideM<0)return null;
  const start=session.street(),limit=800-insideM;
  if(!still(session,start)||limit<=0)return null;
  const {world,pin}=session;
  const target={id:station.siteId,name:station.name,point:station.point};
  const original=world.ground();
  const ground=feederApproach(station,start,linkApproachGround(original,[start,target.point]));
  const from={id:'pedestrian',point:start,name:'当前位置'};
  const query={pin,from,to:target,ground,walkLimitM:limit};
  if(station.canStart&&metresBetween(start,target.point)<=1.5&&ground.clear(start,target.point))
    return {mode:'here',start,walkM:0,durationMs:0};
  const outside=metresBetween(start,target.point);
  const surface=outside<=limit?planFootway(query):null;
  let route=surface;
  const metro=walkOnly?null:session.metro();
  if(metro&&(!surface||surface.distanceM>160)&&world.area().metro.lines.length&&await metro.sync()){
    if(!still(session,start)||metro!==session.metro()||original!==world.ground())return null;
    const rail=metro.plan({...query,requireMetro:true});
    if(rail&&(!route||rail.durationMs<route.durationMs))route=rail;
  }
  if(!route||!still(session,start))return null;
  const leg=firstLeg({start,to:target,route});
  if(!leg||!samePoint(leg.points[0],start))return null;
  if(leg.transfer){
    const entry=world.gate(leg.id);
    if(!entry||!samePoint(entry.entry.point,leg.points.at(-1)))return null;
  }else if(!samePoint(leg.points.at(-1),target.point))return null;
  return {mode:route.mode,start,walkM:route.walkM,durationMs:route.durationMs,route,leg};
}

// Several lines may share a physical entrance. Sweep its pavement once,
// but measure each lift and paid platform separately. A nearby sign alone
// is insufficient: the entire approach, including the lift, must fit.
function* measureInterchanges(session,point,firstOnly){
  if(!still(session,point))return [];
  const {world,pin}=session;
  const current=world.ground(),ground=linkApproachGround(current,[point]);
  const stationIndex=world.area().metro.gates;
  const gates=Array.from(stationIndex.values()).filter(g=>!g.passage)
    .map(gate=>({gate,lowerM:metresBetween(point,gate.entry.point)}))
    .filter(x=>x.lowerM<=800).sort((a,b)=>a.lowerM-b.lowerM||a.gate.exitId.localeCompare(b.gate.exitId));
  const choices=new Map(),paths=new Map(),lines=new Map();
  let best=Infinity;
  for(const {gate,lowerM} of gates){
    if(firstOnly&&lowerM>=best)break;
    yield;
    if(!still(session,point)||world.ground()!==current||world.area().metro.gates!==stationIndex)return [];
    const {line,station,entry,exitId}=gate,prior=choices.get(line.id);
    if(prior&&lowerM>=prior.distanceM)continue;
    if(!lines.has(line.id))lines.set(line.id,createRebuildMetro({pin,lines:[line],clock:()=>null}));
    const access=lines.get(line.id).access(line.id,station.id,exitId);
    if(!access||lowerM+access.distanceM>800||prior&&lowerM+access.distanceM>=prior.distanceM)continue;
    const arrived=lowerM*24<=16&&current.clear(point,entry.point);
    const key=entry.point.join(',');
    if(!paths.has(key))paths.set(key,arrived?{distanceM:lowerM,points:[point,entry.point]}:
      ground.walk(point,entry.point,{limit:6000}));
    const path=paths.get(key);
    if(!path||!samePoint(path.points[0],point)||!samePoint(path.points.at(-1),entry.point))continue;
    const distanceM=path.distanceM+access.distanceM;
    if(distanceM>800||prior&&distanceM>=prior.distanceM)continue;
    const message='步行到'+entry.name+' · '+walkLabel(path.distanceM)+'，进站换乘'+line.name;
    choices.set(line.id,{start:point,arrived,station:station.name,line:line.name,mode:'interchange',
      stationId:station.id,lineId:line.id,entry:entry.name,accessM:access.distanceM,
      distanceM,walkM:path.distanceM,durationMs:Math.ceil(path.distanceM*1000/1.4)+access.durationMs,
      leg:{id:exitId,points:path.points,message}});
    best=Math.min(distanceM,best);
  }
  return [...choices.values()].sort((a,b)=>a.distanceM-b.distanceM||a.leg.id.localeCompare(b.leg.id));
}

export function nearbyInterchange(session,point){
  const scan=measureInterchanges(session,point,true);
  for(let q=scan.next();;q=scan.next())if(q.done)return q.value[0]??null;
}

// Let the client cancel a long scan, including a tab switch or a transfer
// claimed by another window. Never display paths from a former ground.
export async function nearbyInterchanges(session,point,{cancelled=()=>false}={}){
  const scan=measureInterchanges(session,point,false);
  let start=performance.now();
  while(!cancelled()){
    const q=scan.next();
    if(q.done)return q.value;
    if(performance.now()-start>12&&typeof requestAnimationFrame==='function'){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      start=performance.now();
    }
  }
  return [];
}

export async function followApproach({session,context,cancelGuide},path,tracked){
  const {leg,start}=path??{};
  const ready=()=>leg&&still(session,start)&&samePoint(context.point(),start)&&
    samePoint(leg.points[0],start)&&!context.walking()&&!globalThis.document?.hidden;
  if(!ready())return false;
  if(session.guide()){
    if(!cancelGuide)return false;
    await cancelGuide();
    if(!ready()||session.guide())return false;
  }
  if(path.arrived){
    context.tell('已到达'+path.station+'，请选择'+path.line+'进站。');
    return true;
  }
  if(leg.points.length<2){
    if(!leg.transfer)return false;
    context.tell(leg.message+'。请在口前选择进站。');
    return true;
  }
  session.world.at(...leg.points.at(-1));
  const owns=context.follow({id:leg.id,points:leg.points,message:leg.message});
  if(typeof tracked==='function')tracked(owns);
  return true;
}
