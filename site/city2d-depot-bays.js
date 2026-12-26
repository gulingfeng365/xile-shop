import {depotAprons,heavyDepotAprons} from './city2d-depot-aprons.js';
import {address,towns} from './city2d-jobs.js';
import {fleet} from './city2d-fleet.js';
import {models} from './city2d-vehicles.js';
import {originY,width} from './city2d-region.js';
import {layout,localFootwaySpan,parkingBays} from './city2d-streets.js';
import {clearDriveHull,driveSurface,pickupDoorPoint,streetDriveBoxes} from './city2d-drive-ground.js';
import {blocker} from './city2d-geometry.js';

const surroundings=[[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
const margin=8;
// A marked street parking area admits centers within ±22 in onRoad().
const streetBayWidth=44;
const positive=n=>Number.isFinite(n)&&n>0;
const pose=p=>p&&[p.x,p.y,p.heading].every(Number.isFinite);

function validCity(city){return Number.isSafeInteger(city)&&city>=0&&city<towns.length}
function physicalDoor(world,bay,model,originX,originY){
 return pickupDoorPoint(bay,originX,originY,{halfWidth:model[1],
  walkable:(x,y)=>!blocker('street',x,y,world,true),
  clear:(x,y,angle)=>clearDriveHull(world,model,x,y,angle)});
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

// Off-road marked freight apron. This uses the existing empty sector-8 lot,
// not a pose in a traffic lane or over the public footpath. Its one straight
// driveway may cross the sidewalk; the painted parking rectangle may not.
const freightApronCache=new WeakMap();
const standardApron=[43,18]; // test full design envelope, not just compact shell
export function freightApron(world,city){
 if(!validCity(city))return null;
 const a=address(city,8),tile=world.at(a.i*width,originY(a.j));
 if(!tile?.stops?.[a.id]||tile.network?.tunnel||tile.avenue||tile.water||tile.lake)return null;
 const boxes=tile.boxes;
 const cached=freightApronCache.get(tile);
 if(cached?.boxes===boxes&&cached?.lightCount===tile.streetLights?.length)return cached.value;
 const value=verifyAuthoredApron(world,tile,a.id,depotAprons[city]);
 freightApronCache.set(tile,{boxes,lightCount:tile.streetLights?.length,value});
 return value;
}
// Offline diagnostic for resurvey after a planned map geometry change.
export function surveyFreightApron(world,city){
 if(!validCity(city))return null;
 const a=address(city,8),tile=world.at(a.i*width,originY(a.j));
 if(!tile?.stops?.[a.id]||tile.network?.tunnel||tile.avenue||tile.water||tile.lake)return null;
 return chooseApron(world,tile,a.id)
}
function verifyAuthoredApron(world,tile,id,row,envelope=standardApron,door=tile.stops[id]){
 if(!Array.isArray(row)||row.length!==5||!row.every(Number.isSafeInteger))return null;
 const [u,v,d,au,av]=row,heading=d*Math.PI/2;
 if(d<0||d>3||d%2&&u!==au||!(d%2)&&v!==av)return null;
 const p={x:tile.x+u,y:tile.y+v,heading},access={x:tile.x+au,y:tile.y+av};
 const length=2*envelope[0]+8,width=2*envelope[1]+8;
 const [hx,hy]=d%2?[width/2,length/2]:[length/2,width/2],bays=parkingBays(tile);
 if(streetDriveBoxes(tile).some(([x,y,w,h])=>u+hx>=x&&u-hx<=x+w&&v+hy>=y&&v-hy<=y+h))return null;
 for(const i of [-hx,-hx/2,0,hx/2,hx])for(const j of [-hy,-hy/2,0,hy/2,hy]){
  if(world.at(p.x+i,p.y+j)!==tile||driveSurface(tile,p.x+i,p.y+j)!=='green'||
     blocker('street',p.x+i,p.y+j,world,false))return null;
  for(const side of [-1,1]){
   const h=localFootwaySpan(tile,'horizontal',u+i,side,bays),vspan=localFootwaySpan(tile,'vertical',v+j,side,bays);
   if(h&&v+j>=h[0]-2&&v+j<=h[1]+2||vspan&&u+i>=vspan[0]-2&&u+i<=vspan[1]+2)return null
  }
 }
 const dx=au-u,dy=av-v,dist=Math.hypot(dx,dy);
 if(!(dist>0&&dist<=224)||driveSurface(tile,access.x,access.y)!=='paved')return null;
 for(let f=0,n=Math.ceil(dist/4);f<=n;f++)
  if(!clearDriveHull(world,envelope,p.x+dx*f/n,p.y+dy*f/n,heading))return null;
 if(!physicalDoor(world,p,envelope,...door))return null;
 return {...p,id:'freight-apron',length,width,access}
}
function chooseApron(world,tile,id,envelope=standardApron,door=tile.stops[id],exclude=[]){
 const offsets=[-1,1],{end}=layout(tile),bays=parkingBays(tile),[doorX,doorY]=door,candidates=[];
 const boxes=streetDriveBoxes(tile);
 const protectedFootway=(x,y)=>{
  for(const side of offsets){
   const h=localFootwaySpan(tile,'horizontal',x,side,bays),v=localFootwaySpan(tile,'vertical',y,side,bays);
   if(h&&y>=h[0]-2&&y<=h[1]+2||v&&x>=v[0]-2&&x<=v[1]+2)return true;
  }
  return false;
 };
 for(const vertical of [false,true]){
  const [hx,hy]=vertical?[envelope[1]+4,envelope[0]+4]:[envelope[0]+4,envelope[1]+4];
  for(let x=hx+18;x<=width-hx-18;x+=8)for(let y=hy+18;y<=end-hy-18;y+=8){
   const u=tile.x+x,v=tile.y+y;
   if(driveSurface(tile,u,v)!=='green'||boxes.some(([px,py,pw,ph])=>x+hx>=px&&x-hx<=px+pw&&y+hy>=py&&y-hy<=py+ph))continue;
   let fits=true;
   for(const a of [-hx,-hx/2,0,hx/2,hx])for(const b of [-hy,-hy/2,0,hy/2,hy]){
    if(!fits)continue;
    fits=driveSurface(tile,u+a,v+b)==='green'&&!protectedFootway(x+a,y+b)&&!blocker('street',u+a,v+b,world,false)
   }
   if(!fits)continue;
   const angle=vertical?Math.PI/2:0;
   if(!clearDriveHull(world,envelope,u,v,angle)||exclude.some(p=>boxOverlaps({x:u,y:v,heading:angle,halfLength:envelope[0]+4,halfWidth:envelope[1]+4},p)))continue;
   for(const sign of offsets){
    const heading=angle+(sign===-1?Math.PI:0),ux=vertical?0:sign,uy=vertical?sign:0;
    let access;
    for(let d=4;d<=224;d+=4){
     const q=u+ux*d,r=v+uy*d;
     if(world.at(q,r)!==tile||!clearDriveHull(world,envelope,q,r,heading))break;
     if(driveSurface(tile,q,r)==='paved'){access={x:q,y:r};break}
    }
    if(!access)continue;
    const p={x:u,y:v,heading};
    if(envelope!==standardApron&&!heavyExitProof(world,access,heading,envelope))continue;
    if(!physicalDoor(world,p,envelope,doorX,doorY))continue;
    candidates.push({...p,id:'freight-apron',length:2*envelope[0]+8,width:2*envelope[1]+8,access,
      distance:Math.hypot(u-doorX,v-doorY)+.35*Math.hypot(u-access.x,v-access.y)});
   }
  }
 }
 return candidates.sort((a,b)=>a.distance-b.distance||a.y-b.y||a.x-b.x||a.heading-b.heading)[0]??null
}


export function heavyExitProof(world,access,heading,model){
 const paved=(x,y,a)=>driveSurface(world.at(x,y),x,y)==='paved'&&clearDriveHull(world,model,x,y,a);
 const c=Math.cos(heading),s=Math.sin(heading);
 for(const start of [0,12,24,36,48,60,72,84,96]){
  let good=true;
  for(let d=0;d<=start;d+=4)if(!clearDriveHull(world,model,access.x+c*d,access.y+s*d,heading)){good=false;break}
  if(!good)break;
  const x=access.x+c*start,y=access.y+s*start;
  if([0,20,40,60].every(d=>paved(x+c*d,y+s*d,heading)))return {start,turn:0,radius:0};
  for(const sign of [-1,1])for(const radius of [24,36,48,60,84,108,132]){
   const arc=[];
   for(let n=0;n<=18;n++){const d=sign*n*Math.PI/36,a=heading+d;
    arc.push({x:x+Math.sin(d)*radius*c*sign+(1-Math.cos(d))*radius*(-s)*sign,y:y+Math.sin(d)*radius*s*sign+(1-Math.cos(d))*radius*c*sign,a})}
   if(!arc.every(p=>clearDriveHull(world,model,p.x,p.y,p.a)))continue;
   const q=arc.at(-1);if([0,20,40].every(d=>paved(q.x+Math.cos(q.a)*d,q.y+Math.sin(q.a)*d,q.a)))return {start,turn:sign,radius}
  }
 }
 return null
}
// Survey-authored large vehicle yard on a real dry parcel near the existing
// transport station. Small legacy pickup spaces are never moved or reused.
const heavyFreightCache=new WeakMap();
export function heavyFreightApron(world,city){
 if(!validCity(city))return null;
 const raw=heavyDepotAprons[city];
 if(!Array.isArray(raw)||raw.length!==9||!raw.every(Number.isSafeInteger))return null;
 const [di,dj,u,v,d,au,av,L,W]=raw;
 if(Math.abs(di)>1||Math.abs(dj)>1||L<88||W<30)return null;
 const a=address(city,8),depot=world.at(a.i*width,originY(a.j)),door=depot?.stops?.[a.id];
 const tile=world.at((a.i+di)*width,originY(a.j+dj));
 if(!door||!tile||tile.network?.tunnel||tile.avenue||tile.water||tile.lake)return null;
 const cached=heavyFreightCache.get(tile);
 if(cached?.city===city&&cached.boxes===tile.boxes&&cached.lightCount===tile.streetLights?.length&&cached.doorX===door[0]&&cached.doorY===door[1])return cached.value;
 const envelope=[L,W],p=verifyAuthoredApron(world,tile,a.id,[u,v,d,au,av],envelope,door),small=freightApron(world,city);
 const clear=p&&(!small||!boxOverlaps({x:p.x,y:p.y,heading:p.heading,halfLength:p.length/2,halfWidth:p.width/2},
  {x:small.x,y:small.y,heading:small.heading,halfLength:small.length/2,halfWidth:small.width/2}));
 const exit=clear&&heavyExitProof(world,p.access,p.heading,envelope);
 const value=exit?{...p,id:'heavy-freight-apron',city,exit}:null;
 heavyFreightCache.set(tile,{city,boxes:tile.boxes,lightCount:tile.streetLights?.length,doorX:door[0],doorY:door[1],value});
 return value
}
// Do not generate the national address index during Worker startup. The
// server chooses a city-specific berth directly; only render lookup needs it.
let heavyApronTileIndex;
function heavyTileIndex(){
 if(heavyApronTileIndex)return heavyApronTileIndex;
 const index=new Map();
 for(const [city,row] of heavyDepotAprons.entries())if(row&&validCity(city)){
  const a=address(city,8),key=((a.i+row[0])*width)+':'+originY(a.j+row[1]);
  const ids=index.get(key)??[];ids.push(city);index.set(key,ids)
 }
 return heavyApronTileIndex=index
}
export function heavyFreightApronsAt(world,tile){
 return (heavyTileIndex().get(tile.x+':'+tile.y)??[]).map(city=>heavyFreightApron(world,city)).filter(p=>p&&world.at(p.x,p.y)===tile)
}
export function surveyHeavyFreightApron(world,city,envelope=[122,32]){
 const a=address(city,8),depot=world.at(a.i*width,originY(a.j)),door=depot?.stops?.[a.id];
 if(!door)return null;
 const small=freightApron(world,city);
 const exclude=small?[{x:small.x,y:small.y,heading:small.heading,halfLength:small.length/2,halfWidth:small.width/2}]:[];
 const found=[];
 for(const [di,dj] of surroundings){
  const tile=world.at((a.i+di)*width,originY(a.j+dj));
  if(!tile||tile.network?.tunnel||tile.avenue||tile.water||tile.lake)continue;
  const result=chooseApron(world,tile,a.id,envelope,door,exclude);
  if(result)found.push({...result,di,dj,row:[di,dj,result.x-tile.x,result.y-tile.y,Math.round(result.heading/(Math.PI/2)),result.access.x-tile.x,result.access.y-tile.y]});
 }
 return found.sort((a,b)=>a.distance-b.distance||Math.abs(a.di)+Math.abs(a.dj)-Math.abs(b.di)-Math.abs(b.dj))[0]??null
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
  if(!tile||tile.network?.tunnel)continue;
  for(const p of parkingBays(tile)){
   const spare=(p.length-2*model[0]-margin)/2;
   if(spare<0)continue;
   for(const move of [0,-Math.min(spare,8),Math.min(spare,8)]){
    const x=tile.x+p.x+move;
    candidates.push({key:'street:'+tile.x+':'+tile.y+':'+p.x+':'+p.y,
     x,y:tile.y+p.y,heading:p.dir===1?0:Math.PI,length:p.length,width:streetBayWidth,
     source:'marked-street',step:Math.abs(di)+Math.abs(dj),fit:Math.abs(move)});
   }
  }
 }
 const apron=freightApron(world,city),heavy=model[0]>standardApron[0]||model[1]>standardApron[1]?heavyFreightApron(world,city):null;
 for(const p of [...(apron?[{...apron,city,freight:true}]:[]),...(heavy?[{...heavy,city,freight:true}]:[]),...authored]){
  if(p?.city!==city||typeof p.id!=='string'||!(/^[a-z0-9_-]{1,64}$/.test(p.id))||!pose(p)||
     !positive(p.length)||!positive(p.width)||
     Math.abs(p.x-depot.x)>2*width||Math.abs(p.y-depot.y)>2*720)continue;
  candidates.push({key:'depot:'+city+':'+p.id,x:p.x,y:p.y,heading:p.heading,
   length:p.length,width:p.width,source:p.id==='heavy-freight-apron'?'heavy-freight-apron':p.freight?'freight-apron':'authored-depot',access:p.access,step:p.freight?-1:0})
 }
 candidates.sort((a,b)=>a.step-b.step||(a.fit??0)-(b.fit??0)||Math.hypot(a.x-doorX,a.y-doorY)-Math.hypot(b.x-doorX,b.y-doorY)||
  (a.key<b.key?-1:a.key>b.key?1:0));
 const keys=new Set();
 for(const p of candidates){
  const poseKey=p.key+':'+p.x;
  if(keys.has(poseKey))continue;
  keys.add(poseKey);
  if(p.length<2*model[0]+margin||p.width<2*model[1]||
     !clearDriveHull(world,model,p.x,p.y,p.heading))continue;
  const door=physicalDoor(world,p,model,doorX,doorY);
  if(!door)continue;
  const reservedFootprint={key:p.key,x:p.x,y:p.y,heading:p.heading,halfLength:model[0],halfWidth:model[1]};
  if(occupied(p,reservedFootprint,reserved))continue;
  return {ok:true,pickup:{...p,city,model:index,door},reservedFootprint}
 }
 return {ok:false,reason:'no-verified-bay'}
}

// Resolve the existing freight station's pedestrian threshold and its
// verified apron. A menu cannot create either point.
export function freightPickupCounter(world,id){
 if(typeof id!=='string'||!/^district-(0|[1-9][0-9]?)-8$/.test(id)||!world?.at)return null;
 const city=Number(id.split('-')[1]);
 if(!validCity(city))return null;
 const {i,j,name}=address(city,8),tile=world.at(i*width,originY(j));
 const entry=tile?.stops?.[id],apron=entry&&freightApron(world,city);
 if(!apron||![entry[0],entry[1]].every(Number.isFinite)||blocker('street',entry[0],entry[1],world,true))return null;
 return {id,city,name:name+' · 提车办事点',point:[entry[0],entry[1]],apron};
}
