// Only for an already authenticated, already boarded actor. The original
// command owner remains responsible for settlement and its durable receipt.
import {blockKey,placeBlock,streetTop} from '../../../../site/city2d-grid.js';
import {metro2Gate,metro2Stops,installSilverMetro2Entrance} from '../../../../site/city2d-corridors.js';
import {blocker} from '../../../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../../../site/city2d-streets.js';
import {railSites} from '../../../../site/city2d-rebuild-link-rail.js';
import {linkWalk,metresBetween,samePoint,motionTime} from '../../../../site/city2d-rebuild-link-motion.js';
import {priorPose} from '../../../../site/city2d-rebuild-link-legacy.js';
import {legacyLinkPhase} from './legacy.mjs';

async function oldMetroGate(original,groundAt,name){
  const n=metro2Stops.indexOf(name);
  if(n<0)return null;
  const [i,j]=n?placeBlock(0,60,4):placeBlock(0,0,0);
  const tile=original.at(i*840+300,streetTop(j)+200),key=n?blockKey(i,j):0,id='metro-'+key;
  if(!tile||tile.key!==key)return null;
  const walkable=(x,y)=>!blocker('street',x,y,original,true)&&pedestrianRoadPlace(tile,x,y)===null;
  let marker=tile.stops?.[id];
  if(!n&&!marker){
    // Normal play adds the historic Silver Road entrance after expanding
    // the core. Re-run that owner on an isolated descriptor, never a live tile.
    const copy=Object.assign(Object.create(tile),{stops:{...tile.stops}});
    marker=installSilverMetro2Entrance({at:()=>copy},{name,i,j},walkable);
  }else if((tile.subway??tile.avenue?.station)?.name!==name)return null;
  const street=marker?.slice(0,2);
  if(!street||!walkable(...street)||!(await groundAt(street))?.clear(street))return null;
  const room=id+':1';
  for(let y=metro2Gate.y;y<=499;y++)if(blocker(room,metro2Gate.x,y,null,true))return null;
  const access=linkWalk([street,[street[0],street[1]-29],[street[0],street[1]+metro2Gate.y-499]]);
  return {siteId:id,street,platform:access.nodes.at(-1),name,room,access};
}
export async function legacyLeg({original},catalog,prior){
  const {kind,service,from,to}=prior;
  if(kind==='metro'){
    const origin=await oldMetroGate(original,catalog.groundAt,from);
    const destination=await oldMetroGate(original,catalog.groundAt,to);
    if(!origin||!destination)return null;
    return {mode:'metro',label:'地铁',service,from,to,origin,destination,
      km:metresBetween(origin.street,destination.street)/1000};
  }
  const siteId=railSites.find(s=>s.name===from)?.siteId;
  if(!siteId)return null;
  const leg=await catalog.resolve({siteId,service,to});
  if(!leg||leg.from!==from)return null;
  // Even a late confirmation leaves a walk from the actual vehicle side
  // through the destination concourse, not a direct street relocation.
  const end=leg.destination;
  return {...leg,destination:{...end,access:linkWalk([...end.access.nodes,end.door])}};
}

export async function priorStep(options,catalog){
  const {clock,ground,nowMs,body,record}=options;
  let claim=await legacyLinkPhase(options);
  if(!claim)return null;
  const id=body?.id;
  const leg=await legacyLeg(options,catalog,claim.accepted);
  if(!leg)return null;
  let trip=record?.trip?{...record.trip}:null;
  if(id==='resume'){
    if(trip||claim.phase!=='resume')return null;
    trip={legacy:claim.accepted,enteredMs:nowMs,start:[...ground.point],anchorSeq:ground.seq,district:ground.district};
    claim=await legacyLinkPhase({...options,record:{trip}});
    if(!claim)return null;
  }else if(id&&id!=='exit'&&id!=='ack')return null;
  if(trip&&(!motionTime(trip.enteredMs)||trip.enteredMs>nowMs||
    trip.exitMs!=null&&(!motionTime(trip.exitMs)||trip.exitMs<trip.enteredMs||trip.exitMs>nowMs||
      claim.phase!=='arrived')))return null;
  const {phase,accepted:{kind,departMs,arriveMs},legacyCommand}=claim;
  if(id==='exit'){
    if(phase!=='arrived'||trip?.exitMs!=null)return null;
    trip.exitMs=nowMs;
  }
  const visit={legacy:{kind,phase,departMs,arriveMs},exitMs:trip?.exitMs??null};
  const pose=priorPose(leg,visit,nowMs);
  if(!pose)return null;
  if(id==='ack'){
    const end=leg.destination.street;
    if(pose.stage!=='outside'||!samePoint(end,pose.point)||!(await catalog.groundAt(end))?.clear(end))return null;
    return {trip:null,land:[...end],reply:{settled:true}};
  }
  const actions=[];
  const action=(id,label)=>actions.push({id,label,disabled:clock.paused});
  if(phase==='resume')action('resume','恢复原行程');
  else if(legacyCommand)action('settleLegacy','确认原班次到站');
  else if(pose.stage==='platform')action('exit','步行出站');
  else if(pose.stage==='outside')action('ack','返回街面');
  return {trip,reply:{pose,model:{leg,visit},actions,...(legacyCommand?{legacyCommand}:{})}};
}
