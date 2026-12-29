// One street clock and one physical fleet. The catalogue supplies names,
// never a vehicle or an arrival time. Each stop is two 1260-unit runs away.
import {blockKey,metre,pixelsPerKm,streetTrafficPace} from './city2d-grid.js';
import {width,originY} from './city2d-region.js';
import {rail,railY,railClock,railways,stations,corridor} from './city2d-corridors.js';
import {tramPose} from './city2d-npc-street-mobility.js';
import {boulevardZebraOffset} from './city2d-streets.js';
import {nearestTransitDoorSlot,transitDoorAccess} from './city2d-vehicles.js';
import {linkWalk,clamp01,samePoint,metresBetween,motionTime} from './city2d-rebuild-link-motion.js';

const label='有轨电车';
const lines=new Map(railways.filter(l=>l.mode===label).map(l=>[l.railCity,l]));
const key=s=>'tram-'+blockKey(s.i,s.j);
const bySite=new Map(stations.map(s=>[key(s),s]));
const byDestination=new Map(stations.map(s=>[s.city+'/'+s.name,s]));
const directionAngle=d=>d<0?Math.PI:0;
const doorU=nearestTransitDoorSlot(label,0)?.u;
const period=16_000/streetTrafficPace,dwell=4_000/streetTrafficPace;
// Keep a complete threshold crossing before the first closing animation.
const opening=Math.ceil(500/streetTrafficPace)+10;
const stepMs=Math.ceil(Math.hypot(rail.platform-rail.offset-23,doorU)/metre/1.4*1000);
const latest=dwell-opening-stepMs-10;

export const tramSites=Object.freeze(stations.map(s=>Object.freeze({
  siteId:key(s),name:s.name,city:s.city,service:lines.get(s.city).name,
  i:s.i,j:s.j,index:s.index
})));

function stationTile(original,s){
  const x=s.i*width,y=originY(s.j);
  const tile=original?.at?.(x+420,y+rail.mid),road=tile?.avenue;
  if(tile?.x!==x||tile?.y!==y||tile.key!==blockKey(s.i,s.j)||!road?.tram||
    road.city!==s.city||road.station?.name!==s.name||road.station.index!==s.index||
    road.stops[s.index]?.name!==s.name||road.n!==4+3*s.index)return null;
  return tile;
}
export function tramSite(original,siteId){
  const s=bySite.get(siteId);
  if(!s)return null;
  const tile=stationTile(original,s);
  const marker=tile?.stops?.[siteId];
  if(!marker||marker[2]!==label||marker[1]!==tile.y+rail.mid-rail.half-19||
     ![562,604].includes(marker[0]-tile.x))return null;
  return {siteId,point:marker.slice(0,2),name:s.name,city:s.city,
    service:lines.get(s.city).name,index:s.index,i:s.i,j:s.j};
}

export function tramOptions(siteId){
  const s=bySite.get(siteId),l=lines.get(s?.city);
  if(!l)return [];
  return l.path.flatMap((to,i)=>i===s.index?[]:[{
    siteId,from:s.name,to,mode:'tram',service:l.name,direction:Math.sign(i-s.index),
    stops:Math.abs(i-s.index),km:3*width*Math.abs(i-s.index)/pixelsPerKm,
    travelMs:2*period*Math.abs(i-s.index)-dwell
  }]);
}

function tramDoor(point,dir){
  const v={x:point[0],y:point[1],angle:directionAngle(dir),doorU};
  const frame=transitDoorAccess(v,label,1);
  return frame?[frame.thresholdX,frame.thresholdY]:null;
}

// The northern sign is beside the footbridge, not on the platform. Use the
// existing bridge to cross the two tram tracks and a painted side crossing
// to reach the median. A widened spine can isolate a staircase. In that
// case take the next real bridge east, checking every pavement segment.
function toPlatform(original,site,dir,ground){
  const tile=stationTile(original,site);
  if(!tile||!ground?.clear||!ground.clear(site.point))return null;
  const {x,y}=tile;
  const adjacent=original.at(x+width+420,y+rail.mid);
  if(adjacent?.avenue?.city!==site.city||!adjacent.avenue.tram||adjacent.avenue.bridge)return null;
  const q=adjacent.x+420-boulevardZebraOffset(adjacent);
  const platform=[x+631,y+rail.mid+dir*rail.platform];
  const axisPoint=[x+631,y+railY(dir)];
  const door=tramDoor(axisPoint,dir);
  if(!door||metresBetween(door,platform)>.55)return null;
  const tail=[[q,y+rail.mid+dir*(rail.half+19)],[q,platform[1]],platform];
  const clear=points=>points.every((p,i)=>i===0||ground.clear(points[i-1],p));
  if(!clear(tail))return null;
  let access,bridge=null;
  if(dir<0){
    if(!ground.clear(site.point,tail[0]))return null;
    access=linkWalk([site.point,...tail]);
  }else{
    for(const delta of [0,3]){
      const b=delta===0?tile:original.at(x+width*delta+420,y+rail.mid);
      if(b?.avenue?.city!==site.city||!b.avenue.tram||!b.avenue.bridge)continue;
      const a=b.stops['skyN-'+b.key]?.slice(0,2),z=b.stops['skyS-'+b.key]?.slice(0,2);
      if(!samePoint(a,[b.x+82,site.point[1]])||!samePoint(z,[b.x+82,tail[0][1]])||
         !ground.clear(site.point,a)||!ground.clear(z,tail[0]))continue;
      // Exact ramp ends of boulevard.bridgePoint, using metres for lift.
      bridge=b.key;
      access=linkWalk([site.point,a,[a[0]+160,a[1],64/metre],
        [z[0]+160,z[1],64/metre],z,...tail]);
      break;
    }
  }
  if(!access)return null;
  return {name:site.name,siteId:site.siteId,index:site.index,street:site.point,
    platform,axisPoint,door,direction:dir,bridge,access};
}

export async function tramLeg(original,{siteId,service,to}={},groundAt){
  const a=tramSite(original,siteId);
  if(!a||a.service!==service||a.name===to||typeof groundAt!=='function')return null;
  const target=byDestination.get(a.city+'/'+to),b=target&&tramSite(original,key(target));
  if(!b||b.j!==a.j||b.i-a.i!==3*(b.index-a.index))return null;
  const dir=Math.sign(b.i-a.i);
  const servicePlan=tramOptions(siteId).find(r=>r.to===to);
  if(!servicePlan||servicePlan.direction!==dir)return null;
  for(let i=a.i;i!==b.i;i+=dir){
    const t=original.at(i*width+420,originY(a.j)+rail.mid);
    if(t?.x!==i*width||t?.y!==originY(a.j)||!t?.avenue?.tram||t.avenue.city!==a.city||
       t.avenue.n!==4+3*a.index+i-a.i)return null;
    if((i-a.i)%3===0){
      const s=t.avenue.station;
      if(!s||s.index!==a.index+(i-a.i)/3||lines.get(a.city).path[s.index]!==s.name)return null;
    }
  }
  const origin=toPlatform(original,a,dir,await groundAt(a.point));
  const destination=toPlatform(original,b,dir,await groundAt(b.point));
  return origin&&destination?{...servicePlan,label,origin,destination,city:a.city,j:a.j}:null;
}

export function tramCall(leg,nowMs){
  if(!motionTime(nowMs)||leg?.mode!=='tram'||![-1,1].includes(leg.direction))return null;
  const offset=leg.direction<0?7000/streetTrafficPace:0;
  const cycle=Math.ceil((nowMs+offset-latest)/period);
  const dockMs=cycle*period-offset,departMs=dockMs+dwell,arriveMs=departMs+leg.travelMs;
  if(!motionTime(dockMs)||!motionTime(arriveMs+dwell))return null;
  const chain=cycle-2*leg.direction*leg.origin.index;
  const slot=(leg.direction>0?'A':'B')+'/'+chain;
  const vehicleId=leg.service+'/'+slot;
  return {vehicleId,runId:'tram-'+leg.city+'/'+slot+'/'+leg.origin.index,
    dockMs,openMs:dockMs+opening,boardUntilMs:dockMs+latest,departMs,arriveMs,
    alightMs:arriveMs+opening,alightUntilMs:arriveMs+latest,clearMs:arriveMs+dwell};
}

function vehicleAt(leg,run,nowMs,at){
  if(!run||!motionTime(nowMs)||nowMs<run.dockMs||nowMs>=run.clearMs)return null;
  const d=leg.direction,clock=railClock(nowMs,d),first=railClock(run.dockMs,d);
  const f=clamp01((clock.phase-4)/12);
  const travelled=clock.cycle-first.cycle+f*f*(3-2*f);
  const x=leg.origin.axisPoint[0]+d*1260*travelled,y=leg.origin.axisPoint[1];
  const tile=at(x,y),tram=tramPose(tile,nowMs,d);
  if(!tram||tile.avenue.city!==leg.city||tram.y!==y||Math.abs(tram.x-x)>.001)return null;
  const point=[tram.x,tram.y],door=tramDoor(point,d);
  const parked=tram.waiting&&!!tile.avenue.station;
  const atStop=parked?tile.avenue.station.name:null;
  const dock=atStop===leg.from?leg.origin:atStop===leg.to?leg.destination:null;
  const check=dock&&tram.doors===1&&door&&metresBetween(dock.door,door)<1e-6;
  return {runId:run.runId,vehicleId:run.vehicleId,point,door,heading:directionAngle(d),
    grade:'surface',progress:clamp01(travelled/(2*leg.stops)),doors:tram.doors,
    stopped:tram.waiting,atStop,canBoard:!!(check&&dock===leg.origin&&nowMs>=run.openMs&&nowMs<=run.boardUntilMs),
    canAlight:!!(check&&dock===leg.destination&&nowMs>=run.alightMs&&nowMs<=run.alightUntilMs)};
}

// The host uses the actual projection. Rendering can reconstruct intermediate
// tiles from the same immutable corridor descriptor, never to board a rider.
export function tramVehicle(original,leg,run,nowMs){
  if(typeof original?.at!=='function')return null;
  return vehicleAt(leg,run,nowMs,(x,y)=>original.at(x,y));
}
export function renderTramVehicle(leg,run,nowMs){
  return vehicleAt(leg,run,nowMs,x=>{
    const i=Math.floor(x/width);
    return {x:i*width,y:originY(leg.j),avenue:corridor(i,leg.j)};
  });
}
