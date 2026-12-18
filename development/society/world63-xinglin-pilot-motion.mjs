import {corridor,railways,stations,railY} from '../../site/city2d-corridors.js';
import {originY,width} from '../../site/city2d-region.js';
import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';

// Simulation candidate only: no Worker route, registration write, seat,
// fare, or player control. The trusted server supplies the world UID,
// selected vehicle ID, and starting motion time. None is a request input.
const line='杏林 T1',from='杏林书院',to='杏林广场',direction=-1;
const key=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v);
const tick=100,approach=2500,dwell=4500,trip=14000,clear=2500;
const departure=approach+dwell,destination=departure+trip,release=destination+dwell,end=release+clear;
const natural=v=>Number.isSafeInteger(v)&&v>=0;
function pos(t,begin,finish,x,u){
 const n=Math.max(0,Math.min(1,(t-begin)/(finish-begin)));
 return [x+(u-x)*n*n*(3-2*n),Math.abs(u-x)*6*n*(1-n)/(finish-begin)]
}
export function createXinglinPilotRun({world,worldId,vehicleId,startMotionMs}={}){
 if(!key(worldId)||!key(vehicleId)||!natural(startMotionMs)||startMotionMs%tick||
    !natural(startMotionMs+end)||typeof world?.at!=='function')return null;
 const route=railways.find(r=>r.name===line&&r.mode==='有轨电车');
 if(!route||route.path[0]!==to||route.path[1]!==from)return null;
 const [east,west]=[from,to].map(name=>stations.find(s=>s.name===name&&s.city===route.railCity));
 if(!east||!west||east.j!==west.j||east.i<=west.i)return null;
 for(let i=west.i;i<=east.i;i++){
  const tile=world.at(i*width+420,originY(east.j)+360),part=corridor(i,east.j);
  if(!tile?.avenue?.tram||tile.avenue.city!==route.railCity||!part?.tram||tile.network?.tunnel)return null;
  if((i===east.i||i===west.i)&&tile.avenue.station?.name!==(i===east.i?from:to))return null;
 }
 const a=east.i*width+631,b=west.i*width+631,y=originY(east.j)+railY(direction);
 if((a-b)*1.5/trip>.48)return null;
 const runId=worldId+':xinglin-t1-west:'+vehicleId+':'+startMotionMs;
 if(runId.length>120)return null;
 const run=Object.freeze({world:worldId,runId,
  vehicleId,line,from,to,direction,startMotionMs,departMotion:startMotionMs+departure,
  arriveMotion:startMotionMs+destination,endMotion:startMotionMs+end});
 const sample=packet=>{
  let clock;
  try{clock=admittedWorldClock(packet,{dual:true})}catch{return null}
  if(clock.protocol!==dualPhaseV1)return null;
  const motionMs=Math.floor(clock.motionMs/tick)*tick,t=motionMs-startMotionMs;
  if(t<0||t>=end)return null;
  let stop=null,doors='closed',state,x,speed;
  if(t<approach){state='approaching';[x,speed]=pos(t,0,approach,a+96,a)}
  else if(t<departure){state='at-origin';stop=from;doors='north-open';x=a;speed=0}
  else if(t<destination){state='in-transit';[x,speed]=pos(t,departure,destination,a,b)}
  else if(t<release){state='at-destination';stop=to;doors='north-open';x=b;speed=0}
  else{state='leaving';[x,speed]=pos(t,release,end,b,b-96)}
  // Geometry is surveyed independently; this sampler does not certify
  // platform occupancy/clearance or authorize boarding while paused.
  return Object.freeze({world:run.world,runId:run.runId,vehicleId,line,direction,
   clockRevision:clock.revision,motionMs,seq:t/tick,x,y,speed:clock.paused?0:speed,
   paused:clock.paused,state,stop,doors});
 };
 return Object.freeze({run,sample});
}
