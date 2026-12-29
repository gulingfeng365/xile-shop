// Source-only geometry of the 233 explicitly mounted original infill sites.
// No door identity/registration, graph traversal, traffic permission or
// formal route is inferred by these bounded adjacent-block observations.
import {createHash} from 'node:crypto';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {width,originY} from '../../site/city2d-region.js';
import {blockKey,pixelsPerKm,metre,localLane} from '../../site/city2d-grid.js';
import {layout,roadCenter,onRoad,localFootwaySpan,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {driveSurface,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {isOriginalPaintedFootway} from './xl-map-02-b-admin-road.mjs';
import {originalFootwayWorldPoint,originalFootwayLocalPoint,originalNativeRoadSide} from './xl-map-02-b-original-footway-run.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),district=p=>districtAtKm([p[0]/pixelsPerKm,p[1]/pixelsPerKm]),specs=new Map(districtInfillSites.map(s=>[s.district,s])),model=transitSize['公交'].slice(0,2).map(v=>v/2);
const auth={sourceOnly:true,candidateOnly:true,actualTrafficOperation:null,actualRoadClearance:null,actualPedestrianAccess:null,actualVehicleClearance:null,actualLandRights:null,formalArrival:false,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false,doorRouteProved:false};
function sweep(a,b,step,visit){const n=Math.max(1,Math.ceil(distance(a,b)/step));let tested=0;for(let k=0;k<=n;k++){const p=a.map((v,i)=>v+(b[i]-v)*k/n);tested++;if(!visit(p,k,n))return {ok:false,tested,firstRejected:p};}return {ok:true,tested};}
function endpoint(tile,axis,along,side){const span=localFootwaySpan(tile,axis,along,side);if(!span||span[1]-span[0]<16)return {span:span??null,points:[]};const points=[(span[0]+span[1])/2,span[0]+8,span[1]-8].filter((p,i,a)=>a.indexOf(p)===i).map(p=>originalFootwayWorldPoint(tile,axis,along,p));return {span,points};}
function footway(world,id,a,b,axis,alongA,alongB,side){
 const x=endpoint(a,axis,alongA,side),y=endpoint(b,axis,alongB,side),base={axis,side,sourceEndpointSpanA:x.span,sourceEndpointSpanB:y.span,nativeEndpointSpanWidthMetres:[x.span?(x.span[1]-x.span[0])/metre:null,y.span?(y.span[1]-y.span[0])/metre:null]};
 if(!x.points.length||!y.points.length)return {...base,status:'native-original-footway-endpoint-span-unknown',attempts:0,path:null};
 const pairs=x.points.flatMap(p=>y.points.map(q=>[p,q])).sort((a,b)=>distance(...a)-distance(...b));let attempts=0,firstRejected=null;
 for(const [p,q] of pairs){attempts++;const trace=[];const checked=sweep(p,q,1,point=>{const t=world.at(...point);if(!t||![a.key,b.key].includes(t.key)||district(point)!==id||originalNativeRoadSide(t,axis,point)!==side||!isOriginalPaintedFootway(world,point))return false;const [along,cross]=originalFootwayLocalPoint(t,axis,point),span=localFootwaySpan(t,axis,along,side);if(!span||cross<span[0]+8-1e-6||cross>span[1]-8+1e-6||pedestrianRoadPlace(t,...point)==='road')return false;if(trace.at(-1)!==t.key)trace.push(t.key);return true;});
  if(checked.ok&&eq(trace,[a.key,b.key]))return {...base,status:'static-original-same-side-native-seam-observed',attempts,path:[p,q],pathDigest:hash([p,q]),sourceSamples:checked.tested,tileTrace:trace,distanceMetres:distance(p,q)/metre,ordinaryUnmarkedRoadSamples:0};
  firstRejected??=checked.firstRejected??null;
 }
 return {...base,status:'bounded-original-native-seam-unverified',attempts,firstRejected,path:null};
}
function originalPavedCrossSection(world,id,tile,axis,along,center){
 const radius=160,good=[];for(let offset=-radius;offset<=radius;offset++){const p=originalFootwayWorldPoint(tile,axis,along,center+offset);good.push(world.at(...p)?.key===tile.key&&district(p)===id&&onRoad(tile,...p)&&driveSurface(tile,...p)==='paved');}
 if(!good[radius])return {sourceCrossSectionSamples:good.length,finitePavedWidthLowerBoundMetres:null,centerPaved:false,sourceCrossSectionDigest:hash(good)};
 let a=radius,b=radius;while(a>0&&good[a-1])a--;while(b<good.length-1&&good[b+1])b++;
 return {sourceCrossSectionSamples:good.length,centerPaved:true,contiguousPavedSampleOffsets:[a-radius,b-radius],finitePavedWidthLowerBoundMetres:(b-a)/metre,limited:a===0||b===good.length-1,sourceCrossSectionDigest:hash(good)};
}
function road(world,id,a,b,axis,alongA,alongB){
 const center=(t,n)=>axis==='horizontal'?layout(t).cy:roadCenter(t,n),offsets=[0,-localLane/2,localLane/2,-localLane/4,localLane/4],base={axis,sourceRoadCenterLocalA:center(a,alongA),sourceRoadCenterLocalB:center(b,alongB),staticBusModelHalfSize:model,sourceCrossSections:[originalPavedCrossSection(world,id,a,axis,alongA,center(a,alongA)),originalPavedCrossSection(world,id,b,axis,alongB,center(b,alongB))]};let attempts=0,completeRoadWitness=null,firstRejected=null,hullRejected=null;
 for(const offset of offsets){
  attempts++;const p=originalFootwayWorldPoint(a,axis,alongA,base.sourceRoadCenterLocalA+offset),q=originalFootwayWorldPoint(b,axis,alongB,base.sourceRoadCenterLocalB+offset),heading=Math.atan2(q[1]-p[1],q[0]-p[0]),trace=[];
  const painted=sweep(p,q,1,point=>{const t=world.at(...point);if(!t||![a.key,b.key].includes(t.key)||district(point)!==id||!onRoad(t,...point)||driveSurface(t,...point)!=='paved')return false;if(trace.at(-1)!==t.key)trace.push(t.key);return true;});
  if(!painted.ok||!eq(trace,[a.key,b.key])){firstRejected??=painted.firstRejected??null;continue;}const roadWitness={points:[p,q],sourceRoadSamples:painted.tested,tileTrace:trace,sourceOffsetWorldUnits:offset,heading,roadDigest:hash([p,q,heading])};completeRoadWitness??=roadWitness;
  // Static sampled vehicle hulls only. No dynamic collision/permission or
  // swept-body steering proof is inferred from a finite source sample.
  const hull=sweep(p,q,4,point=>clearDriveHull(world,model,...point,heading));
  if(hull.ok)return {...base,status:'static-original-painted-road-and-bounded-bus-hull-seam-observed',attempts,roadWitness,originalStaticHullSamples:hull.tested,actualVehicleOperation:null};hullRejected??=hull.firstRejected??null;
 }
 return {...base,status:completeRoadWitness?'original-painted-road-seam-observed-static-bus-hull-unverified':'original-painted-road-seam-unverified',attempts,roadWitness:completeRoadWitness,firstRejected,hullRejected,actualVehicleOperation:null};
}
export function createOriginalInfillNeighborSeamReview(world,{index,registry,registryPin,readCurrentPins}={}){
 const sh=new Map(index?.shards?.map(s=>[s.districtId,s.digest])??[]),sourcePin={sourceRevision:index?.pin?.sourceRevision,manifestDigest:index?.pin?.manifestDigest,registryDigest:registryPin?.registryDigest};
 if(sh.size!==296||specs.size!==233||!registry?.summary(registryPin)||registryPin.revision!==sourcePin.sourceRevision||registryPin.manifestDigest!==sourcePin.manifestDigest||typeof readCurrentPins!=='function')throw Error('exact original infill and current A source pins required');
 const fresh=id=>{try{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&p.shardDigests?.[id]===sh.get(id);}catch{return false;}};
 function review(id,{onDistrict}={}){
  if(!fresh(id))throw Error('current original source shard unavailable: '+id);
  const spec=specs.get(id),base={scope:'original-mounted-infill-neighbor-seam-geometry-district-v1',districtId:id,sourcePin:{...sourcePin,shardDigest:sh.get(id)}},finish=r=>({...r,districtReviewDigest:hash(r)});
  if(!spec)return finish({...base,sourceType:'non-infill-source-not-in-scope',status:'not-original-mounted-infill-spec',frames:[],seams:[],...auth});
  const frames=[],tiles=new Map();
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const i=spec.i+dx,j=spec.j+dy,key=blockKey(i,j),p=[i*width+width/2,originY(j)+220],tile=world.at(...p),mounted=tile?.key===key&&tile.districtSettlement?.id===spec.source&&tile.districtSettlement?.district===id&&tile.districtSettlement?.rightsAssigned===false&&district(p)===id;
   if(mounted)tiles.set(dx+','+dy,tile);frames.push({offset:[dx,dy],originalTileKey:mounted?key:null,sourceFrameDigest:mounted?hash([key,tile.x,tile.y,tile.dy,layout(tile),tile.network??null,tile.districtSettlement.id]):null,status:mounted?'actual-original-mounted-source-frame':'original-mounted-frame-unverified'});}
  const seams=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)for(const [axis,step] of [['horizontal',[1,0]],['vertical',[0,1]]]){
   const next=[dx+step[0],dy+step[1]];if(next[0]>1||next[1]>1)continue;const a=tiles.get(dx+','+dy),b=tiles.get(next.join(',')),common={axis,offsetA:[dx,dy],offsetB:next};
   const adjacent=a&&b&&(axis==='horizontal'?a.x+width===b.x&&a.y===b.y:a.x===b.x&&a.y+layout(a).end===b.y);
   if(!adjacent){seams.push({...common,status:'original-adjacent-source-frame-unverified',walk:[],road:null,dependency:null});continue;}
   const alongA=(axis==='horizontal'?width:layout(a).end)-24,alongB=24;
   const dependency={districtId:id,shardDigest:sh.get(id),tileKeys:[a.key,b.key],sourceFrameDigests:[frames.find(f=>eq(f.offset,[dx,dy])).sourceFrameDigest,frames.find(f=>eq(f.offset,next)).sourceFrameDigest],axis};
   const walk=[-1,1].map(side=>footway(world,id,a,b,axis,alongA,alongB,side)),roadEvidence=road(world,id,a,b,axis,alongA,alongB);
   seams.push({...common,status:'bounded-original-adjacent-source-geometry-reviewed',dependency,dependencyDigest:hash(dependency),walk,road:roadEvidence});
  }
  if(!fresh(id))throw Error('source shard changed during original seam review');
  const result=finish({...base,sourceType:'actual-original-mounted-infill',status:'original-mounted-adjacent-seam-source-observations',frames,seams,...auth});onDistrict?.(result);return result;
 }
 return {review,verifyReceipt:r=>{try{return !!r?.districtReviewDigest&&eq(review(r.districtId),r);}catch{return false;}}};
}
export function compactOriginalInfillSeamDistrict(r){
 const {districtReviewDigest,...body}=r;if(hash(body)!==districtReviewDigest)throw Error('original infill seam receipt mismatch');
 const s=r.seams,walk=s.flatMap(v=>v.walk),roads=s.map(v=>v.road).filter(Boolean),observed=walk.filter(v=>v.status==='static-original-same-side-native-seam-observed'),hull=roads.filter(v=>v.status==='static-original-painted-road-and-bounded-bus-hull-seam-observed');
 return {districtId:r.districtId,sourcePin:r.sourcePin,sourceType:r.sourceType,frameCount:r.frames.length,mountedFrameCount:r.frames.filter(v=>v.originalTileKey!==null).length,seamCount:s.length,adjacentSeams:s.filter(v=>v.dependency).length,roadEvidenceCount:roads.filter(v=>!!v.roadWitness).length,hullEvidenceCount:hull.length,sameSideWalkEvidenceCount:observed.length,walkUnknownCount:s.length*2-observed.length,allWalkSideSlots:s.length*2,walkSourceSamples:observed.reduce((n,v)=>n+v.sourceSamples,0),roadSourceSamples:roads.reduce((n,v)=>n+(v.roadWitness?.sourceRoadSamples??0),0),staticOriginalHullSamples:hull.reduce((n,v)=>n+v.originalStaticHullSamples,0),sourceRoadCrossSectionSamples:roads.reduce((n,v)=>n+v.sourceCrossSections.reduce((a,c)=>a+c.sourceCrossSectionSamples,0),0),finitePavedWidthLowerBoundRangeMetres:(()=>{const widths=roads.flatMap(r=>r.sourceCrossSections.map(c=>c.finitePavedWidthLowerBoundMetres)).filter(Number.isFinite);return widths.length?[Math.min(...widths),Math.max(...widths)]:null;})(),districtReviewDigest,...auth};
}

export function compactOriginalInfillSeamNationalSummary(report){
 if(report?.scope!=='national-original-mounted-infill-neighbor-seam-observation-v1'||report.districtCount!==296||report.mountedInfillDistrictCount!==233||report.nonInfillDistrictCount!==63||report.rows?.length!==296||new Set(report.rows.map(r=>r.districtId)).size!==296)throw Error('complete original national seam source summary required');
 const fields=['districtId','sourceType','frameCount','mountedFrameCount','seamCount','adjacentSeams','roadEvidenceCount','hullEvidenceCount','sameSideWalkEvidenceCount','walkUnknownCount','allWalkSideSlots','walkSourceSamples','roadSourceSamples','staticOriginalHullSamples','sourceRoadCrossSectionSamples','finitePavedWidthLowerBoundRangeMetres','districtReviewDigest'];
 const {rows,...head}=report;return {...head,scope:'national-original-mounted-infill-neighbor-seam-aggregate-v1',sourceSummaryDigest:hash(report),districtRowColumns:['shardDigest',...fields],districts:rows.map(r=>[r.sourcePin.shardDigest,...fields.map(k=>r[k])])};
}
