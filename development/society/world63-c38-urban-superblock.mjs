// A greenfield mid/high-rise proposal, not a rewrite of any existing
// residential parcel. Only uninhabited generic road-grid land is surveyed.
// Conversion of those internal local roads and parcel registration require
// independent approval; no official geometry, ownership or occupancy writes.
import {blockKey,pixelsPerKm} from '../../site/city2d-grid.js';
import {originY,column,row} from '../../site/city2d-region.js';
import {project,inland,roadTier} from '../../site/city2d-nation.js';
import {routes} from '../../site/city2d-nation-data.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {onRoad} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
const metres=1000/pixelsPerKm,px=1/metres;
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const r=(a,b,c,d)=>[a,b,c,d];
const within=(p,b)=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
const rectArea=b=>(b[2]-b[0])*(b[3]-b[1]);
const segment=(a,b,test,step=.25)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/step));
 for(let i=0;i<=n;i++)if(!test([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]))return false;return true
};
const pathClear=(pts,test,step=.25)=>pts.slice(1).every((q,i)=>segment(pts[i],q,test,step));
const length=pts=>pts.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-pts[i][0],q[1]-pts[i][1]),0);
// Exact existing national road segments, not the procedural local grid.
const routeSegments=routes.flatMap(([tier,,p])=>p.slice(1).map((b,i)=>({tier,a:p[i],b})));
function intersects(a,b,box){
 let t0=0,t1=1;
 for(let k=0;k<2;k++){const d=b[k]-a[k],lo=box[k],hi=box[k+2];if(!d){if(a[k]<lo||a[k]>hi)return false;continue}
  const x=(lo-a[k])/d,y=(hi-a[k])/d;t0=Math.max(t0,Math.min(x,y));t1=Math.min(t1,Math.max(x,y));if(t0>t1)return false}
 return true
}
function noSurveyedRoad(box){
 const padded=[box[0]-.025,box[1]-.025,box[2]+.025,box[3]+.025];
 return !routeSegments.some(s=>intersects(s.a,s.b,padded));
}
// Look for an actual existing non-limited-access surveyed road near the
// design settlement. No arbitrary highway entrance and no 5km teleport.
export function surveyedRoadAnchor(map,district,point,maxKm=1.5){
 const near=[];
 for(const s of routeSegments){if(s.tier>2)continue;
  const [a,b]=[s.a,s.b];if(point[0]<Math.min(a[0],b[0])-maxKm||point[0]>Math.max(a[0],b[0])+maxKm||point[1]<Math.min(a[1],b[1])-maxKm||point[1]>Math.max(a[1],b[1])+maxKm)continue;
  const dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1))),p=[a[0]+dx*f,a[1]+dy*f],distance=Math.hypot(point[0]-p[0],point[1]-p[1]);
  if(distance<=maxKm&&districtAtKm(p)===district&&inland(...p))near.push({p,distance,tier:s.tier});
 }
 near.sort((a,b)=>a.distance-b.distance);
 for(const s of near.slice(0,10)){const [x,y]=s.p.map(v=>v*pixelsPerKm),i=column(x),j=row(y);
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   const t=map.at(...tileCenter(i+dx,j+dy));
   if(!t||!Number.isInteger(t.roadTier)||t.roadTier<0||t.roadTier>2||districtAtKm(project(...tileCenter(i+dx,j+dy)))!==district)continue;
   return {i:i+dx,j:j+dy,tier:t.roadTier,sourceDistanceKm:s.distance};
  }
 }
 return null;
}
const oldVacant=t=>!!(t?.wilderness&&!t.water&&!t.lake&&!t.harbor&&!t.portBasin&&!t.terminal&&!t.avenue&&!t.network&&!t.roadWorks&&!t.busCourt&&t.roadTier==null&&
 t.lots?.length===4&&t.lots.every(l=>!l.use&&!l.site&&!l.rebuilt&&!l.firm&&!l.officeCode)&&Object.keys(t.stops??{}).every(k=>k==='stop'+t.key));
const tileCenter=(i,j)=>[i*840+420,originY(j)+220];
const roadIntersection=t=>[t.x+420,t.y+t.dy+280];
function oldRoadPath(map,from,to,inner,district){
 const test=p=>!within(p,inner)&&districtAtKm(project(...p))===district&&onRoad(map.at(...p),...p)&&!blocker('street',...p,map,false);
 const variants=[[from,to],[from,[from[0],to[1]],to],[from,[to[0],from[1]],to]];
 // Preserve the existing exterior grid; a route must not shortcut across
 // the proposed future construction site or any existing structure.
 for(const p of variants)if(pathClear(p,test,24))return p;
 return null;
}
const towerBoxes=[r(8,8,30,26),r(40,8,62,26),r(8,34,30,52),r(40,34,62,52)];
const gates={south:[17.5,60],north:[52.5,0]};
const roadClear=(p,margin)=>p[0]>=0&&p[0]<=70&&p[1]>=0&&p[1]<=60&&!towerBoxes.some(b=>within(p,[b[0]-margin,b[1]-margin,b[2]+margin,b[3]+margin]));
const corridorPaths={south:[gates.south,[17.5,56],[35,56],[35,30]],north:[gates.north,[52.5,4],[35,4],[35,30]]};
if(!Object.values(corridorPaths).every(p=>pathClear(p,x=>roadClear(x,3))))throw Error('six-metre emergency courtyard corridor missing');
// Physical 22x18 m tower footprint with 6m central shared gallery,
// two independent stair cores and lift lobby. Each unit is a distinct
// rectangle on a real floor; no four fake units in the original 58 m² plot.
const stairA=r(.3,7.2,2.7,10.8),stairB=r(19.3,7.2,21.7,10.8),lift=r(9.8,7.7,12.2,10.3);
const floorCore={stairs:[stairA,stairB],lift,landings:[[3.2,9],[18.8,9]],liftLanding:[9.1,9],gallery:r(.3,6,21.7,12)};
function floorTemplate(kind){
 const spans=kind==='mixed'?[[.3,8.6,'compact'],[8.8,21.7,'family']]:[[.3,7.25,'compact'],[7.45,14.55,'compact'],[14.75,21.7,'compact']];
 const units=[],paths=[];
 for(const side of ['north','south'])for(const [a,b,type] of spans){
  const room=side==='north'?r(a,.3,b,6):r(a,12,b,17.7),width=b-a;
  const gross=rectArea(room),net=gross-(type==='family'?6:4)-1.5,capacity=type==='family'?4:2;
  if(net<capacity*12||width<(type==='family'?10.5:6.5))throw Error('uninhabitable proposed room');
  const entry=[(a+b)/2,side==='north'?6:12],galleryPoint=[entry[0],side==='north'?6.9:11.1];
  const insideGallery=p=>within(p,floorCore.gallery)&&![stairA,stairB,lift].some(b=>within(p,[b[0]-.25,b[1]-.25,b[2]+.25,b[3]+.25]));
  const y=side==='north'?6.9:11.1;
  for(const landing of [...floorCore.landings,floorCore.liftLanding]){
   const route=[landing,[landing[0],y],galleryPoint];
   if(!pathClear(route,insideGallery,.1))throw Error('stairs/lift route blocked');
   paths.push({type,side,from:landing,to:entry,metres:length(route)+Math.abs(galleryPoint[1]-entry[1])})
  }
  // Each compact home has one bedroom, living/kitchen and bathroom; each
  // family home two bedrooms. All fit separate physical zones inside
  // the footprint. No claim of a furnished official private room.
  const [x0,y0,x1,y1]=room,entryY=side==='north'?y1:y0;
  const bathroom=side==='north'?r(x1-2.1,y0,x1,y0+2):r(x1-2.1,y1-2,x1,y1);
  const bedrooms=type==='family'?[r(x0,y0+.3,x0+3.1,y0+3.2),r(x0+3.3,y0+.3,x0+6.4,y0+3.2)]:[r(x0,y0+.3,x0+3,y0+3.2)];
  units.push({slot:units.length+1,type,rectangle:room,entry,proposedCapacity:capacity,grossAreaM2:gross,habitableM2:net,bathroom,bedrooms,actualRegistered:false});
 }
 return {kind,units,paths,unitCount:units.length,capacity:units.reduce((n,u)=>n+u.proposedCapacity,0),commonGallery:floorCore.gallery,stairCores:floorCore.stairs,liftCore:lift};
}
const floorTemplates={mixed:floorTemplate('mixed'),compact:floorTemplate('compact')};
export function urbanFloorTemplates(){return floorTemplates}
export function proposeUrbanSuperblock(map,{district,parentSettlement,anchor,surveyedAnchor=null,i,j,storeys=12,designSettlementKind,designSettlementPopulation}={}){
 if(!district||!parentSettlement||!anchor||!valid(i)||!valid(j)||![6,8,12].includes(storeys)||!valid(designSettlementPopulation)||designSettlementPopulation<1000||!['town','satellite'].includes(designSettlementKind))return null;
 const x=i*840,y=originY(j),inner=[x,y,x+1680,y+1440],oldKeys=[];
 for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
  const p=tileCenter(i+dx,j+dy),t=map.at(...p);
  if(!oldVacant(t)||t.key!==blockKey(i+dx,j+dy)||districtAtKm(project(...p))!==district)return null;
  oldKeys.push(t.key)
 }
 const atCorners=[[inner[0]+12,inner[1]+12],[inner[2]-12,inner[1]+12],[inner[0]+12,inner[3]-12],[inner[2]-12,inner[3]-12]];
 if(atCorners.some(p=>districtAtKm(project(...p))!==district||!inland(...project(...p))))return null;
 if(!noSurveyedRoad([x/pixelsPerKm,y/pixelsPerKm,(x+1680)/pixelsPerKm,(y+1440)/pixelsPerKm]))return null;
 const at=map.at(...tileCenter(anchor.i,anchor.j));if(!at||at.water||at.lake||at.network?.tunnel||!onRoad(at,...roadIntersection(at)))return null;
 const from=roadIntersection(at),roads=[],surveyedRoads=[];
 const directSurveyed=Number.isInteger(at.roadTier)&&at.roadTier>=0&&at.roadTier<=2;
 const surveyTile=directSurveyed?at:surveyedAnchor?map.at(...tileCenter(surveyedAnchor.i,surveyedAnchor.j)):null;
 const surveyValid=surveyTile&&Number.isInteger(surveyTile.roadTier)&&surveyTile.roadTier>=0&&surveyTile.roadTier<=2;
 for(const [gate,ii,jj] of [['south',i,j+2],['north',i+1,j-1]]){
  const t=map.at(...tileCenter(ii,jj));if(!t||t.water||t.lake||t.network?.tunnel)continue;
  const to=roadIntersection(t),route=oldRoadPath(map,from,to,inner,district);
  if(!route)continue;
  const boundary=gate==='south'?[x+420,y+1440+1]:[x+1260,y-1];
  if(!pathClear([to,boundary],p=>!within(p,inner)&&districtAtKm(project(...p))===district&&onRoad(map.at(...p),...p)&&!blocker('street',...p,map,false),12))continue;
  roads.push({gate,oldRoadRoute:route,actualConnectionMetres:(length(route)+length([to,boundary]))*metres,sourceKind:directSurveyed?'surveyed-retained-road':'existing-local-grid'});
  if(surveyValid){
   const sfrom=roadIntersection(surveyTile),long=directSurveyed?route:oldRoadPath(map,sfrom,to,inner,district);
   if(long)surveyedRoads.push({gate,oldRoadRoute:long,actualConnectionMetres:(length(long)+length([to,boundary]))*metres,tier:surveyTile.roadTier});
  }
 }
 if(!roads.length)return null;
 const towers=towerBoxes.map((b,n)=>{
  const left=n%2===0,door=[left?b[2]:b[0],(b[1]+b[3])/2],foot=[door[0]+(left?1.5:-1.5),door[1]];
  const route=[[35,30],[35,door[1]],foot];if(!pathClear(route,p=>roadClear(p,.25)))throw Error('courtyard tower route blocked');
  return {proposalId:parentSettlement+'/superblock/'+i+'-'+j+'/tower-'+(n+1),footprintMeters:b,footprintM2:rectArea(b),storeys,lobbyFloor:1,roofUtilityFloor:storeys,dwellingFloors:Array.from({length:storeys-2},(_,k)=>k+2),doorMeters:door,approachMeters:foot,physicalDoorWorld:[x+door[0]*px,y+door[1]*px],courtyardPathMetres:length(route),registeredUnits:0}
 });
 return {district,parentSettlement,designSettlementKind,designSettlementPopulation,gradeStoreys:storeys,proposalId:parentSettlement+'/superblock/'+i+'-'+j,i,j,localRoadGridTilesRequiringReview:oldKeys,siteInnerWorld:inner,siteAreaKm2:.0042,
  planningAreaIncludingPerimeterKm2:.0168,towers,floorTemplates:['mixed','compact'],roadConnections:roads,surveyedRoadConnections:surveyedRoads,nationalConnectorPending:surveyedRoads.length===0,plannedInternalCorridors:corridorPaths,
  verifiedExistingSurveyedRoadNotIntersected:true,requiresLocalProceduralRoadReconfigurationApproval:true,requiresParcelOwnershipAndLandUseApproval:true,
  existingRoadsChanged:0,registeredUnits:0,constructed:false,formalPopulationWrites:0};
}
