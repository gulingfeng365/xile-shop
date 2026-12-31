import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {manifest,map} from './xl-map-02-a-object-delta-fixture.mjs';
import {adaptOriginalMountedInfillLocalSources} from './xl-map-02-a-registry-infill-local.mjs';
import {openPublicRegistryArchive,extendLocalOriginalMapOnlyBuildingPairs,verifyPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {pinPublicRegistryDependencies,validatePublicRegistryDependencies} from './xl-map-02-a-public-registry.mjs';
// Detailed B41/D local review artifacts are never embedded in this test,
// repository, or reported as externally approved. The environment is explicit.
const fixture=process.env.XL_MAP_A_LOCAL_INFILL_FIXTURE?JSON.parse(process.env.XL_MAP_A_LOCAL_INFILL_FIXTURE):null;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),fileHash=x=>createHash('sha256').update(x).digest('hex');
test('original B41/D 1328 source-only pairs independently checked and appended to immutable local review archive',{skip:!fixture},async()=>{
 const sourcePin={sourceRevision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,
  registryDigest:'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa',
  bOwnerCommit:'84c195db90a75c53f8937eacb52de220a132ceb4',dOwnerCommit:'93e45ff465741f946180938c1bdaafe6c4ad4b5e',
  dArchiveDigest:'a48a4a88d0905ed37030fd4cf7e31522f087f452aec18f5ae386072495905f4a',
  catalogueFileDigest:'e698e239e01fbe83a459441f4f19a7e40ad291441cc6e6f29238b2a67edd71fe',summaryFileDigest:'323f86c3696c0c431eed07d6a0806f2ce3f08ba5a83cb679afb8788fc934198f',
  safeHeaderFileDigest:'405eba0422d1bcfc3408dfb356b47d3a283e79e28389cbed5b5890a76d1b7e9b',safeSummaryFileDigest:'a84a6960beb0c0669f098bc9c225b3a0c41c84667162196d388f9715fb2a271b'};
 assert.equal(fixture.expectedArchiveDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 const old=openPublicRegistryArchive({directory:fixture.sourceDirectory,expectedArchiveDigest:fixture.expectedArchiveDigest}),pin=old.pin();
 assert.equal(pin.registryDigest,sourcePin.registryDigest);
 const read=p=>fs.readFileSync(p,'utf8'),catalogueText=read(fixture.catalogue),summaryText=read(fixture.summary),safeHeaderText=read(fixture.safeHeader),safeSummaryText=read(fixture.safeSummary);
 for(const [name,expected] of Object.entries({'xl-map-02-d-infill-neighbor-archive.mjs':'4b32b6b003fa42df8a3c9f99faa00671539c6746','xl-map-02-d-plan-archive.mjs':'47820ccde8da911b9f2bf3231f4cfd31c0416fa2','xl-map-02-d-survey.mjs':'10588cd5480628c7a27f77a33375c235636c0973'})){
   const bytes=fs.readFileSync(path.join(fixture.dModuleDirectory,name));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),expected);
 }
 const {measureNonresidential}=await import(pathToFileURL(path.join(fixture.dModuleDirectory,'xl-map-02-d-survey.mjs')).href);
 const {createInfillNeighborCandidateReader}=await import(pathToFileURL(path.join(fixture.dModuleDirectory,'xl-map-02-d-infill-neighbor-archive.mjs')).href);
 const dManifestJson=read(path.join(fixture.dArchive,'manifest.json')),dManifest=JSON.parse(dManifestJson);
 assert.equal(fileHash(dManifestJson),sourcePin.dArchiveDigest);assert.equal(dManifest.sourceCatalogueDigest,sourcePin.catalogueFileDigest);assert.equal(dManifest.sourceCandidateCount,1328);
 assert.equal(dManifest.historicalRepresentativeBuildings,12262);assert.equal(dManifest.overlapWithHistoricalRepresentativeBuildings,0);
 const dReader=createInfillNeighborCandidateReader({manifestJson:dManifestJson,manifestDigest:sourcePin.dArchiveDigest,readArchive:id=>read(path.join(fixture.dArchive,id+'.json'))});
 // Cache only original source projections of already verified D district
 // archives. No D proposed floor, room, functional capacity or private IDs.
 let dCurrent=null,dProjection=null,dReads=0;
 const readDOriginalSource=q=>{
   if(q.districtId!==dCurrent){
     const district=dReader.readDistrict(q.districtId);if(!district)return null;
     dCurrent=q.districtId;dReads++;
     dProjection=new Map(district.plans.map(p=>[p.id,Object.fromEntries(['sourceDistrictId','sourceTileKey','sourceUse','sourceGeometryDigest','sourceSettlementId','sourceFootprintRectWorld','originalDoorId','originalDoorVerified','originalMapOnlyRightsAssigned','actualLandRights','actualPublicAccessPermission','existingEnvelope'].map(k=>[k,k==='existingEnvelope'&&p[k]?{originalMarkerWorld:p[k].originalMarkerWorld,face:p[k].face}:p[k]]))]));
   }
   const p=dProjection.get(q.id);return p?.sourceGeometryDigest===q.sourceGeometryDigest?p:null;
 };
 const verifyOwnerSource=q=>same(q.sourcePin,sourcePin)&&q.sourceCatalogueDigest==='5a58b2b9ac820c50dbe6ab80b951a48c2839a0c99007c9ff8e8b214359fed51f'&&q.recordSetDigest==='89dc41036fc830f064f9e243806f85258c6e1f42aec184731859a0642fbc9daf';
 const args={manifest,map,currentRegistry:old,sourcePin,catalogueText,summaryText,safeHeaderText,safeSummaryText,verifyOwnerSource,measureOriginalNonresidential:measureNonresidential,readDOriginalSource};
 assert.throws(()=>adaptOriginalMountedInfillLocalSources({...args,verifyOwnerSource:()=>false}),/owner aggregate/);
 assert.throws(()=>adaptOriginalMountedInfillLocalSources({...args,catalogueText:catalogueText+' '}),/owner file pin/);
 // Rehashed altered candidate is still not the actual original map object.
 const tamper=JSON.parse(catalogueText),header=JSON.parse(safeHeaderText);
 tamper.records[0].originalFootprint[0]+=1;
 const columns=header.columns;
 tamper.records[0].originalGeometryDigest=hash(Object.fromEntries(columns.slice(0,-1).map(k=>[k,tamper.records[0][k]])));
 header.sourceCatalogueDigest=hash(tamper);header.recordSetDigest=hash(tamper.records.map(r=>columns.map(k=>r[k])));
 const altered=JSON.stringify(tamper),alteredHeader=JSON.stringify(header);
 assert.throws(()=>adaptOriginalMountedInfillLocalSources({...args,catalogueText:altered,safeHeaderText:alteredHeader,
  sourcePin:{...sourcePin,catalogueFileDigest:fileHash(altered),safeHeaderFileDigest:fileHash(alteredHeader)},verifyOwnerSource:()=>true}),/actual original mounted map|Actual original mounted map/);
 assert.throws(()=>adaptOriginalMountedInfillLocalSources({...args,readDOriginalSource:()=>null}),/separate D original source/);
 const supplemental=adaptOriginalMountedInfillLocalSources(args),receipt=supplemental.receipt;
 assert.equal(receipt.sourcePairCount,1328);assert.equal(receipt.sourceDistrictCount,166);assert.equal(receipt.frameCount,1328);assert.equal(receipt.recordCount,2656);
 assert.ok(Math.abs(receipt.originalFootprintM2-78020)<1e-6);assert.equal(receipt.publicationApproved,false);assert.equal(receipt.externalDisclosureApproved,false);assert.equal(dReads,166);
 if(process.env.XL_MAP_A_INFILL_SOURCE_ONLY==='1'){assert.equal(receipt.receiptDigest,'cf13617b773014a43ba3e67fa871cd908bdd463560825bdf9a36c7faab5168b2');console.log(JSON.stringify({localSourceOnlyRecheck:true,sourceReceiptDigest:receipt.receiptDigest,sourcePairs:receipt.sourcePairCount}));return}
 const targetDirectory=fixture.outputDirectory??fs.mkdtempSync('/tmp/xl-map-02-a-registry-infill-local-'),rejectDir=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
 let keep=false,server=null;
 try{
   const append={sourceDirectory:fixture.sourceDirectory,expectedArchiveDigest:fixture.expectedArchiveDigest,targetDirectory:rejectDir,records:supplemental.records,localOnly:true,publicationApproved:false,
     verifyOriginalOwner:q=>same(q.records,supplemental.records)&&same(q.sourcePin,pin)&&q.sourceArchiveDigest===fixture.expectedArchiveDigest};
   assert.throws(()=>extendLocalOriginalMapOnlyBuildingPairs({...append,publicationApproved:true}),/local-only/);
   assert.throws(()=>extendLocalOriginalMapOnlyBuildingPairs({...append,records:supplemental.records.slice(1)}),/pair mismatch/);
   assert.throws(()=>extendLocalOriginalMapOnlyBuildingPairs({...append,verifyOriginalOwner:()=>false}),/unverified/);
   assert.equal(fs.readdirSync(rejectDir).length,0);
   const result=extendLocalOriginalMapOnlyBuildingPairs({...append,targetDirectory});
   assert.equal(result.objectCount,73648);assert.equal(result.districtRefs,76398);assert.equal(result.addedRecords.length,2656);
   assert.equal(result.changedDistrictIds.length,166);assert.equal(result.unchangedDistrictCount,130);assert.equal(result.localOnly,true);assert.equal(result.externalDisclosureApproved,false);
   const next=openPublicRegistryArchive({directory:targetDirectory,expectedArchiveDigest:result.archiveDigest}),nextPin=next.pin();
   const oldMeta=JSON.parse(read(path.join(fixture.sourceDirectory,fixture.expectedArchiveDigest+'.json'))),newMeta=JSON.parse(read(path.join(targetDirectory,result.archiveDigest+'.json')));
   const changed=new Set(result.changedDistrictIds),added=new Set(supplemental.records.map(r=>r.id)),newBuckets=new Map(newMeta.buckets.map(b=>[b.bucket,b]));
   let sameOriginalRecords=0;
   for(const b of oldMeta.buckets){
    const a=JSON.parse(read(path.join(fixture.sourceDirectory,b.digest+'.json'))).records;
    const n=JSON.parse(read(path.join(targetDirectory,newBuckets.get(b.bucket).digest+'.json'))).records.filter(r=>!added.has(r.id));
    assert.ok(same(a,n),'original object bytes changed in candidate archive');sameOriginalRecords+=a.length;
   }
   assert.equal(sameOriginalRecords,70992);
   assert.ok(same(oldMeta.districts.filter(d=>!changed.has(d.districtId)),newMeta.districts.filter(d=>!changed.has(d.districtId))),'unchanged district metadata changed');
   for(const d of newMeta.districts.filter(d=>changed.has(d.districtId))){
    const previous=oldMeta.districts.find(x=>x.districtId===d.districtId);assert.equal(d.recordCount,previous.recordCount+16);
    for(const k of Object.keys(previous.groups).filter(k=>!['all','building','public-entrance'].includes(k)))assert.ok(same(previous.groups[k],d.groups[k]),'unaffected original category pages changed');
   }
   // Compare added records in request-local bucket batches to preserve all
   // exact normalized geometry/identity, without repeated whole-bucket reads.
   let verifiedAdds=0;
   for(let i=0;i<supplemental.records.length;i+=100){
     const expected=supplemental.records.slice(i,i+100),matches=next.readObjects({...nextPin,references:expected.map(r=>({kind:r.kind,id:r.id,expectedRecordDigest:r.recordDigest}))});
     assert.ok(matches&&matches.length===expected.length&&matches.every((r,j)=>same(r,expected[j])),'new local source pair mismatch');verifiedAdds+=matches.length;
   }
   assert.equal(verifiedAdds,2656);
   const first=supplemental.records[0],unchanged=oldMeta.districts.find(d=>!changed.has(d.districtId)).districtId;
   const prior=pinPublicRegistryDependencies(old,{objects:[{kind:'admin-district',id:unchanged}]});
   assert.equal(validatePublicRegistryDependencies(next,prior).requiresFreshPin,true);
   assert.equal(old.inspectId({...pin,id:first.id}),null);
   let allow=true;const oldHandler=createPublicRegistryHttpHandler(old,{authorize:()=>allow}),newHandler=createPublicRegistryHttpHandler(next,{authorize:()=>allow});
   server=http.createServer(async(req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),handler=u.pathname.startsWith('/old/')?oldHandler:newHandler;
     u.pathname=u.pathname.replace(/^\/(old|new)/,'');const r=await handler(new Request(u,{headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(r.body?Buffer.from(await r.arrayBuffer()):undefined)});
   await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=(side,p)=>'http://127.0.0.1:'+server.address().port+'/'+side+'/shadow-registry/object?'+new URLSearchParams({...p,kind:first.kind,id:first.id});
   assert.equal((await fetch(url('old',pin))).status,404);assert.equal((await fetch(url('new',pin))).status,409);
   const r=await fetch(url('new',nextPin));assert.equal(r.status,200);assert.ok(same(await r.json(),first),'HTTP original map-only record mismatch');
   const etag=r.headers.get('etag');assert.equal((await fetch(url('new',nextPin),{headers:{'if-none-match':etag}})).status,304);
   allow=false;assert.equal((await fetch(url('new',nextPin),{headers:{'if-none-match':etag}})).status,403);
   assert.equal(verifyPublicRegistryArchive({directory:fixture.sourceDirectory,expectedArchiveDigest:fixture.expectedArchiveDigest}).objectCount,70992);
   // No detailed records, exact IDs or coordinates printed or committed.
   keep=process.env.XL_MAP_A_KEEP_LOCAL_INFILL==='1';
   console.log(JSON.stringify({sourceReceiptDigest:receipt.receiptDigest,sourcePairCount:receipt.sourcePairCount,districtCount:receipt.sourceDistrictCount,originalFootprintM2:receipt.originalFootprintM2,
     oldObjectCount:sameOriginalRecords,newObjectCount:result.objectCount,newDistrictRefs:result.districtRefs,addedRecords:result.addedRecords.length,unchangedDistrictCount:result.unchangedDistrictCount,
     changedBucketCount:result.changedBuckets.length,archiveDigest:result.archiveDigest,registryDigest:nextPin.registryDigest,localOnly:true,publicationApproved:false,...(keep?{localReviewDirectory:targetDirectory}:{})}));
 }finally{if(server)await new Promise(r=>server.close(r));fs.rmSync(rejectDir,{recursive:true,force:true});if(!keep)fs.rmSync(targetDirectory,{recursive:true,force:true})}
});
