import {address,towns} from './city2d-jobs.js';
import {fleet} from './city2d-fleet.js';
import {models} from './city2d-vehicles.js';
import {originY,width} from './city2d-region.js';
import {parkingBays} from './city2d-streets.js';
import {clearDriveHull} from './city2d-drive-ground.js';
import {blocker} from './city2d-geometry.js';

const surroundings=[[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
const margin=8,doorPadding=15;
// A marked street parking area admits centers within ±22 in onRoad().
const streetBayWidth=44;
const positive=n=>Number.isFinite(n)&&n>0;
const pose=p=>p&&[p.x,p.y,p.heading].every(Number.isFinite);

function validCity(city){return Number.isSafeInteger(city)&&city>=0&&city<towns.length}
function physicalDoor(world,bay,model){
 const offset=Math.max(35,model[1]+doorPadding);
 const sin=Math.sin(bay.heading),cos=Math.cos(bay.heading);
 return [-1,1].map(sign=>({x:bay.x-sign*offset*sin,y:bay.y+sign*offset*cos}))
  .find(({x,y})=>!blocker('street',x,y,world,true))??null
}
function boxOverlaps(a,b){
 const u=Math.cos(a.heading),v=Math.sin(a.heading),r=Math.cos(b.heading),s=Math.sin(b.heading);
 const radius=(q,x,y)=>q.halfLength*Math.abs(x*Math.cos(q.heading)+y*Math.sin(q.heading))+
  q.halfWidth*Math.abs(y*Math.cos(q.heading)-x*Math.sin(q.heading));
 for(const [x,y] of [[u,v],[-v,u],[r,s],[-s,r]]){
  if(Math.abs((a.x-b.x)*x+(a.y-b.y)*y)>radius(a,x,y)+radius(b,x,y)+2)return false
 }
 return true
}
function occupied(bay,body,reserved){
 return reserved.some(p=>p.key===bay.key||boxOverlaps(body,p))
}

/**
 * Pure advisory selection only. The caller must have already resolved the
 * registered vehicle from the authenticated owner view and supplied a trusted
 * authored-bay catalogue and existing canonical reservations. This never
 * grants an actor a title, takes a fee, stores a position, or boards the car.
 */
export function chooseRegisteredDepotBay(world,vehicle,{authored=[],reserved=[]}={}){
 const {city,model:index}=vehicle??{};
 const model=Number.isSafeInteger(index)&&models[fleet[index]?.[4]];
 if(!world?.at||!validCity(city)||!model||!Array.isArray(authored)||!Array.isArray(reserved))
  return {ok:false,reason:'invalid-input'};
 // Do not accidentally allocate through an unknown/incomplete registry row.
 if(reserved.some(p=>!pose(p)||typeof p.key!=='string'||!positive(p.halfLength)||!positive(p.halfWidth)))
  return {ok:false,reason:'invalid-reservations'};
 const anchor=address(city,8),depot=world.at(anchor.i*width,originY(anchor.j));
 if(!depot?.stops?.[anchor.id])return {ok:false,reason:'depot-unavailable'};
 const [doorX,doorY]=depot.stops[anchor.id];
 const candidates=[];
 for(const [di,dj] of surroundings){
  const tile=world.at((anchor.i+di)*width,originY(anchor.j+dj));
  if(!tile)continue;
  for(const p of parkingBays(tile)){
   candidates.push({key:'street:'+tile.x+':'+tile.y+':'+p.x+':'+p.y,
    x:tile.x+p.x,y:tile.y+p.y,heading:p.dir===1?0:Math.PI,
    length:p.length,width:streetBayWidth,source:'marked-street',step:Math.abs(di)+Math.abs(dj)})
  }
 }
 for(const p of authored){
  if(p?.city!==city||typeof p.id!=='string'||!(/^[a-z0-9_-]{1,64}$/.test(p.id))||!pose(p)||
     !positive(p.length)||!positive(p.width)||
     Math.abs(p.x-depot.x)>2*width||Math.abs(p.y-depot.y)>2*720)continue;
  candidates.push({key:'depot:'+city+':'+p.id,x:p.x,y:p.y,heading:p.heading,
   length:p.length,width:p.width,source:'authored-depot',step:0})
 }
 candidates.sort((a,b)=>a.step-b.step||Math.hypot(a.x-doorX,a.y-doorY)-Math.hypot(b.x-doorX,b.y-doorY)||
  (a.key<b.key?-1:a.key>b.key?1:0));
 const keys=new Set();
 for(const p of candidates){
  if(keys.has(p.key))continue;
  keys.add(p.key);
  if(p.length<2*model[0]+margin||p.width<2*model[1]||
     !clearDriveHull(world,model,p.x,p.y,p.heading))continue;
  const door=physicalDoor(world,p,model);
  if(!door)continue;
  const reservedFootprint={key:p.key,x:p.x,y:p.y,heading:p.heading,halfLength:model[0],halfWidth:model[1]};
  if(occupied(p,reservedFootprint,reserved))continue;
  return {ok:true,pickup:{...p,city,model:index,door},reservedFootprint}
 }
 return {ok:false,reason:'no-verified-bay'}
}
