// Original vehicle-surface and pedestrian-native source semantics remain
// separate. The B25 finite ground results are historic and are not rewritten.
import {createHash} from 'node:crypto';
import {driveSurface,driveSurfaceSpeed} from '../../site/city2d-drive-ground.js';
import {roadCenter,onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {originalRoadGroundAt,rectilinearPhysicalGeometry} from './xl-map-02-b-physical-review.mjs';
import {screenOriginalComponentRoadGround} from './xl-map-02-b-component-ground-screen.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),exact=(r,k)=>{if(!r)return false;const {[k]:d,...body}=r;return d===hash(body);},pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),inside=(p,r)=>p[0]>=r[0]&&p[1]>=r[1]&&p[0]<=r[0]+r[2]&&p[1]<=r[1]+r[3];
const auth={sourceOnly:true,candidateOnly:true,actualLandRights:null,actualRoadClearance:null,actualVehicleSafety:null,actualPedestrianClearance:null,completeWalkVerified:false,fullRoadClearanceVerified:false,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false};
export function classifyOriginalDrivePedestrianGround(tile,p){
 if(!tile||!pt(p))return null;
 const legacy=originalRoadGroundAt(tile,p),vehicleSurface=driveSurface(tile,...p),x=p[0]-tile.x,y=p[1]-tile.y,center=(tile.dy||0)+280;
 // Provenance of the current original vehicle classification branch. The
 // driveSurface result itself always comes from the original implementation.
 let branch=null,proximity=null;
 if(vehicleSurface==='sidewalk'){
  if(tile.fourLane){const h=tile.streetSection?.(0,x).half??144,k=tile.streetSection?.(1,y).half??144;branch='original-four-lane-vehicle-sidewalk-band';proximity={horizontalDistance:Math.abs(y-center),verticalDistance:Math.abs(x-420),horizontalLimit:h+34,verticalLimit:k+34};}
  else if(tile.network?.spine&&Math.abs(x-420)<126&&Math.abs(x-420)>60){branch='original-spine-vehicle-sidewalk-band';proximity={verticalDistance:Math.abs(x-420),range:[60,126]};}
  else {branch='original-local-vehicle-sidewalk-band';proximity={horizontalDistance:Math.abs(y-center),verticalDistance:Math.abs(x-roadCenter(tile,y)),horizontalLimit:123,verticalLimit:94};}
 }
 const legacyConflict=!!(legacy.road||legacy.water||legacy.footway),driveSidewalkOnly=vehicleSurface==='sidewalk'&&!legacyConflict,driveSurfaceUnknown=vehicleSurface===null&&!legacyConflict;
 return {point:p,tileKey:tile.key,legacy,vehicleSurface,vehicleSpeedMultiplier:driveSurfaceSpeed(vehicleSurface),vehicleClassificationBranch:branch,vehicleBandProximity:proximity,driveSidewalkOnly,driveSurfaceUnknown,legacyConflict,conservativeSourceReviewRequired:legacyConflict||driveSidewalkOnly||driveSurfaceUnknown,actualPedestrianPavementVerified:false,actualVehicleClearanceVerified:false,...auth};
}
export function screenOriginalComponentDrivePedestrianGround(world,{originalRect,originalMarker,components,maxSamples=20000,recordSamples=false}={}){
 const old=screenOriginalComponentRoadGround(world,{originalRect,originalMarker,components,maxSamples,recordSamples:true}),{samples=[],...legacy}=old;
 if(!samples.length&&legacy.status==='candidate-components-or-marker-invalid')return {scope:'finite-original-component-drive-pedestrian-ground-review-v1',status:'candidate-source-geometry-unverified',legacy,...auth};
 const counts={paved:0,sidewalk:0,green:0,null:0,unknownTile:0,driveSidewalkOnly:0,driveSurfaceUnknown:0},witnesses={},rows=[];
 for(const s of samples){const t=world.at(...s.point),v=t?.key!==undefined?classifyOriginalDrivePedestrianGround(t,s.point):null;if(v){if(v.tileKey!==s.tileKey||v.legacy.road!==s.road||v.legacy.footway!==s.footway||v.legacy.water!==s.water)throw Error('historic physical-ground sample changed');
   counts[String(v.vehicleSurface)]++;if(v.driveSidewalkOnly){counts.driveSidewalkOnly++;witnesses.driveSidewalkOnly??=v;}if(v.driveSurfaceUnknown){counts.driveSurfaceUnknown++;witnesses.driveSurfaceUnknown??=v;}}
  else counts.unknownTile++;rows.push({point:s.point,tileKey:s.tileKey,addedPiece:s.addedPiece,vehicleSurface:v?.vehicleSurface??null,driveSidewalkOnly:v?.driveSidewalkOnly??null,driveSurfaceUnknown:v?.driveSurfaceUnknown??null,legacyRoad:s.road,legacyWater:s.water,legacyFootway:s.footway});
 }
 const originalConflict=legacy.road+legacy.water+legacy.footway>0,status=originalConflict?'observed-original-road-footway-water-conflict':counts.driveSidewalkOnly?'observed-original-vehicle-sidewalk-band-review-required':counts.driveSurfaceUnknown||counts.unknownTile||legacy.limited?'original-ground-semantics-unverified':'no-observed-bounded-source-conflict-never-clearance';
 return {scope:'finite-original-component-drive-pedestrian-ground-review-v1',status,legacy,counts,witnesses,sourceSampleCount:samples.length,sourceSampleDigest:hash(rows),...(recordSamples?{sourceSamples:rows}:{}),...auth};
}
function replayWitness(world,w,components,originalRect){
 if(!w||!pt(w.point)||!components.some(r=>eq(r,w.component))||!inside(w.point,w.component)||inside(w.point,originalRect))throw Error('original C sidewalk witness component or added location mismatch');
 const tile=world.at(...w.point),v=classifyOriginalDrivePedestrianGround(tile,w.point);
 if(!v||v.tileKey!==w.tileKey||v.vehicleSurface!==w.sourceDriveSurface||!!onRoad(tile,...w.point)!==w.sourceRoad||pedestrianRoadPlace(tile,...w.point)!==w.sourcePedestrianPlace||v.legacy.road!==w.independentRoad||v.legacy.water!==w.independentWater||v.legacy.footway!==w.independentFootway||!v.driveSidewalkOnly)throw Error('original C independent driving/pedestrian witness mismatch');
 return [v.point,v.tileKey,v.vehicleClassificationBranch,v.vehicleBandProximity,v.vehicleSpeedMultiplier];
}
export function reviewCurrentCDriveSidewalkEvidence(world,{rawSource,expectedC45SourceCommit,expectedC45RawSha256,index,registry,registryPin,readCurrentPins}={}){
 const rawSha256=typeof rawSource==='string'||Buffer.isBuffer(rawSource)?createHash('sha256').update(rawSource).digest('hex'):null;let records;try{records=JSON.parse(rawSource);}catch{}
 if(!/^[a-f0-9]{40}$/.test(expectedC45SourceCommit??'')||!/^[a-f0-9]{64}$/.test(expectedC45RawSha256??'')||rawSha256!==expectedC45RawSha256||!Array.isArray(records)||records.length!==2||!registry?.summary(registryPin)||index?.shards?.length!==296||typeof readCurrentPins!=='function')throw Error('exact original C public input and A owner pins required');
 const sourcePin={sourceRevision:index.pin.sourceRevision,manifestDigest:index.pin.manifestDigest,registryDigest:registryPin.registryDigest},current=()=>{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)?p:null;};
 const outputs=[];
 for(const group of records){
  if(!exact(group,'reviewDigest')||group.sourcePins.sourceRevision!==sourcePin.sourceRevision||group.alternatives.length!==18||group.bases.length!==2||group.activationEligible===true||group.formalWriteAuthorized!==false)throw Error('exact C source receipt required');
  const {buildingId:id,districtId}=group,shard=index.shards.find(s=>s.districtId===districtId),p=current(),a=registry.readObject({...registryPin,id,kind:'building'}),e=registry.readObject({...registryPin,id,kind:'public-entrance'}),first=group.alternatives[0],tile=world.at(...first.originalDoor),lot=tile?.lots?.find(l=>l.plotId===id&&l.use&&!l.site);
  if(!p||!shard||p.shardDigests[districtId]!==shard.digest||!a||!e||a.status!=='source-record'||e.status!=='source-record'||!a.districtIds.includes(districtId)||!e.districtIds.includes(districtId)||!eq(a.geometry.coordinates,first.sourceRect)||!eq(e.geometry.coordinates,first.originalDoor)||!lot||!eq(tile.stops?.[id]?.slice(0,2),first.originalDoor)||!eq([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],first.sourceRect))throw Error('current original public building and entrance unverified');
  const source={...sourcePin,shardDigest:shard.digest,buildingRecordDigest:a.recordDigest,entranceRecordDigest:e.recordDigest,originalTileKey:tile.key,originalRect:first.sourceRect,originalDoor:first.originalDoor},alternatives=[];
  for(const row of group.alternatives){if(!exact(row,'alternativeDigest')||!eq(row.sourcePins,group.sourcePins)||row.buildingId!==id||row.districtId!==districtId||!eq(row.sourceRect,source.originalRect)||!eq(row.originalDoor,source.originalDoor)||row.formalWriteAuthorized!==false||row.local.sidewalkSamples!==row.local.sidewalkWitnesses.length||!rectilinearPhysicalGeometry(row.sourceRect,row.originalDoor,row.components))throw Error('current C alternative exact source geometry mismatch');
   const cWitnesses=row.local.sidewalkWitnesses.map(w=>replayWitness(world,w,row.components,row.sourceRect)),b=screenOriginalComponentDrivePedestrianGround(world,{originalRect:row.sourceRect,originalMarker:row.originalDoor,components:row.components});
   if(!eq(b.legacy,row.ground))throw Error('historic B25 ground receipt mismatch');
   alternatives.push({alternativeDigest:row.alternativeDigest,components:row.components,cOriginalWitnessCount:cWitnesses.length,cOriginalWitnessDigest:hash(cWitnesses),cOriginalWitnesses:cWitnesses,oldB25GroundStatus:row.ground.status,oldB25GroundDigest:hash(row.ground),oldB26HullStatus:row.hullClassification,newDrivePedestrianScreen:b,reviewRequired:true});
  }
  const bases=group.bases.map(b=>{const w=b.local.sidewalkWitnesses.map(w=>replayWitness(world,w,[b.rect],source.originalRect));return {sourceAlternativeId:b.sourceAlternativeId,originalCandidateRect:b.rect,cOriginalWitnessCount:w.length,cOriginalWitnessDigest:hash(w),cOriginalWitnesses:w,reviewRequired:true,oldBResultDigest:b.oldBResultDigest};});
  outputs.push({buildingId:id,districtId,source,sourceC45ReviewDigest:group.reviewDigest,sourcePins:group.sourcePins,alternatives,bases,...auth});
 }
 const finalPins=current();if(!finalPins||outputs.some(g=>finalPins.shardDigests[g.districtId]!==g.source.shardDigest))throw Error('source pin changed while reviewing');
 const body={scope:'current-C45-original-drive-sidewalk-source-semantics-observation-v1',sourcePin,sourceC45Commit:expectedC45SourceCommit,sourceC45RawSha256:rawSha256,groups:outputs,originalNewAlternativeCount:outputs.reduce((n,g)=>n+g.alternatives.length,0),cNewWitnessOccurrences:outputs.reduce((n,g)=>n+g.alternatives.reduce((n,a)=>n+a.cOriginalWitnessCount,0),0),cOldBaseWitnessOccurrences:outputs.reduce((n,g)=>n+g.bases.reduce((n,a)=>n+a.cOriginalWitnessCount,0),0),historicalB25GroundResultsChanged:false,actualOriginalMapChanged:false,...auth};return {...body,reviewDigest:hash(body)};
}

export function compactC45DriveSidewalkEvidence(report){
 if(!exact(report,'reviewDigest')||report.originalNewAlternativeCount!==36||report.cNewWitnessOccurrences!==3293||report.cOldBaseWitnessOccurrences!==34)throw Error('complete exact original C45 drive evidence required');
 const pack=w=>{if(w[2]!=='original-local-vehicle-sidewalk-band'||w[3].horizontalLimit!==123||w[3].verticalLimit!==94||w[4]!==.42)throw Error('unexpected original vehicle sidewalk source branch');return [w[0][0],w[0][1],w[1],w[3].horizontalDistance,w[3].verticalDistance];};
 const {groups,...head}=report;return {...head,scope:'current-C45-original-drive-sidewalk-durable-source-observation-v1',rawSourceReviewDigest:report.reviewDigest,cWitnessColumns:['x','y','tileKey','horizontalDistanceWorldUnits','verticalDistanceWorldUnits'],cWitnessConstants:{vehicleClassificationBranch:'original-local-vehicle-sidewalk-band',horizontalLimitWorldUnits:123,verticalLimitWorldUnits:94,vehicleSpeedMultiplier:.42},groups:groups.map(g=>({...g,alternatives:g.alternatives.map(a=>({...a,cOriginalWitnesses:a.cOriginalWitnesses.map(pack)})),bases:g.bases.map(b=>({...b,cOriginalWitnesses:b.cOriginalWitnesses.map(pack)}))}))};
}
