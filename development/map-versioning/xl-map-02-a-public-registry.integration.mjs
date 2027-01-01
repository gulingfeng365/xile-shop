// Explicit opt-in cross-owner regression; the ordinary A tests do not import
// unmerged C/D/B branches. Run with exact owner files from their current PRs in
// a temporary combined source tree. Never populate any real registry.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {exportPublicRegistryArchive,openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {scanRegistry} from './xl-map-02-a-registry-archive-scan.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {manifest,map} from './xl-map-02-a-object-delta-fixture.mjs';
import {buildNationalPublicRegistry} from './xl-map-02-a-registry-builder.mjs';
import {capitals} from '../../site/city2d-cities.js';
import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
import {createPublicMapRegistry,comparePublicRegistryRevisions,pinPublicRegistryDependencies,validatePublicRegistryDependencies,createRegistryBoundReader} from './xl-map-02-a-public-registry.mjs';
const required=['XL_MAP_C_DIRECTORY','XL_MAP_C_NATIONAL_SOURCE','XL_MAP_C_COMMIT','XL_MAP_C_ARCHIVE','XL_MAP_D_SURVEY','XL_MAP_D_ARCHIVE','XL_MAP_D_READER','XL_MAP_D_COMMIT','XL_MAP_B_ACCESS','XL_MAP_B_TRANSFER','XL_MAP_B_ADMIN_ROAD','XL_MAP_B_COMMIT'];
for(const name of required)if(!process.env[name])throw Error('Exact owner input required: '+name);
const C=await import(process.env.XL_MAP_C_DIRECTORY),cn=await import(process.env.XL_MAP_C_NATIONAL_SOURCE);
const Ca=await import(process.env.XL_MAP_C_ARCHIVE),Da=await import(process.env.XL_MAP_D_ARCHIVE),Dr=await import(process.env.XL_MAP_D_READER),Ba=await import(process.env.XL_MAP_B_ADMIN_ROAD);
const D=await import(process.env.XL_MAP_D_SURVEY),B=await import(process.env.XL_MAP_B_ACCESS),Bt=await import(process.env.XL_MAP_B_TRANSFER);
const regionRows=JSON.parse(fs.readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const designRows=JSON.parse(fs.readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
const sourceRevision=manifest.sourceRevision;
test('exact original B/C/D public catalogue adapters, all 296 districts and source identity ambiguity',async()=>{
 const samples=D.enumerateSurveySampleTiles(designRows).samples;
 const residentialRecords=cn.collectResidentialSurveyRecords(map,regionRows,samples).records;
 const directory=C.publicResidentialBuildingDirectory(map,residentialRecords);
 const survey=D.surveyNonresidential(map,designRows);
 const access=B.districtAccessInventory(map);
 assert.equal(directory.rows.length,11898);assert.equal(directory.unverified.length,0);
 assert.equal(survey.districts.flatMap(d=>d.buildings).length,12262);
 assert.equal(access.length,296);
 // Real published spec and metro gate endpoint; absent surveyed curb stable
 // ID is not invented. This intentionally does not run a second route proof.
 let endpoints=[];
 for(const s of federalAvenueBus.stops){
   const e=Bt.readTransferEndpoints(map,s.city,federalAvenueBus.key,s.name,capitals[s.city]?.name);
   if(e)endpoints.push(e);
 }
 const pin={world:manifest.world,revision:sourceRevision,manifestDigest:manifest.manifestDigest};
 const sourceCommits={C:process.env.XL_MAP_C_COMMIT,D:process.env.XL_MAP_D_COMMIT,B:process.env.XL_MAP_B_COMMIT};
 const {registry,catalogues:cat}=buildNationalPublicRegistry({manifest,map,sourceCommits,residentialDirectory:directory,nonresidentialSurvey:survey,
  accessInventory:access,transferEndpoints:endpoints,verifyOwnerSource:({owner,source,sourceCommit})=>sourceCommit===sourceCommits[owner]&&
    (owner==='C'?source===directory:owner==='D'?source===survey:source===access||source===endpoints)});
 const query=registry.pin(),summary=registry.summary(query);
 let sampledBuildings=0,sampledEntrances=0,conflicts=0;
 for(const c of [cat[0],cat[1],cat[2]])for(const r of c.records){
   const o=registry.readObject({...query,id:r.id,kind:r.kind});assert.ok(o);
   if(o.status==='ambiguous-owner-geometry-or-district'){conflicts++;assert.ok(!Object.hasOwn(o,'geometry'));continue;}
   assert.equal(o.activationEligible,false);assert.equal(o.formalRights,null);assert.equal(o.actualCapacity,null);
   assert.ok(!Object.hasOwn(o,'owner')&&!Object.hasOwn(o,'occupants')&&!Object.hasOwn(o,'room')&&!Object.hasOwn(o,'title'));
   if(r.kind==='building')sampledBuildings++;if(r.kind==='public-entrance')sampledEntrances++;
 }
 assert.ok(sampledBuildings>=24000);assert.ok(sampledEntrances>=23000);
 assert.equal(summary.counts['admin-district'],296);assert.equal(summary.counts['development-site'],252);
 for(const s of manifest.shards){
   const a=registry.readDistrict({...query,districtId:s.districtId,kind:'admin-district'}),b=registry.readDistrict({...query,districtId:s.districtId,kind:'building'});
   assert.equal(a.total,1);assert.ok(b.total>0,s.districtId);
 }
 assert.equal(registry.inspectId({...query,id:directory.rows[0].id}).status,'ambiguous-kind');
 console.log(JSON.stringify({ownerCommits:{C:process.env.XL_MAP_C_COMMIT,D:process.env.XL_MAP_D_COMMIT,B:process.env.XL_MAP_B_COMMIT},
   sourceResidential:directory.rows.length,sourceNonresidential:survey.districts.flatMap(d=>d.buildings).length,
   sourceAccessDistricts:access.length,sourceBTransferEndpoints:endpoints.length,counts:summary.counts,
   sourceClaimsReviewed:{sampledBuildings,sampledEntrances,conflicts},uniqueConflictCount:summary.conflictCount,registryDigest:query.registryDigest}));
 if(process.env.XL_MAP_A_FULL_ARCHIVE_CHECK==='1'){
   const dir=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
   try{
     const receipt=exportPublicRegistryArchive({directory:dir,registry}),archived=openPublicRegistryArchive({directory:dir,expectedArchiveDigest:receipt.archiveDigest});
     const ids=registry.compareIndex().districtPins.map(d=>d.districtId);
     assert.equal(receipt.objectCount,70976);assert.equal(receipt.districtRefs,73726);
     for(const districtId of ids)assert.deepEqual(archived.readDistrictPin({...query,districtId}),registry.readDistrictPin({...query,districtId}));
     const source=scanRegistry(registry,ids),child=spawnSync(process.execPath,[fileURLToPath(new URL('./xl-map-02-a-registry-archive-scan.mjs',import.meta.url)),dir,receipt.archiveDigest],{encoding:'utf8'});
     assert.equal(child.status,0,child.stderr);const isolated=JSON.parse(child.stdout);
     for(const k of ['rows','pages','bytes','responseDigest'])assert.equal(isolated[k],source[k]);
     assert.deepEqual(archived.readObject({...query,kind:'building',id:directory.rows[0].id}),registry.readObject({...query,kind:'building',id:directory.rows[0].id}));
     assert.deepEqual(archived.inspectId({...query,id:directory.rows[0].id}),registry.inspectId({...query,id:directory.rows[0].id}));
     console.log(JSON.stringify({fullOwnerArchive:receipt,source,isolated}));
   }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
 // Use actual current owner B seam, C candidate archive and D demand reader
 // as concrete consumers, keeping their (potentially private) data inside
 // their own source module, never exporting it through the public registry.
 const baseReader=createMapManifestReader(manifest),locator=createCandidateBoundaryLocator(manifest);
 const seam=manifest.seams.find(s=>s.districtIds.join(',')==='YD-BC-01-D01,YD-BC-01-D04');
 assert.ok(seam);
 const roadProof=Ba.surveyAdministrativeRoads(map,[seam]).find(r=>r.road);
 assert.ok(roadProof);
 const ownerIndex=baseReader.readMapManifest(pin),bSourcePin=Ba.pinCrossBoundaryDependency(roadProof,ownerIndex);
 assert.equal(bSourcePin.activationEligible,false);
 const cSource=residentialRecords.find(r=>r.review.door==='road-947021813');assert.ok(cSource);
 const cArchive=Ca.createResidentialCandidateArchive(map,regionRows,[cSource],{sourcePins:{mapRevision:sourceRevision},
   localDoorAccess:B.localDoorAccess,boundaryLocator:locator});
 const cPin=cArchive.manifest.districts.find(x=>x.district===cSource.district);assert.ok(cPin);
 const dDistrict=survey.districts.find(x=>x.buildings.some(b=>b.id==='road-964043736'));
 const out=fs.mkdtempSync('/tmp/xl-map-a-registry-d-');
 try{
   const dManifest=Da.exportNationalPlanArchives({map,survey,mapRevision:sourceRevision,outputDir:out,districtId:dDistrict.district});
   const dReader=Dr.createCandidatePlanReader({archiveManifestJson:fs.readFileSync(out+'/manifest.json','utf8'),archiveManifestDigest:dManifest.digest,
     readMapManifest:baseReader.readMapManifest,readMapShard:baseReader.readMapShard,boundaryLocator:locator,
     readArchive:({districtId})=>fs.readFileSync(out+'/'+districtId+'.json','utf8')});
   const dQuery={world:manifest.world,revision:sourceRevision,manifestDigest:manifest.manifestDigest,archiveManifestDigest:dManifest.digest,
     mapShardDigest:manifest.shards.find(s=>s.shardId===dDistrict.district).digest,districtId:dDistrict.district,buildingId:'road-964043736',placement:'unplaced-alternative'};
   const cDependency=pinPublicRegistryDependencies(registry,{objects:[{kind:'building',id:cSource.review.door}],districtIds:[cSource.district]});
   const dDependency=pinPublicRegistryDependencies(registry,{objects:[{kind:'building',id:dQuery.buildingId}],districtIds:[dDistrict.district]});
   const bDependency=pinPublicRegistryDependencies(registry,{objects:[{kind:'road-segment',id:bSourcePin.candidateRoadId}],districtIds:roadProof.districtIds});
   let current=registry,cCalls=0,bCalls=0;
   const cBound=createRegistryBoundReader({getCurrentRegistry:()=>current,dependency:cDependency,readOwner:()=>{cCalls++;return Ca.readDistrictCandidateArchive(cArchive,cSource.district,cPin.digest)}});
   const dBound=createRegistryBoundReader({getCurrentRegistry:()=>current,dependency:dDependency,readOwner:q=>dReader.readBuildingPlan(q)});
   const bBound=createRegistryBoundReader({getCurrentRegistry:()=>current,dependency:bDependency,readOwner:()=>{bCalls++;return Ba.pinCrossBoundaryDependency(roadProof,ownerIndex)}});
   const cRead=await cBound(null);assert.equal(cRead.status,'owner-read-under-current-registry-pin');
   assert.ok(cRead.value?.data?.buildings?.some(x=>x.door===cSource.review.door));
   assert.ok((await dBound(dQuery)).value?.plan);assert.ok((await bBound(null)).value);
   const dStats=dReader.stats();
   // Isolated hypothetical C geometry revision, not a change to the actual
   // source owner. Only exact original public building ID is edited. All
   // other catalogues keep their original evidence/geometry and new source pin.
   const changedManifest={...manifest,sourceRevision:'isolated-owner-registry-revision'};
   const changed=cat.map(c=>({...structuredClone(c),sourceRevision:changedManifest.sourceRevision}));
   const edit=changed[0].records.find(r=>r.kind==='building'&&r.id===cSource.review.door);assert.ok(edit);
   edit.geometry.coordinates[0]+=1;
   current=createPublicMapRegistry({manifest:changedManifest,catalogues:changed,verifyCatalogue:c=>changed.includes(c)});
   const diff=comparePublicRegistryRevisions(registry,current);
   assert.equal(diff.changedDistricts.length,1);assert.equal(diff.changedDistricts[0].districtId,cSource.district);assert.equal(diff.unchangedDistricts.length,295);
   assert.deepEqual(diff.changes.map(c=>[c.kind,c.id,c.status]),[['building',cSource.review.door,'geometry-revised-same-id']]);
   assert.deepEqual(validatePublicRegistryDependencies(current,cDependency).staleObjects,[{kind:'building',id:cSource.review.door}]);
   assert.deepEqual(validatePublicRegistryDependencies(current,cDependency).staleDistricts,[cSource.district]);
   const dStatus=validatePublicRegistryDependencies(current,dDependency),bStatus=validatePublicRegistryDependencies(current,bDependency);
   assert.equal(dStatus.requiresFreshPin,true);assert.deepEqual(dStatus.staleObjects,[]);assert.deepEqual(dStatus.staleDistricts,[]);
   assert.equal(bStatus.requiresFreshPin,true);assert.deepEqual(bStatus.staleObjects,[]);
   assert.equal((await cBound(null)).status,'registry-dependency-stale');
   assert.equal((await dBound(dQuery)).status,'registry-dependency-stale');
   assert.equal((await bBound(null)).status,'registry-dependency-stale');
   assert.equal(cCalls,1);assert.equal(bCalls,1);assert.deepEqual(dReader.stats(),dStats);
   console.log(JSON.stringify({registryDependencyRevisionFixture:{changedDistricts:diff.changedDistricts.length,unchangedDistricts:diff.unchangedDistricts.length,
     cObjectId:cSource.review.door,dObjectId:dQuery.buildingId,bRouteId:bSourcePin.candidateRoadId,cOwnerReads:cCalls,bOwnerReads:bCalls,dArchiveReads:dStats.archiveReads,
     oldOwnerReadersRejected:true,formalValidationComplete:false}}));
 }finally{fs.rmSync(out,{recursive:true,force:true})}

});
