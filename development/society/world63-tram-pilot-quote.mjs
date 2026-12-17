import {tramBridgeBranch} from '../../site/city2d-corridors.js';
import {tramBridgeRun} from '../../site/city2d-footbridge-nav.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {walkingConnectionDistance} from '../../site/city2d-traffic-clock.js';
import {footGait} from '../../site/city2d-journey-guide.js';
import {readTramPassengerService,tramPassengerHandoff} from './world63-tram-passenger.mjs';

const unavailable=()=>({kind:'unavailable'});
const finite=Number.isFinite;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const localDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const streetPoint=p=>p?.level==='surface'&&p.mode==='street'&&[p.x,p.y].every(finite);
const scoped=(p,a,t)=>streetPoint(p)&&p.world===a.world&&p.cid===a.cid&&p.generation===a.generation&&
 p.clockRevision===t.revision&&natural(p.motionMs)&&p.motionMs<=t.motionMs&&t.motionMs-p.motionMs<=500;

const serving=(availability,run,frame,t)=>availability?.source==='public-passenger-motion'&&availability.world===run.world&&
 availability.runId===run.runId&&availability.vehicleId===run.vehicleId&&availability.from===run.from&&availability.to===run.to&&
 availability.clockRevision===t.revision&&availability.frameSequence===frame.seq&&natural(availability.remainingSeats)&&
 availability.remainingSeats>0&&natural(availability.boardableUntil)&&availability.boardableUntil>t.motionMs&&
 availability.boardableUntil-t.motionMs<=90000;

// Server only: supply is the authoritative passenger service's held real
// door window, not an ETA, client renderer, train-driver shift or calendar.
// This planner does not reserve a seat, move anyone, publish a UI option or
// give permission to board from an approximate starting point.
export function quoteTramPilot({availability,destination,...authority}={}){
 const {world,run,frame,account,presence}=authority;
 const real=readTramPassengerService(authority);
 if(!real||real.platform!==real.geometry.origin||!scoped(presence,account,real.t)||
    !streetPoint(destination)||destination.world!==run.world||typeof destination.id!=='string'||!destination.id)return unavailable();
 const {t,geometry:{origin,destination:terminal}}=real;
 if(!serving(availability,run,frame,t))return unavailable();
 const ground=(x,y)=>!blocker('street',x,y,world,true);
 const walks=(station,dir,point)=>{
  const tile=world.at(station.pad.x,station.pad.y),branch=tramBridgeBranch(tile);
  if(!branch||tile!==world.at(point.x,point.y))return null;
  const pavement=branch.points[0],pad=branch.points.at(-1);
  if(localDistance(pad,station.pad)>.01||point.y>pavement.y+.01||localDistance(pavement,point)>440)return null;
  const safeNorth=(x,y)=>y<=pavement.y+.01&&world.at(x,y)===tile&&ground(x,y)&&pedestrianRoadPlace(tile,x,y)!=='road';
  const [a,b]=dir===1?[point,pavement]:[pavement,point];
  const distanceUnits=walkingConnectionDistance(a,b,{width:world.w,walkable:safeNorth});
  const crossing=tramBridgeRun(tile,dir===1?pavement:pad,dir,ground,()=>false);
  if(!finite(distanceUnits)||!crossing)return null;
  const groundPoint=p=>({x:p.x,y:p.y});
  const street={kind:'walk-north-pavement',from:groundPoint(a),to:groundPoint(b),distanceUnits};
  const bridge={kind:'island-footbridge',id:branch.key,from:groundPoint(dir===1?pavement:pad),
   to:groundPoint(dir===1?pad:pavement),distanceUnits:crossing.span};
  return dir===1?[street,bridge]:[bridge,street];
 };
 const first=walks(origin,1,presence),last=walks(terminal,-1,destination);
 if(!first||!last)return unavailable();
 const pace=footGait({formal:true,outside:true,stride:authority.stride}).pace;
 if(!finite(pace)||pace<=0)return unavailable();
 const walkMs=Math.ceil(first.reduce((n,s)=>n+s.distanceUnits,0)/pace*1000);
 if(t.motionMs+walkMs+1500>availability.boardableUntil)return unavailable();
 return {kind:'available',mode:'有轨电车',line:run.line,runId:run.runId,vehicleId:run.vehicleId,
  world:run.world,cid:account.cid,generation:account.generation,clockRevision:t.revision,
  boardableUntil:availability.boardableUntil,destinationId:destination.id,
  legs:[...first,{kind:'ride',from:run.from,to:run.to,direction:run.direction},...last]};
}

// Later on the island: revalidate the original exact run, actual feet near
// the open door and currently held capacity, independent of the old quote.
export function checkQuotedTramDoor(quote,{availability,...authority}={}){
 const {run,account,frame}=authority;
 const view=readTramPassengerService(authority);
 if(!view||quote?.kind!=='available'||quote.world!==run.world||quote.runId!==run.runId||
    quote.vehicleId!==run.vehicleId||quote.cid!==account.cid||quote.generation!==account.generation||
    quote.clockRevision!==view.t.revision||
    !natural(quote.boardableUntil)||view.t.motionMs>quote.boardableUntil||
    quote.line!==run.line||!serving(availability,run,frame,view.t))return unavailable();
 const door=tramPassengerHandoff(authority);
 return door.kind==='at-open-door'?door:unavailable();
}
