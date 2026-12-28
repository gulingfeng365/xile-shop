// B26 separate original collision-hull provenance and hypothetical legacy
// render-margin sensitivity. Never constructs a new collision hull in source.
import {createHash} from 'node:crypto';
import {blocker} from '../../site/city2d-geometry.js';
import {onRoad} from '../../site/city2d-streets.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {localDoorAccess} from './xl-map-02-b-access.mjs';
import {createOriginalPhysicalShadow,rectilinearPhysicalGeometry} from './xl-map-02-b-physical-review.mjs';
import {screenOriginalComponentRoadGround} from './xl-map-02-b-component-ground-screen.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const inRect=([x,y],[a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h;
const contains=(a,b)=>inRect(b.slice(0,2),a)&&inRect([b[0]+b[2],b[1]+b[3]],a);
const model=transitSize['公交'].slice(0,2).map(v=>v/2);
const auth={candidateOnly:true,formalWriteAuthorized:false,activationEligible:false,actualRights:null,actualConstructionApproved:false,fullRoadClearanceVerified:false,vehicleEmergencyReviewed:false,completeWalkVerified:false};
export function readOriginalCollisionHull(tile,buildingId,originalRect,marker){
 const lot=tile?.lots?.find(l=>l.plotId===buildingId),stop=tile?.stops?.[buildingId];
 if(!lot||!eq(stop?.slice(0,2),marker)||!eq([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],originalRect))return null;
 // Exact existing R850 region/roam/rural generator formula and original
 // door's actual stop[4] collider. Require exactly one matching source box.
 const local=[lot.u-lot.w/2-9,lot.v-lot.footprint,lot.w+18,lot.footprint+7],world=[tile.x+local[0],tile.y+local[1],local[2],local[3]];
 if(!eq(stop[4],world)||tile.boxes.filter(b=>eq(b.slice(0,4),local)).length!==1)return null;
 return {buildingId,tileKey:tile.key,originalRect,marker,originalCollisionRect:world,sourceMargin:{left:9,right:9,top:0,bottom:7},stopCollisionRect:stop[4]};
}
// Exact union of axis-aligned source-margin hypotheses, using a disjoint grid
// decomposition. Not an assertion that a new orthogonal building uses this
// legacy rectangular collider or that its original owner will authorize it.
export function projectLegacyComponentMargin(components){
 if(!Array.isArray(components)||!components.length||components.length>16||components.some(r=>!rect(r)))return null;
 const expanded=components.map(([x,y,w,h])=>[x-9,y,w+18,h+7]),xs=[...new Set(expanded.flatMap(r=>[r[0],r[0]+r[2]]))].sort((a,b)=>a-b),ys=[...new Set(expanded.flatMap(r=>[r[1],r[1]+r[3]]))].sort((a,b)=>a-b),rectangles=[];
 // Merge contiguous cells horizontally and equivalent rows vertically.
 for(let j=1;j<ys.length;j++){
  let span=null;for(let i=1;i<xs.length;i++){
   const cell=[xs[i-1],ys[j-1],xs[i]-xs[i-1],ys[j]-ys[j-1]],covered=expanded.some(r=>contains(r,cell));
   if(covered){if(span)span[2]+=cell[2];else span=cell.slice();}
   if(span&&(!covered||i===xs.length-1)){const prior=rectangles.find(r=>r[0]===span[0]&&r[2]===span[2]&&r[1]+r[3]===span[1]);if(prior)prior[3]+=span[3];else rectangles.push(span);span=null;}
  }
 }
 return rectangles.length&&rectangles.length<=64?rectangles:null;
}
function auditOldPath(world,shadow,tile,shadowTile,id){
 const before=localDoorAccess(world,tile,id),after=localDoorAccess(shadow,shadowTile??tile,id),old=before.path;let tested=0,lost=0,witness=null;
 if(old){let from=before.origin;for(const to of old){const n=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])));for(let k=0;k<=n;k++){const p=from.map((v,i)=>v+(to[i]-v)*k/n);if(!blocker('street',...p,world,true)){tested++;if(blocker('street',...p,shadow,true)){lost++;witness??=p}}}from=to}}
 return {id,origin:before.origin,originalStatus:before.status,shadowStatus:after.status,originalPath:old,shadowPath:after.path,originalPathChanged:!eq(old,after.path),originalSegmentTests:tested,newOriginalPathObstructions:lost,firstObstruction:witness};
}
function vehicleProbes(world,physical,margin,bounds,physicalPieces,marginPieces){
 // Broaden to nearby original road lanes, not just candidate-adjacent
 // anchors (B24 had zero valid poses). Original painted road and complete
 // original static hull predicate both required; still not moving/emergency.
 const [x,y,w,h]=bounds,valid=[],lostPhysical=[],lostMargin=[];let painted=0;
 if((Math.floor((w+720)/12)+1)*(Math.floor((h+720)/12)+1)>20000)return null;
 const lost=(p,pieces)=>{const body={x:p.point[0],y:p.point[1],c:Math.cos(p.heading),s:Math.sin(p.heading),halfLength:model[0],halfWidth:model[1]};
  const intersectingAddedPieces=pieces.filter(([x,y,w,h])=>stationaryRoadOverlap(body,{x:x+w/2,y:y+h/2,c:1,s:0,halfLength:w/2,halfWidth:h/2}));
  return {...p,intersectingAddedPieces,sourceNativeCollisionWitness:intersectingAddedPieces.length>0};};
 for(let px=x-360;px<=x+w+360;px+=12)for(let py=y-360;py<=y+h+360;py+=12){
  const point=[px,py],t=world.at(...point);if(!t||!onRoad(t,...point))continue;
  for(const heading of [0,Math.PI/2]){painted++;if(!clearDriveHull(world,model,...point,heading))continue;
   const p={point,heading,originalTileKey:t.key};valid.push(p);
   if(!clearDriveHull(physical,model,...point,heading))lostPhysical.push(lost(p,physicalPieces));
   if(!clearDriveHull(margin,model,...point,heading))lostMargin.push(lost(p,marginPieces));
  }
 }
 return {model:'original-bus-static-hull-not-emergency',modelHalfSize:model,scope:'candidate-bounds-expanded-360-world-units',paintedPoseTests:painted,validOriginalPoses:valid,lostPhysical,lostHypotheticalMargin:lostMargin,actualEmergencyVehicleAccess:null,actualTrafficOperation:null};
}
// C search prefilter. Requires an actual original lot/marker/collider and
// exact component retention, but cannot approve rights or travel. Use only
// after the candidate's B original-ground screen has no observed conflict.
export function screenOriginalComponentBusHull(world,{buildingId,originalRect,originalMarker,components,includePoses=false}={}){
 const tile=Array.isArray(originalMarker)?world.at(...originalMarker):null,own=readOriginalCollisionHull(tile,buildingId,originalRect,originalMarker),g=rectilinearPhysicalGeometry(originalRect,originalMarker,components),marginComponents=own?projectLegacyComponentMargin(components):null,mg=own?rectilinearPhysicalGeometry(own.originalCollisionRect,originalMarker,marginComponents):null;
 if(!own||!g||!mg)return {scope:'finite-original-static-bus-hull-screen-v1',status:'original-source-or-component-hull-unverified',...auth};
 const physical=createOriginalPhysicalShadow(world,{originalTile:tile,geometry:g.bounds,additions:g.added,includeAdjacent:true}),margin=createOriginalPhysicalShadow(world,{originalTile:tile,geometry:mg.bounds,additions:mg.added,includeAdjacent:true}),v=vehicleProbes(world,physical.shadow,margin.shadow,mg.bounds,g.added,mg.added);
 if(!v)return {scope:'finite-original-static-bus-hull-screen-v1',status:'original-static-pose-screen-budget-unknown',...auth};
 const result={scope:'finite-original-static-bus-hull-screen-v1',status:v.lostPhysical.length?'observed-original-physical-hull-conflict':v.lostHypotheticalMargin.length?'observed-hypothetical-margin-hull-conflict':v.validOriginalPoses.length?'no-hull-conflict-in-bounded-original-poses':'no-valid-original-bus-hull-pose-unknown',model:v.model,validOriginalPoseCount:v.validOriginalPoses.length,paintedPoseTests:v.paintedPoseTests,lostPhysicalCount:v.lostPhysical.length,lostHypotheticalMarginCount:v.lostHypotheticalMargin.length,firstPhysicalWitness:v.lostPhysical[0]??null,firstMarginWitness:v.lostHypotheticalMargin[0]??null,...(includePoses?{vehicle:v}:{}),...auth};
 return result;
}
export function createComponentMarginReviewer(world,{baseReviewer,verifyCurrentCandidate}={}){
 if(typeof baseReviewer?.readComponentRoadGeometry!=='function'||typeof verifyCurrentCandidate!=='function')throw Error('exact original candidate and B owner review required');
 function review(q){
  const fail=reason=>({scope:'candidate-original-collision-margin-sensitivity-v1',status:'blocked',reason,requestDigest:q?.requestDigest??null,...auth});
  if(!verifyCurrentCandidate(q))return fail('current-C-candidate-unverified');
  const base=baseReviewer.readComponentRoadGeometry(q),e=base?.physicalEvidence;if(!e||base.requestDigest!==q.requestDigest||base.componentDigest!==q.componentDigest||!eq(base.originalMarker,q.originalMarker))return fail('base-B-observation-unverified');
  const tile=world.at(...q.originalMarker),own=readOriginalCollisionHull(tile,q.buildingId,q.originalRect,q.originalMarker),physicalG=rectilinearPhysicalGeometry(q.originalRect,q.originalMarker,q.components);
  if(!own||!physicalG)return fail('original-own-collision-hull-unverified');
  const marginComponents=projectLegacyComponentMargin(q.components),marginG=rectilinearPhysicalGeometry(own.originalCollisionRect,q.originalMarker,marginComponents);
  if(!marginG)return fail('hypothetical-margin-geometry-unverified');
  const physical=createOriginalPhysicalShadow(world,{originalTile:tile,geometry:physicalG.bounds,additions:physicalG.added,includeAdjacent:true}),margin=createOriginalPhysicalShadow(world,{originalTile:tile,geometry:marginG.bounds,additions:marginG.added,includeAdjacent:true});
  const marginGround=screenOriginalComponentRoadGround(world,{originalRect:own.originalCollisionRect,originalMarker:q.originalMarker,components:marginComponents,recordSamples:true}),doors=[];
  for(const d of e.doorEvidence){const sourceTile=[...physical.tiles.values()].find(v=>eq(v.stops?.[d.id]?.slice(0,2),d.point));if(!sourceTile)continue;doors.push({id:d.id,point:d.point,physical:auditOldPath(world,physical.shadow,sourceTile,physical.shadowTiles.get(sourceTile.key),d.id),hypotheticalMargin:auditOldPath(world,margin.shadow,sourceTile,margin.shadowTiles.get(sourceTile.key),d.id)});}
  const inherited=e.collisionBoxes.filter(b=>eq(b,own.originalCollisionRect)),otherBoxes=e.collisionBoxes.filter(b=>!eq(b,own.originalCollisionRect)),vehicle=vehicleProbes(world,physical.shadow,margin.shadow,marginG.bounds,physicalG.added,marginG.added),changed=doors.filter(d=>d.physical.originalPathChanged),marginChanged=doors.filter(d=>d.hypotheticalMargin.originalPathChanged);
  if(!vehicle)return fail('original-static-pose-screen-budget-unknown');
  const reason=e.roadHits||e.waterHits||e.footwayHits||otherBoxes.length||e.neighbors.length||e.doorEvidence.some(d=>d.originalPathBlocked||d.newDoorObstruction)||vehicle.lostPhysical.length?'physical-observed-static-conflict':marginGround.status==='observed-original-road-ground-conflict'||marginChanged.some(d=>d.hypotheticalMargin.newOriginalPathObstructions)||vehicle.lostHypotheticalMargin.length?'hypothetical-original-margin-conflict-requires-owner-review':changed.length?'original-local-route-witness-changed-requires-owner-review':'original-rights-topology-complete-access-unverified';
  const out={scope:'candidate-original-collision-margin-sensitivity-v1',status:'blocked-candidate-observation-only',reason,requestDigest:q.requestDigest,componentDigest:q.componentDigest,mappingDigest:q.mappingDigest,sourcePin:base.sourcePin,baseObservationDigest:base.reviewDigest,originalCollisionHull:own,inheritedOwnCollisionBoxes:inherited,otherCollisionBoxes:otherBoxes,hypotheticalMargin:{kind:'legacy-rectangular-source-margin-sensitivity-not-approved-component-collider',components:marginComponents,addedPieces:marginG.added,ground:marginGround},physical:{groundSamples:e.groundTests,roadHits:e.roadHits,waterHits:e.waterHits,footwayHits:e.footwayHits,neighbors:e.neighbors,originalLineDependencies:e.lineEvidence,unknownOriginalLinePaths:e.unknownLinePaths},doors,vehicle,originalLocalWitnessChangedIds:changed.map(d=>d.id),hypotheticalMarginChangedIds:marginChanged.map(d=>d.id),...auth};
  return {...out,reviewDigest:hash(out)};
 }
 return Object.freeze({review});
}

// Durable compact public pose evidence. All valid original static poses are
// represented as original 12-world-unit lattice cells plus exact tile/heading
// indexes; lost pose rows point to those cells and actual added-piece geometry.
export function compactComponentMarginEvidence(q,r){
 if(!r?.vehicle||r.requestDigest!==q?.requestDigest||r.componentDigest!==q.componentDigest||r.status!=='blocked-candidate-observation-only')throw Error('exact candidate margin receipt required');
 const {reviewDigest,...body}=r;if(hash(body)!==reviewDigest)throw Error('margin receipt digest mismatch');
 const v=r.vehicle,poses=v.validOriginalPoses,origin=poses.length?poses.reduce((m,p)=>[Math.min(m[0],p.point[0]),Math.min(m[1],p.point[1])],[Infinity,Infinity]):null,tileKeys=[...new Set(poses.map(p=>p.originalTileKey))].sort((a,b)=>a-b),headings=[0,Math.PI/2],index=new Map(poses.map((p,i)=>[hash(p),i]));
 const rows=poses.map(p=>{const a=(p.point[0]-origin[0])/12,b=(p.point[1]-origin[1])/12,h=headings.indexOf(p.heading);if(!Number.isInteger(a)||!Number.isInteger(b)||h<0)throw Error('pose lattice mismatch');return [a,b,h,tileKeys.indexOf(p.originalTileKey)]});
 const lost=items=>items.map(p=>{const {intersectingAddedPieces,sourceNativeCollisionWitness,...pose}=p,i=index.get(hash(pose));if(i===undefined)throw Error('lost pose lacks exact original proof');return {poseIndex:i,intersectingAddedPieces,sourceNativeCollisionWitness}});
 const {samples,...ground}=r.hypotheticalMargin.ground,pieces=r.hypotheticalMargin.addedPieces,groundRows=samples.map(s=>[...s.point,s.tileKey,pieces.findIndex(p=>eq(p,s.addedPiece)),s.road,s.water,s.footway]);
 return {scope:'candidate-original-collision-margin-durable-observation-v1',request:q,reviewDigest,baseObservationDigest:r.baseObservationDigest,sourcePin:r.sourcePin,reason:r.reason,originalCollisionHull:r.originalCollisionHull,inheritedOwnCollisionBoxes:r.inheritedOwnCollisionBoxes,otherCollisionBoxes:r.otherCollisionBoxes,physical:r.physical,doors:r.doors,originalLocalWitnessChangedIds:r.originalLocalWitnessChangedIds,hypotheticalMarginChangedIds:r.hypotheticalMarginChangedIds,hypotheticalMargin:{kind:r.hypotheticalMargin.kind,components:r.hypotheticalMargin.components,addedPieces:pieces,ground,groundSampleColumns:['x','y','originalTileKey','addedPieceIndex','road','water','footway'],samples:groundRows},
  vehicle:{model:v.model,modelHalfSize:v.modelHalfSize,scope:v.scope,paintedPoseTests:v.paintedPoseTests,origin,step:12,tileKeys,headings,poseColumns:['xStep','yStep','headingIndex','tileIndex'],validOriginalPoses:rows,lostPhysical:lost(v.lostPhysical),lostHypotheticalMargin:lost(v.lostHypotheticalMargin)},...auth};
}
