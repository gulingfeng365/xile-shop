// The pavement berth is the original boarding owner's standing point. Do
// not use the stop-sign centre, nominal paint, or the vehicle's centre.
import {silverRightBus,silverRightRunAt,silverRightNextArrival,compilePhysicalBus} from '../../../../site/city2d-physical-bus.js';
import {roadVehicleFootprint,stationaryRoadOverlap,roadVehicleContact,
  streetBusStandingPoint,visibleStreetBusBoarding} from '../../../../site/city2d-traffic.js';
import {streetBusAccess} from '../../../../site/city2d-vehicles.js';
import {blocker} from '../../../../site/city2d-geometry.js';
import {streetRow} from '../../../../site/city2d-grid.js';
import {lane,parkingDepth} from '../../../../site/city2d-rebuild-block.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {crossesWater} from '../../../../site/city2d-rebuild-links.js';
import {isLinkPoint,metresBetween,samePoint} from '../../../../site/city2d-rebuild-link-motion.js';
import {busDwellMs,busPathSample,turnDelta} from '../../../../site/city2d-rebuild-link-bus.js';

const sweptRadius=9;
const check=(ok,msg)=>{if(!ok)throw Error('bus survey '+msg)};
const epsilon=1e-5;
const cache=new WeakMap();

function close(a,b){
  return Math.abs(a[1]-b[1])<epsilon&&Math.abs(a[2]-b[2])<epsilon&&
    Math.abs(turnDelta(a[3],b[3]))<1e-8&&Math.abs(a[4]-b[4])<epsilon;
}
// A sample may be omitted only when the renderer would reproduce it from
// the same linear interpolation. Recheck every source pose after folding.
export function compactBusRows(poses){
  const raw=poses.map(p=>[p.travel,p.x,p.y,p.angle,p.length]);
  const out=[];
  for(const c of raw){
    const a=out.at(-2),b=out.at(-1);
    check(c.every(Number.isFinite)&&(!b||b[0]<c[0]),'invalid pose');
    if(a&&close(busPathSample([a,c],b[0]),b))out.pop();
    out.push(c);
  }
  if(raw.some(q=>!close(busPathSample(out,q[0]),q)))return raw;
  return out;
}

function poseBody([,x,y,angle]){
  return roadVehicleFootprint({bus:true,x,y,angle});
}
function rectangle([x,y,w,h],inset=0){
  return {x:x+w/2,y:y+h/2,c:1,s:0,halfLength:w/2-inset,halfWidth:h/2-inset};
}
// The legacy dispatcher has already swept the original chassis, road and
// shoreline. Check the signed map's added plots, station wells, bridge
// railings and wet crossings too. A bus is never a pedestrian shortcut.
export function busObstruction(rows,grounds){
  const tiles=new Map();
  const obstacles=(i,j)=>{
    const k=i+','+j;
    if(!tiles.has(k)){
      const objects=new Set(),solids=[],inside=[];
      for(const ground of grounds){
        const {blocks,bridgeSolids,tile}=ground.lookup(i,j);
        // Airfield shuttles only occupy a solid shaft on otherwise retained
        // street tiles. Checking the axle alone misses a turning overhang.
        const shaft=tile?.airfieldShaft;
        if(shaft&&!objects.has(shaft)){objects.add(shaft);solids.push(rectangle(shaft.rect))}
        for(const b of blocks){
          // Only perimeter lanes remain after a superblock replaces its
          // internal streets. Even an empty lawn cannot serve as a lane.
          if(!objects.has(b)){
            objects.add(b);
            const [x,y,w,h]=b.envelope;
            inside.push([x+lane,y+lane,w-2*lane,h-2*lane]);
            // A 10 m bus turning at a real junction can overhang the
            // unallocated corner shoulder. Keep the axle on the lane and
            // exclude the entire swept body from sidewalks and all bays.
            solids.push(rectangle(b.envelope,lane+parkingDepth));
            for(const l of b.lots)for(const r of l.bays)solids.push(rectangle(r));
            for(const r of b.aprons??[])solids.push(rectangle(r));
          }
          for(const l of [...b.lots,...b.stations??[]]){
            if(!objects.has(l)){objects.add(l);solids.push(rectangle(l.rect))}
          }
        }
        for(const r of bridgeSolids??[])solids.push(rectangle(r));
      }
      tiles.set(k,{solids,inside});
    }
    return tiles.get(k);
  };
  let a=poseBody(rows[0]);
  const pad=Math.ceil(Math.hypot(a.halfLength,a.halfWidth))+1;
  for(let n=1;n<rows.length;n++){
    const b=poseBody(rows[n]);
    const first=Math.floor((Math.min(a.x,b.x)-pad)/840),last=Math.floor((Math.max(a.x,b.x)+pad)/840);
    const north=streetRow(Math.min(a.y,b.y)-pad),south=streetRow(Math.max(a.y,b.y)+pad);
    for(let i=first;i<=last;i++)for(let j=north;j<=south;j++){
      const {solids,inside}=obstacles(i,j);
      if(inside.some(r=>clip(r,[a.x,a.y],[b.x,b.y],0)))
        return {type:'retired-lane',from:[a.x,a.y],to:[b.x,b.y]};
      if(solids.length){
        const hit=solids.find(q=>stationaryRoadOverlap(a,q))??roadVehicleContact(solids,a,b);
        if(hit)return {type:'new-structure',from:[a.x,a.y],to:[b.x,b.y],obstacle:hit};
      }
    }
    const from=[a.x,a.y],to=[b.x,b.y];
    if(crossesWater(from,to)){
      const i=Math.floor((a.x+b.x)/1680),j=streetRow((a.y+b.y)/2);
      if(!Array.from(grounds).some(g=>{
        const {tile}=g.lookup(i,j);
        return g.bridgeDeck(i,j,from,to)||tile?.avenue?.bridge||tile?.network?.bridge;
      }))return {type:'water',from,to};
    }
    for(const g of grounds)if(!g.clear(from,to,sweptRadius))return {type:'street',from,to};
    a=b;
  }
  return null;
}

function actualStop(original,v){
  const curb=streetBusStandingPoint(v),door=streetBusAccess(v);
  if(!curb||!door||!v.stopped||!v.atStop||v.alightOnly)return null;
  const visible=visibleStreetBusBoarding(v,v,curb.x,curb.y,{
    walkable:(x,y)=>!blocker('street',x,y,original,true),
    bodies:[{...roadVehicleFootprint(v),kind:'bus',route:v.route}]
  });
  if(!visible)return null;
  return {name:v.atStop,street:[curb.x,curb.y],door:[door.thresholdX,door.thresholdY],
    axisPoint:[v.x,v.y],foot:[v.footX,v.footY],anchor:[v.doorX,v.doorY],heading:v.angle};
}

export async function verifyBusStop(original,s,groundAt){
  if(![s?.street,s?.door,s?.axisPoint,s?.foot,s?.anchor].every(isLinkPoint)||
    !Number.isFinite(s.heading)||metresBetween(s.street,s.door)>44/24)return false;
  const v={route:s.siteId,vehicleId:s.siteId,cycle:0,bus:true,stopped:true,atStop:s.name,
    x:s.axisPoint[0],y:s.axisPoint[1],angle:s.heading,doorX:s.anchor[0],doorY:s.anchor[1],
    footX:s.foot[0],footY:s.foot[1]};
  const actual=actualStop(original,v),g=await groundAt(s.street);
  if(!actual||!samePoint(actual.street,s.street)||!samePoint(actual.door,s.door))return false;
  if(!g?.clear(s.street)||!g.clear(s.street,s.door,sweptRadius))return false;
  for(const b of g.lookup(Math.floor(s.street[0]/840),streetRow(s.street[1])).blocks){
    if(b.lots.some(l=>l.bays.some(r=>clip(r,s.street,s.door,8))))return false;
  }
  // The last step enters this vehicle through its certified right-side
  // aperture. Only this step is allowed to end over the painted lane.
  return true;
}

export async function surveyBusGroup({original,groundAt,key,city,routes,at,next,vehicleId,reject=()=>null}){
  const silver=key===silverRightBus.key,stations=[],calls=[],grounds=new Set();
  const revision=original.busGroundRevision?.();
  const add=async s=>{
    const i=stations.findIndex(t=>t.name===s.name);
    if(i>=0){
      const t=stations[i];
      check(['street','axisPoint','door','foot','anchor'].every(k=>samePoint(s[k],t[k]))&&
        Math.abs(turnDelta(s.heading,t.heading))<epsilon,'misaligned interchange');
      return i;
    }
    const siteId=(silver?'silver-right:':'regional:'+key+':')+s.name;
    const stop={...s,siteId};
    if(!await verifyBusStop(original,stop,groundAt))return -1;
    grounds.add(await groundAt(s.street));
    return stations.push(stop)-1;
  };
  for(const r of routes){
    const stops=[];
    for(const p of r.stations){
      const offset=next(0,r.key,p.name),v=at(offset+1,r.key);
      if(!Number.isFinite(offset)||!v||v.vehicleId!==vehicleId||v.route!==r.key||v.atStop!==p.name)return null;
      const s=actualStop(original,v);
      if(!s)return null;
      const id=await add(s);
      if(id<0)return reject('berth',r.key,p.name);
      stops.push({id,offset,v});
    }
    for(const [i,l] of r.legs.entries()){
      const {id,offset,v}=stops[i],to=stops[1-i].id;
      const rows=compactBusRows(l.poses);
      check(stations[to].name===v.nextStop&&Math.abs(v.arrivalPhase-(offset+busDwellMs+l.travel))<epsilon&&
        l.travel===rows.at(-1)[0]&&l.length===rows.at(-1)[4],'unmatched section');
      if(groundAt.districtAt){
        const ds=new Set();
        for(const {x,y} of l.poses){
          const d=groundAt.districtAt(x,y);
          if(!d)return reject('district',r.key,[x,y]);
          if(!ds.has(d)){ds.add(d);grounds.add(await groundAt([x,y]))}
        }
      }
      calls.push({service:r.key,name:r.name,from:id,to,offset,travel:l.travel,length:l.length,rows});
    }
  }
  calls.sort((a,b)=>a.offset-b.offset);
  check(calls[0]?.offset===0&&calls.at(-1).to===calls[0].from,'incomplete loop');
  let period=0;
  for(const [i,c] of calls.entries()){
    check(Math.abs(c.offset-period)<epsilon&&c.to===calls[(i+1)%calls.length].from,'disconnected schedule');
    const a=stations[c.from],b=stations[c.to];
    check(metresBetween(a.axisPoint,c.rows[0].slice(1,3))<epsilon&&
      metresBetween(b.axisPoint,c.rows.at(-1).slice(1,3))<epsilon,'misplaced berth');
    const blocked=busObstruction(c.rows,grounds);
    if(blocked)return reject('clearance',c.service,stations[c.from].name,blocked);
    period=c.offset+busDwellMs+c.travel;
  }
  for(const c of calls){
    const again=next(c.offset+busDwellMs+5,c.service,stations[c.from].name);
    check(Math.abs(again-(c.offset+period))<epsilon,'period');
  }
  if(revision!==original.busGroundRevision?.())return null;
  return {key,city,vehicleId,period,stations,calls};
}

// No processed asset is necessary for the original Silver 1 circuit. A
// projection/revision change invalidates the entire live survey.
export async function silverGroup(original,groundAt){
  const revision=original.busGroundRevision?.(),saved=cache.get(original);
  if(saved&&saved.revision===revision&&saved.pin===groundAt.pin)return saved.value;
  const r=compilePhysicalBus(original,silverRightBus);
  if(!r)return null;
  const value=await surveyBusGroup({original,groundAt,key:r.key,city:0,vehicleId:r.key,routes:[r],
    at:(t,k)=>silverRightRunAt(t,r,k),next:(t,k,name)=>silverRightNextArrival(t,r,name)});
  if(value)cache.set(original,{revision,pin:groundAt.pin,value});
  return value;
}
