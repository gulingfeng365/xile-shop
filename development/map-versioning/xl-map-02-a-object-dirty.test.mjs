import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {manifest,physical,base,owner,stage,ops,declared,before,after,visual} from './xl-map-02-a-object-delta-fixture.mjs';
import {createShadowObjectStore,createShadowObjectIndex,objectArchivePin,restoreShadowObjectStore,shadowObjectValueDigest} from './xl-map-02-a-object-delta.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>shadowObjectValueDigest(a)===shadowObjectValueDigest(b);
const sourceDigest='7923a673d10fd5cf12b0431e6e618e7cdbec18cf4fc06031d4011e7e0988f654';
const cases=[
 {name:'actual-F-original-visual-only',operations:[ops[1]],districts:[visual.districtIds[0]],physical:0,visual:1,snapshot:'3e0f47b9bf17e9462b0a36e6ef98c990cf76cbf6b404054ded11f8de2a672426',archive:'49e308364bf98b7a1487e3532d7c75ae3e6681c2fcbf8b91001b8b6cb0ad694f'},
 {name:'isolated-existing-source-site-one-unit-proposal',operations:[ops[0]],districts:[before.districtIds[0]],physical:1,visual:0,snapshot:'36787e5795b179b93c06cd71de52be622a97943b4ff62345123559242ca00097',archive:'4a0705196fd1a17120bad95995a41fbaa62c00c3bfad2467999169368ea26eab'},
 {name:'two-independent-source-district-candidate',operations:ops,districts:declared,physical:1,visual:1,snapshot:'73f8e10d501099d63e90166f5b17e2da0fcde2b7e7f7af4852cfe2c6dc43a068',archive:'c4d9b1f651f43c7891a5a491e46ab66a787ccd51981a7f8d7fca399c36dbccd3'}
];
function expectedDiag(d,p,v){return {dirtyDistricts:d,physicalLayers:p,visualLayers:v,reusedDistricts:296-d,reusedLayers:592-p-v,layerDigestComputations:p+v,indexDigestComputations:d,globalSnapshotDigestComputations:1,totalDistricts:296}}
function raw(snapshot){return snapshot.objects.map(({objectDigest,geometryDigest,appearanceDigest,...r})=>r)}
function oracle(snapshot,operations,verifyOwnerRecord){
 const map=new Map(raw(snapshot).map(r=>[r.id,r]));for(const op of operations){if(op.record)map.set(op.id,op.record);else map.delete(op.id)}
 return createShadowObjectIndex({manifest,records:[...map.values()],verifyOwnerRecord:(r,c)=>verifyOwnerRecord(r,c)||c.operation==='base'&&operations.some(op=>op.record&&same(r,op.record))});
}
function compareAll(store,receipt,original,expected,districts){
 const candidate=store.readSnapshot(receipt.candidateSnapshotDigest),rollback=store.readSnapshot(receipt.rollbackSnapshotDigest);
 assert.deepEqual(candidate,expected);assert.deepEqual(rollback,original);
 for(const s of original.shards){assert.deepEqual(store.readDistrict({snapshotDigest:receipt.rollbackSnapshotDigest,districtId:s.districtId}),s);
   const after=store.readDistrict({snapshotDigest:receipt.candidateSnapshotDigest,districtId:s.districtId});
   if(!districts.includes(s.districtId))assert.deepEqual(after,s);}
}
test('H exact actual F and isolated original physical three cases: only dirty layer and district hashes, unchanged canonical snapshots and archive pins',()=>{
 assert.equal(hash(base),sourceDigest);assert.equal(physical.length,252);assert.equal(base.shards.length,296);
 for(const c of cases){
   const store=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
   assert.deepEqual(store.dirtyDiagnostics(),{successfulPlanComputations:0,lastDirtyWork:null});
   const req={...stage,requestId:'H-exact-'+c.name,operations:c.operations,declaredDistricts:c.districts};
   const plan=store.planObjectDelta(req);assert.deepEqual(store.dirtyDiagnostics().lastDirtyWork,expectedDiag(c.districts.length,c.physical,c.visual));
   const v=store.validateObjectDelta({...req,expectedPlanId:plan.planId});assert.deepEqual(store.dirtyDiagnostics().lastDirtyWork,expectedDiag(c.districts.length,c.physical,c.visual));
   const receipt=store.stageObjectDelta({...req,expectedPlanId:plan.planId,expectedValidationDigest:v.validationDigest});
   assert.equal(store.dirtyDiagnostics().successfulPlanComputations,3);assert.deepEqual(store.dirtyDiagnostics().lastDirtyWork,expectedDiag(c.districts.length,c.physical,c.visual));
   assert.equal(receipt.candidateSnapshotDigest,c.snapshot);assert.equal(objectArchivePin(store.archive(receipt.stageId)),c.archive);
   compareAll(store,receipt,base,oracle(base,c.operations,owner),c.districts);
   assert.equal(hash(base),sourceDigest);assert.equal(receipt.activationEligible,false);
   const restored=restoreShadowObjectStore(store.archive(receipt.stageId),{expectedArchiveDigest:c.archive,manifest,baseSnapshot:base,verifyOwnerRecord:owner});
   assert.deepEqual(restored.receipt,receipt);assert.deepEqual(restored.store.dirtyDiagnostics().lastDirtyWork,expectedDiag(c.districts.length,c.physical,c.visual));
   assert.deepEqual(store.stageObjectDelta(req),receipt);assert.equal(store.stats().stages,1);
 }
});
test('same district actual original F visual + isolated source geometry changes only one index/two layers; old dependency removal carries both original districts',()=>{
 const sameSite=physical.find(r=>r.districtIds[0]===visual.districtIds[0]);assert.ok(sameSite);
 const proposed=structuredClone(sameSite);proposed.geometry.stopBox[0]+=1;proposed.evidenceDigest=hash({scope:'isolated-candidate-same-district',geometry:proposed.geometry});
 const verify=(r,c)=>owner(r,c)||c.operation==='replace-physical-geometry'&&c.previous?.id===sameSite.id&&same(r,proposed);
 const mixed=[{operation:'replace-physical-geometry',id:sameSite.id,expectedObjectDigest:base.objects.find(o=>o.id===sameSite.id).objectDigest,record:proposed},ops[1]];
 const s=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:verify});
 const r=s.stageObjectDelta({...stage,operations:mixed,declaredDistricts:visual.districtIds,requestId:'isolated-same-source-district'});
 assert.deepEqual(s.dirtyDiagnostics().lastDirtyWork,expectedDiag(1,1,1));assert.deepEqual(r.changes.map(x=>[x.physicalChanged,x.visualChanged]),[[true,true]]);
 compareAll(s,r,base,oracle(base,mixed,verify),visual.districtIds);
 // An explicitly owner-listed neighbouring load dependency is not a claim
 // of physical membership or road access. Remove it later, with old+new
 // affected scope fully declared.
 const seam=manifest.seams.find(x=>x.districtIds.includes(before.districtIds[0])),neighbour=seam.districtIds.find(d=>d!==before.districtIds[0]);
 const addedDep=structuredClone(after);addedDep.dependencies.push({districtId:neighbour,shardDigest:manifest.shards.find(x=>x.districtId===neighbour).digest});
 addedDep.dependencies.sort((a,b)=>a.districtId.localeCompare(b.districtId));addedDep.evidenceDigest=hash({scope:'isolated-owner-load-dependency',neighbour});
 const removedDep=structuredClone(after);removedDep.geometry.stopBox[0]+=1;removedDep.evidenceDigest=hash({scope:'isolated-remove-owner-load-dependency',neighbour});
 const depOwner=(r,c)=>owner(r,c)||r!==null&&(c.operation==='base'||c.operation==='replace-physical-geometry')&&[addedDep,removedDep].some(x=>same(x,r));
 const first=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:depOwner}),districts=[before.districtIds[0],neighbour];
 const a=[{...ops[0],record:addedDep}],aReceipt=first.stageObjectDelta({...stage,requestId:'add-isolated-load-dependency',operations:a,declaredDistricts:districts});
 assert.deepEqual(first.dirtyDiagnostics().lastDirtyWork,expectedDiag(2,2,0));
 const aSnapshot=first.readSnapshot(aReceipt.candidateSnapshotDigest);compareAll(first,aReceipt,base,oracle(base,a,depOwner),districts);
 const next=createShadowObjectStore({manifest,baseSnapshot:aSnapshot,verifyOwnerRecord:depOwner}),b=[{operation:'replace-physical-geometry',id:before.id,expectedObjectDigest:aSnapshot.objects.find(o=>o.id===before.id).objectDigest,record:removedDep}];
 assert.throws(()=>next.planObjectDelta({expectedBaseDigest:aSnapshot.snapshotDigest,requestId:'miss-old-dependency',operations:b,declaredDistricts:before.districtIds}),/impact declaration/);
 assert.deepEqual(next.dirtyDiagnostics(),{successfulPlanComputations:0,lastDirtyWork:null});
 const bReceipt=next.stageObjectDelta({expectedBaseDigest:aSnapshot.snapshotDigest,requestId:'remove-isolated-load-dependency',operations:b,declaredDistricts:districts});
 assert.deepEqual(next.dirtyDiagnostics().lastDirtyWork,expectedDiag(2,2,0));
 compareAll(next,bReceipt,aSnapshot,oracle(aSnapshot,b,depOwner),districts);
 assert.ok(!next.readDistrict({snapshotDigest:bReceipt.candidateSnapshotDigest,districtId:neighbour}).physical.some(x=>x.id===before.id));
 assert.equal(hash(base),sourceDigest);
});
