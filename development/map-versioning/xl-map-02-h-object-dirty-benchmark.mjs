// Candidate-only dirty-shard timing and independent full overlay rebuild oracle.
// Uses the actual A source 252-site fixture and its original F visual record.
// Physical shift is A's isolated, explicitly unplaced test edit, not a planned
// formal road, building, address, rights, or nationwide engine regeneration.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const dir=process.env.XL_MAP_A_DIR,repeat=Number(process.argv[2]||3);
if(!dir||![1,3,5].includes(repeat))throw Error('Set XL_MAP_A_DIR; repetitions 1, 3 or 5 only');
const load=p=>import(pathToFileURL(resolve(dir,p)).href);
const [{manifest,physical,base,owner,stage,ops,declared,before,visual},{createShadowObjectStore,createShadowObjectIndex,objectArchivePin,restoreShadowObjectStore}]=await Promise.all([load('xl-map-02-a-object-delta-fixture.mjs'),load('xl-map-02-a-object-delta.mjs')]);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
assert.equal(physical.length,252);assert.equal(base.shards.length,296);assert.equal(declared.length,2);
const sourceDigest=hash(base),sourceObjects=base.objects.map(o=>[o.id,o.objectDigest]);
const cases=[
 {name:'actual-F-original-visual-only',operations:[ops[1]],districts:[visual.districtIds[0]],physical:0,visual:1},
 {name:'isolated-existing-source-site-one-unit-proposal',operations:[ops[0]],districts:[before.districtIds[0]],physical:1,visual:0},
 {name:'two-independent-source-district-candidate',operations:ops,districts:declared,physical:1,visual:1},
];
const values=new Map(),elapsed=(fn)=>{const t=performance.now(),value=fn();return {value,ms:performance.now()-t}};
const stats=a=>{a.sort((x,y)=>x-y);return {samples:a.length,minMs:a[0],medianMs:a[Math.floor(a.length/2)],maxMs:a.at(-1)}};
for(let i=0;i<repeat;i++)for(const c of cases){
 const {value:store,ms:initMs}=elapsed(()=>createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner}));
 const request={...stage,operations:c.operations,declaredDistricts:c.districts,requestId:'H-exact-'+c.name};
 const diagnosticExpected={dirtyDistricts:c.districts.length,physicalLayers:c.physical,visualLayers:c.visual,reusedDistricts:296-c.districts.length,reusedLayers:592-c.physical-c.visual,layerDigestComputations:c.physical+c.visual,indexDigestComputations:c.districts.length,globalSnapshotDigestComputations:1,totalDistricts:296};
 const diagnostics=store=>{if(typeof store.dirtyDiagnostics!=='function')return null;const d=store.dirtyDiagnostics().lastDirtyWork;assert.deepEqual(d,diagnosticExpected);return d};
 const p=elapsed(()=>store.planObjectDelta(request));assert.equal(store.stats().stages,0);const dirtyWork=diagnostics(store);
 const q={...request,expectedPlanId:p.value.planId};
 const v=elapsed(()=>store.validateObjectDelta(q));assert.equal(v.value.formalValidationComplete,false);assert.equal(store.stats().stages,0);assert.deepEqual(diagnostics(store),dirtyWork);
 const s=elapsed(()=>store.stageObjectDelta({...q,expectedValidationDigest:v.value.validationDigest}));
 const r=s.value;assert.deepEqual(diagnostics(store),dirtyWork);
 assert.equal(r.activationEligible,false);assert.equal(r.formalRights,null);assert.equal(r.changes.length,c.districts.length);assert.equal(r.unchangedDistricts.length,296-c.districts.length);
 assert.equal(r.changes.filter(x=>x.physicalChanged).length,c.physical);assert.equal(r.changes.filter(x=>x.visualChanged).length,c.visual);
 assert.deepEqual(r.changes.map(x=>x.districtId).sort(),[...c.districts].sort());assert.equal(r.rollbackSnapshotDigest,base.snapshotDigest);
 // Oracle: fully rebuild the overlay index from explicit source records and the
 // exact authorized fixture candidate records. This is not a full physical
 // world rebuild. No candidate is granted original source/production status.
 const raw=new Map(physical.map(x=>[x.id,x]));for(const op of c.operations)raw.set(op.id,op.record);
 const fixtureVerify=(r,ctx)=>owner(r,ctx)||ctx.operation==='base'&&c.operations.some(op=>same(r,op.record));
 const full=elapsed(()=>createShadowObjectIndex({manifest,records:[...raw.values()],verifyOwnerRecord:fixtureVerify}));
 assert.equal(full.value.snapshotDigest,r.candidateSnapshotDigest);
 const validation=elapsed(()=>{
   for(const old of base.shards){
     const n=store.readDistrict({snapshotDigest:r.candidateSnapshotDigest,districtId:old.districtId}),o=store.readDistrict({snapshotDigest:r.rollbackSnapshotDigest,districtId:old.districtId}),ref=full.value.shards.find(x=>x.districtId===old.districtId);
     assert(same(n,ref));assert(same(o,old));if(!c.districts.includes(old.districtId))assert(same(n,old));
   }
   for(const [id] of sourceObjects){
     const original=base.objects.find(x=>x.id===id),read=store.readObject({snapshotDigest:r.candidateSnapshotDigest,id}),rollback=store.readObject({snapshotDigest:r.rollbackSnapshotDigest,id});
     assert(same(rollback,original));assert(same(read,full.value.objects.find(x=>x.id===id)));if(!c.operations.some(x=>x.id===id))assert(same(read,original));
   }
   assert.equal(hash(base),sourceDigest);
 });
 const replay=elapsed(()=>store.stageObjectDelta({...q,expectedValidationDigest:v.value.validationDigest}));assert(same(replay.value,r));assert.equal(store.stats().stages,1);assert.deepEqual(diagnostics(store),dirtyWork);
 const archive=elapsed(()=>store.archive(r.stageId)),restore=elapsed(()=>restoreShadowObjectStore(archive.value,{expectedArchiveDigest:objectArchivePin(archive.value),manifest,baseSnapshot:base,verifyOwnerRecord:owner}));assert(same(restore.value.receipt,r));assert.deepEqual(diagnostics(restore.value.store),dirtyWork);
 const row={initMs,planMs:p.ms,validateMs:v.ms,stageMs:s.ms,fullOverlayRebuildMs:full.ms,allDistrictAndSourceObjectCompareMs:validation.ms,replayMs:replay.ms,archiveMs:archive.ms,restoreMs:restore.ms,archiveBytes:Buffer.byteLength(archive.value)};
 const immutable={sourceRevision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,baseSnapshotDigest:base.snapshotDigest,candidateSnapshotDigest:r.candidateSnapshotDigest,rollbackSnapshotDigest:r.rollbackSnapshotDigest,changes:r.changes,unchangedDistricts:r.unchangedDistricts,unchangedOriginalSourceObjects:252-c.physical,dirtyWork,archiveDigest:objectArchivePin(archive.value)};
 const prior=values.get(c.name)??{immutable,rows:[]};assert(same(immutable,prior.immutable));prior.rows.push(row);values.set(c.name,prior);
}
// Negative controls are separate from timed samples and must leave no stage.
const guard=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
assert.throws(()=>guard.stageObjectDelta({...stage,expectedBaseDigest:'0'.repeat(64)}),/Stale object snapshot/);
assert.throws(()=>guard.stageObjectDelta({...stage,declaredDistricts:[declared[0]]}),/impact declaration/);
assert.equal(guard.stats().stages,0);
const results=Object.fromEntries([...values].map(([name,{immutable,rows}])=>[name,{...immutable,metrics:Object.fromEntries(Object.keys(rows[0]).filter(k=>k!=='archiveBytes').map(k=>[k,stats(rows.map(x=>x[k]))])),archiveBytes:rows[0].archiveBytes}]));
console.log(JSON.stringify({scope:'local-shadow-object-overlay-dirty-benchmark-v1',originalSourceObjects:252,districts:296,mappedSourceCities:63,repetitions:repeat,sourceDigest,results,staleAndIncompleteScopeRejected:true,physicalWorldRegenerationMeasured:false,oldProductionSaveWrite:false,actualServerLoad:null,formalAuthorization:false,nodeProcessPeakRssBytes:process.resourceUsage().maxRSS*1024}));
