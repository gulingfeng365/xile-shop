// Shadow road/entrance review proposals. Exact geometry only; no stable new
// object IDs, no modification of the original stop/paint/collision/rights.
import {createHash} from 'node:crypto';
import {reviewRoadFacingDoors} from './xl-map-02-b-door-review.mjs';
import {scanWalkingSeams} from './xl-map-02-b-seams.mjs';
import {localDoorAccess} from './xl-map-02-b-access.mjs';
import {frontLayout} from '../../site/city2d-art.js';
import {blocker} from '../../site/city2d-geometry.js';
import {layout,roadCenter,onRoad,localFootwaySpan,pedestrianRoadPlace,pedestrianWalkingPenalty,parkingBays,throughLane} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {pixelsPerKm,metre,localLane} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
const model=transitSize['公交'].slice(0,2).map(v=>v/2);
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const vectors={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
const inBox=([x,y],[a,b,w,h],margin=0)=>x>=a-margin&&x<=a+w+margin&&y>=b-margin&&y<=b+h+margin;
const rect=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
function sweep(a,b,visit){
 const n=Math.max(1,Math.ceil(distance(a,b)));
 for(let i=0;i<=n;i++)if(!visit(a.map((v,k)=>v+(b[k]-v)*i/n)))return false;
 return true;
}
function oldStops(tile){
 return Object.entries(tile.stops??{}).filter(([,s])=>Array.isArray(s)&&s.length>=2&&s.slice(0,2).every(Number.isFinite)).map(([id,s])=>({id,point:s.slice(0,2)}));
}
const failed=reason=>({status:'blocked',reason,geometry:null,activationEligible:false,rightsApproved:null});
// A blocked original wall remains blocked. This tests only a possible same
// façade alternate exterior approach, not existence of a replacement aperture.
export function reviewBlockedFacadeAlternatives(world,review){
 const {id,districtId,prior}=review;
 const base={id,districtId,prior,status:'blocked',geometry:null,activationEligible:false,rightsApproved:null};
 const tile=world.at(...prior),lot=tile?.lots?.find(l=>l.plotId===id),dir=vectors[lot?.facing];
 if(!lot||!dir||!same(tile.stops?.[id]?.slice(0,2),prior))return {...base,reason:'original-door-unverified'};
 const f=frontLayout(lot).door,visualWall=[tile.x+f.x,tile.y+f.y],tangent=[dir[1],-dir[0]],stops=oldStops(tile),span=dir[0]?(lot.footprint||lot.h):lot.w;
 const b=tile.stops[id]?.[4],matched=Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&tile.boxes.some(q=>q[0]===b[0]-tile.x&&q[1]===b[1]-tile.y&&q[2]===b[2]&&q[3]===b[3]);
 const wall=matched?(dir[0]?[b[0]+(dir[0]>0?b[2]:0),visualWall[1]]:[visualWall[0],b[1]+(dir[1]>0?b[3]:0)]):visualWall;
 // Existing hard collision box can extend beyond the rendered façade.
 // Do not pierce stone or claim a new opening; start outside the actual
 // collision face only when it matches the original stop box exactly.
 if(distance(wall,visualWall)>12)return {...base,reason:'visual-and-collision-facade-diverge'};
 for(const shift of [0,-16,16,-24,24,-32,32,-48,48,-64,64]){

  if(Math.abs(shift)+12>span/2)continue;
  const alternate=wall.map((v,i)=>v+shift*tangent[i]);
  let clear=true;
  for(let n=9;n<=48&&clear;n++){
   const p=alternate.map((v,i)=>v+n*dir[i]);
   // A one-metre net wide exterior corridor, using original pedestrian
   // collision (already includes the original pedestrian hull margin).
   for(let across=-12;across<=12;across+=2){
    const q=p.map((v,i)=>v+across*tangent[i]);
    if(world.at(...q)?.key!==tile.key||district(q)!==districtId||blocker('street',...q,world,true)){clear=false;break}
   }
   if(!clear)break;
   if(pedestrianRoadPlace(tile,...p))continue;
   const footprint=rect(alternate.map((v,i)=>v+9*dir[i]-12*tangent[i]),p.map((v,i)=>v+12*tangent[i]));
   if(stops.some(s=>s.id!==id&&inBox(s.point,footprint,24)))continue;
   const copy={...tile,stops:{...tile.stops,[id]:[...p,...tile.stops[id].slice(2)]}},exit=localDoorAccess(world,copy,id);
   if(exit.status!=='local-road-edge')continue;
   const geometry={kind:'alternate-facade-exterior-corridor',wallAnchor:alternate,visualWall,physicalCollisionFace:wall,approach:p,rectangle:footprint,clearWidthMetres:1,oldDoor:prior,tileKey:tile.key};
   if(footprint[2]<=0||footprint[3]<=0)continue;
   return {...base,status:'alternate-facade-review-required',reason:'new-aperture-rights-and-building-owner-required',geometry,geometryDigest:digest(geometry),
    lotId:id,originalFacing:lot.facing,roadAccess:exit,neighborStopDigest:digest(stops),originalBuildingApertureVerified:false};
  }
 }
 return {...base,reason:'no-clear-same-facade-corridor'};
}
function crossingGeometry(world,tile,axis,along){
 if(!tile||tile.avenue||tile.water||tile.lake||tile.harbor||tile.rural||tile.network?.tunnel||tile.network?.spine||tile.place?.canal||tile.place?.promenade||tile.busCourt)return failed('unsupported-existing-street');
 const horizontal=axis==='horizontal',L=layout(tile),left=localFootwaySpan(tile,axis,along,-1),right=localFootwaySpan(tile,axis,along,1);
 if(!left||!right)return failed('no-two-painted-footways');
 const start=(left[0]+left[1])/2,end=(right[0]+right[1])/2;
 if(start>=end)return failed('invalid-existing-footway-order');
 const make=(a,b)=>horizontal?[tile.x+a,tile.y+b]:[tile.x+b,tile.y+a];
 const center=make(along,(start+end)/2),rectangle=rect(make(along-24,start),make(along+24,end)),stops=oldStops(tile);
 const districtId=district(center);
 if(!districtId||rectangle[2]<=0||rectangle[3]<=0||stops.some(s=>inBox(s.point,rectangle,24)))return failed('neighbor-stop-or-district-conflict');
 // Painted crosswalk rectangle only: preserve original paved footprint,
 // keep 2m clear across all sections and no occupied parking bays.
 const bays=parkingBays(tile);
 for(const bay of bays){
  const b=[tile.x+bay.x-bay.length/2,tile.y+bay.y-22,bay.length,44];
  if(rectangle[0]<b[0]+b[2]&&rectangle[0]+rectangle[2]>b[0]&&rectangle[1]<b[1]+b[3]&&rectangle[1]+rectangle[3]>b[1])return failed('existing-parking-bay-conflict');
 }
 let roadUnits=0;
 const crossSection=(a,central)=>{
  const spans=[localFootwaySpan(tile,axis,a,-1),localFootwaySpan(tile,axis,a,1)];
  if(spans.some(x=>!x)||start<spans[0][0]+6||start>spans[0][1]-6||end<spans[1][0]+6||end>spans[1][1]-6)return false;
  const lo=make(a,start),hi=make(a,end);
  if(pedestrianRoadPlace(tile,...lo)!==null||pedestrianRoadPlace(tile,...hi)!==null||pedestrianWalkingPenalty(tile,...lo)!==0||pedestrianWalkingPenalty(tile,...hi)!==0)return false;
  let road=0;
  const n=Math.ceil(end-start);
  if(!sweep(lo,hi,p=>{
   if(world.at(...p)?.key!==tile.key||district(p)!==districtId||blocker('street',...p,world,true)||tile.footwayRail?.some(f=>!f(p[0]-tile.x,p[1]-tile.y,8)))return false;
   if(onRoad(tile,...p))road++;
   return true;
  }))return false;
  if(road<100||road>320||n<road-1)return false;
  if(central)roadUnits=road*(end-start)/n;
  return true;
 };
 for(let shift=-24;shift<=24;shift+=2)if(!crossSection(along+shift,shift===0))return failed('cross-section-clearance-or-footway-conflict');
 // Existing road width is sampled, not inferred from proposed paint.
 // Verify the original bus-size static hull over both existing lane centres.
 // Paint changes no collision geometry or road widths; no real traffic claim.
 if(roadUnits<120||roadUnits>300)return failed('unsupported-road-width');
 const offsets=roadUnits>240?[-108,-36,36,108]:[-36,36],heading=horizontal?0:Math.PI/2;
 for(const offset of offsets)for(let s=-48;s<=48;s+=2){
  const a=along+s;
  const across=horizontal?(Math.abs(offset)===36?throughLane(tile,a,Math.sign(offset)):L.cy+offset):roadCenter(tile,a)+offset;
  const p=make(a,across),angle=offset>0?heading:heading+Math.PI;
  if(!onRoad(world.at(...p),...p)||!clearDriveHull(world,model,...p,angle))return failed('original-static-vehicle-hull-conflict');
 }
 const geometry={kind:'new-painted-crossing-review',rectangle,axis,along,tileKey:tile.key,districtId,footwayEnds:[make(along,start),make(along,end)],
   proposedNetWidthMetres:2,existingRoadWidthMetres:roadUnits/metre,retainsStaticBusWidthMetres:2*model[1]/metre,retainsExistingRoadGeometry:true};
 return {status:'shadow-crossing-geometry',geometry,geometryDigest:digest(geometry),neighborStopDigest:digest(stops),activationEligible:false,rightsApproved:null};
}
function proveWithShadowPaint(world,edge,g,maxNodes=3500){
 const {from,to}=edge,keys=new Set([from.tileKey,to.tileKey]),ds=new Set([from.districtId,to.districtId]);
 const rectangle=g?.geometry?.rectangle??null;
 const passable=(x,y)=>{
  const t=world.at(x,y),p=[x,y];
  return t&&keys.has(t.key)&&!blocker('street',x,y,world,true)&&(pedestrianRoadPlace(t,x,y)!=='road'||rectangle&&t.key===g.geometry.tileKey&&inBox(p,rectangle));
 };
 const guide=findFootPath(from.point,to.point,{width:world.w,cell:rectangle?10:8,maxNodes,passable,edgePassable:(x,y,u,v)=>sweep([x,y],[u,v],p=>passable(...p)),costAt:(x,y)=>pedestrianWalkingPenalty(world.at(x,y),x,y)});
 if(!guide?.length)return null;
 const path=[from.point,...guide,to.point].filter((p,i,a)=>!i||!same(p,a[i-1]));
 let used=0;
 for(let i=1;i<path.length;i++)if(!sweep(path[i-1],path[i],p=>{
  if(!passable(...p)||!ds.has(district(p)))return false;
  if(pedestrianRoadPlace(world.at(...p),...p)==='road')used++;
  return true;
 }))return null;
 return (rectangle?used>0:used===0)?{path,proposedPaintSamples:used,formalArrival:false}:null;
}
// Only sample actual existing road points on the rejected path. A candidate
// is returned only when the single shadow paint geometry proves the exact
// original two-door connection; no silent change to destination.
export function reviewUnmarkedRoadSeam(world,edge,{maxCrossings=48,maxNodes=3500}={}){
 if(edge.status!=='static-geometry-seam-road-approval-required'||!Number.isSafeInteger(maxCrossings)||maxCrossings<1||maxCrossings>48)return failed('not-eligible-seam');
 const existing=proveWithShadowPaint(world,edge,null,5000);
 if(existing)return {status:'existing-marked-route-candidate',route:existing,exactOriginalDoorIds:[edge.from.id,edge.to.id],geometry:null,activationEligible:false,rightsApproved:null};
 const anchors=new Map();
 for(let i=1;i<edge.path.length;i++)sweep(edge.path[i-1],edge.path[i],p=>{
  const t=world.at(...p);
  if(pedestrianRoadPlace(t,...p)==='road'){
   for(const [axis,along] of [['horizontal',p[0]-t.x],['vertical',p[1]-t.y]]){
    // Round only the proposed stripe placement, never the original stop.
    const base=Math.round(along/24)*24;
    for(const shift of [0,-48,48,-96,96,-144,144]){const n=base+shift,key=t.key+':'+axis+':'+n;
      const q=axis==='horizontal'?[t.x+n,p[1]]:[p[0],t.y+n];
      if(n<48||n>(axis==='horizontal'?840:560+t.dy)-48)continue;
      if(!anchors.has(key))anchors.set(key,{tile:t,axis,along:n,d:distance(q,edge.from.point)+distance(q,edge.to.point)});}
   }
  }
  return true;
 });
 const errors={};let attempts=0,geometryCandidates=0,firstGeometry=null;
 for(const a of [...anchors.values()].sort((a,b)=>a.d-b.d).slice(0,maxCrossings)){
  attempts++;
  const g=crossingGeometry(world,a.tile,a.axis,a.along);
  if(!g.geometry){errors[g.reason]=(errors[g.reason]??0)+1;continue}
  geometryCandidates++;
  if(!firstGeometry)firstGeometry=g;
  const route=proveWithShadowPaint(world,edge,g,maxNodes);
  if(route)return {...g,status:'shadow-paint-route-review-required',geometry:g.geometry,route,attempts,geometryCandidates,errors,
    exactOriginalDoorIds:[edge.from.id,edge.to.id],formalArrival:false,activationEligible:false,
    requires:['road-and-signal-owner','dynamic-traffic-yield','signed-static-resource-review','shard-and-neighbor-geometry-review']};
 }
 return {...(firstGeometry??failed('no-proved-single-crossing-alternative')),status:firstGeometry?'shadow-crossing-only-route-unverified':'blocked',reason:'no-proved-single-crossing-alternative',attempts,geometryCandidates,errors,exactOriginalDoorIds:[edge.from.id,edge.to.id],formalArrival:false,activationEligible:false};
}
export function surveyRoadShadowCandidates(world,boundaryLocator=null){
 const raw=reviewRoadFacingDoors(world).filter(r=>!r.candidate),facades=raw.map(r=>reviewBlockedFacadeAlternatives(world,r));
 const edges=scanWalkingSeams(world).flatMap(r=>r.edges.filter(e=>e.status==='static-geometry-seam-road-approval-required').map(e=>({row:r,edge:e})));
 const crossings=edges.map(({row,edge})=>({...reviewUnmarkedRoadSeam(world,edge),districtId:row.districtId,direction:edge.direction,originalEndpoints:{from:edge.from,to:edge.to}}));
 function attach(row){
  if(!row.geometry)return row;
  const id=row.geometry.districtId??row.districtId;
  const proof=boundaryLocator?.checkRectangle({rectangle:row.geometry.rectangle,declaredDistricts:[id]})??null;
  return {...row,shadowBoundaryEvidence:proof,activationEligible:false,status:proof&&!proof.strictContainmentVerified?'blocked':row.status,
   ...(proof&&!proof.strictContainmentVerified?{reason:'A-boundary-containment-unverified'}:{})};
 }
 return {facades:facades.map(attach),crossings:crossings.map(attach)};
}
// Format only visual review records from checked candidate geometry for A's
// existing object-delta API. IDs are local overlay IDs, NOT new formal road,
// station or building IDs; original source references remain unchanged.
export function roadShadowVisualPackage(world,report,{index,locator,transit}){
 if(index?.world!=='YD'||!index.pin||index.shards?.length!==296||typeof locator?.checkRectangle!=='function'||!Array.isArray(transit?.lines))throw new Error('A index/locator and line dependencies required');
 if(transit.snapshot?.sourceRevision!==index.pin.sourceRevision||transit.snapshot?.manifestDigest!==index.pin.manifestDigest)throw new Error('transit dependency pin mismatch');
 const shards=new Map(index.shards.map(s=>[s.districtId,s])),records=new Map(),blocked=[];
 for(const row of report.crossings){
  if(!row.geometry||row.geometry.kind!=='new-painted-crossing-review')continue;
  const g=row.geometry,id=g.districtId,shard=shards.get(id),p=[g.rectangle[0]+g.rectangle[2]/2,g.rectangle[1]+g.rectangle[3]/2],tile=world.at(...p);
  const boundary=locator.checkRectangle({rectangle:g.rectangle,declaredDistricts:[id]});
  if(!shard||tile?.key!==g.tileKey||!boundary.strictContainmentVerified||digest(oldStops(tile))!==row.neighborStopDigest||digest(g)!==row.geometryDigest){
   blocked.push({id:g.tileKey,reason:'current-boundary-or-original-source-unverified'});continue;
  }
  const deps=[...new Set([id,row.originalEndpoints.from.districtId,row.originalEndpoints.to.districtId])].sort();
  if(deps.some(d=>!shards.has(d)))throw new Error('missing candidate dependency shard');
  const sourceGeometryDigest=digest({tileKey:tile.key,x:tile.x,y:tile.y,dy:tile.dy,boxes:tile.boxes,stops:oldStops(tile),
   lots:tile.lots?.map(l=>({id:l.plotId,u:l.u,v:l.v,w:l.w,footprint:l.footprint,facing:l.facing}))});
  const overlayId='b-shadow:crossing:'+g.tileKey+':'+g.axis+':'+g.along;
  const record={id:overlayId,layer:'visual',sourceId:'block:'+g.tileKey,districtIds:[id],dependencies:deps.map(d=>({districtId:d,shardDigest:shards.get(d).digest})),
   geometry:{type:'source-geometry-ref',sourceGeometryDigest},appearance:{kind:'B-static-crossing-review-overlay',rectangle:g.rectangle,proposedNetWidthMetres:g.proposedNetWidthMetres,existingRoadWidthMetres:g.existingRoadWidthMetres,
    routeProved:!!row.route,originalDoorPairs:[row.exactOriginalDoorIds],neighborStopIds:oldStops(tile).map(s=>s.id),affectedSourceLines:transit.lines.filter(l=>l.pathDigest&&l.districtIds.some(d=>deps.includes(d))).map(l=>l.lineId),
    unknownSourceLines:transit.lines.filter(l=>!l.pathDigest).map(l=>l.lineId),shardLevelReviewOnly:true,activationEligible:false},evidenceDigest:row.geometryDigest};
  const old=records.get(overlayId);
  if(old){
   if(old.geometry.sourceGeometryDigest!==sourceGeometryDigest||old.evidenceDigest!==record.evidenceDigest)throw new Error('ambiguous shadow overlay');
   old.appearance.originalDoorPairs.push(row.exactOriginalDoorIds);
   // Affected scope grows but only for explicitly named candidate endpoints.
   const union=[...new Set(old.dependencies.concat(record.dependencies).map(d=>d.districtId))].sort();
   old.dependencies=union.map(d=>({districtId:d,shardDigest:shards.get(d).digest}));
   old.appearance.affectedSourceLines=[...new Set(old.appearance.affectedSourceLines.concat(record.appearance.affectedSourceLines))].sort();
  }else records.set(overlayId,record);
 }
 const operations=[...records.values()].map(record=>({operation:'add-visual',id:record.id,expectedObjectDigest:null,record}));
 return {operations,declaredDistricts:[...new Set(operations.flatMap(o=>o.record.dependencies.map(d=>d.districtId)))].sort(),blocked,activationEligible:false};
}
