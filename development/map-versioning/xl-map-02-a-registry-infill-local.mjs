// Internal verification of the original mounted public-use source cohort.
// Inputs are externally pinned, locally retained owner review artifacts.
// No detailed catalogue is included here, published, or inferred as rights.
import {createHash} from 'node:crypto';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {width,originY} from '../../site/city2d-region.js';
import {blockKey,metre} from '../../site/city2d-grid.js';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hashBytes=x=>createHash('sha256').update(x).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fail=m=>{throw Error(m)},point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rectangle=p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[2]>0&&p[3]>0;
const columns=['id','districtId','sourceUse','sourceFrame','sourceSettlementId','originalFootprint','originalMarker','originalFacing','originalCollisionRect','sourceMapRightsAssigned','originalGeometryDigest'];
const categories=['education','healthcare','office','retail'];
const auth={localOnly:true,publicationApproved:false,externalDisclosureApproved:false,formalWriteAuthorized:false,activationEligible:false,actualLandRights:null,actualCapacity:null};
export function verifyOriginalPublicMapGeometry(r,{map,tile,lot,stop,locator,measureOriginalNonresidential}){
 const f=r.sourceFrame,measured=measureOriginalNonresidential(lot);
 if(!tile||tile.key!==f.tileKey||tile.x!==f.x||tile.y!==f.y||!lot||lot.site||lot.use!==r.sourceUse||lot.facing!==r.originalFacing||!stop||
    !same([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],r.originalFootprint)||
    !same(stop.slice(0,2),r.originalMarker)||!same(stop[4]??null,r.originalCollisionRect)||map.at(...r.originalMarker)?.key!==f.tileKey||
    measured?.id!==r.id||measured.use!==r.sourceUse||measured.footprintM2!==r.originalFootprint[2]*r.originalFootprint[3]/metre**2||
    measured.verifiedGrossM2!==null||measured.verifiedUsableM2!==null||measured.verifiedOperatingCapacity!==null)fail('Actual original mounted map public geometry or D measure mismatch');
 const boundary=locator.checkRectangle({rectangle:r.originalFootprint,declaredDistricts:[r.districtId]});
 const entrance=locator.locatePoint(r.originalMarker),lotCenter=locator.locatePoint([tile.x+lot.u,tile.y+lot.v-lot.footprint/2]);
 if(!boundary.strictContainmentVerified||entrance.status!=='unique-candidate-district'||entrance.districtId!==r.districtId||lotCenter.status!=='unique-candidate-district'||lotCenter.districtId!==r.districtId)fail('Original public source outside exact district');
 return measured;
}
export function originalPublicMapPairRecords(r){
 const common={id:r.id,category:r.sourceUse,districtIds:[r.districtId],districtCoverage:'mapped-district'};
 return [{...common,kind:'building',geometry:{type:'Rectangle',frame:'world-units',coordinates:[...r.originalFootprint]},evidenceStatus:'source-map-geometry'},
   {...common,kind:'public-entrance',geometry:{type:'Point',frame:'world-units',coordinates:[...r.originalMarker]},evidenceStatus:'source-map-marker'}];
}
export function verifyOriginalMountedInfillRow(r,{spec,scope,seen,currentRegistry,pin,map,locator,measureOriginalNonresidential,readDOriginalSource}){
   const f=r?.sourceFrame;
   if(!spec||!scope.has(r.districtId)||typeof r.id!=='string'||seen.has(r.id)||!categories.includes(r.sourceUse)||
      r.status!=='original-map-only-public-use-pair-absent-A-owner-review-required'||r.sourceMapRightsAssigned!==false||r.publicationApproved!==false||
      r.sourceOnly!==true||r.candidateOnly!==true||r.originalMapOnlyBuilding!==true||r.formalWriteAuthorized!==false||r.activationEligible!==false||r.constructionEligible!==false||
      ['actualLandRights','actualServiceOperation','actualDoorAccessPermission','actualRoadClearance','actualResidentialAddress'].some(k=>r[k]!==null)||
      r.existingA?.buildingRecordDigest!==null||r.existingA?.entranceRecordDigest!==null||!same(r.existingA?.knownKinds,[])||
      !f||!point(f.offset)||!f.offset.every(n=>Number.isInteger(n)&&n>=-1&&n<=1)||f.offset.every(n=>n===0)||
      f.i!==spec.i+f.offset[0]||f.j!==spec.j+f.offset[1]||r.sourceSettlementId!==spec.source||f.tileKey!==blockKey(f.i,f.j)||
      !rectangle(r.originalFootprint)||!point(r.originalMarker)||
      hash(Object.fromEntries(columns.slice(0,-1).map(k=>[k,r[k]])))!==r.originalGeometryDigest)fail('Original local mounted public source receipt mismatch');
   if(currentRegistry.inspectId({...pin,id:r.id})||currentRegistry.readObject({...pin,kind:'building',id:r.id})||currentRegistry.readObject({...pin,kind:'public-entrance',id:r.id}))fail('Original stable ID already present in selected archive');
   const center=[f.i*width+width/2,originY(f.j)+220],tile=map.at(...center),lot=tile?.lots?.find(x=>x.plotId===r.id),stop=tile?.stops?.[r.id];
   if(tile?.districtSettlement?.id!==r.sourceSettlementId||tile.districtSettlement?.district!==r.districtId||tile.districtSettlement?.rightsAssigned!==false||lot?.districtSettlement!==r.sourceSettlementId)fail('Actual original mounted map public geometry or D measure mismatch');
   const measured=verifyOriginalPublicMapGeometry(r,{map,tile,lot,stop,locator,measureOriginalNonresidential});
   const d=readDOriginalSource({districtId:r.districtId,id:r.id,sourceGeometryDigest:r.originalGeometryDigest});
   if(!d||d.sourceDistrictId!==r.districtId||d.sourceTileKey!==f.tileKey||d.sourceUse!==r.sourceUse||d.sourceGeometryDigest!==r.originalGeometryDigest||
      d.sourceSettlementId!==r.sourceSettlementId||!same(d.sourceFootprintRectWorld,r.originalFootprint)||d.originalDoorId!==r.id||d.originalDoorVerified!==true||
      d.originalMapOnlyRightsAssigned!==false||d.actualLandRights!==null||d.actualPublicAccessPermission!==null||
      d.existingEnvelope&&(!same(d.existingEnvelope.originalMarkerWorld,r.originalMarker)||d.existingEnvelope.face!==r.originalFacing))fail('Exact separate D original source archive mismatch');
 return measured.footprintM2;
}
export function adaptOriginalMountedInfillLocalSources({manifest,map,currentRegistry,sourcePin,catalogueText,summaryText,safeHeaderText,safeSummaryText,
  verifyOwnerSource,measureOriginalNonresidential,readDOriginalSource}={}){
 if(typeof map?.at!=='function'||typeof currentRegistry?.pin!=='function'||typeof verifyOwnerSource!=='function'||typeof measureOriginalNonresidential!=='function'||typeof readDOriginalSource!=='function')fail('Explicit B/D original local source providers required');
 const pin=currentRegistry.pin();
 if(pin.world!==manifest?.world||pin.revision!==manifest.sourceRevision||pin.manifestDigest!==manifest.manifestDigest||
    sourcePin?.sourceRevision!==pin.revision||sourcePin?.registryDigest!==pin.registryDigest||sourcePin?.manifestDigest!==pin.manifestDigest||
    !/^[a-f0-9]{40}$/.test(sourcePin?.bOwnerCommit??'')||!/^[a-f0-9]{40}$/.test(sourcePin?.dOwnerCommit??'')||!sha(sourcePin?.dArchiveDigest))fail('Exact original A/B/D local source pins required');
 for(const [bytes,expected] of [[catalogueText,sourcePin.catalogueFileDigest],[summaryText,sourcePin.summaryFileDigest],[safeHeaderText,sourcePin.safeHeaderFileDigest],[safeSummaryText,sourcePin.safeSummaryFileDigest]]){
   if(typeof bytes!=='string'||!sha(expected)||hashBytes(bytes)!==expected)fail('Local original source owner file pin mismatch');
 }
 const raw=JSON.parse(catalogueText),summary=JSON.parse(summaryText),header=JSON.parse(safeHeaderText),summaryHeader=JSON.parse(safeSummaryText);
 const originalPin={sourceRevision:pin.revision,manifestDigest:pin.manifestDigest,registryDigest:pin.registryDigest};
 if(raw.scope!=='original-mounted-map-only-public-use-source-pairs-absent-A32-owner-review-required'||raw.publicationApproved!==false||raw.formalWriteAuthorized!==false||
    !same(raw.sourcePin,originalPin)||raw.records?.length!==1328||raw.missingPairCount!==1328||
    header.publicationApproved!==false||header.formalWriteAuthorized!==false||header.sourcePairCount!==1328||!same(header.sourcePin,originalPin)||
    !same(header.columns,columns)||hash(raw)!==header.sourceCatalogueDigest||hash(raw.records.map(r=>columns.map(k=>r[k])))!==header.recordSetDigest||
    !same(summary.sourcePin,originalPin)||!same(summaryHeader.sourcePin,originalPin)||hash(summary)!==summaryHeader.sourceSummaryDigest||
    summary.formalWriteAuthorized!==false||summary.districtCount!==296||summary.targetDistrictCount!==166||summary.actualMountedFrames!==1494||
    summary.publicUseLotCount!==1494||summary.unverifiedPublicLotCount!==0||summary.missingPairCount!==1328||summary.rows?.length!==296||
    verifyOwnerSource({sourcePin:{...sourcePin},sourceCatalogueDigest:header.sourceCatalogueDigest,recordSetDigest:header.recordSetDigest,sourceSummaryDigest:summaryHeader.sourceSummaryDigest})!==true)fail('Local original B owner aggregate receipt unverified');
 const districtIds=new Set(manifest.shards.map(s=>s.shardId)),scope=new Set(summary.rows.filter(r=>r.scopeTarget).map(r=>r.districtId));
 if(districtIds.size!==296||new Set(summary.rows.map(r=>r.districtId)).size!==296||summary.rows.some(r=>!districtIds.has(r.districtId))||scope.size!==166)fail('Original nationwide district coverage mismatch');
 const specs=new Map(districtInfillSites.map(s=>[s.district,s])),locator=createCandidateBoundaryLocator(manifest);
 const seen=new Set(),seenFrames=new Set(),districtCounts=new Map(),counts=Object.fromEntries(categories.map(k=>[k,0])),exactSources=[];
 let originalFootprintM2=0;
 for(const r of raw.records){
   const f=r.sourceFrame,footprintM2=verifyOriginalMountedInfillRow(r,{spec:specs.get(r.districtId),scope,seen,currentRegistry,pin,map,locator,measureOriginalNonresidential,readDOriginalSource});
   seen.add(r.id);seenFrames.add(f.tileKey);districtCounts.set(r.districtId,(districtCounts.get(r.districtId)??0)+1);
   counts[r.sourceUse]++;originalFootprintM2+=footprintM2;
   exactSources.push(...originalPublicMapPairRecords(r));
 }
 if(seen.size!==1328||seenFrames.size!==1328||districtCounts.size!==166||[...districtCounts.values()].some(n=>n!==8)||
    categories.some(k=>summary.missingUseCounts[k]!==counts[k]))fail('Incomplete independent original public source cohort');
 const catalogue={owner:'B-D-original-mounted-infill-source-review',scope:'local-map-only-public-use-no-publication-approval',sourceCommit:sourcePin.bOwnerCommit,sourceRevision:manifest.sourceRevision,records:exactSources};
 const normalized=createPublicMapRegistry({manifest,catalogues:[catalogue],verifyCatalogue:c=>c===catalogue});
 const records=exactSources.map(r=>normalized.readObject({...normalized.pin(),kind:r.kind,id:r.id}));
 if(records.some(r=>!r||r.status!=='source-record'))fail('Original public registry normalization failed');
 // Only aggregate and integrity pins are intended for external reporting;
 // records are the local review input to the existing immutable writer.
 const receipt={scope:'independently-verified-original-mounted-public-source-local-review',sourcePin:{...sourcePin},sourceCatalogueDigest:header.sourceCatalogueDigest,
   recordSetDigest:header.recordSetDigest,sourceSummaryDigest:summaryHeader.sourceSummaryDigest,sourcePairCount:seen.size,sourceDistrictCount:districtCounts.size,
   frameCount:seenFrames.size,recordCount:records.length,counts,originalFootprintM2,normalizedRecordsDigest:hash(records.map(r=>[r.kind,r.recordDigest])),...auth};
 return {records,receipt:{...receipt,receiptDigest:hash(receipt)}};
}
