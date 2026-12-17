// Bounded optional coast precinct using the existing national XL geometry.
// No new world, player, clock, outline, entitlement or payment.
import {land} from './city2d-nation-data.js';
import {inland,project,streetPoint} from './city2d-nation.js';
import {blocker} from './city2d-geometry.js';
import {onRoad} from './city2d-streets.js';
import {compileFerryPilot,ferryPilotAt,ferryPilotAccess} from './city2d-ferry-pilot.js';

const [northEast,northWest]=land[2][0];
const coastKm=lon=>northWest[1]+(lon-northWest[0])*(northEast[1]-northWest[1])/(northEast[0]-northWest[0]);
const anchors=[['晓港北湾海港码头',556.94],['晓港东湾海港码头',557.0968]];
const id='north-bay-ferry:coast-pilot-v1';
const worldLand=land.map(polygon=>polygon.map(ring=>ring.map(([x,y])=>streetPoint(x,y))));
export const coastFerryStops=Object.freeze(anchors.map(([name,lon])=>{
 const [x,y]=streetPoint(lon,coastKm(lon)).map(Math.round);
 return Object.freeze({name,x,y,landY:y+130,endY:y-115,berthY:y-145})
}));
const west=coastFerryStops[0].x-1150,east=coastFerryStops[1].x+1150;
const north=Math.min(...coastFerryStops.map(s=>s.y))-1150,south=Math.max(...coastFerryStops.map(s=>s.y))+800;
const shore=x=>streetPoint(x/24000,coastKm(x/24000))[1];
const onLand=(x,y)=>inland(...project(x,y));
export const nearCoastFerry=(x,y)=>x>west&&x<east&&y>north&&y<south;
export const coastSea=(x,y)=>nearCoastFerry(x,y)&&!onLand(x,y);
export const coastDeck=(x,y)=>coastFerryStops.some(s=>Math.abs(x-s.x)<=16&&y>=s.endY&&y<=s.y+16);
export const coastFerryWater=(x,y)=>coastSea(x,y)&&!coastDeck(x,y);
export function createCoastFerry(world){
 if(!world?.at)return null;
 const walkable=(x,y)=>nearCoastFerry(x,y)&&
  (onLand(x,y)?!blocker('street',x,y,world,true):coastDeck(x,y));
 const stations=new Map(coastFerryStops.map(s=>[s.name,{name:s.name,
  terminal:[s.x,s.landY],access:[[s.x,s.landY],[s.x,s.y+12],[s.x,s.endY]]}]));
 if(coastFerryStops.some(s=>!onRoad(world.at(s.x,s.landY),s.x,s.landY)))return null;
 const course=coastFerryStops.map(s=>[s.x,s.berthY]);
 const result=compileFerryPilot({
  spec:{id,portIds:coastFerryStops.map(s=>s.name),course,hullRadius:90,pace:.288},stations,land:worldLand,
  isLand:onLand,walkable,coversSea:(a,b,r)=>[a,b].every(([x,y])=>x-r>west&&x+r<east&&y-r>north&&y+r<south)
 });
 if(!result.ok)return null;
 return {result,at:t=>ferryPilotAt(t,result),
  canBoard:(voyage,feet,running,fresh)=>ferryPilotAccess({voyage,point:feet,requestedPort:voyage?.atPort,expectedId:id,worldRunning:running,freshFrame:fresh,walkable}),
  walkable};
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
  ctx.fillStyle='#9d663f';ctx.fillRect(s.x-16,s.endY,32,s.y+16-s.endY);
  ctx.fillStyle='#e1b983';for(let y=s.endY;y<=s.y+11;y+=10)ctx.fillRect(s.x-13,y,26,7);
  ctx.strokeStyle='#eee2b2';ctx.lineWidth=3;ctx.strokeRect(s.x-13,s.endY+3,26,115);
  ctx.fillStyle='#f2e6c7';ctx.fillRect(s.x-13,s.landY-9,26,18);
 }
}
