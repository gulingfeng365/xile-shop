// Generic local-only aggregate test. Owner-supplied local archives and
// external expected aggregate are deliberately not included in this tree.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {compareOriginalFunctionRegistryAggregates} from './xl-map-02-f-source-function-revision.mjs';
import {buildPublicSpaceReview} from './xl-map-02-f-public-space.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','B_MODULE','A_REGISTRY_ARCHIVE_MODULE','A_FIXTURE_MODULE','B_FOOTWAY_MODULE','B_SOURCE_EVIDENCE_MODULE'];
const required=['XL_MAP_A_REGISTRY_DIR','XL_MAP_A_NEW_ARCHIVE_DIR','XL_MAP_LOCAL_AGGREGATE_EXPECTED','XL_MAP_B_POINT_DIR','XL_MAP_B_CONTINUITY_DIR'];
if(required.some(v=>!process.env[v]))test('local-only original registry comparison requires separately authorized source archives',{skip:true},()=>{});
else test('six-district aggregate comparison retains source history and rejects old current-pin evidence',async()=>{
 const [a,aBoundary,aObjects,b,aa,af,bf,B]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v]))),expected=JSON.parse(readFileSync(process.env.XL_MAP_LOCAL_AGGREGATE_EXPECTED,'utf8')),oldArchiveDigest=expected.aggregate.oldArchiveDigest,newArchiveDigest=expected.aggregate.newArchiveDigest,
 oldRegistry=aa.openPublicRegistryArchive({directory:process.env.XL_MAP_A_REGISTRY_DIR,expectedArchiveDigest:oldArchiveDigest,maxCachedBlobs:16,maxCachedBytes:12*1024*1024}),newRegistry=aa.openPublicRegistryArchive({directory:process.env.XL_MAP_A_NEW_ARCHIVE_DIR,expectedArchiveDigest:newArchiveDigest,maxCachedBlobs:16,maxCachedBytes:12*1024*1024}),expectedOldPin=oldRegistry.pin(),expectedNewPin=newRegistry.pin(),originalLocalReview=buildPublicSpaceReview({a,b,aBoundary,aObjects});
 assert.equal(expectedOldPin.registryDigest,expected.aggregate.oldRegistryDigest);assert.equal(expectedNewPin.registryDigest,expected.aggregate.newRegistryDigest);
 const opts={oldRegistry,newRegistry,oldArchiveDigest,newArchiveDigest,expectedOldPin,expectedNewPin,originalLocalReview,internalOnly:true};assert.throws(()=>compareOriginalFunctionRegistryAggregates({...opts,internalOnly:false}),/local-only/);
 const r=compareOriginalFunctionRegistryAggregates(opts);assert.deepEqual(r,expected.aggregate);
 assert.equal(r.rawNewSourceDisclosed,false);assert.equal(r.actualNewBuildings,null);assert.equal(r.actualLandRights,null);
 assert.ok(r.rows.every(d=>d.sourceKinds.every(k=>k.oldSourceMissingCount===0&&k.oldSourceRecordChangedCount===0&&k.oldGeometryRevisionChangedCount===0)));
 const manifest=af.manifest,index=a.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),registryPin=expectedOldPin,originalCurrent={indexPin:index.pin,registryPin,shardDigests:Object.fromEntries(index.shards.map(s=>[s.districtId,s.digest]))},world=b.createAccessMap(),reviewer=bf.createOriginalFootwayRunReviewer(world,{index,registry:oldRegistry,registryPin,readCurrentPins:()=>originalCurrent});
 const readPoint=(mode,id)=>JSON.parse(readFileSync(process.env.XL_MAP_B_POINT_DIR+'/'+(mode==='near'?'':mode+'-48/')+id+'.json')),readContinuity=(mode,id)=>JSON.parse(readFileSync(process.env.XL_MAP_B_CONTINUITY_DIR+'/'+mode+'/'+id+'.json'));
 const oldB=B.createOriginalFootwayEvidenceReader(world,{reviewer,index,registryPin,readCurrentPins:()=>originalCurrent,readPointEvidence:readPoint,readContinuityEvidence:readContinuity});let rejected=0;
 for(const d of r.rows){const oldSourcePin={sourceRevision:expectedOldPin.revision,manifestDigest:expectedOldPin.manifestDigest,registryDigest:expectedOldPin.registryDigest,shardDigest:originalCurrent.shardDigests[d.districtId]},newSourcePin={...oldSourcePin,registryDigest:expectedNewPin.registryDigest};for(const mode of ['near','distant','vertical']){const x=oldB.districtStatus({districtId:d.districtId,mode,expectedSourcePin:newSourcePin});assert.equal(x.status,'unverified');assert.equal(x.pointEvidence,null);assert.equal(x.path,null);rejected++;}}
 assert.equal(rejected,expected.oldBNewRegistryRequestsRejected);
 const safe=JSON.stringify(r);assert.ok(!/road-|stop\d|metro-\d|coordinates|recordDigest|geometryRevision/.test(safe.replaceAll('oldGeometryRevisionChangedCount','count')));
 // No external aggregate or source metadata is printed by this test.
 console.log('Original local-only complete aggregate matches separately authorized fixture; raw new source not disclosed.');
});
