// Non-activatable visual review of source-classifier gap bands. A painted
// candidate is not a change to navigation, collision or signal authority.
import {createHash} from 'node:crypto';
import {layout,roadSignalGround,pedestrianRoadPlace,onRoad} from '../../site/city2d-streets.js';
import {metre} from '../../site/city2d-grid.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {mapCities} from '../../site/city2d-cities.js';
import {territories} from '../../site/city2d-territories.js';
import {physicalBusWork} from '../../site/city2d-physical-bus.js';
import {readCityBusSourceSpecs} from './xl-map-02-b-transit-transfer.mjs';
import {routeSourceDigest} from './xl-map-02-b-door-bus-composition.mjs';
import {reviewRoadShadowLineImpact} from './xl-map-02-b-road-line-impact.mjs';
import {verifyOriginalNativeJunctionCrossingReceipt} from './xl-map-02-b-native-junction-crossing.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),cityByDistrict=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,t.parentId])),model=transitSize['公交'].slice(0,2).map(v=>v/2);
const auth={sourceOnly:true,candidateOnly:true,visualOnly:true,geometryChanged:false,navigationChanged:false,signalChanged:false,sourceOperationsChanged:false,originalFullRunStillUnknown:true,actualTrafficOperation:null,actualSignalPermission:null,actualSafetyReview:null,actualLandRights:null,actualRoadClearance:null,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false};
function overlaps(point,angle,rectangle){const [x,y,w,h]=rectangle;return stationaryRoadOverlap({x:point[0],y:point[1],c:Math.cos(angle),s:Math.sin(angle),halfLength:model[0],halfWidth:model[1]},{x:x+w/2,y:y+h/2,c:1,s:0,halfLength:w/2,halfWidth:h/2});}
function observations(world,tile,rectangles,signal){
 const valid=[],observed=[],range=220;let roadPoseTests=0;
 for(let x=signal.x-range;x<=signal.x+range;x+=12)for(let y=signal.y-range;y<=signal.y+range;y+=12){
  if(world.at(x,y)?.key!==tile.key||!onRoad(tile,x,y))continue;
  for(const angle of [0,Math.PI/2]){roadPoseTests++;if(!clearDriveHull(world,model,x,y,angle))continue;const p={point:[x,y],angle};valid.push(p);const hit=rectangles.map((r,i)=>overlaps(p.point,angle,r)?i:null).filter(i=>i!==null);if(hit.length)observed.push({...p,rectangleIndices:hit});}
 }
 return {scope:'bounded-original-static-bus-hull-sample-not-operation',modelHalfSize:model,sourceLatticeStepWorldUnits:12,sourceRangeWorldUnits:range,roadPoseTests,validOriginalPoseCount:valid.length,validOriginalPoseDigest:hash(valid),observedCandidateGeometryOverlapCount:observed.length,observedCandidateGeometryOverlap:observed,collisionChanged:false,actualTrafficConflict:null};
}
function routeContext(world,cityId,routeReceipts,rectangles,sourcePin,cache){
 const city=mapCities.findIndex(v=>v.id===cityId),specs=readCityBusSourceSpecs(city),results=[];
 for(const spec of specs){
  const r=routeReceipts.find(v=>v.routeKey===spec.key);if(!r||r.cityId!==cityId||r.routeSourceDigest!==routeSourceDigest(spec)||r.revision.sourceRevision!==sourcePin.sourceRevision||r.revision.manifestDigest!==sourcePin.manifestDigest||r.revision.registryDigest!==sourcePin.registryDigest)throw Error('original local bus source receipt mismatch');
  const {routeReviewDigest,...body}=r;if(hash(body)!==routeReviewDigest)throw Error('original local bus source receipt altered');
  let legs=cache.get(spec.key);if(!legs){const work=physicalBusWork(world,spec);let n=0,next=work.next();while(!next.done&&n++<30000)next=work.next();if(!next.done){work.return();throw Error('original compiler budget unknown')}legs=next.value?.legs?.map(leg=>leg.poses.map(p=>[p.x,p.y,p.angle]))??null;if(!legs||legs.length!==2||legs.some((v,i)=>hash(v)!==r.legs[i]?.sourceGeometryDigest))throw Error('original local bus path changed');cache.set(spec.key,legs);}
  const directions=legs.map((poses,direction)=>{const hits=[];for(const [poseIndex,p] of poses.entries()){const rects=rectangles.map((v,i)=>Math.abs(p[0]-v[0])<300&&Math.abs(p[1]-v[1])<300&&overlaps(p.slice(0,2),p[2],v)?i:null).filter(i=>i!==null);if(rects.length)hits.push({poseIndex,point:p.slice(0,2),angle:p[2],rectangleIndices:rects});}return {direction,sourcePoseCount:poses.length,sourceGeometryDigest:r.legs[direction].sourceGeometryDigest,sourceShardPins:r.legs[direction].shardPins,observedOverlapCount:hits.length,firstOverlap:hits[0]??null,observedOverlapDigest:hash(hits)};});
  results.push({routeKey:spec.key,routeSourceDigest:r.routeSourceDigest,routeReviewDigest,directions,sourceGeometryChanged:false,actualServiceConflict:null});
 }
 return results;
}
export function createOriginalJunctionMarkingCandidateReviewer(world,{reviewer,index,locator,transit,routeReceipts}={}){
 if(!Array.isArray(routeReceipts)||routeReceipts.length!==87||new Set(routeReceipts.map(r=>r.routeKey)).size!==87||index?.shards?.length!==296||typeof locator?.checkRectangle!=='function')throw Error('complete original route receipts and A source index required');
 const cache=new Map();
 function review(inputs){const r=inputs?.receipt,fail=reason=>({scope:'original-junction-marking-visual-review-v1',status:'unverified',reason,...auth});if(!verifyOriginalNativeJunctionCrossingReceipt(world,{...inputs,reviewer})||r.connection!==null)return fail('original-junction-gap-receipt-unverified-or-alternate-already-proven');
  const shard=index.shards.find(s=>s.districtId===r.districtId),tile=world.at(...r.sourceAnchor.point),cityId=cityByDistrict.get(r.districtId);
  if(!shard||shard.digest!==r.sourcePin.shardDigest||tile?.key!==r.tileKey||!cityId||!eq(r.stripOrdinaryAlong,[369,370,371,508,509,510,511]))return fail('original-source-geometry-or-pin-unverified');
  const signal=roadSignalGround(tile),sourceLayout=layout(tile),cross=r.sourceStripeCenterLocal;
  // Candidate geometry is a visual annotation of the full observed band,
  // not new authorized marking geometry and not injected into passability.
  const rectangles=[[tile.x+cross-12,tile.y+369,24,3],[tile.x+cross-12,tile.y+508,24,4]],bands=rectangles.map((v,i)=>{const sample=[];for(let x=0;x<=v[2];x++)for(let y=0;y<v[3];y++){const point=[v[0]+x,v[1]+y];sample.push({point,sourcePlace:pedestrianRoadPlace(tile,...point)});}if(sample.some(s=>s.sourcePlace!=='road'))throw Error('candidate no longer matches original unmarked road');return {index:i,rectangle:v,widthMetres:v[2]/metre,lengthMetres:v[3]/metre,exactObservedOriginalRoadSampleCount:sample.length,sourceRoadSampleDigest:hash(sample)};});
   if(bands.some(b=>!locator.checkRectangle({rectangle:b.rectangle,declaredDistricts:[r.districtId]}).strictContainmentVerified))return fail('original-source-district-boundary-unverified');
  const operations=bands.map(b=>{const id='b-shadow:junction-gap:'+r.tileKey+':'+r.side+':'+b.index;return {id,operation:'add-visual',expectedObjectDigest:null,record:{id,layer:'visual',sourceId:'block:'+r.tileKey,districtIds:[r.districtId],dependencies:[{districtId:r.districtId,shardDigest:r.sourcePin.shardDigest}],geometry:{type:'source-geometry-ref',sourceGeometryDigest:r.stripDigest},appearance:{kind:'B-static-crossing-review-overlay',rectangle:b.rectangle,annotationOnly:true,routeProved:false,activationEligible:false},evidenceDigest:hash([r.reviewDigest,b])}}});
  const crossCity=reviewRoadShadowLineImpact(world,{operations,transit,index}),local=routeContext(world,cityId,routeReceipts,rectangles,r.sourcePin,cache),vehicle=observations(world,tile,rectangles,signal);
  const result={scope:'original-junction-marking-visual-review-v1',status:'blocked-candidate-visual-review-only',reason:'original-road-and-traffic-safety-owner-approval-unverified',id:r.id,districtId:r.districtId,cityId,tileKey:r.tileKey,side:r.side,sourcePin:r.sourcePin,originalJunctionReviewDigest:r.reviewDigest,originalStripDigest:r.stripDigest,originalSignalContext:{signalAuthored:!!sourceLayout.signal,sourceSignalGround:signal,sourceLayoutDigest:hash(sourceLayout),actualPhase:null,actualPedestrianPermission:null},bands,vehicle,localOriginalAuthoredRoutes:local,crossCitySourceLineImpact:crossCity,visualOperations:operations,...auth};return {...result,reviewDigest:hash(result)};
 }
 return {review};
}
