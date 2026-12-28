import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {screenOriginalComponentRoadGround,createNationalComponentGroundScreen,compactNationalGroundSummary} from './xl-map-02-b-component-ground-screen.mjs';
const p=(d,f)=>process.env[d]?pathToFileURL(process.env[d]+'/'+f):new URL('./'+f,import.meta.url),load=(d,f)=>import(p(d,f).href),A='XL_MAP_A_DIR',C='XL_MAP_C_DIR',directory=process.env.XL_MAP_A_ARCHIVE_DIR,archiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST,queueFile=process.env.XL_MAP_C_QUEUE,checkpointDir=process.env.XL_MAP_B_GROUND_CHECKPOINTS;
const expectedCManifestDigest='0ba924988a37131f3922a30c2516987e4225004d091520b8ccf119871d0ececf';
test('original component screen exact B24 fixture; no complete clearance from finite samples',()=>{
 const w=createAccessMap(),fixture=JSON.parse(readFileSync(new URL('./xl-map-02-b-rectilinear-source-observation.json',import.meta.url))),q=fixture.request,screen=screenOriginalComponentRoadGround(w,{originalRect:q.originalRect,originalMarker:q.originalMarker,components:q.components,recordSamples:true});
 assert.equal(screen.status,'observed-original-road-ground-conflict');assert.equal(screen.tested,747);assert.equal(screen.footway,54);assert.equal(screen.road,0);assert.equal(screen.water,0);assert.equal(screen.vehicleClearanceVerified,false);assert.equal(screen.completeWalkVerified,false);assert.equal(screen.fullRoadClearanceVerified,false);assert.deepEqual(screen.samples.map(s=>[...s.point,s.tileKey,fixture.pieces.findIndex(p=>JSON.stringify(p)===JSON.stringify(s.addedPiece)),s.road,s.water,s.footway]),fixture.samples);
 const limited=screenOriginalComponentRoadGround(w,{originalRect:q.originalRect,originalMarker:q.originalMarker,components:q.components,maxSamples:1});assert(limited.limited);assert(!limited.activationEligible);assert.equal(limited.tested+limited.unknown,1);
 assert.equal(screenOriginalComponentRoadGround(w,{originalRect:q.originalRect,originalMarker:q.originalRect.slice(0,2),components:q.components}).status,'candidate-components-or-marker-invalid');assert.throws(()=>createNationalComponentGroundScreen(w,{}),/pins required/);
});
test('actual C national queue all original chosen component candidates reviewed through exact public registry; resumable per district',{skip:!directory||!archiveDigest||!queueFile||!existsSync(queueFile)||!existsSync(p(C,'xl-map-02-c-deficient-approval-queue.mjs'))||!existsSync(p(A,'xl-map-02-a-registry-archive.mjs'))},async t=>{
 const [AF,AM,AA,CC]=await Promise.all([load(A,'xl-map-02-a-object-delta-fixture.mjs'),load(A,'xl-map-02-a-manifest.mjs'),load(A,'xl-map-02-a-registry-archive.mjs'),load(C,'xl-map-02-c-deficient-approval-queue.mjs')]),w=createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),registry=AA.openPublicRegistryArchive({directory,expectedArchiveDigest:archiveDigest,maxCachedBlobs:32,maxCachedBytes:24*1024*1024}),registryPin=registry.pin(),queue=JSON.parse(readFileSync(queueFile));
 assert.equal(queue.manifest.manifestDigest,expectedCManifestDigest);assert.equal(queue.manifest.sourcePins.C,'35ec6c8dfa3bd6626ea1d552d3f1a6481e866a33');
 const service=createNationalComponentGroundScreen(w,{index,registry,registryPin,queueManifest:queue.manifest,expectedCManifestDigest,readCPage:(id,q)=>CC.readDeficientApprovalQueuePage(queue,id,q),verifyCManifest:m=>m===queue.manifest});
 const empty=service.summarize([]);assert.equal(empty.districtCount,296);assert.equal(empty.allHistoricalCandidates,10549);assert.equal(empty.unknownDistricts,296);
 const first=service.readDistrict('YD-FY-05-D01');assert(first);assert.throws(()=>service.reviewDistrict({...first,rows:first.rows.slice(1)}),/unverified/);
 const rows=[],selected=process.env.XL_MAP_B_GROUND_DISTRICTS?new Set(process.env.XL_MAP_B_GROUND_DISTRICTS.split(',')):null;
 if(checkpointDir)mkdirSync(checkpointDir,{recursive:true});
 for(const id of service.districtIds){const path=checkpointDir?join(checkpointDir,id+'.json'):null;let r=null;
  if(path&&existsSync(path)){const saved=JSON.parse(readFileSync(path));if(service.validateCheckpoint(saved))r=saved;else throw Error('stale checkpoint '+id);}
  if(!r&&(!selected||selected.has(id))){r=service.reviewDistrict(service.readDistrict(id));if(path){writeFileSync(path+'.tmp',JSON.stringify(r)+'\n');renameSync(path+'.tmp',path)}}
  if(r)rows.push(r);
  if(rows.length&&rows.length%50===0)console.log('original C candidate districts checkpointed',rows.length);
 }
 const report=service.summarize(rows);if(checkpointDir){const path=join(checkpointDir,'summary.json');writeFileSync(path+'.tmp',JSON.stringify(report,null,2)+'\n');renameSync(path+'.tmp',path);}
 assert.equal(report.districtCount,296);assert.equal(report.allHistoricalCandidates,10549);assert.equal(report.completedDistricts+report.unknownDistricts,296);assert(rows.every(r=>r.stats.sourceUnknown+r.stats.invalidComponents+r.stats.observed+r.stats.noObserved===r.stats.chosenUnions));
 const actual=rows.find(r=>r.districtId==='YD-FY-05-D01')?.rows.find(r=>r.id==='road-1529179957');if(actual){assert.equal(actual.status,'observed-original-road-ground-conflict');assert.equal(actual.historicalCObservedConflict,false);assert.equal(actual.footway,54);assert.equal(actual.tested,747);assert.equal(actual.sampledTileKeys.length,2);}
 if(!selected){assert.equal(report.completedDistricts,296);assert.equal(report.totals.allHistoricalCandidates,10549);assert.equal(report.totals.chosenUnions,7671);assert.equal(report.totals.selectedHistoricClear,1);assert(actual);
   const durable=JSON.parse(readFileSync(new URL('./xl-map-02-b-national-component-ground-summary.json',import.meta.url)));assert.deepEqual(durable,compactNationalGroundSummary(report));}
 if(rows.length){const old=rows[0];assert.equal(service.validateCheckpoint({...old,stats:{...old.stats,observed:0},districtReviewDigest:'tampered'}),false);assert.throws(()=>service.summarize([old,old]),/duplicate/);}
 t.diagnostic(JSON.stringify({districts:report.districtCount,completed:report.completedDistricts,unknown:report.unknownDistricts,allHistorical:report.allHistoricalCandidates,totals:report.totals,historyTotals:report.historyTotals,sampleTotals:report.sampleTotals,archiveStats:registry.stats()}));
});
