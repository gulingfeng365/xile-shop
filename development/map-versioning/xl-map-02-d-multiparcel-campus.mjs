// XL-MAP-02 §4A.4: independent unplaced multi-building campus alternatives.
// Original source room programme is conserved; local campus geometry is NOT
// a world placement or approval to occupy any neighbouring land/street.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {width,originY,column,row} from '../../site/city2d-region.js';
import {createExplicitProgrammeFloorPlan,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
import {specializedProgrammes} from './xl-map-02-d-specialized-programmes.mjs';
import {programmes} from './xl-map-02-d-programme.mjs';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const EPS=1e-6, metre=24, SPINE=6, GAP=4;
const area=r=>r[2]*r[3],sum=(r,f)=>r.reduce((n,x)=>n+f(x),0);
const close=(a,b)=>Math.abs(a-b)<=EPS;
const overlap=(a,b)=>Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0])>EPS&&Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])>EPS;
const groups=new Map();
const teaching=new Set(['classroom','general-classroom','teaching-seminar','seminar','graduate-seminar','research-seminar','technical-teaching-workshop','general-science-lab','science-lab','teaching-lab','research-laboratory','technical-classroom','digital-learning','research-workroom','graduate-workroom','laboratory']);
const teachingProgrammes=['primary-school','lower-secondary-school','upper-secondary-school','vocational-school','university','masters-institute','doctoral-research-institute'];
for(const p of teachingProgrammes)groups.set(p,{type:'education-campus',classify:r=>teaching.has(r.use)?'teaching-research':'student-public-support'});
groups.set('hospital-outpatient-and-ward',{type:'hospital-campus',classify:r=>['patient-room','nurse-station','clean-utility','dirty-utility'].includes(r.use)?'ward-support':'outpatient-diagnostic'});
groups.set('multi-tenant-shopping-centre',{type:'commercial-campus',classify:r=>r.use==='tenant-sales-A'?'tenant-A':r.use==='tenant-sales-B'?'tenant-B':'shared-customer-logistics'});
groups.set('manufacturing-workshop',{type:'industrial-campus',logistics:true,classify:r=>['warehouse','loading'].includes(r.use)?'warehouse-loading':'production-workshop'});
groups.set('freight-logistics-terminal',{type:'logistics-campus',logistics:true,classify:r=>['stock','loading'].includes(r.use)?'stock-loading':'freight-handling'});
groups.set('terminal',{type:'rail-passenger-campus',classify:r=>r.use==='waiting'||r.use==='platform-access'?'passenger-hall':'service-baggage'});
groups.set('airport',{type:'air-passenger-campus',classify:r=>r.use==='waiting'?'passenger-hall':'checkin-baggage-support'});
const selectedFloors=p=>p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative?.levelPlans;
function originalProgramme(p){return specializedProgrammes[p.programme]??programmes[p.programme]}
function createCampusDesign(p){
 const g=groups.get(p.programme),source=selectedFloors(p),spec=originalProgramme(p);
 if(!g||!source?.length||!spec||p.actualOperatingCapacity!==null||p.constructionEligible!==false)return null;
 const genuineRooms=source.flatMap(f=>f.rooms.filter(r=>r.use!=='equipment').map(r=>({...r,sourceLevel:f.level}))).sort((a,b)=>a.sourceLevel-b.sourceLevel||a.sourceIndex-b.sourceIndex);
 if(!genuineRooms.length||new Set(genuineRooms.map(r=>r.candidateRoomId)).size!==genuineRooms.length)return null;
 const sourceFunctionalM2=sum(genuineRooms,r=>r.areaM2),sourceEquipmentM2=sum(source,f=>f.equipmentM2),sourceCommonM2=sum(source,f=>f.commonM2),sourceGrossM2=sum(source,f=>f.grossM2),templateCommonM2=sum(spec,f=>f.commonM2);
 if(!close(sourceFunctionalM2+sourceEquipmentM2+sourceCommonM2,sourceGrossM2))return null;
 const banks=new Map();for(const r of genuineRooms){const key=g.classify(r);banks.set(key,[...(banks.get(key)??[]),r]);}
 if(banks.size<2)return null;
 let offset=GAP;const buildings=[],mappings=[];
 for(const [key,rooms] of [...banks].sort(([a],[b])=>a.localeCompare(b))){
  const virtualId='xl-cand-campus:'+p.id+':'+key,levels=[];
  for(let i=0;i<rooms.length;i+=7){
   const chunk=rooms.slice(i,i+7),fraction=sum(chunk,r=>r.areaM2)/sourceFunctionalM2,equipmentM2=sourceEquipmentM2*fraction,commonM2=templateCommonM2*fraction;
   const spaces=chunk.map(r=>({use:r.use,areaM2:r.areaM2,basis:r.basis,reference:r.reference??null}));
   levels.push({level:levels.length+1,spaces,commonM2,equipmentM2,grossM2:sum(spaces,r=>r.areaM2)+commonM2+equipmentM2});
  }
  const design=createExplicitProgrammeFloorPlan({id:virtualId,doorMapped:false},{key:p.programme+':campus:'+key,specs:levels,logisticsCorridor:g.logistics===true});
  const alternative=design?.unplacedAlternative;if(!alternative||alternative.levelPlans.some(f=>!validateFloorGeometry(f)))return null;
  const rectangle=[offset,SPINE+GAP,alternative.widthM,alternative.depthM],door=[offset+alternative.levelPlans[0].entry.x,SPINE+GAP];
  const route=[[0,SPINE/2],[door[0],SPINE/2],door];
  for(const f of alternative.levelPlans)for(const r of f.rooms.filter(r=>r.use!=='equipment')){
   const sourceRoom=rooms[(f.level-1)*7+r.sourceIndex];if(!sourceRoom||sourceRoom.use!==r.use||!close(sourceRoom.areaM2,r.areaM2))return null;
   mappings.push({sourceCandidateRoomId:sourceRoom.candidateRoomId,campusCandidateRoomId:r.candidateRoomId,buildingId:virtualId,sourceLevel:sourceRoom.sourceLevel,candidateLevel:f.level,use:r.use,areaM2:r.areaM2});
  }
  buildings.push({candidateBuildingId:virtualId,functionalGroup:key,localFootprintM:rectangle,localEntranceM:door,localInternalRouteM:route,levelPlans:alternative.levelPlans,actualPlacement:null,actualVerticalRouteVerified:null});
  offset+=alternative.widthM+GAP;
 }
 if(mappings.length!==genuineRooms.length||new Set(mappings.map(m=>m.sourceCandidateRoomId)).size!==genuineRooms.length)return null;
 const W=offset,H=Math.max(...buildings.map(b=>b.localFootprintM[1]+b.localFootprintM[3]))+GAP;
 // Internal walk/emergency reserve is a candidate strip, not a public street.
 // Short orthogonal access necks explicitly bridge each building entrance.
 const spine=[0,0,W,SPINE],accessNecks=buildings.map(b=>[b.localEntranceM[0]-1.2,SPINE,2.4,GAP]);
 const boxes=buildings.map(b=>b.localFootprintM),groundParts=[spine,...accessNecks,...boxes];
 if(groundParts.some((a,i)=>groundParts.slice(i+1).some(b=>overlap(a,b))))return null;
 const floorPlans=buildings.flatMap(b=>b.levelPlans),candidateFunctionalM2=sum(floorPlans,f=>f.roomM2),candidateEquipmentM2=sum(floorPlans,f=>f.equipmentM2),candidateCommonM2=sum(floorPlans,f=>f.commonM2),candidateGrossM2=sum(floorPlans,f=>f.grossM2);
 const buildingGroundM2=sum(boxes,area),internalAccessM2=area(spine)+sum(accessNecks,area),unallocatedLocalReserveM2=W*H-buildingGroundM2-internalAccessM2;
 if(!close(candidateFunctionalM2,sourceFunctionalM2)||!close(candidateEquipmentM2,sourceEquipmentM2)||!close(candidateFunctionalM2+candidateEquipmentM2+candidateCommonM2,candidateGrossM2)||unallocatedLocalReserveM2<-EPS)return null;
 const core={scope:'unplaced-multi-building-campus-design-v1',sourceBuildingId:p.id,sourceProgramme:p.programme,campusType:g.type,localCampusRectangleM:[0,0,W,H],
  buildings,roomMappings:mappings,localAccessSpineM:spine,localAccessNecksM:accessNecks,localExternalEntrancesM:[{candidateId:'primary-local-entry',point:[0,SPINE/2],originalDoorMappingRequiresOwner:true},{candidateId:'secondary-local-entry',point:[W,SPINE/2],originalRoadConnectionRequiresOwner:true}],
  sourceReference:{functionalM2:sourceFunctionalM2,equipmentReserveM2:sourceEquipmentM2,commonM2:sourceCommonM2,grossM2:sourceGrossM2,templateRequiredCommonM2:templateCommonM2},
  campusCandidate:{functionalM2:candidateFunctionalM2,equipmentReserveM2:candidateEquipmentM2,buildingCommonM2:candidateCommonM2,buildingGrossM2:candidateGrossM2,buildingGroundM2,internalAccessM2,unallocatedLocalReserveM2,campusEnvelopeM2:W*H,additionalBuildingCommonM2:candidateCommonM2-sourceCommonM2},
  conservation:{allOriginalCandidateFunctionalRoomsMappedOnce:true,functionalAreaPreserved:true,equipmentReserveAreaPreserved:true,buildingGrossAreaReconciles:true,localGroundAreaReconciles:true,noOverlappingBuildingsOrAccessParts:true},
  placement:null,actualLandRights:null,actualRoadCapacity:null,actualOperatingCapacity:null,constructionEligible:false,formalWriteAuthorized:false};
 return {...core,digest:h(core)};
}
function manifest(json,digest,revision,kind){
 if(!hex(digest)||sha(json)!==digest)throw Error('source manifest digest mismatch');
 const m=JSON.parse(json),districts=territories.filter(t=>t.tier==='district');
 if(m.mapRevision!==revision||(m.archiveKind??'baseline')!==kind||m.districts.length!==296||!m.completeNationalScope||new Set(m.districts.map(r=>r.districtId)).size!==296||districts.some(d=>!m.districts.some(r=>r.districtId===d.id&&r.cityId===d.parentId&&hex(r.digest))))throw Error('source manifest scope mismatch');
 return new Map(m.districts.map(r=>[r.districtId,r]));
}
function nearbySource(map,p,record,locator){
 if(!record||record.id!==p.id||record.tileKey!==p.sourceTileKey||JSON.stringify(record.footprintRectWorld)!==JSON.stringify(p.sourceFootprintRectWorld))return null;
 const original=map.at(record.i*width+300,originY(record.j)+200),marker=original?.stops?.[p.id],lot=original?.lots?.find(l=>l.plotId===p.id);
 if(!lot||JSON.stringify([original.x+lot.u-lot.w/2,original.y+lot.v-lot.footprint,lot.w,lot.footprint])!==JSON.stringify(p.sourceFootprintRectWorld))return null;
 if(original?.key!==p.sourceTileKey||!Array.isArray(marker)||JSON.stringify(marker.slice(0,2))!==JSON.stringify(record.originalDoorWorld))return null;
 const plots=[];
 for(const [di,dj] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
  const i=record.i+di,j=record.j+dj,t=map.at(i*width+300,originY(j)+200);
  for(const l of t?.lots??[]){
   if(typeof l.plotId!=='string'||!Number.isFinite(l.w)||!Number.isFinite(l.footprint)||l.w<=0||l.footprint<=0)continue;
   const rect=[t.x+l.u-l.w/2,t.y+l.v-l.footprint,l.w,l.footprint],districtId=districtAtKm(project(rect[0]+rect[2]/2,rect[1]+rect[3]/2))??null;
   plots.push({sourcePlotId:l.plotId,sourceTileKey:t.key,sourceRectWorld:rect,sourceUse:l.use??null,sourceSiteDesignation:l.site??null,sourceDistrictId:districtId,strictBoundaryStatus:districtId&&locator?locator.checkRectangle({rectangle:rect,declaredDistricts:[districtId]})?.strictContainmentVerified===true:null,actualParcelBoundary:null,actualLandRights:null,availableParcel:null});
  }
 }
 return {originalBuildingId:p.id,originalDoorWorld:marker.slice(0,2),sourceTileKey:original.key,originalFootprintRectWorld:p.sourceFootprintRectWorld,observedNeighbourPlots:plots,observedNeighbourDigest:h(plots),scope:'original-local-map-geometry-not-cadastral-availability'};
}
// The callbacks are read-only original owner interfaces; no guessed parcel
// boundaries or permission are accepted and the A/B verification is injected.
export function reviewCampusPlacement(candidate,{readParcelOwner,checkComponents,readRoadOwner,verifyOwnerReceipt}={}){
 const {digest,...core}=candidate??{};
 if(!hex(digest)||h(core)!==digest||core.placement!==null)return null;
 const reject=reason=>({candidateDigest:digest,sourceBuildingId:core.sourceBuildingId,status:'blocked',reason,placement:null,actualLandRights:null,actualOperatingCapacity:null,constructionEligible:false,formalWriteAuthorized:false});
 if(!readParcelOwner||!checkComponents||!readRoadOwner||!verifyOwnerReceipt)return reject('original-parcel-and-road-owner-evidence-missing');
 const parcel=readParcelOwner(candidate);
 if(!parcel||parcel.candidateDigest!==digest||parcel.sourceNeighbourDigest!==core.sourceContext.observedNeighbourDigest||verifyOwnerReceipt(parcel,'parcel',candidate)!==true)return reject('parcel-owner-receipt-unverified');
 // Only original owner supplied world frames may be reviewed. The
 // geometric adapter itself makes no rights or availability inference.
 if(!Array.isArray(parcel.components)||parcel.verifiedActualParcelBoundaries!==true||parcel.verifiedGroundCoverage!==true||parcel.candidateReviewOnly!==true)return reject('parcel-owner-boundary-or-coverage-unverified');
 const componentReview=inspectCampusComponentTopology(candidate,{localOriginWorld:parcel.localOriginWorld,componentDistricts:parcel.components,checkComponents});
 if(!componentReview)return reject('component-owner-receipt-mismatch');
 const {components,topology,externalEntrances}=componentReview;
 if(components.length!==parcel.components.length||components.some(c=>JSON.stringify(c.rectangle)!==JSON.stringify(parcel.components.find(p=>p.componentId===c.componentId)?.rectangle)))return reject('component-owner-receipt-mismatch');
 if(!componentReview.originalDoorPreserved)return reject('original-door-not-preserved');
 if(!componentReview.candidateTopologyVerified)return reject('A-component-topology-unverified');
 const road=readRoadOwner({candidate,components,topology,externalEntrances});
 if(!road||road.candidateDigest!==digest||verifyOwnerReceipt(road,'road',candidate)!==true||road.originalRoadPreserved!==true||road.neighbourCollisionFree!==true||road.bothExternalEntrancesVerified!==true||road.internalAccessVerified!==true)return reject('B-road-and-neighbour-evidence-unverified');
 return {...reject('formal-land-rights-and-activation-approval-still-required'),status:'review-only-components-verified',reviewComponents:components,actualLandRights:null,placement:null};
}
// Pure adapter to A's committed shared topology reader. A caller-supplied
// local-to-world frame is an inspection request, NOT a generated allocation.
// All source owner land/road receipts remain separate, and no original
// footprint replacement is implied by a geometric pass.
export function inspectCampusComponentTopology(candidate,{localOriginWorld:origin,componentDistricts,checkComponents}={}){
 const {digest,...core}=candidate??{};
 if(!hex(digest)||h(core)!==digest||core.placement!==null||!Array.isArray(origin)||origin.length!==2||origin.some(v=>!Number.isFinite(v))||!Array.isArray(componentDistricts)||typeof checkComponents!=='function')return null;
 const local=[...core.buildings.map(b=>[b.candidateBuildingId,b.localFootprintM,'building']),['internal-spine',core.localAccessSpineM,'walkway'],...core.localAccessNecksM.map((r,i)=>['access-neck-'+i,r,'walkway'])];
 if(componentDistricts.length!==local.length||new Set(componentDistricts.map(c=>c.componentId)).size!==local.length)return null;
 const components=local.map(([componentId,[x,y,w,h],role])=>({componentId,role,sourceObjectId:core.sourceBuildingId,rectangle:[origin[0]+x*metre,origin[1]+y*metre,w*metre,h*metre],declaredDistricts:componentDistricts.find(c=>c.componentId===componentId)?.declaredDistricts}));
 if(components.some(c=>!c.declaredDistricts?.length))return null;
 const externalEntrances=core.localExternalEntrancesM.map(e=>e.point.map((v,i)=>origin[i]+v*metre)),primary=externalEntrances[0],original=core.sourceContext.originalDoorWorld;
 const originalDoorPreserved=primary.every((v,i)=>close(v,original[i]));
 const declaredDistricts=[...new Set(components.flatMap(c=>c.declaredDistricts))].sort();
 const topology=originalDoorPreserved?checkComponents({components,declaredDistricts,connectivity:'independent',originalEntrance:original,candidateEntrance:original,originalFootprint:null,entrancePolicy:'declared-district-only'}):null;
 const verified=topology?.candidateTopologyVerified===true&&topology.pin?.revision===core.sourceRevision&&topology.pin?.manifestDigest===core.boundaryManifestDigest&&topology.originalDoorPreserved===true&&topology.formalTopologyVerified===false;
 return {scope:'campus-component-frame-inspection-only-v1',candidateDigest:digest,components,externalEntrances,originalDoorPreserved,candidateTopologyVerified:verified,topology,originalFootprintReplacementRequiresOwner:true,actualLandRights:null,actualRoadAccess:null,placement:null,constructionEligible:false,formalWriteAuthorized:false};
}
export async function buildCampusCandidateIndex({map,survey,revision,baseManifestJson,baseManifestDigest,specializedManifestJson,specializedManifestDigest,readArchive,boundaryLocator,writeDistrict}={}){
 const base=manifest(baseManifestJson,baseManifestDigest,revision,'baseline'),special=manifest(specializedManifestJson,specializedManifestDigest,revision,'specialized-additive');
 if(boundaryLocator&&(!hex(boundaryLocator.manifestDigest)||boundaryLocator.revision!==revision))throw Error('boundary owner pin mismatch');
 if(!survey||survey.districts?.length!==296||typeof readArchive!=='function')throw Error('original survey missing');
 const districts=[];
 for(const d of survey.districts){
  const refs=[['baseline',base.get(d.district)],['specialized-additive',special.get(d.district)]],plans=new Map();
  for(const [kind,ref] of refs){
   const a=readDistrictArchive(await readArchive({kind,districtId:d.district,digest:ref.digest}),ref.digest);
   if(!a||a.districtId!==d.district||a.mapRevision!==revision||a.plans.length!==ref.buildingCount+(ref.legacyInteractionCount??0))throw Error('district archive mismatch '+d.district);
   for(const p of a.plans)if(groups.has(p.programme))plans.set(p.id,p);
  }
  const byId=new Map(d.buildings.map(r=>[r.id,r])),candidates=[],unresolved=[],fitExisting=[];
  for(const p of plans.values()){
   if(p.existingEnvelopeGeometryFits===true){fitExisting.push(p.id);continue}
   const rect=p.sourceFootprintRectWorld,sourceRecord=byId.get(p.id)??(p.sourceKind==='supplemental-original-registry'&&rect?{id:p.id,tileKey:p.sourceTileKey,footprintRectWorld:rect,originalDoorWorld:p.originalMarkerWorld,i:column(rect[0]+rect[2]/2),j:row(rect[1]+rect[3]/2)}:null);
   const design=createCampusDesign(p),context=design&&nearbySource(map,p,sourceRecord,boundaryLocator);
   if(!design||!context){unresolved.push({sourceBuildingId:p.id,programme:p.programme,reason:design?'original-source-context-unverified':'multi-building-programme-packing-unverified'});continue}
   const {digest,...fields}=design,core={...fields,sourceRevision:revision,sourceDistrictId:d.district,boundaryManifestDigest:boundaryLocator?.manifestDigest??null,sourceArchivePins:refs.map(([kind,r])=>({kind,digest:r.digest})),sourceContext:context};
   const candidate={...core,digest:h(core)};
   candidates.push(candidate);
  }
  const core={scope:'campus-candidate-district-v1',districtId:d.district,cityId:d.city,sourceRevision:revision,formalWriteAuthorized:false,candidates,unresolved,fitExisting,actualAvailableLand:null,actualCapacity:null};
  const digest=h(core);await writeDistrict?.({...core,digest});
  districts.push({districtId:d.district,cityId:d.city,digest,sourceFacilities:plans.size,candidateCount:candidates.length,unresolvedCount:unresolved.length,existingEnvelopeFitCount:fitExisting.length,byType:Object.fromEntries([...new Set(candidates.map(c=>c.campusType))].map(t=>[t,candidates.filter(c=>c.campusType===t).length])),actualAvailableLand:null,actualCapacity:null});
 }
 const core={scope:'campus-candidate-national-index-v1',revision,baseManifestDigest,specializedManifestDigest,boundaryManifestDigest:boundaryLocator?.manifestDigest??null,districts,formalWriteAuthorized:false,actualAvailableLand:null,actualCapacity:null};
 return {...core,digest:h(core)};
}
export function renderCampusAlternativeSvg(c){
 const {digest,...core}=c??{};if(!hex(digest)||h(core)!==digest||c.placement!==null)return null;
 const [, ,w,hgt]=c.localCampusRectangleM,r=(q,color)=>'<rect x="'+q[0]+'" y="'+q[1]+'" width="'+q[2]+'" height="'+q[3]+'" fill="'+color+'" stroke="#233" stroke-width=".10"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Unplaced candidate campus — no approved land or roads" viewBox="-2 -4 '+(w+4)+' '+(hgt+6)+'" style="width:100%;height:auto"><title>UNPLACED CANDIDATE · no approved land or roads</title>'+r(c.localCampusRectangleM,'#f0f4eb')+r(c.localAccessSpineM,'#e7d584')+c.localAccessNecksM.map(q=>r(q,'#e7d584')).join('')+c.buildings.map(b=>r(b.localFootprintM,'#bbd5eb')+'<circle cx="'+b.localEntranceM[0]+'" cy="'+b.localEntranceM[1]+'" r=".6" fill="#28765a"/>').join('')+c.localExternalEntrancesM.map(e=>'<circle cx="'+e.point[0]+'" cy="'+e.point[1]+'" r=".8" fill="#d36"/>').join('')+'<text x="0" y="-1" font-size="1.3">UNPLACED CANDIDATE ONLY</text></svg>';
}

// Verify a public district read against the currently pinned national index.
// The national manifest must itself be pinned by the consumer.
export function readCampusCandidateDistrict({manifest,expectedManifestDigest,districtId,json}={}){
 const {digest,...m}=manifest??{};
 if(!hex(digest)||digest!==expectedManifestDigest||h(m)!==digest||m.scope!=='campus-candidate-national-index-v1'||m.formalWriteAuthorized!==false||m.districts?.length!==296)return null;
 const ref=m.districts.find(d=>d.districtId===districtId);
 try{
  const {digest:districtDigest,...d}=JSON.parse(json);
  if(!ref||ref.digest!==districtDigest||h(d)!==districtDigest||d.districtId!==districtId||d.sourceRevision!==m.revision||d.formalWriteAuthorized!==false||d.actualCapacity!==null||d.actualAvailableLand!==null||d.candidates.length!==ref.candidateCount)return null;
  for(const c of d.candidates){
   const {digest:cd,...cc}=c;
   if(h(cc)!==cd||c.sourceDistrictId!==districtId||c.sourceRevision!==m.revision||c.boundaryManifestDigest!==m.boundaryManifestDigest||c.placement!==null||c.actualLandRights!==null||c.actualOperatingCapacity!==null||c.formalWriteAuthorized!==false||c.constructionEligible!==false||c.buildings.some(b=>b.levelPlans.some(f=>!validateFloorGeometry(f))))return null;
  }
  return {...d,digest:districtDigest};
 }catch{return null}
}
