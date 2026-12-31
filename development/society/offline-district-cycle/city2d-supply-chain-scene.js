// Read-only network sampling for supplyChainTraffic. The overview is in
// national road coordinates. A street vehicle needs a separate lane pose,
// traffic clearance and proximity check from the active map owner.
import {national,streetTop,pixelsPerKm} from '../../../site/city2d-grid.js';
import {seats,roads,routes} from '../../../site/city2d-nation-data.js';
import {address} from '../../../site/city2d-jobs.js';
import {byDoor} from '../../../site/city2d-development.js';

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const index=v=>Number.isInteger(v)&&v>=0&&v<seats.length;
const position=q=>[(q.x??q.i*840+300)/pixelsPerKm,(q.y??streetTop(q.j)+360)/pixelsPerKm];

function surveyed(a,b,km){
 const start=seats[a].center,end=seats[b].center;
 for(const [,,points] of routes){
  let path;
  if(dist(points[0],start)<.0001&&dist(points.at(-1),end)<.0001)path=points;
  else if(dist(points[0],end)<.0001&&dist(points.at(-1),start)<.0001)path=points.slice().reverse();
  else continue;
  const offsets=[0];
  for(let i=1;i<path.length;i++)offsets.push(offsets[i-1]+dist(path[i-1],path[i]));
  // Catalogue coordinates are rounded to four decimals of a km.
  if(Math.abs(offsets.at(-1)-km)<km*.00001)return {path,offsets,km};
 }
 return null;
}

// Match the same undirected shortest paths as city2d-nation.travelKm.
// Resolve the graph once at activation, not once per shipment or frame.
export function supplyRoadNetwork(){
 if(!national)throw new Error('requires national map');
 const matrix=seats.map((_,a)=>seats.map((_,b)=>({km:a===b?0:Infinity,next:null})));
 const lines=new Map();
 for(const [a,b,km,id] of roads){
  if(matrix[a][b].km<=km)continue;
  const line=surveyed(a,b,km);
  if(!line)continue;
  lines.set(id,line);
  matrix[a][b]={km,next:b,id,reverse:false};
  matrix[b][a]={km,next:a,id,reverse:true};
 }
 for(const [k,via] of matrix.entries())for(const row of matrix)for(let j=0;j<row.length;j++){
  const km=row[k].km+via[j].km;
  if(km<row[j].km)row[j]={...row[k],km};
 }
 function at(a,b,d){
  if(!index(a)||!index(b)||a===b||!Number.isFinite(d)||d<0||d>matrix[a][b].km)return null;
  for(let n=0;n<seats.length;n++){
   const hop=matrix[a][b],line=lines.get(hop.id);
   if(!line)return null;
   const {km,path,offsets}=line;
   if(d>km&&hop.next!==b){d-=km;a=hop.next;continue}
   const f=Math.min(1,d/km),target=offsets.at(-1)*(hop.reverse?1-f:f);
   let i=1;
   while(i<path.length-1&&offsets[i]<target)i++;
   const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y;
   const t=(target-offsets[i-1])/(offsets[i]-offsets[i-1]);
   if(!Number.isFinite(t))return null;
   return {road:hop.id,x:(x+t*dx)*pixelsPerKm,y:(y+t*dy)*pixelsPerKm,
    angle:Math.atan2(dy,dx)+(hop.reverse?Math.PI:0)};
  }
  return null;
 }
 return {at,km:(a,b)=>index(a)&&index(b)?matrix[a][b].km:Infinity};
}

// An aggregate route timer never creates a guessed straight-line street leg.
// Map a validated national route ID to existing addresses and access lengths.
function journey(v,network){
 const match=/^supply:(\d+):(\d+|road-\d+)$/.exec(v.routeId);
 if(!match||!index(v.fromCity)||!index(v.toCity))return null;
 const a=v.returning?v.toCity:v.fromCity,b=v.returning?v.fromCity:v.toCity;
 const shop=match[2].startsWith('road-');
 if(Number(match[1])!==a*12+(shop?6:7))return null;
 const first=address(a,shop?6:7);
 const last=shop?byDoor.get(match[2]):Number(match[2])===b*12+6?address(b,6):null;
 if(!last||shop&&last.city!==b)return null;
 const p=position(first),q=position(last),start=dist(p,seats[a].center),end=dist(q,seats[b].center);
 const km=a===b?dist(p,q):start+network.km(a,b)+end;
 if(!Number.isFinite(km)||Math.abs(km-v.km)>1e-7)return null;
 return {a,b,km,start,end};
}

export function supplyChainScene(traffic,network,{nowMs,visible,lanePose,clearRoad,
 occupiedVehicleIds=[],limit=32}={}){
 const overview=[],vehicles=[],seen=new Set(occupiedVehicleIds);
 if(!Number.isSafeInteger(nowMs)||typeof visible!=='function'||
    !Number.isInteger(limit)||limit<1||limit>128)return {overview,vehicles};
 for(const v of traffic){
  if(vehicles.length>=limit&&overview.length>=limit)break;
  if(!v||typeof v.vehicleId!=='string'||!v.vehicleId||seen.has(v.vehicleId)||
     !['van','truck'].includes(v.style)||typeof v.returning!=='boolean'||
     !Number.isFinite(v.km)||v.km<=0||!Number.isFinite(v.progress)||
     !Number.isSafeInteger(v.departedAt)||!Number.isSafeInteger(v.due)||
     nowMs<v.departedAt||nowMs>=v.due||
     Math.abs((nowMs-v.departedAt)/(v.due-v.departedAt)-v.progress)>1e-8)continue;
  const route=journey(v,network);
  if(!route)continue;
  seen.add(v.vehicleId);
  const {a,b,start,km}=route;
  const distance=km*(v.returning?1-v.progress:v.progress);
  const corridor=network.at(a,b,distance-start);
  const base={id:v.id,vehicleId:v.vehicleId,routeId:v.routeId,shape:v.style,
   returning:v.returning,formalPresence:false,solid:false,interactable:false};
  if(corridor){
   if(v.returning)corridor.angle+=Math.PI;
   if(!visible(corridor.x,corridor.y))continue;
   if(overview.length<limit)overview.push({...base,...corridor});
  }
  if(vehicles.length>=limit||typeof lanePose!=='function'||typeof clearRoad!=='function')continue;
  // A caller can supply an actual scheduled local movement, including the
  // last mile. It must be the same trip, direction, vehicle and frame.
  const lane=lanePose(v,corridor);
  if(!lane||lane.vehicleId!==v.vehicleId||lane.routeId!==v.routeId||lane.tripId!==v.id||
     lane.returning!==v.returning||lane.nowMs!==nowMs||![lane.x,lane.y,lane.angle].every(Number.isFinite)||
     corridor&&Math.hypot(lane.x-corridor.x,lane.y-corridor.y)>60*pixelsPerKm/1000||
     !visible(lane.x,lane.y))continue;
  const pose={...base,x:lane.x,y:lane.y,angle:lane.angle,
   color:v.style==='truck'?'#356c78':'#b46b3f',brake:!!lane.brake,spin:lane.spin??0};
  if(clearRoad(pose,vehicles)===true)vehicles.push(pose);
 }
 return {overview,vehicles};
}
