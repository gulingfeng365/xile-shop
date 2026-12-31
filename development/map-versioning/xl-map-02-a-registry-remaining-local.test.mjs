import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {manifest,map} from './xl-map-02-a-object-delta-fixture.mjs';
import {adaptRemainingOriginalLocalSources} from './xl-map-02-a-registry-remaining-local.mjs';
import {openPublicRegistryArchive,extendLocalOriginalSourceBuildingPairs,extendLocalOriginalMapOnlyBuildingPairs,verifyPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
const fixture=process.env.XL_MAP_A_REMAINING_SOURCE_LOCAL_FIXTURE?JSON.parse(process.env.XL_MAP_A_REMAINING_SOURCE_LOCAL_FIXTURE):null;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),read=p=>fs.readFileSync(p,'utf8'),fileHash=x=>createHash('sha256').update(x).digest('hex');
test('actual complementary B42/D source pairs separately verified and appended to exact local A44 review archive',{skip:!fixture},async()=>{
 const sourcePin={sourceRevision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,
  registryDigest:'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa',
  parentRegistryDigest:'c1c590448531f443f6012614b060ef37eb46003ca8ba94933d2329de484c3c2e',
  originalArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772',
  parentArchiveDigest:'bfd48bc667a551a46fe0673d44745afdea3296c58a12bb78505f1357ccccfee9',
  priorLocalSourceReceiptDigest:'cf13617b773014a43ba3e67fa871cd908bdd463560825bdf9a36c7faab5168b2',
  bOwnerCommit:'c293b175c21b86186be27a343a7d30a9ab08718f',dOwnerCommit:'947c7a7b35e687f973aa82447c98a52801b6596b',
  dInfillArchiveDigest:'92490321a5aeda50b29d9f08d8b7053354851d4985c13c3f39ccbccd5dc51dbd',
  dCapitalArchiveDigest:'cc6fb1337a7a68c01d9eee96b8d14064cece3b08ea67e8637f9b8cc0f3ae0c97',
  catalogueFileDigest:'63c93fdca52d8099d3954a3abce7aea5db4b36dd8a3c9cc2a4e8bd1b50cb6318',summaryFileDigest:'5fce32053da87c5e03f34c8859982b2c919fe0fee1757b871845e409cb197545',
  safeHeaderFileDigest:'8410f5efe3687857af90e1097d8ec366157ef9ea324575350508688d13a187d1',safeSummaryFileDigest:'4bdc0a7f57302ab72b2e85fd63ff2f736b325433476020a2e57422edfa181fb7',
  priorSafeSummaryFileDigest:'a84a6960beb0c0669f098bc9c225b3a0c41c84667162196d388f9715fb2a271b'};
 const original=openPublicRegistryArchive({directory:fixture.originalDirectory,expectedArchiveDigest:sourcePin.originalArchiveDigest}),
   current=openPublicRegistryArchive({directory:fixture.parentDirectory,expectedArchiveDigest:sourcePin.parentArchiveDigest}),pin=current.pin();
 for(const [name,expected] of Object.entries({'xl-map-02-d-remaining-source-archives.mjs':'8efa35da85eb0e82c97966ba5a551231782dde93','xl-map-02-d-plan-archive.mjs':'47820ccde8da911b9f2bf3231f4cfd31c0416fa2','xl-map-02-d-survey.mjs':'10588cd5480628c7a27f77a33375c235636c0973'})){
   const bytes=fs.readFileSync(path.join(fixture.dModuleDirectory,name));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),expected);
 }
 const loadD=n=>import(pathToFileURL(path.join(fixture.dModuleDirectory,n)).href),
   {measureNonresidential}=await loadD('xl-map-02-d-survey.mjs'),{createRemainingSourceCandidateReader}=await loadD('xl-map-02-d-remaining-source-archives.mjs');
 const dReaders=new Map(),dAreas=new Map(),dReads={infill:0,capital:0},noEnvelope={infill:0,capital:0};
 for(const [cohort,directory,digest,count,numberOfDistricts] of [['infill',fixture.dInfillArchive,sourcePin.dInfillArchiveDigest,536,67],['capital',fixture.dCapitalArchive,sourcePin.dCapitalArchiveDigest,1263,63]]){
   const text=read(path.join(directory,'manifest.json')),m=JSON.parse(text);
   assert.equal(fileHash(text),digest);assert.equal(m.sourceCatalogueDigest,sourcePin.catalogueFileDigest);assert.equal(m.sourceCandidateCount,count);assert.equal(m.sourceDistrictCount,numberOfDistricts);
   assert.equal(m.neighborManifestDigest,'a48a4a88d0905ed37030fd4cf7e31522f087f452aec18f5ae386072495905f4a');
   assert.equal(m.overlapWithHistoricalRepresentativeBuildings,0);assert.equal(m.overlapWithPriorNeighborBuildings,0);assert.equal(m.otherComplementaryCohortOverlap,0);
   dAreas.set(cohort,m.districts.reduce((s,d)=>s+d.sourceFootprintM2,0));
   dReaders.set(cohort,createRemainingSourceCandidateReader({manifestJson:text,manifestDigest:digest,readArchive:id=>read(path.join(directory,id+'.json'))}));
 }
 const localDCache=new Map();
 const readDOriginalSource=q=>{
   let active=localDCache.get(q.cohort);
   if(active?.districtId!==q.districtId){
      const value=dReaders.get(q.cohort).readDistrict(q.districtId);if(!value)return null;dReads[q.cohort]++;
      active={districtId:q.districtId,records:new Map(value.plans.map(p=>[p.id,Object.fromEntries(['sourceDistrictId','sourceTileKey','sourceUse','sourceGeometryDigest','sourceSettlementId','sourceCapitalIndex','sourceFootprintRectWorld','originalDoorId','originalDoorVerified','originalMapOnlyRightsAssigned','actualLandRights','actualPublicAccessPermission','existingEnvelope'].map(k=>[k,k==='existingEnvelope'&&p[k]?{originalMarkerWorld:p[k].originalMarkerWorld,face:p[k].face}:p[k]]))]))};
      localDCache.set(q.cohort,active);
   }
   const r=active.records.get(q.id);if(r?.sourceGeometryDigest!==q.sourceGeometryDigest)return null;
   if(!r.existingEnvelope)noEnvelope[q.cohort]++;
   return r;
 };
 const args={manifest,map,originalRegistry:original,currentRegistry:current,sourcePin,catalogueText:read(fixture.catalogue),summaryText:read(fixture.summary),safeHeaderText:read(fixture.safeHeader),
  safeSummaryText:read(fixture.safeSummary),priorSafeSummaryText:read(fixture.priorSafeSummary),measureOriginalNonresidential:measureNonresidential,readDOriginalSource,
  verifyOwnerSource:q=>same(q.sourcePin,sourcePin)&&q.sourceCatalogueDigest==='99568df57a230dcff7194d51db37be6d491a0957ac04aec276bb3cf49452ae55'&&q.recordSetDigest==='0cd479a888e2794ae1dd2a49efd2bce71a5e53ef275049c69eec2d5add0261a0'};
 assert.throws(()=>adaptRemainingOriginalLocalSources({...args,currentRegistry:original}),/historical and parent/);
 assert.throws(()=>adaptRemainingOriginalLocalSources({...args,verifyOwnerSource:()=>false}),/aggregate receipt/);
 const supplemental=adaptRemainingOriginalLocalSources(args),receipt=supplemental.receipt;
 assert.equal(receipt.sourcePairCount,1799);assert.equal(receipt.sourceDistrictCount,130);assert.equal(receipt.originalMountedFrameCount,603);assert.equal(receipt.originalCapitalFrameCount,567);assert.equal(receipt.originalCoreLegacyAliasFrames,3);
 assert.deepEqual(receipt.sourceCohorts,{infill:536,capital:1263});assert.deepEqual(dReads,{infill:67,capital:63});assert.deepEqual(noEnvelope,{infill:0,capital:29});
 for(const k of ['infill','capital'])assert.ok(Math.abs(receipt.originalFootprintM2[k]-dAreas.get(k))<1e-5);
 const targetDirectory=fixture.outputDirectory??fs.mkdtempSync('/tmp/xl-map-02-a-registry-remaining-local-'),rejectDir=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
 let keep=false,server=null;
 try{
  const append={sourceDirectory:fixture.parentDirectory,expectedArchiveDigest:sourcePin.parentArchiveDigest,targetDirectory:rejectDir,records:supplemental.records,localOnly:true,publicationApproved:false,
    verifyOriginalOwner:q=>same(q.records,supplemental.records)&&same(q.sourcePin,pin)&&q.sourceArchiveDigest===sourcePin.parentArchiveDigest};
  assert.throws(()=>extendLocalOriginalMapOnlyBuildingPairs(append),/Local-only public original source claim/);
  assert.throws(()=>extendLocalOriginalSourceBuildingPairs({...append,records:supplemental.records.slice(1)}),/pair mismatch/);
  assert.equal(fs.readdirSync(rejectDir).length,0);
  const result=extendLocalOriginalSourceBuildingPairs({...append,targetDirectory});assert.equal(result.objectCount,77246);assert.equal(result.districtRefs,79996);assert.equal(result.addedRecords.length,3598);
  assert.equal(result.changedDistrictIds.length,130);assert.equal(result.unchangedDistrictCount,166);assert.equal(result.localOnly,true);assert.equal(result.publicationApproved,false);
  const next=openPublicRegistryArchive({directory:targetDirectory,expectedArchiveDigest:result.archiveDigest}),nextPin=next.pin();
  const previous=JSON.parse(read(path.join(fixture.parentDirectory,sourcePin.parentArchiveDigest+'.json'))),after=JSON.parse(read(path.join(targetDirectory,result.archiveDigest+'.json')));
  const changed=new Set(result.changedDistrictIds),added=new Set(supplemental.records.map(r=>r.id)),newBuckets=new Map(after.buckets.map(b=>[b.bucket,b])),deltaCounts=new Map();
  for(const r of supplemental.records){const d=r.districtIds[0];deltaCounts.set(d,(deltaCounts.get(d)??0)+1)}
  let oldRecords=0;
  for(const b of previous.buckets){
   const a=JSON.parse(read(path.join(fixture.parentDirectory,b.digest+'.json'))).records,n=JSON.parse(read(path.join(targetDirectory,newBuckets.get(b.bucket).digest+'.json'))).records.filter(r=>!added.has(r.id));
   assert.ok(same(a,n),'prior original and A44 source bytes changed');oldRecords+=a.length;
  }
  assert.equal(oldRecords,73648);assert.ok(same(previous.districts.filter(d=>!changed.has(d.districtId)),after.districts.filter(d=>!changed.has(d.districtId))));
  for(const d of after.districts.filter(d=>changed.has(d.districtId))){
   const old=previous.districts.find(x=>x.districtId===d.districtId);assert.equal(d.recordCount,old.recordCount+deltaCounts.get(d.districtId));
   for(const k of Object.keys(old.groups).filter(k=>!['all','building','public-entrance'].includes(k)))assert.ok(same(old.groups[k],d.groups[k]));
  }
  let verified=0;
  for(let i=0;i<supplemental.records.length;i+=100){
   const wanted=supplemental.records.slice(i,i+100),actual=next.readObjects({...nextPin,references:wanted.map(r=>({kind:r.kind,id:r.id,expectedRecordDigest:r.recordDigest}))});
   assert.ok(actual&&actual.length===wanted.length&&actual.every((r,j)=>same(r,wanted[j])),'Complementary local source normalized record mismatch');verified+=actual.length;
  }
  assert.equal(verified,3598);
  const sampleInfill=supplemental.records.find(r=>r.kind==='building'&&r.claims[0].scope==='local-map-only-public-use-no-publication-approval'),
    sampleCapital=supplemental.records.find(r=>r.kind==='building'&&r.claims[0].scope==='local-original-capital-public-use-no-publication-approval');
  let allow=true;const currentHandler=createPublicRegistryHttpHandler(current,{authorize:()=>allow}),nextHandler=createPublicRegistryHttpHandler(next,{authorize:()=>allow});
  server=http.createServer(async(req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),handler=u.pathname.startsWith('/old/')?currentHandler:nextHandler;u.pathname=u.pathname.replace(/^\/(new|old)/,'');
   const r=await handler(new Request(u,{headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(r.body?Buffer.from(await r.arrayBuffer()):undefined)});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  for(const source of [sampleInfill,sampleCapital]){
   const url=(side,p)=>'http://127.0.0.1:'+server.address().port+'/'+side+'/shadow-registry/object?'+new URLSearchParams({...p,kind:source.kind,id:source.id});
   assert.equal((await fetch(url('old',pin))).status,404);assert.equal((await fetch(url('new',pin))).status,409);
   const r=await fetch(url('new',nextPin));assert.equal(r.status,200);assert.ok(same(await r.json(),source));const etag=r.headers.get('etag');
   assert.equal((await fetch(url('new',nextPin),{headers:{'if-none-match':etag}})).status,304);allow=false;
   assert.equal((await fetch(url('new',nextPin),{headers:{'if-none-match':etag}})).status,403);allow=true;
  }
  assert.equal(verifyPublicRegistryArchive({directory:fixture.parentDirectory,expectedArchiveDigest:sourcePin.parentArchiveDigest}).objectCount,73648);
  keep=process.env.XL_MAP_A_KEEP_LOCAL_REMAINING==='1';
  console.log(JSON.stringify({sourceReceiptDigest:receipt.receiptDigest,sourceCohorts:receipt.sourceCohorts,originalFrameCounts:[receipt.originalMountedFrameCount,receipt.originalCapitalFrameCount,receipt.originalCoreLegacyAliasFrames],originalFootprintM2:receipt.originalFootprintM2,
  oldObjectCount:oldRecords,newObjectCount:result.objectCount,newDistrictRefs:result.districtRefs,addedRecords:result.addedRecords.length,unchangedDistrictCount:result.unchangedDistrictCount,
  archiveDigest:result.archiveDigest,registryDigest:nextPin.registryDigest,localOnly:true,publicationApproved:false,...(keep?{localReviewDirectory:targetDirectory}:{})}));
 }finally{if(server)await new Promise(r=>server.close(r));fs.rmSync(rejectDir,{recursive:true,force:true});if(!keep)fs.rmSync(targetDirectory,{recursive:true,force:true})}
});
