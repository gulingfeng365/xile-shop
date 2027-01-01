// Owned combat vehicles stay at a real parking bay. Claiming never
// teleports or spawns a car beside the player.
import {fleet} from './city2d-fleet.js';
import {models} from './city2d-vehicles.js';
import {chooseRegisteredDepotBay} from './city2d-depot-bays.js';
import {parkingBays,throughLane,onRoad} from './city2d-streets.js';
import {localLane} from './city2d-grid.js';
import {clearDriveHull,pickupDoorPoint} from './city2d-drive-ground.js';
import {blocker} from './city2d-geometry.js';
import {width,originY} from './city2d-region.js';
import {catalogItem} from './city2d-gear-catalog.js';
import {combatVehicleFleetIndex} from './city2d-combat-vehicles.js';

const pose=p=>p&&[p.x,p.y,p.heading].every(Number.isFinite);

export function combatParkingKey(modelId){
 return 'combat:'+modelId;
}

export function combatParkLabel(world,spot){
 if(!spot||!world?.at)return '停靠点待确认';
 const tile=world.at(spot.x,spot.y);
 if(tile?.area)return tile.area;
 if(tile?.key)return '第街区停车位';
 return '银杏路停车位';
}

// Project both oriented rectangles onto the axes of each body.
function touches(a,b,margin=0){
 const span=(q,t)=>q.halfLength*Math.abs(Math.cos(q.heading-t))+q.halfWidth*Math.abs(Math.sin(q.heading-t));
 for(const t of [a.heading,a.heading+Math.PI/2,b.heading,b.heading+Math.PI/2]){
  const gap=Math.abs((a.x-b.x)*Math.cos(t)+(a.y-b.y)*Math.sin(t))-span(a,t)-span(b,t);
  if(margin?gap>=margin-1e-7:gap>1e-7)return false;
 }
 return true;
}

export function combatBayConflict(body,reserved){
 return reserved.some(p=>p.key!=null&&p.key===body.key||!pose(p)||!Number.isFinite(p.halfLength)||
  !Number.isFinite(p.halfWidth)||touches(body,p,4));
}

export function occupiesThroughLane(world,spot,model){
 if(!spot||!world?.at||!model)return true;
 const tile=world.at(spot.x,spot.y);
 if(!tile||tile.lake)return false;
 const samples=[],checked=new Set();
 const hull={x:spot.x,y:spot.y,heading:spot.heading||0,halfLength:model[0],halfWidth:model[1]};
 const c=Math.cos(spot.heading||0),s=Math.sin(spot.heading||0);
 for(const along of [-model[0],0,model[0]])for(const lat of [-model[1],0,model[1]])
  samples.push({x:spot.x+along*c-lat*s,y:spot.y+along*s+lat*c});
 for(const p of samples){
  const block=world.at(p.x,p.y);if(!block)continue;
  // A rebuilt block need not have a street through its centre. Its
  // onRoad also admits the parking apron, whereas place uses the actual
  // open street segments and pedestrian crossings only.
  if(block.rebuild){
   const place=block.rebuild.place(p.x,p.y);
   if(place==='road'||place==='zebra')return true;
   // A diagonal edge may nick the end of a street between probes.
   // Match the segment end caps used by rebuild-world.streets().
   if(!checked.has(block)){
    checked.add(block);
    for(const segment of block.rebuild.segments){
     if(segment.restrictions.includes('closed'))continue;
     const [a,b]=segment.points;
     if(touches(hull,{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,heading:0,
        halfLength:Math.abs(b[0]-a[0])/2+localLane,halfWidth:Math.abs(b[1]-a[1])/2+localLane}))return true;
    }
   }
   continue;
  }
  const u=p.x-block.x,v=p.y-block.y;
  if(block.avenue){
   const laneA=throughLane(block,u,-1),laneB=throughLane(block,u,1);
   if(Math.abs(v-laneA)<localLane*.55||Math.abs(v-laneB)<localLane*.55)return true;
  }else{
   const east=throughLane(block,u,1),west=throughLane(block,u,-1);
   if(Math.abs(v-east)<localLane*.52||Math.abs(v-west)<localLane*.52)return true;
   const cx=420+(block.place?.bend||0);
   if(Math.abs(u-cx)<localLane*.7&&onRoad(block,p.x,p.y))return true;
  }
 }
 return false;
}

function reservedHit(bay,body,reserved,measured){
 if(measured)return combatBayConflict(body,reserved);
 return reserved.some(p=>{
  if(p.key===bay.key)return true;
  const dx=Math.abs(p.x-body.x),dy=Math.abs(p.y-body.y);
  return dx<(p.halfLength||0)+(body.halfLength||0)+4&&dy<(p.halfWidth||0)+(body.halfWidth||0)+4;
 });
}

function doorFor(world,bay,model){
 return pickupDoorPoint(bay,bay.x,bay.y,{
  halfWidth:model[1],
  walkable:(u,v)=>!blocker('street',u,v,world,true),
  clear:(u,v,a)=>clearDriveHull(world,model,u,v,a)
 });
}

function accept(world,model,index,candidate,reserved){
 if(!candidate||!pose(candidate))return null;
 if(!clearDriveHull(world,model,candidate.x,candidate.y,candidate.heading))return null;
 if(occupiesThroughLane(world,candidate,model))return null;
 const body={key:candidate.key,x:candidate.x,y:candidate.y,heading:candidate.heading,halfLength:model[0],halfWidth:model[1]};
 if(reservedHit(candidate,body,reserved,world.at(candidate.x,candidate.y)?.rebuild))return null;
 const door=doorFor(world,candidate,model);
 return {ok:true,pickup:{...candidate,model:index,door:door||null},reservedFootprint:body};
}

export function chooseCombatVehicleBay(world,vehicle,{reserved=[],persisted=null,origin=null}={}){
 const modelId=vehicle?.id;
 const index=Number.isSafeInteger(vehicle?.model)?vehicle.model:combatVehicleFleetIndex(modelId);
 const style=fleet[index]?.[4],model=models[style];
 if(!world?.at||!model||index<0)return {ok:false,reason:'invalid-input'};
 if(persisted&&pose(persisted)){
  const kept=accept(world,model,index,{...persisted,key:persisted.key||combatParkingKey(modelId||style)},reserved);
  if(kept)return kept;
 }
 const city=Number.isSafeInteger(vehicle?.city)?vehicle.city:0;
 const depot=chooseRegisteredDepotBay(world,{city,model:index},{reserved});
 if(depot.ok)return depot;
 const start=origin&&[origin.x,origin.y].every(Number.isFinite)?origin:{x:0,y:0};
 const tiles=[];
 const seen=new Set();
 const consider=(tx,ty)=>{
  const tile=world.at(tx,ty);
  if(!tile||seen.has(tile))return;
  seen.add(tile);tiles.push(tile);
 };
 consider(start.x,start.y);
 for(let ring=0;ring<=3;ring++){
  for(let di=-ring;di<=ring;di++)for(let dj=-ring;dj<=ring;dj++){
   consider(start.x+di*width,start.y+dj*(originY(1)-originY(0)||720));
  }
 }
 const need=2*model[0]+8;
 for(const tile of tiles){
  if(tile.network?.tunnel||tile.lake)continue;
  for(const bay of parkingBays(tile)){
   if(bay.length<need)continue;
   if(tile.rebuild&&(!Number.isFinite(bay.angle)||!(bay.width>=2*model[1])))continue;
   const heading=tile.rebuild?bay.angle:bay.dir===1?0:Math.PI;
   const hit=accept(world,model,index,{
    key:'street:'+tile.x+':'+tile.y+':'+bay.x+':'+bay.y,
    x:tile.x+bay.x,y:tile.y+bay.y,heading
   },reserved);
   if(hit)return hit;
  }
 }
 const headings=[0,Math.PI,Math.PI/2,-Math.PI/2];
 for(const tile of tiles){
  if(tile.network?.tunnel||tile.lake||tile.avenue)continue;
  const x0=tile.x+80,x1=tile.x+760,y0=tile.y+80,y1=tile.y+640;
  for(let x=x0;x<=x1;x+=24)for(let y=y0;y<=y1;y+=24){
   if(onRoad(tile,x,y))continue;
   for(const heading of headings){
    const candidate={
     key:'lot:'+Math.round(x)+':'+Math.round(y)+':'+heading.toFixed(2),
     x,y,heading
    };
    if(occupiesThroughLane(world,candidate,model))continue;
    const hit=accept(world,model,index,candidate,reserved);
    if(hit)return hit;
   }
  }
 }
 return {ok:false,reason:'no-verified-bay'};
}

export function ownedCombatParkingCards(armory,bays={}){
 const owned=armory?.gear?.owned||{};
 return Object.keys(owned).filter(id=>catalogItem(id)?.kind==='vehicle'&&Number(owned[id]||0)>0).map(id=>{
  const bay=bays[id];
  return {
   id,
   parked:!!bay?.spot,
   label:bay?.label||'停靠点待确认',
   action:bay?.driving?'驾驶中':'去停靠点取车'
  };
 });
}
