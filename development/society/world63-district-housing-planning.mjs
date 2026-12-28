// Housing capacity candidate derived from each physically existing, surveyed
// district-infill residence. No room is registered or rentable by this module.
import {pixelsPerKm,blockKey} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
export const districtHousingPlanningAuthority=Symbol('physical housing planning, not title authority');
const mmPerPixel=1000000/pixelsPerKm,integer=n=>Number.isSafeInteger(n)&&n>=0;
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(integer)&&r[2]>r[0]&&r[3]>r[1];
const inRect=(p,r)=>p[0]>=r[0]&&p[0]<=r[2]&&p[1]>=r[1]&&p[1]<=r[3];
const area=r=>(r[2]-r[0])*(r[3]-r[1])/1e6;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sourceKind=s=>typeof s==='string'?s.split('/').at(-2):null;
const floorsFor=kind=>kind==='satellite'?6:kind==='town'?4:kind==='dispersed'||kind==='village'||kind==='hamlet'?2:null;
const rect=(x,y,u,v)=>[x,y,u,v];
const floorAreaCache=new Map();
function route(room,a,b){
 const step=100,pad=250,open=p=>room.walkable(p,pad);
 if(!open(a)||!open(b))return null;
 // All portals and points snap to a 100mm lattice; each step is swept.
 if(a.some(n=>n%step)||b.some(n=>n%step))return null;
 const queue=[a],seen=new Set([a.join(',')]),prev=new Map();
 let end=null;
 for(let i=0;i<queue.length&&i<10000;i++){
  const p=queue[i];if(same(p,b)){end=p;break}
  for(const [dx,dy] of [[0,step],[step,0],[0,-step],[-step,0]]){
   const n=[p[0]+dx,p[1]+dy],k=n.join(',');
   if(seen.has(k)||!open(n)||!open([p[0]+dx/2,p[1]+dy/2]))continue;
   seen.add(k);prev.set(k,p);queue.push(n)
  }
 }
 if(!end)return null;const pts=[end];
 while(!same(pts.at(-1),a))pts.push(prev.get(pts.at(-1).join(',')));
 return {points:pts.length,metres:(pts.length-1)*step/1000};
}
const rounded=n=>Math.floor(n/100)*100;
function geometry(width,depth,kind,role){
 const key=[width,depth,kind,role].join(':');if(floorAreaCache.has(key))return floorAreaCache.get(key);
 // All building entrances are rotated into a common southern-entry frame;
 // these are actual lot dimensions, not the legacy 840x560 indoor canvas.
 if(width<6800||depth<6900)return null;
 const interior=rect(200,200,width-200,depth-200),doorY=rounded(depth-600),centerX=rounded(width/2);
 const stairs=rect(300,300,2300,4600),landing=[1400,5100],external=[centerX,doorY];
 const common=rect(200,200,2500,depth-200);
 const privateArea=rect(2700,200,width-200,depth-200),bedroom=rect(2800,300,5900,3100),bath=rect(6100,300,width-300,2300);
 if(![interior,stairs,common,privateArea,bedroom,bath].every(validRect)||bath[2]-bath[0]<1200)return null;
 // Shared partition, and internal bedroom/bath partitions. Portals have
 // a true 900mm opening, so a 500mm diameter walker can pass.
 const wall=(r)=>r;
 const walls=[];
 if(role!=='ground-lobby'){
  walls.push(wall(rect(2500,200,2700,4700)),wall(rect(2500,5800,2700,depth-200)));
  walls.push(wall(rect(2800,3000,3900,3200)),wall(rect(4900,3000,5900,3200)),wall(rect(5900,200,6100,3000)));
  walls.push(wall(rect(6100,2200,6300,2400)),wall(rect(7300,2200,width-200,2400)));
 }
 // Stair core remains a reserved physical obstacle; its arrival/departure
 // landing is the same on all floors, and a vertical connection is modeled
 // only between adjacent actual storeys.
 walls.push(stairs);
 const walkable=(p,pad=250)=>p[0]>=interior[0]+pad&&p[0]<=interior[2]-pad&&p[1]>=interior[1]+pad&&p[1]<=interior[3]-pad&&!walls.some(w=>inRect(p,[w[0]-pad,w[1]-pad,w[2]+pad,w[3]+pad]));
 const room={walkable},entry=[3100,5300],living=[centerX+1000,4500],bed=[4400,1800],bathPoint=[rounded((6100+width-300)/2),1400];
 const paths={};
 if(role==='ground-lobby'){
  paths.entranceToStairs=route(room,external,landing);
  if(!paths.entranceToStairs)return null;
 }else{
  paths.stairsToUnit=route(room,landing,entry);
  paths.unitToLiving=route(room,entry,living);
  paths.unitToBedroom=route(room,entry,bed);
  paths.unitToBathroom=route(room,entry,bathPoint);
  if(Object.values(paths).some(x=>!x))return null;
  if(role==='detached-ground'){paths.entranceToUnit=route(room,external,entry);if(!paths.entranceToUnit)return null}
 }
 const habitableAreaM2=role==='ground-lobby'?0:Math.max(0,area(privateArea)-area(bath)-1.2);
 // Design assumption (not statutory occupancy law): 12 m² habitable area
 // per resident, capped by the actual modeled bedroom. A detached duplex
 // combines two connected floors in one unit, never two tenancies.
 const proposedPeople=role==='ground-lobby'?0:Math.min(3,Math.floor(habitableAreaM2/12));
 if(role!=='ground-lobby'&&proposedPeople<1)return null;
 const result={widthMm:width,depthMm:depth,role,interior,stairs,landing,external,common,privateArea:role==='ground-lobby'?null:privateArea,bedroom:role==='ground-lobby'?null:bedroom,bathroom:role==='ground-lobby'?null:bath,unitEntry:role==='ground-lobby'?null:entry,walls,paths,habitableAreaM2,proposedPeople};
 floorAreaCache.set(key,result);return result;
}
const dim=l=>{
 const [w,d]=[l.w,l.footprint].map(n=>rounded(n*mmPerPixel));
 return ['E','W'].includes(l.facing)?[d,w]:[w,d]
};
const streetDoor=(map,t,l,spec)=>{
 const d=t.stops?.[l.plotId],a=l.verifiedApproach;
 return Array.isArray(d)&&Array.isArray(a)&&d.slice(0,2).every(Number.isFinite)&&a.every(Number.isFinite)&&
  districtAtKm(project(...d.slice(0,2)))===spec.district&&districtAtKm(project(...a))===spec.district&&
  pedestrianRoadPlace(t,d[0],d[1])===null&&pedestrianRoadPlace(map.at(...a),...a)===null&&!blocker('street',d[0],d[1],map,true)&&!blocker('street',...a,map,true);
};
function createLayout(l,kind,levels){
 const [w,d]=dim(l),detached=['village','hamlet','dispersed'].includes(kind);
 const definitions=[],units=[];
 for(let floor=1;floor<=levels;floor++){
  const role=detached?(floor===1?'detached-ground':'detached-upper'):floor===1?'ground-lobby':'apartment';
  const plan=geometry(w,d,kind,role);if(!plan)return null;
  definitions.push({floor,...plan,adjacentFloors:[...(floor>1?[floor-1]:[]),...(floor<levels?[floor+1]:[])]});
  if(role==='apartment'||role==='detached-ground'){
   const room=String(floor)+'01',candidateHome=l.plotId+'#'+room;
   units.push({door:l.plotId,floor,room,candidateHome,privateFloors:detached?[1,2]:[floor],proposedPeople:plan.proposedPeople,registered:false,allocationAllowed:false});
  }
 }
 if(detached){units[0].proposedPeople=Math.min(5,definitions.reduce((n,r)=>n+r.proposedPeople,0));}
 return {levels,widthMm:w,depthMm:d,kind,definitions,units,proposedPeople:units.reduce((n,u)=>n+u.proposedPeople,0),registeredUnits:0,formalCapacity:null,allocationAllowed:false};
}
export function planDistrictResidence(map,t,l,spec,authority){
 if(authority!==districtHousingPlanningAuthority||!spec||!map?.venues||!t?.districtSettlement||t.districtSettlement.id!==spec?.source||t.districtSettlement.district!==spec.district||
    l?.use!=='residential'||l.units!==0||l.districtSettlement!==spec.source||l.site||l.closed||l.firm!=null||l.branch!=null||
    !/^road-\d+$/.test(l.plotId)||map.venues.get(l.plotId)!==l||!streetDoor(map,t,l,spec)||!integer(l.levels)||l.levels!==2)return null;
 const kind=sourceKind(spec.source),levels=floorsFor(kind);if(levels===null)return null;
 const existing=createLayout(l,kind,l.levels),vertical=createLayout(l,kind,levels);if(!existing||!vertical)return null;
 return {source:spec.source,district:spec.district,plotId:l.plotId,exteriorFacing:l.facing,actualEntrance:t.stops[l.plotId].slice(0,2),verifiedApproach:l.verifiedApproach,
  physicalCurrentLevels:l.levels,existingGeometryLayoutCandidate:existing,verticalExtensionCandidate:vertical,verticalExtensionConstructed:levels===l.levels?null:false,
  officialRegisteredUnits:0,actualOccupants:null,ownership:null,sourceOfCapacity:'physically-dimensioned candidate layout, not accepted official housing registration',writes:0};
}
// Never allocate based on model group, birth ordinal, display address, or
// a plan-derived room alone. A later authorized registry transaction must
// independently prove the exact room is actually admitted and unoccupied.
export function reviewHousingRegistration(plan,{verifiedRegistryRows,occupiedAddresses,authority}={}){
 const rooms=plan?.existingGeometryLayoutCandidate?.units;
 if(authority!==districtHousingPlanningAuthority||!Array.isArray(rooms)||!rooms.length||
    !Array.isArray(verifiedRegistryRows)||!verifiedRegistryRows.length||!(occupiedAddresses instanceof Set))
  return {ok:false,code:'missing-reviewed-registry',writes:0};
 for(const r of verifiedRegistryRows){
  if(!r||r.source!==plan.source||r.plotId!==plan.plotId||!rooms.some(u=>u.candidateHome===r.home&&u.floor===r.floor&&u.room===r.room)||occupiedAddresses.has(r.home))return {ok:false,code:'unverified-or-occupied-room',writes:0};
 }
 if(new Set(verifiedRegistryRows.map(r=>r.home)).size!==verifiedRegistryRows.length)return {ok:false,code:'duplicate-room',writes:0};
 return {ok:true,reviewed:verifiedRegistryRows.length,allocationAllowed:false,requiresFormalRegistryApproval:true,writes:0};
}
