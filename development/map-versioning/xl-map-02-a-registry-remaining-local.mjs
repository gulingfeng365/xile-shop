// Complementary original B42 public-use source coverage. Local only;
// no private residential source records, detailed catalogue or publication.
import {createHash} from 'node:crypto';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {capitals} from '../../site/city2d-cities.js';
import {width,originY,region,simulate} from '../../site/city2d-region.js';
import {blockKey} from '../../site/city2d-grid.js';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {verifyOriginalMountedInfillRow,verifyOriginalPublicMapGeometry,originalPublicMapPairRecords} from './xl-map-02-a-registry-infill-local.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),bytesHash=x=>createHash('sha256').update(x).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fail=m=>{throw Error(m)},point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[2]>0&&p[3]>0;
const uses=['education','healthcare','office','retail','civic'];
const infillType='remaining-original-mounted-infill',capitalType='original-capital-neighborhood-not-infill',priorType='B41-original-infill-already-reviewed';
const capitalColumns=['id','districtId','sourceUse','sourceFrame','sourceCapitalIndex','originalFootprint','originalMarker','originalFacing','originalCollisionRect'];
const countUses=()=>Object.fromEntries(uses.map(u=>[u,0]));
const auth={localOnly:true,publicationApproved:false,externalDisclosureApproved:false,formalWriteAuthorized:false,activationEligible:false,actualLandRights:null,actualCapacity:null};
function verifyCapitalRow(r,{scope,seen,originalRegistry,originalPin,capitalSpecs,frames,map,locator,measureOriginalNonresidential,readDOriginalSource}){
 const f=r?.sourceFrame,spec=capitalSpecs.get(r?.districtId),frame=frames.get(f?.i+','+f?.j);
 if(!scope.has(r?.districtId)||!spec||!frame||typeof r.id!=='string'||seen.has(r.id)||!uses.includes(r.sourceUse)||r.sourceCapitalIndex!==spec.city||
   r.status!=='original-capital-public-use-pair-absent-A-owner-review-required'||r.originalMapOnlyBuilding!==null||Object.hasOwn(r,'sourceMapRightsAssigned')||Object.hasOwn(r,'sourceSettlementId')||
   r.publicationApproved!==false||r.sourceOnly!==true||r.candidateOnly!==true||r.formalWriteAuthorized!==false||r.activationEligible!==false||r.constructionEligible!==false||
   ['actualLandRights','actualServiceOperation','actualDoorAccessPermission','actualRoadClearance','actualResidentialAddress'].some(k=>r[k]!==null)||
   r.existingA?.buildingRecordDigest!==null||r.existingA?.entranceRecordDigest!==null||!same(r.existingA?.knownKinds,[])||
   !point(f.offset)||!f.offset.every(n=>Number.isInteger(n)&&n>=-1&&n<=1)||f.i!==spec.i+f.offset[0]||f.j!==spec.j+f.offset[1]||frame.districtId!==r.districtId||
   f.tileKey!==frame.tileKey||f.x!==frame.x||f.y!==frame.y||frame.alias!==(f.originalCoreLegacyKey===true)||
   (frame.alias?f.canonicalBlockKey!==blockKey(f.i,f.j):f.tileKey!==blockKey(f.i,f.j)||Object.hasOwn(f,'canonicalBlockKey'))||
   !rect(r.originalFootprint)||!point(r.originalMarker)||hash(Object.fromEntries(capitalColumns.map(k=>[k,r[k]])))!==r.originalGeometryDigest)fail('Original capital public source receipt mismatch');
 if(originalRegistry.inspectId({...originalPin,id:r.id})||originalRegistry.readObject({...originalPin,kind:'building',id:r.id})||originalRegistry.readObject({...originalPin,kind:'public-entrance',id:r.id}))fail('Original stable ID already present in historical source');
 const tile=map.at(f.i*width+width/2,originY(f.j)+220),lot=tile?.lots?.find(x=>x.plotId===r.id),stop=tile?.stops?.[r.id];
 if(tile?.districtSettlement||lot?.districtSettlement)fail('Original capital is not a mounted map-only settlement');
 const measured=verifyOriginalPublicMapGeometry(r,{map,tile,lot,stop,locator,measureOriginalNonresidential});
 const d=readDOriginalSource({cohort:'capital',districtId:r.districtId,id:r.id,sourceGeometryDigest:r.originalGeometryDigest});
 if(!d||d.sourceDistrictId!==r.districtId||d.sourceTileKey!==f.tileKey||d.sourceUse!==r.sourceUse||d.sourceGeometryDigest!==r.originalGeometryDigest||
    d.sourceCapitalIndex!==r.sourceCapitalIndex||!same(d.sourceFootprintRectWorld,r.originalFootprint)||d.originalDoorId!==r.id||d.originalDoorVerified!==true||
    d.originalMapOnlyRightsAssigned!==null||d.actualLandRights!==null||d.actualPublicAccessPermission!==null||
    d.existingEnvelope&&(!same(d.existingEnvelope.originalMarkerWorld,r.originalMarker)||d.existingEnvelope.face!==r.originalFacing))fail('Exact separate D original capital source archive mismatch');
 return measured.footprintM2;
}
export function adaptRemainingOriginalLocalSources({manifest,map,originalRegistry,currentRegistry,sourcePin,catalogueText,summaryText,safeHeaderText,safeSummaryText,priorSafeSummaryText,
 verifyOwnerSource,measureOriginalNonresidential,readDOriginalSource}={}){
 if(typeof map?.at!=='function'||typeof originalRegistry?.pin!=='function'||typeof currentRegistry?.pin!=='function'||typeof verifyOwnerSource!=='function'||typeof measureOriginalNonresidential!=='function'||typeof readDOriginalSource!=='function')fail('Explicit original and parent A/B/D local source providers required');
 const old=originalRegistry.pin(),current=currentRegistry.pin(),originalPin={sourceRevision:old.revision,manifestDigest:old.manifestDigest,registryDigest:old.registryDigest};
 if(old.world!==manifest?.world||old.revision!==manifest.sourceRevision||old.manifestDigest!==manifest.manifestDigest||current.world!==old.world||
    current.revision!==old.revision||current.manifestDigest!==old.manifestDigest||sourcePin?.sourceRevision!==old.revision||sourcePin?.manifestDigest!==old.manifestDigest||
    sourcePin?.registryDigest!==old.registryDigest||sourcePin?.parentRegistryDigest!==current.registryDigest||
    originalRegistry.stats().archiveDigest!==sourcePin.originalArchiveDigest||currentRegistry.stats().archiveDigest!==sourcePin.parentArchiveDigest||
    old.registryDigest===current.registryDigest||originalRegistry.summary(old)?.objectCount!==70992||currentRegistry.summary(current)?.objectCount!==73648||
    !/^[a-f0-9]{40}$/.test(sourcePin?.bOwnerCommit??'')||!/^[a-f0-9]{40}$/.test(sourcePin?.dOwnerCommit??'')||
    ![sourcePin?.dInfillArchiveDigest,sourcePin?.dCapitalArchiveDigest,sourcePin?.priorLocalSourceReceiptDigest].every(sha))fail('Exact historical and parent local candidate pins required');
 for(const [bytes,expected] of [[catalogueText,sourcePin.catalogueFileDigest],[summaryText,sourcePin.summaryFileDigest],[safeHeaderText,sourcePin.safeHeaderFileDigest],[safeSummaryText,sourcePin.safeSummaryFileDigest],[priorSafeSummaryText,sourcePin.priorSafeSummaryFileDigest]]){
   if(typeof bytes!=='string'||!sha(expected)||bytesHash(bytes)!==expected)fail('Local complementary original source owner file pin mismatch');
 }
 const raw=JSON.parse(catalogueText),summary=JSON.parse(summaryText),header=JSON.parse(safeHeaderText),summaryHeader=JSON.parse(safeSummaryText),prior=JSON.parse(priorSafeSummaryText);
 if(raw.scope!=='remaining-original-public-use-source-pairs-absent-A32-owner-review-required'||raw.publicationApproved!==false||raw.formalWriteAuthorized!==false||
    !same(raw.sourcePin,originalPin)||raw.records?.length!==1799||raw.missingPairCount!==1799||
    header.scope!=='remaining-original-public-use-source-pairs-aggregate-only-v1'||header.publicationApproved!==false||header.formalWriteAuthorized!==false||
    !same(header.sourcePin,originalPin)||header.missingPairCount!==1799||header.sourceCohorts?.remainingMountedInfill!==536||header.sourceCohorts?.capitalNeighborhood!==1263||
    hash(raw)!==header.sourceCatalogueDigest||hash(raw.records)!==header.recordSetDigest||
    !same(summary.sourcePin,originalPin)||!same(summaryHeader.sourcePin,originalPin)||!same(prior.sourcePin,originalPin)||hash(summary)!==summaryHeader.sourceSummaryDigest||
    summary.formalWriteAuthorized!==false||summary.districtCount!==296||summary.priorB41ExcludedDistrictCount!==166||summary.remainingReviewedDistrictCount!==130||
    summary.missingPairCount!==1799||summary.priorB41MissingPairOverlapCount!==0||summary.rows?.length!==296||
    verifyOwnerSource({sourcePin:{...sourcePin},sourceCatalogueDigest:header.sourceCatalogueDigest,recordSetDigest:header.recordSetDigest,sourceSummaryDigest:summaryHeader.sourceSummaryDigest})!==true)fail('Complementary original B aggregate receipt unverified');
 const districtIds=new Set(manifest.shards.map(s=>s.shardId));
 if(districtIds.size!==296||new Set(summary.rows.map(r=>r.districtId)).size!==296||summary.rows.some(r=>!districtIds.has(r.districtId)))fail('Incomplete complementary national district scope');
 const priorScopes=new Set(prior.districts.filter(row=>row[prior.districtRowColumns.indexOf('scopeTarget')]===true).map(row=>row[prior.districtRowColumns.indexOf('districtId')]));
 const oldScope=new Set(summary.rows.filter(r=>r.sourceType===priorType).map(r=>r.districtId)),
    infillScope=new Set(summary.rows.filter(r=>r.sourceType===infillType).map(r=>r.districtId)),
    capitalScope=new Set(summary.rows.filter(r=>r.sourceType===capitalType).map(r=>r.districtId));
 if(priorScopes.size!==166||!same([...priorScopes].sort(),[...oldScope].sort())||infillScope.size!==67||capitalScope.size!==63||
    new Set([...oldScope,...infillScope,...capitalScope]).size!==296)fail('Complementary scope overlaps or omits original B41 districts');
 const locator=createCandidateBoundaryLocator(manifest),infillSpecs=new Map(districtInfillSites.map(s=>[s.district,s])),capitalSpecs=new Map(),originalCore=region(simulate(0)),capitalFrames=new Map();
 const uniqueDistrict=p=>{const d=locator.locatePoint(p);return d.status==='unique-candidate-district'?d.districtId:null};
 for(const c of capitals){const district=uniqueDistrict([c.i*width+300,originY(c.j)+200]);if(!district||capitalSpecs.has(district))fail('Original capital district ambiguous');capitalSpecs.set(district,c)}
 if(infillSpecs.size!==233||capitalSpecs.size!==63)fail('Original national source specs incomplete');
 let infillFrames=0,capitalFrameCount=0,aliasCount=0;
 for(const id of infillScope){
   const spec=infillSpecs.get(id);if(!spec)fail('Original mounted infill source spec missing');
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     const i=spec.i+dx,j=spec.j+dy,center=[i*width+width/2,originY(j)+220],tile=map.at(...center);
     if(uniqueDistrict(center)!==id||tile?.key!==blockKey(i,j)||tile.districtSettlement?.id!==spec.source||tile.districtSettlement?.district!==id||tile.districtSettlement?.rightsAssigned!==false)fail('Original complementary mounted frame unverified');
     infillFrames++;
   }
 }
 for(const id of capitalScope){
   const spec=capitalSpecs.get(id);if(!spec)fail('Original capital source spec missing');
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     const i=spec.i+dx,j=spec.j+dy,key=blockKey(i,j),center=[i*width+width/2,originY(j)+220],tile=map.at(...center);
     const core=tile?.key!==key?originalCore.at(...center):null,alias=!!core&&core.key===tile?.key&&core.x===tile.x&&core.y===tile.y&&core.dy===tile.dy&&tile.x===i*width&&tile.y===originY(j);
     if(uniqueDistrict(center)!==id||tile?.key!==key&&!alias||tile?.districtSettlement||!Array.isArray(tile?.lots))fail('Original complementary capital frame unverified');
     const frameId=i+','+j;if(capitalFrames.has(frameId))fail('Original capital frame reused across district');
     capitalFrames.set(frameId,{districtId:id,tileKey:tile.key,x:tile.x,y:tile.y,alias});capitalFrameCount++;if(alias)aliasCount++;
   }
 }
 if(infillFrames!==603||capitalFrameCount!==567||aliasCount!==3)fail('Complementary original frame coverage mismatch');
 const seen=new Set(),allRecords=[],infillRecords=[],capitalRecords=[],counts={infill:countUses(),capital:countUses()},districtCounts=new Map(),areas={infill:0,capital:0};
 for(const r of raw.records){
   const isInfill=Object.hasOwn(r,'sourceSettlementId'),which=isInfill?'infill':'capital';
   if(currentRegistry.inspectId({...current,id:r.id})||currentRegistry.readObject({...current,kind:'building',id:r.id})||currentRegistry.readObject({...current,kind:'public-entrance',id:r.id}))fail('Complementary original source overlaps current local candidate');
   const footprint=isInfill?
    verifyOriginalMountedInfillRow(r,{spec:infillSpecs.get(r.districtId),scope:infillScope,seen,currentRegistry:originalRegistry,pin:old,map,locator,measureOriginalNonresidential,readDOriginalSource:q=>readDOriginalSource({...q,cohort:'infill'})}):
    verifyCapitalRow(r,{scope:capitalScope,seen,originalRegistry,originalPin:old,capitalSpecs,frames:capitalFrames,map,locator,measureOriginalNonresidential,readDOriginalSource});
   seen.add(r.id);areas[which]+=footprint;counts[which][r.sourceUse]++;districtCounts.set(r.districtId,(districtCounts.get(r.districtId)??0)+1);
   const pair=originalPublicMapPairRecords(r);allRecords.push(...pair);(isInfill?infillRecords:capitalRecords).push(...pair);
 }
 const a=summary.cohorts.find(c=>c.sourceType===infillType),b=summary.cohorts.find(c=>c.sourceType===capitalType);
 if(seen.size!==1799||districtCounts.size!==130||[...infillScope].some(id=>districtCounts.get(id)!==8)||infillRecords.length!==1072||capitalRecords.length!==2526||
    uses.some(u=>(a?.missingUseCounts[u]??0)!==counts.infill[u]||(b?.missingUseCounts[u]??0)!==counts.capital[u]))fail('Complementary original source counts mismatch');
 const common={sourceCommit:sourcePin.bOwnerCommit,sourceRevision:manifest.sourceRevision},
   catalogues=[{...common,owner:'B-D-original-mounted-infill-source-review',scope:'local-map-only-public-use-no-publication-approval',records:infillRecords},
     {...common,owner:'B-D-original-capital-source-review',scope:'local-original-capital-public-use-no-publication-approval',records:capitalRecords}];
 const normalized=createPublicMapRegistry({manifest,catalogues,verifyCatalogue:c=>catalogues.includes(c)}),records=allRecords.map(r=>normalized.readObject({...normalized.pin(),kind:r.kind,id:r.id}));
 if(records.some(r=>!r||r.status!=='source-record'))fail('Complementary original source normalization failed');
 const receipt={scope:'independently-verified-complementary-original-public-source-local-review',sourcePin:{...sourcePin},sourceCatalogueDigest:header.sourceCatalogueDigest,
  recordSetDigest:header.recordSetDigest,sourceSummaryDigest:summaryHeader.sourceSummaryDigest,sourcePairCount:seen.size,sourceDistrictCount:districtCounts.size,
  originalMountedFrameCount:infillFrames,originalCapitalFrameCount:capitalFrameCount,originalCoreLegacyAliasFrames:aliasCount,
  sourceCohorts:{infill:infillRecords.length/2,capital:capitalRecords.length/2},counts,originalFootprintM2:areas,normalizedRecordsDigest:hash(records.map(r=>[r.kind,r.recordDigest])),...auth};
 return {records,receipt:{...receipt,receiptDigest:hash(receipt)}};
}
