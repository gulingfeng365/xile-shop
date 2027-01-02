// Internal aggregate-only comparison of two authorized original A registries.
// Do not expose newly encountered raw source IDs, coordinates, individual
// digests, or address/geometry reconstruction. Not a migration or activation.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const kinds=['building','public-entrance','development-site','bus-stop','metro-station','rail-station','airport-terminal','ferry-terminal','bus-curb'];
const scopeIds=Array.from({length:6},(_,i)=>'YD-QL-01-D0'+(i+1));
export function compareOriginalFunctionRegistryAggregates({oldRegistry,newRegistry,oldArchiveDigest,newArchiveDigest,expectedOldPin,expectedNewPin,originalLocalReview,internalOnly=false}={}){
 if(!internalOnly||!oldRegistry||!newRegistry||!sha(oldArchiveDigest)||!sha(newArchiveDigest)||!same(oldRegistry.pin(),expectedOldPin)||!same(newRegistry.pin(),expectedNewPin)||
  expectedOldPin.registryDigest===expectedNewPin.registryDigest||expectedOldPin.revision!==expectedNewPin.revision||expectedOldPin.manifestDigest!==expectedNewPin.manifestDigest||
  originalLocalReview?.aPin.sourceRevision!==expectedOldPin.revision||originalLocalReview?.aPin.manifestDigest!==expectedOldPin.manifestDigest)throw Error('explicit original local-only same-source registry comparison required');
 function readRefs(registry,pin,districtId,kind){
  const d=registry.readDistrictPin({...pin,districtId}),kp=registry.readDistrictKindPin({...pin,districtId,kind,expectedDistrictDigest:d?.districtDigest});
  if(!d||!kp||d.activationEligible!==false||kp.activationEligible!==false)throw Error('original source district unavailable');
  const refs=[];for(let offset=0;offset<kp.total;){
   const p=registry.readDistrict({...pin,districtId,kind,offset,limit:100,expectedDistrictDigest:d.districtDigest});if(!p||p.total!==kp.total||p.offset!==offset||p.records.some(r=>r.kind!==kind||r.status!=='source-record'))throw Error('original source page mismatch');refs.push(...p.records);if(p.nextOffset===null)break;offset=p.nextOffset;}
  if(refs.length!==kp.total||new Set(refs.map(x=>x.id)).size!==refs.length)throw Error('original source pages incomplete');return {d,refs};
 }
 const rows=[];
 for(const districtId of scopeIds){
  const local=originalLocalReview.rows.find(r=>r.districtId===districtId);if(!local)throw Error('original six district scope unavailable');
  const kindsResult=[],addedCategories={};let oldD,newD,oldBuildingRefs,newBuildingRefs,oldDoorRefs,newDoorRefs;
  for(const kind of kinds){
   const a=readRefs(oldRegistry,expectedOldPin,districtId,kind),b=readRefs(newRegistry,expectedNewPin,districtId,kind),before=new Map(a.refs.map(r=>[r.id,r])),after=new Map(b.refs.map(r=>[r.id,r]));
   oldD=a.d;newD=b.d;const added=b.refs.filter(r=>!before.has(r.id)),removed=a.refs.filter(r=>!after.has(r.id)),changed=a.refs.filter(r=>after.has(r.id)&&r.recordDigest!==after.get(r.id).recordDigest),geometryChanged=changed.filter(r=>r.geometryRevision!==after.get(r.id).geometryRevision);
   if(removed.length||changed.length||geometryChanged.length)throw Error('source augmentation did not preserve every existing source record');
   const cat={};
   // Only newly present reference categories are tallied, and only local
   // inside the authorized archive. No original IDs or coordinates leave.
   for(let i=0;i<added.length;i+=100){const seg=added.slice(i,i+100),records=newRegistry.readObjects({...expectedNewPin,references:seg.map(r=>({kind,id:r.id,expectedRecordDigest:r.recordDigest}))});
    if(!records||records.length!==seg.length||records.some((v,j)=>v.id!==seg[j].id||v.recordDigest!==seg[j].recordDigest||!v.districtIds.includes(districtId)))throw Error('new original source record mismatch');
    for(const r of records)cat[r.category]=(cat[r.category]??0)+1;
   }
   kindsResult.push({kind,oldSourceCount:a.refs.length,newSourceCount:b.refs.length,newlyRegisteredSourceCount:added.length,oldSourceMissingCount:removed.length,oldSourceRecordChangedCount:changed.length,oldGeometryRevisionChangedCount:geometryChanged.length,newSourceCategoryCounts:cat});
   if(kind==='building'){oldBuildingRefs=before;newBuildingRefs=after;Object.assign(addedCategories,cat);}
   if(kind==='public-entrance'){oldDoorRefs=before;newDoorRefs=after;}
  }
  const localLots=local.geometryBlocks.flatMap(b=>b.lots.map(l=>({id:l.id,door:l.door}))),check=(registry,pin,build,door)=>({buildingIdentity:localLots.filter(r=>build.has(r.id)).length,doorIdentity:localLots.filter(r=>door.has(r.id)).length,doorExact:localLots.filter(r=>{const ref=door.get(r.id);if(!ref)return false;const o=registry.readObject({...pin,kind:'public-entrance',id:r.id,expectedRecordDigest:ref.recordDigest});return !!o&&same(o.geometry.coordinates,r.door);}).length});
  const oldLocal=check(oldRegistry,expectedOldPin,oldBuildingRefs,oldDoorRefs),newLocal=check(newRegistry,expectedNewPin,newBuildingRefs,newDoorRefs);
  rows.push({districtId,oldDistrictSourceReferenceCount:oldD.recordCount,newDistrictSourceReferenceCount:newD.recordCount,distinctLocalVisualModelCount:localLots.length,oldLocalAIdentityCounts:oldLocal,newLocalAIdentityCounts:newLocal,sourceKinds:kindsResult,newBuildingSourceCategories:addedCategories});
 }
 const core={scope:'six-district-original-A-local-aggregate-source-registration-change-only',originalSourceRevision:expectedOldPin.revision,originalMapManifestDigest:expectedOldPin.manifestDigest,oldRegistryDigest:expectedOldPin.registryDigest,newRegistryDigest:expectedNewPin.registryDigest,oldArchiveDigest,newArchiveDigest,rows,
  oldBProofPinMatchesNewRegistry:false,currentBSourceStatus:'unknown-new-registry-pin-must-be-revalidated-by-original-B-owner',originalOldBSourceEvidenceHistorical:true,
  actualNewBuildings:null,actualNewEntrances:null,actualOperationalService:null,actualEmployment:null,actualLandRights:null,formalCompleteness:false,activationEligible:false,rawNewSourceDisclosed:false};
 if(!same(oldRegistry.pin(),expectedOldPin)||!same(newRegistry.pin(),expectedNewPin))throw Error('original source registry advanced during compare');
 return {...core,aggregateDigest:hash(core)};
}
