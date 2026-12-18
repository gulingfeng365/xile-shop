import {rail,railY,railways,stations} from '../../site/city2d-corridors.js';
import {originY,width} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {tramGroundBody} from '../../site/city2d-vehicles.js';
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';

const line='杏林 T1',from='杏林书院',to='杏林广场',direction=-1;
const finite=Number.isFinite,natural=n=>Number.isSafeInteger(n)&&n>=0;
const pos=p=>[p?.x,p?.y].every(finite);
const same=(a,b)=>pos(a)&&pos(b)&&a.x===b.x&&a.y===b.y;
const no=kind=>Object.freeze({kind});
const sample=(a,b,f)=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,lift:a.lift+(b.lift-a.lift)*f});
function step(a,b,visit){
 const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));
 for(let i=0;i<=n;i++)if(!visit(sample(a,b,i/n)))return false;
 return true;
}
function stationAccess(world,name,branchOf){
 const route=railways.find(l=>l.name===line);
 if(route?.path[0]!==to||route.path[1]!==from)return null;
 const s=stations.find(q=>q.name===name&&q.city===route.railCity);
 if(!s)return null;
 const tile=world.at(s.i*width+420,originY(s.j)+360),branch=branchOf(tile);
 if(!tile?.avenue?.tram||tile.avenue.station?.name!==name||!tile.avenue.bridge||tile.network?.tunnel||
    branch?.key!=='tram-bridge-'+tile.key||!Array.isArray(branch.points)||branch.points.length<4||
    !branch.points.every(p=>pos(p)&&finite(p.lift)&&p.lift>=0))return null;
 const centre={x:tile.x+631,y:tile.y+railY(direction)},hull=tramGroundBody(centre.x,centre.y,direction);
 if(!hull)return null;
 const door={x:centre.x-direction,y:centre.y+hull.halfWidth*direction,lift:0};
 const pad={x:door.x,y:tile.y+rail.mid+rail.platform*direction,lift:0};
 const points=branch.points;
 if(points[0].lift!==0||points.at(-1).lift!==0||!same(points.at(-1),pad)||
    !points.some(p=>p.lift>=32))return null;
 const requiresSurface=p=>p.lift<8;
 const surface=p=>world.at(p.x,p.y)===tile&&!blocker('street',p.x,p.y,world,true);
 const probes=[];
 const add=p=>{probes.push(p);return true};
 for(let i=1;i<points.length;i++)if(!step(points[i-1],points[i],p=>
  (!requiresSurface(p)||surface(p)&&pedestrianRoadPlace(tile,p.x,p.y)!=='road')&&add(p)))return null;
 if(!step(pad,door,p=>surface(p)&&!pedestrianRoadPlace(tile,p.x,p.y)&&add(p)))return null;
 return {branch:branch.key,centre,door,pad,probes};
}
const boxes=(points,r=7)=>({minX:Math.min(...points.map(p=>p.x))-r,minY:Math.min(...points.map(p=>p.y))-r,
 maxX:Math.max(...points.map(p=>p.x))+r,maxY:Math.max(...points.map(p=>p.y))+r});
const covers=(outer,inner)=>outer&&[outer.minX,outer.minY,outer.maxX,outer.maxY].every(finite)&&
 outer.minX<=inner.minX&&outer.minY<=inner.minY&&outer.maxX>=inner.maxX&&outer.maxY>=inner.maxY;

// The authority adapter must provide full, same-frame collision snapshots
// of the surveyed bridge and platform, from server vehicle/pedestrian
// movement, not the viewport or heartbeat positions alone. No adapter and
// no admission is the expected state until that runtime exists.
export function makeXinglinPlatformReview({bridgeFor,readOccupancy}={}){
 if(typeof bridgeFor!=='function'||typeof readOccupancy!=='function')throw Error('Missing platform review dependencies');
 return async function review({world,geometryRevision,run,clock,previous,frame}={}){
  if(typeof world?.at!=='function'||typeof geometryRevision!=='string'||!geometryRevision||
     ![run?.world,run?.runId,run?.vehicleId].every(x=>typeof x==='string'&&x)||
     run.line!==line||run.direction!==direction||run.from!==from||run.to!==to)return no('not-confirmed');
  let time;
  try{time=admittedWorldClock(clock,{dual:true})}catch{return no('not-confirmed')}
  if(time.protocol!==dualPhaseV1||time.paused)return no('not-confirmed');
  const access=Object.fromEntries([from,to].map(stop=>[stop,stationAccess(world,stop,bridgeFor)]));
  if(!access[from]||!access[to])return no('missing-surveyed-access');
  const p=Object.hasOwn(access,frame?.stop)?access[frame.stop]:null;
  const matches=f=>p&&f&&f.world===run.world&&f.runId===run.runId&&f.vehicleId===run.vehicleId&&
   f.stop===frame.stop&&f.line===line&&f.direction===direction&&f.clockRevision===time.revision&&
   f.paused===false&&f.speed===0&&f.doors==='north-open'&&same(f,p.centre)&&natural(f.motionMs)&&natural(f.seq);
  if(!matches(previous)||!matches(frame)||previous.seq+1!==frame.seq||previous.motionMs>=frame.motionMs||
     frame.motionMs-previous.motionMs>250||frame.motionMs>time.motionMs||time.motionMs-frame.motionMs>200)
   return no('not-confirmed');
  const bounds=boxes(p.probes);
  const samples=[];
  for(const f of [previous,frame]){
   let snapshot;
   try{snapshot=await readOccupancy({world:run.world,runId:run.runId,stop:f.stop,frameSeq:f.seq,
    clockRevision:f.clockRevision,motionMs:f.motionMs,geometryRevision,bounds})}catch{return no('missing-occupancy-evidence')}
   if(!snapshot||snapshot.source!=='authoritative-collision-index'||snapshot.complete!==true||
    snapshot.world!==run.world||snapshot.runId!==run.runId||snapshot.stop!==f.stop||snapshot.frameSeq!==f.seq||
    snapshot.clockRevision!==f.clockRevision||snapshot.motionMs!==f.motionMs||snapshot.geometryRevision!==geometryRevision||
    !covers(snapshot.bounds,bounds)||!Array.isArray(snapshot.bodies)||
    snapshot.vehicle?.id!==run.vehicleId||snapshot.vehicle?.runId!==run.runId||
    !same(snapshot.vehicle,f)||snapshot.vehicle.doors!==f.doors||snapshot.vehicle.speed!==0)
     return no('missing-occupancy-evidence');
   const vehicle=tramGroundBody(f.x,f.y,direction);
   let ownSeen=false;
   for(const b of snapshot.bodies){
    if(!b||![b.minX,b.minY,b.maxX,b.maxY].every(finite)||b.minX>b.maxX||b.minY>b.maxY||
       !['surface','bridge'].includes(b.level))return no('missing-occupancy-evidence');
    if(b.entityId===run.vehicleId){
     if(ownSeen||!vehicle||b.level!=='surface'||b.minX!==f.x-vehicle.halfLength||
        b.maxX!==f.x+vehicle.halfLength||b.minY!==f.y-vehicle.halfWidth||b.maxY!==f.y+vehicle.halfWidth)
      return no('missing-occupancy-evidence');
     ownSeen=true;
     // The expected parked target hull touches its own threshold. It may not
     // exempt a different body, an enlarged hull or the walking pad itself.
     continue;
    }
    if(p.probes.some(q=>q.x+7>b.minX&&q.x-7<b.maxX&&q.y+7>b.minY&&q.y-7<b.maxY&&
      (q.lift>=32?b.level==='bridge':q.lift<8?b.level==='surface':true)))return no('occupied-access');
   }
   if(!ownSeen)return no('missing-occupancy-evidence');
   samples.push(f.seq);
  }
  // This is evidence about two observed moments, not a clearance bit,
  // lease, reservation, operational permission or proof of a future frame.
  return Object.freeze({kind:'two-clear-observations',stop:frame.stop,runId:run.runId,
   vehicleId:run.vehicleId,bridge:p.branch,geometryRevision,frameSequences:Object.freeze(samples)});
 };
}
