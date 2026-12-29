// Bounded optional coast precinct using the existing national XL geometry.
// No new world, player, clock, outline, entitlement or payment.
import {land} from './city2d-nation-data.js';
import {streetPoint} from './city2d-nation.js';
import {coastFerryStops,coastShoreY as shore,coastPortLand as onLand,coastDeck,coastPortDeckRects,coastPortAccess,coastPortApproach} from './city2d-coast-port-access.js';
export {coastFerryStops,coastDeck};
import {blocker} from './city2d-geometry.js';
import {onRoad,pedestrianRoadPlace} from './city2d-streets.js';
import {compileFerryPilot,ferryPilotAt,ferryPilotAccess} from './city2d-ferry-pilot.js';

const id='north-bay-ferry:coast-pilot-v1';
const worldLand=land.map(polygon=>polygon.map(ring=>ring.map(([x,y])=>streetPoint(x,y))));
const west=coastFerryStops[0].x-1150,east=coastFerryStops[1].x+1150;
const north=Math.min(...coastFerryStops.map(s=>s.y))-1150,south=Math.max(...coastFerryStops.map(s=>s.y))+800;
export const nearCoastFerry=(x,y)=>x>west&&x<east&&y>north&&y<south;
export const coastSea=(x,y)=>nearCoastFerry(x,y)&&!onLand(x,y);
export const coastFerryWater=(x,y)=>coastSea(x,y)&&!coastDeck(x,y);
export function createCoastFerry(world){
 if(!world?.at)return null;
 const walkable=(x,y)=>nearCoastFerry(x,y)&&
  (onLand(x,y)?!blocker('street',x,y,world,true):[[0,0],[-8,0],[8,0],[0,-8],[0,8]].every(([u,v])=>coastDeck(x+u,y+v)));
 const portWalkable=(x,y)=>walkable(x,y)&&(!onLand(x,y)||pedestrianRoadPlace(world.at(x,y),x,y)!=='road');
 const stations=new Map(coastFerryStops.map(s=>[s.name,{name:s.name,
  terminal:[s.x,s.landY],access:coastPortAccess(s.name)}]));
 if(coastFerryStops.some(s=>!onRoad(world.at(s.x,s.landY),s.x,s.landY)))return null;
 const course=coastFerryStops.map(s=>[s.x,s.berthY]);
 const result=compileFerryPilot({
  spec:{id,portIds:coastFerryStops.map(s=>s.name),course,hullRadius:90,pace:.288},stations,land:worldLand,
  isLand:onLand,walkable:portWalkable,coversSea:(a,b,r)=>[a,b].every(([x,y])=>x-r>west&&x+r<east&&y-r>north&&y+r<south)
 });
 if(!result.ok)return null;
 return {result,at:t=>ferryPilotAt(t,result),
  canBoard:(voyage,feet,running,fresh)=>ferryPilotAccess({voyage,point:feet,requestedPort:voyage?.atPort,expectedId:id,worldRunning:running,freshFrame:fresh,walkable}),
  walkable,portAccess:coastPortAccess,portApproach:coastPortApproach};
}
export function paintCoastFerry(ctx,cam){
 const l=Math.max(west,cam.left-100),r=Math.min(east,cam.right+100);
 const bottom=Math.min(south,cam.bottom+100);
 if(l>=r||bottom<north||cam.top>south)return;
 ctx.save();ctx.beginPath();
 ctx.moveTo(l,north);ctx.lineTo(r,north);ctx.lineTo(r,shore(r));ctx.lineTo(l,shore(l));ctx.closePath();
 ctx.fillStyle='#599ca2';ctx.fill();ctx.clip();
 ctx.strokeStyle='#a5d2c8';ctx.lineWidth=2;
 for(let y=Math.max(north,Math.floor((cam.top-100)/42)*42);y<=Math.max(shore(l),shore(r));y+=42){
  ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y+18);ctx.stroke()
 }
 ctx.restore();
 ctx.beginPath();ctx.moveTo(l,shore(l));ctx.lineTo(r,shore(r));ctx.lineWidth=7;ctx.strokeStyle='#d7c59b';ctx.stroke();
 for(const s of coastFerryStops)if(s.x>l-50&&s.x<r+50){
  for(const [x,y,w,h] of coastPortDeckRects(s)){
   ctx.fillStyle='#9d663f';ctx.fillRect(x,y,w,h);
   ctx.fillStyle='#e1b983';for(let v=y;v<y+h;v+=10)ctx.fillRect(x+3,v,w-6,Math.min(7,y+h-v));
   ctx.strokeStyle='#eee2b2';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+2,y);ctx.lineTo(x+2,y+h);ctx.moveTo(x+w-2,y);ctx.lineTo(x+w-2,y+h);ctx.stroke();
  }
  ctx.strokeStyle='#f2e6c7';ctx.lineWidth=2;ctx.strokeRect(s.x-13,s.landY-9,26,18);
 }
}

// Only the registered, physically modelled two-port service can be proposed.
// Static walking proof is required at both ends; normal movement still checks
// dynamic collision and can wait or reroute. Scope comes from the authorized
// shared-world snapshot, not the station name or a location supplied by UI.
export function planCoastAutoTrip({service,scope,running,phase,modes,from,to,walk}={}){
 if(!scope||running!==true||!modes?.has('渡轮')||!service?.at(phase)||typeof walk!=='function'||
    ![from?.x,from?.y,to?.x,to?.y].every(Number.isFinite))return null;
 const direct=Math.hypot(from.x-to.x,from.y-to.y),limit=1150;
 const ports=service.result.portData;
 return ports.flatMap((a,i)=>{
  const b=ports[1-i],board={name:a.name,x:a.foot[0],y:a.foot[1]},alight={name:b.name,x:b.foot[0],y:b.foot[1]};
  if(Math.hypot(from.x-board.x,from.y-board.y)>limit||Math.hypot(to.x-alight.x,to.y-alight.y)>limit)return [];
  const access=walk(from,board),egress=walk(alight,to);
  if(![access,egress].every(n=>Number.isFinite(n)&&n>=0&&n<=limit)||access+egress>=direct)return [];
  return [{kind:'coast-ferry',id:service.result.id,from:a.name,to:b.name,board,alight}]
 })[0]??null
}
export function coastBerthVisible(voyage,painted,now){
 return !!(voyage?.atPort&&voyage.id===painted?.id&&voyage.cycle===painted.cycle&&voyage.atPort===painted.atPort&&
  Number.isFinite(now)&&now>=painted.paintedAt&&now-painted.paintedAt<250)
}
export function coastArrival(ride,voyage){
 return !!(ride?.to&&ride.id===voyage?.id&&ride.to===voyage.atPort&&Array.isArray(voyage.pier)&&
  Number.isSafeInteger(voyage.cycle)&&voyage.cycle>=ride.cycle)
}
export function coastAutoBoard({trip,scope,service,voyage,feet,running,painted,now}={}){
 return !!(scope&&trip?.scope===scope&&trip.state==='coast-wait'&&voyage&&voyage.id===trip.plan.id&&
  voyage.atPort===trip.plan.from&&voyage.to===trip.plan.to&&
  service?.canBoard(voyage,feet,running,coastBerthVisible(voyage,painted,now)))
}
