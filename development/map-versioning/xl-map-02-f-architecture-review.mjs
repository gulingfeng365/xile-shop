// Original F scene + A registry + source-owner C/D candidate views.
// No new building templates, rights, physical placement or capacity models.
import {createHash} from 'node:crypto';
import {metre} from '../../site/city2d-grid.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),num=n=>Number.isFinite(n)&&n>=0;
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const within=(a,b)=>rect(a)&&rect(b)&&a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const round=x=>Math.round(x*1000)/1000;
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const commit=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
function sourceRecord(registry,pin,kind,id,district){
 const r=registry.readObject({...pin,kind,id});
 return r?.status==='source-record'&&same(r.districtIds,[district])&&sha(r.recordDigest)?r:null;
}
function floorProjection(f){
 if(!f||!Number.isSafeInteger(f.level)||!num(f.widthM)||!num(f.depthM)||f.widthM<=0||f.depthM<=0||
  !['grossM2','roomM2','equipmentM2','commonM2'].every(k=>num(f[k]))||Math.abs(f.widthM*f.depthM-f.grossM2)>1e-5||
  Math.abs(f.roomM2+f.equipmentM2+f.commonM2-f.grossM2)>1e-5||!Array.isArray(f.rooms))return null;
 const rooms=f.rooms.map(x=>({use:x.use,rectangle:[x.rect?.x,x.rect?.y,x.rect?.w,x.rect?.h],areaM2:x.areaM2}));
 if(rooms.some(x=>typeof x.use!=='string'||!num(x.areaM2)||!rect(x.rectangle)||x.rectangle[0]<-1e-6||x.rectangle[1]<-1e-6||
     x.rectangle[0]+x.rectangle[2]>f.widthM+1e-6||x.rectangle[1]+x.rectangle[3]>f.depthM+1e-6))return null;
 return {level:f.level,widthM:f.widthM,depthM:f.depthM,grossM2:f.grossM2,roomM2:f.roomM2,equipmentM2:f.equipmentM2,commonM2:f.commonM2,rooms};
}
function dProjection(result,{q,index,building,record,lot,blockKey}){
 const p=result?.plan,placement=result?.placement,face=p?.existingEnvelope?.face,world=record.geometry.coordinates;
 const localWidth=['E','W'].includes(face)?world[3]/metre:world[2]/metre,localDepth=['E','W'].includes(face)?world[2]/metre:world[3]/metre;
 if(result?.scope!=='isolated-plan-building-v1'||result.districtId!==q.districtId||result.revision!==q.revision||
  result.archiveDigest!==index.archiveDigest||result.buildingId!==building.buildingId||result.formalWriteAuthorized!==false||
  result.actualWalkabilityVerified!==false||!p||p.id!==lot.id||p.originalDoorId!==lot.id||p.sourceTileKey!==blockKey||
  p.sourceDistrictId!==q.districtId||!['N','S','E','W'].includes(face)||p.actualOperatingCapacity!==null||p.actualFunctionalFit!==null||p.constructionEligible!==false||
  !same(p.sourceFootprintRectWorld,record.geometry.coordinates)||!same(p.existingEnvelope?.originalMarkerWorld??p.originalMarkerWorld,lot.door)||
  Math.abs(p.existingEnvelope.widthM-localWidth)>1e-5||Math.abs(p.existingEnvelope.depthM-localDepth)>1e-5)return null;
 const raw=placement==='existing-envelope'&&p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:placement==='unplaced-alternative'&&p.unplacedAlternative?p.unplacedAlternative.levelPlans:null;
 if(!raw?.length)return null;
 const floors=raw.map(floorProjection),envelope=placement==='existing-envelope'?p.existingEnvelope:p.unplacedAlternative;
 if(floors.some(x=>!x||x.widthM>envelope.widthM+1e-5||x.depthM>envelope.depthM+1e-5))return null;
 const floorSummaries=floors.map(({rooms,...f})=>({...f,roomCount:rooms.length}));
 return {scope:'D-owner-candidate-only',archiveKind:index.archiveKind,archiveDigest:index.archiveDigest,programme:p.programme,placement,
  existingEnvelope:{widthM:p.existingEnvelope.widthM,depthM:p.existingEnvelope.depthM,face},floors:floorSummaries,
  unplacedDimensions:placement==='unplaced-alternative'?{widthM:p.unplacedAlternative.widthM,depthM:p.unplacedAlternative.depthM,areaM2:p.unplacedAlternative.areaM2}:null,
  sourceFailures:(p.failures??[]).map(f=>({level:f.level,reason:f.reason})),actualFunctionalFit:null,actualOperatingCapacity:null,formalConstructionEligible:false};
}
function projectHousing(c,view,record,door){
 if(!c||!record||c.actualAvailable!==null||c.mayActivate!==false||!same(c.sourceRect,record.geometry.coordinates)||!same(c.sourceEntrance,door)||
  !Number.isSafeInteger(c.sourceFloorCount)||!Number.isSafeInteger(c.candidateFloorCount)||c.candidateFloorCount<0||
  !['review-only-candidate-envelope','no-verified-candidate-envelope'].includes(c.candidateGeometryStatus))return null;
 if(c.candidateRect!==null&&!rect(c.candidateRect)||c.candidateGeometryStatus==='review-only-candidate-envelope'&&(!rect(c.candidateRect)||c.candidateFloorCount===0||!Number.isSafeInteger(c.observedConflictFloors)||c.observedConflictFloors<0||c.observedConflictFloors>c.candidateFloorCount)||
   c.candidateGeometryStatus==='no-verified-candidate-envelope'&&(c.candidateRect!==null||c.candidateFloorCount!==0||c.observedConflictFloors!==null))return null;
 return {scope:'C-public-candidate-building-v1',districtId:view.district,buildingId:c.id,sourceRevision:view.sourcePins.mapRevision,
  sourceCommit:view.sourcePins.C,archiveDigest:view.archiveDigest,districtDigest:view.districtDigest,projectionDigest:view.projectionDigest,
  sourceRectangle:c.sourceRect,originalDoor:c.sourceEntrance,sourceFloorCount:c.sourceFloorCount,candidateRectangle:c.candidateRect,
  candidateFloorCount:c.candidateFloorCount,geometryConflictFloors:c.observedConflictFloors,candidateGeometryStatus:c.candidateGeometryStatus,
  actualAvailable:null,activationEligible:false};
}
export function createFArchitectureReader({registry,getCurrentRegistry=()=>registry,dOwners=[],readC=null}={}){
 if(!registry||!Array.isArray(dOwners)||dOwners.some(o=>!commit(o.sourceCommit)||!sha(o.archiveManifestDigest)||typeof o.readDistrictIndex!=='function'||typeof o.readBuildingPlan!=='function'))throw Error('explicit source owner readers required');
 const pin=registry.pin(),current=()=>same(getCurrentRegistry()?.pin(),pin);
 const readArchitecture=async function(authority,{row,aPin,role=null}={}){
  if(!row||!current()||pin.revision!==aPin?.sourceRevision||pin.manifestDigest!==aPin?.manifestDigest)throw Error('stale architecture registry pin');
  const id=row.districtId,sourceLots=row.geometryBlocks.flatMap(g=>g.lots.map(l=>({lot:l,block:g}))),objects=[],unknown=[];
  let cView=null;
  if(typeof readC==='function'){
   try{const candidate=await readC(authority,{districtId:id,aPin});
    const {projectionDigest,...core}=candidate??{};
    if(candidate?.scope==='public-residential-candidate-envelope-summary-v1'&&candidate.district===id&&candidate.sourcePins?.mapRevision===aPin.sourceRevision&&
       commit(candidate.sourcePins?.C)&&sha(candidate.archiveDigest)&&sha(candidate.districtDigest)&&hash(core)===projectionDigest&&candidate.actualAvailable===null&&candidate.mayActivate===false&&
       Array.isArray(candidate.rows)&&new Set(candidate.rows.map(x=>x.id)).size===candidate.rows.length&&candidate.rows.every(x=>x.district===id&&x.actualAvailable===null&&x.mayActivate===false))cView=candidate;
   }catch{}
  }
  const dIndexes=[];
  for(const owner of dOwners){
   const q={world:'YD',revision:aPin.sourceRevision,manifestDigest:aPin.manifestDigest,mapShardDigest:row.shardDigest,districtId:id,archiveManifestDigest:owner.archiveManifestDigest};
   let index=null;try{index=await owner.readDistrictIndex(authority,q);}catch{}
   if(index?.scope==='isolated-plan-index-v1'&&index.districtId===id&&index.revision===q.revision&&sha(index.archiveDigest)&&index.formalWriteAuthorized===false)
    dIndexes.push({owner,q,index});
  }
  for(const {lot,block} of sourceLots){
   const r=sourceRecord(registry,pin,'building',lot.id,id);
   if(!r||r.geometry?.type!=='Rectangle'||r.geometry.frame!=='world-units'||!rect(r.geometry.coordinates)){
    unknown.push({id:lot.id,reason:'A-public-footprint-unverified'});continue;
   }
   const collision=rect(lot.collisionFootprint)?[block.x+lot.collisionFootprint[0],block.y+lot.collisionFootprint[1],...lot.collisionFootprint.slice(2)]:null;
   const road=row.blocks.find(b=>b.blockKey===block.key)?.sourceDoorStatus?.find(x=>x.id===lot.id)?.status??'unknown';
   const entrance=sourceRecord(registry,pin,'public-entrance',lot.id,id);
   const footprint=r.geometry.coordinates,insideCollision=within(footprint,collision);
   const source={id:lot.id,blockKey:block.key,localScene:true,use:lot.use,name:lot.name,footprint,collisionRectangle:collision,footprintAreaM2:round(footprint[2]*footprint[3]/metre**2),
    door:lot.door,sourceLevels:lot.levels,sourceRegistryDigest:r.recordDigest,entranceRegistryExact:!!entrance&&same(entrance.geometry?.coordinates,lot.door),
    sourceDoorRoadEdgeStatus:road,insideCollision,actualOccupancy:null};
   const dCandidates=[];
   for(const {owner,q,index} of dIndexes){
    const building=index.buildings?.find(x=>x.buildingId===lot.id);if(!building)continue;
    for(const placement of ['existing-envelope','unplaced-alternative']){
     if(!(placement==='existing-envelope'?building.existingLevels:building.unplacedLevels)?.length)continue;
     let result=null;try{result=await owner.readBuildingPlan(authority,{...q,buildingId:lot.id,placement});}catch{}
     const candidate=dProjection(result,{q,index,building,record:r,lot,blockKey:block.key});
     if(candidate)dCandidates.push({...candidate,sourceCommit:owner.sourceCommit,archiveManifestDigest:owner.archiveManifestDigest});else unknown.push({id:lot.id,reason:'D-candidate-source-mismatch',placement});
    }
   }
   const housing=lot.use==='residential'&&cView?projectHousing(cView.rows.find(c=>c.id===lot.id),cView,r,lot.door):null;
   const linkedNodes=row.candidates.flatMap(c=>{
    if(c.serviceDoor.id===lot.id)return [{candidateId:c.id,status:c.doorPath.status,distanceM:c.doorPath.distanceM,scenario:'source-primary'}];
    const alt=c.primaryClosure.alternatives.find(x=>x.serviceDoor.id===lot.id);
    return alt?[{candidateId:c.id,status:alt.status,distanceM:alt.route?.distanceM??null,scenario:'hypothetical-primary-closure'}]:[];
   });
   const reviewConditions={retainOriginalFootprint:true,retainOriginalDoor:true,retainOriginalCollision:true,
    visualEnvelopeReviewEligible:insideCollision&&road==='local-road-edge'&&dCandidates.some(p=>p.placement==='existing-envelope'),
    unplacedNeedsParcelAndRights:dCandidates.some(p=>p.placement==='unplaced-alternative'),actualParcelRights:null,actualUtilities:null,actualServiceAccess:null,actualCapacity:null};
   objects.push({source,dCandidates,housing,linkedNodes,reviewConditions,activationEligible:false});
  }
  // A real district C candidate outside this 3x3 window is not moved into
  // it. Keep its original public rectangle for the separate inset only.
  if(cView)for(const c of cView.rows.filter(c=>c.candidateRect&&!sourceLots.some(x=>x.lot.id===c.id))){
   const r=sourceRecord(registry,pin,'building',c.id,id);
   if(!r||r.geometry?.type!=='Rectangle'||!same(r.geometry.coordinates,c.sourceRect)){unknown.push({id:c.id,reason:'C-outside-window-registry-unverified'});continue;}
   const housing=projectHousing(c,cView,r,c.sourceEntrance);if(!housing)continue;
   const entrance=sourceRecord(registry,pin,'public-entrance',c.id,id);
   const source={id:c.id,blockKey:null,localScene:false,use:'residential',name:null,footprint:c.sourceRect,collisionRectangle:null,
    footprintAreaM2:round(c.sourceRect[2]*c.sourceRect[3]/metre**2),door:c.sourceEntrance,sourceLevels:c.sourceFloorCount,sourceRegistryDigest:r.recordDigest,
    entranceRegistryExact:!!entrance&&same(entrance.geometry?.coordinates,c.sourceEntrance),sourceDoorRoadEdgeStatus:'unknown-outside-local-window',insideCollision:null,actualOccupancy:null};
   objects.push({source,dCandidates:[],housing,linkedNodes:[],reviewConditions:{retainOriginalFootprint:true,retainOriginalDoor:true,retainOriginalCollision:true,
    visualEnvelopeReviewEligible:false,unplacedNeedsParcelAndRights:true,actualParcelRights:null,actualUtilities:null,actualServiceAccess:null,actualCapacity:null},activationEligible:false});
  }
  if(!current())throw Error('stale architecture registry pin');
  return {scope:'F-architecture-source-candidate-comparison-v1',districtId:id,registryPin:pin,role,sourceDigest:row.sourceDigest,
   dSources:dIndexes.map(({owner,index})=>({sourceCommit:owner.sourceCommit,archiveKind:index.archiveKind,archiveManifestDigest:owner.archiveManifestDigest,archiveDigest:index.archiveDigest})),
   cSource:cView?{sourcePins:cView.sourcePins,archiveDigest:cView.archiveDigest,districtDigest:cView.districtDigest,projectionDigest:cView.projectionDigest,publicRows:cView.rows.length}:null,
   objects,unknown,coverage:{sourceLots:sourceLots.length,registryBuildings:objects.filter(o=>o.source.localScene).length,outsideWindowCandidates:objects.filter(o=>!o.source.localScene).length,dCandidateBuildings:objects.filter(o=>o.dCandidates.length).length,
    cSourceRows:objects.filter(o=>o.housing).length,cCandidateBuildings:objects.filter(o=>o.housing?.candidateRectangle).length},actualConstruction:null,formalCapacity:null,activationEligible:false};
 };
 readArchitecture.readFloor=async function(authority,{row,aPin,role,buildingId,registryRecordDigest,archiveManifestDigest,archiveDigest,placement,level}={}){
  // Recheck current original registry, actual candidate membership and
  // owner archive scope before invoking the original D SVG renderer.
  if(!row||!current()||pin.revision!==aPin?.sourceRevision||pin.manifestDigest!==aPin?.manifestDigest)throw Error('stale architecture registry pin');
  const block=row.geometryBlocks.find(g=>g.lots.some(l=>l.id===buildingId)),lot=block?.lots.find(l=>l.id===buildingId);
  const record=sourceRecord(registry,pin,'building',buildingId,row.districtId),owner=dOwners.find(o=>o.archiveManifestDigest===archiveManifestDigest);
  if(!lot||!record||record.recordDigest!==registryRecordDigest||record.geometry?.type!=='Rectangle'||!rect(record.geometry.coordinates)||
    !owner||typeof owner.readBuildingFloor!=='function'||!['existing-envelope','unplaced-alternative'].includes(placement)||!Number.isSafeInteger(level)||level<1)throw Error('unverified source architecture floor');
  const q={world:'YD',revision:aPin.sourceRevision,manifestDigest:aPin.manifestDigest,mapShardDigest:row.shardDigest,districtId:row.districtId,
   archiveManifestDigest,buildingId,placement,level,format:'svg'};
  const index=await owner.readDistrictIndex(authority,q),building=index?.buildings?.find(x=>x.buildingId===buildingId);
  if(index?.scope!=='isolated-plan-index-v1'||index.districtId!==row.districtId||index.revision!==aPin.sourceRevision||index.archiveDigest!==archiveDigest||
    !building||!(placement==='existing-envelope'?building.existingLevels:building.unplacedLevels)?.includes(level))throw Error('stale source architecture floor');
  const p=dProjection(await owner.readBuildingPlan(authority,q),{q,index,building,record,lot,blockKey:block.key});
  if(!p?.floors.some(f=>f.level===level))throw Error('unverified original D candidate floor');
  const f=await owner.readBuildingFloor(authority,q);
  if(!current()||f?.scope!=='isolated-plan-floor-v1'||f.districtId!==row.districtId||f.revision!==aPin.sourceRevision||f.archiveDigest!==archiveDigest||
   f.buildingId!==buildingId||f.originalDoorId!==buildingId||f.placement!==placement||f.level!==level||f.format!=='svg'||
   f.placedInActualMap!==false||f.actualWalkabilityVerified!==false||f.actualOperatingCapacity!==null||f.formalWriteAuthorized!==false||
   typeof f.payload!=='string'||!f.payload.startsWith('<svg')||f.payload.length>200000)throw Error('stale or unverified D floor SVG');
  // Return exactly D's owner representation; never generate an alternative
  // room layout or interpret SVG as an actual building.
  return {scope:'F-D-owner-floor-svg-v1',districtId:row.districtId,registryRecordDigest,buildingId,archiveManifestDigest,archiveDigest,placement,level,
   svg:f.payload,svgDigest:createHash('sha256').update(f.payload).digest('hex'),placedInActualMap:false,formalCapacity:null,activationEligible:false};
 };
 return Object.freeze(readArchitecture);
}
