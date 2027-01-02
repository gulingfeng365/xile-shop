// Compact per-profile static draft. This module is not the live native
// floor owner; no signed map, room/door assignment, asset, player or runtime
// activation. All input bytes must be the exact reviewed source artifacts.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {metre,national} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const numeric=['grossM2','usableM2','freeM2','walkableM2'],close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-8;
const lineage={
 base:{pr:2540,head:'5ff8bcf8353ced5cebd1a260d4e6ad08288d0b2b',sourceMerge:'d0384730a25a68ea9caf4d09a9e054f79b2e9a22',rawSHA:'47939643414beca3e76fda43a7a2ca5c11167f4dbf8f5432f11808f8b266abd0',lots:2448,profiles:3},
 increment:{pr:2550,head:'84f8e144cc23350c635d7a29042800bf83094379',sourceMerge:'56d0847052c7d1b48866628333f2b7bcb41d3a0b',rawSHA:'a083409a37454e8ca68bd115948d86e15243cf6f28ae67a7dfab9298cc1c58ad',lots:9893,profiles:34}
};
const pins={
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',
 'site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
};
function input(bytes,key){ck(sha(bytes)===lineage[key].rawSHA,'wrong exact source ledger '+key);const p=JSON.parse(bytes);ck(p.sourceOnly===true&&p.signedMapChanged===false&&p.mayActivate===false,'wrong ledger authority');return p;}
function deepFreeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))deepFreeze(v);Object.freeze(o);}return o;}
const verified=new WeakSet();
function associate(profileRows,pool){
 const s=profileRows.originalSpec;
 ck(hash(s)===profileRows.profileSHA&&s.operatingCapacity===null&&eq(s.capacity,profileRows.oldCapacity)&&eq(s.capacity,profileRows.unchangedOriginalCapacity),'old spec or design capacity differs');
 const floors=profileRows.changedFloors??[{level:1,originalFloorSHA:profileRows.originalFloorSHA,candidateFloorSHA:profileRows.candidateFloorSHA,candidateFloor:profileRows.candidateFloor,oldRoomLocalDoors:profileRows.oldRoomLocalDoors}];
 const calculated=Object.fromEntries(numeric.map(k=>[k,s[k]])),packed=[];
 for(const f of floors){
  const old=serviceFloor(s,f.level),candidate=f.candidateFloor;
  ck(hash(old)===f.originalFloorSHA&&hash(candidate)===f.candidateFloorSHA&&eq(old.entry,candidate.entry)&&eq(old.core,candidate.core)&&eq(old.corridor,candidate.corridor),'original/candidate floor pin or native core differs');
  const oldRooms=old.rooms.map(r=>({id:r.id,kind:r.kind,door:r.door,point:r.point,capacity:r.capacity??null}));
  ck(oldRooms.every(r=>{const q=candidate.rooms.find(x=>x.id===r.id);return q&&q.kind===r.kind&&eq(q.door,r.door)&&eq(q.point,r.point)&&(q.capacity??null)===r.capacity;})&&new Set(candidate.rooms.map(r=>r.id)).size===candidate.rooms.length,'old native room/door/capacity differs');
  const added=candidate.rooms.filter(r=>!old.rooms.some(q=>q.id===r.id));
  ck(added.every(r=>r.id.startsWith('unassigned-')&&(r.formalRoomId??null)===null&&(r.capacity??null)===null),'unexpected formal room');
  const markerChanges=old.fixtures.flatMap((q,i)=>{const r=candidate.fixtures[i];ck(r&&eq({...r,rect:q.rect},q),'old fixture identity or type changed');return eq(q.rect,r.rect)?[]:[{oldIndex:i,room:q.room,kind:q.kind,oldRect:q.rect,newRect:r.rect,actualAssetMoved:false}];});
  const newMarkers=candidate.fixtures.slice(old.fixtures.length);ck(newMarkers.every(r=>(r.formalId??null)===null),'formal marker invented');
  const b=measureFloor(s,old),a=measureFloor(s,candidate);
  for(const k of numeric){calculated[k]+=a[k]-b[k];if(f.oldMeasured)ck(close(b[k],f.oldMeasured[k])&&close(a[k],f.candidateMeasured[k]),'measured floor differs '+k);}
  ck(close(a.grossM2,b.grossM2),'new footprint or storey');
  const key=f.candidateFloorSHA,prev=pool.get(key);if(prev)ck(eq(prev,candidate),'duplicate digest different bytes');else pool.set(key,candidate);
  packed.push({level:f.level,originalNativeFloorSHA:f.originalFloorSHA,candidateFloorObjectSHA:key,oldRooms,existingFixtureMarkersMoved:markerChanges,newUnassignedFixtureMarkers:newMarkers.map((r,i)=>({candidateKey:'unassigned-fixture-'+f.level+'-'+i,room:r.room,kind:r.kind,rect:r.rect,formalAssetId:null})),unassignedRoomAndDoorAllocations:added.map(r=>({candidateKey:r.id,localRect:r.rect,localDoor:r.door,localPoint:r.point,formalRoomId:null,formalDoorId:null,requiredOwnerAssignment:true})),originalMeasure:b,candidateMeasure:a});
 }
 ck(new Set(packed.map(f=>f.level)).size===packed.length&&packed.every(f=>f.level<=s.levels)&&numeric.every(k=>close(calculated[k],profileRows.candidateMetrics[k])&&close(s[k],profileRows.originalMetrics[k])),'pack metric or existing storey mismatch');
 return {oldSpecSHA:profileRows.profileSHA,originalSignedSpec:s,approvedSourcePR:profileRows.sourcePR??profileRows.pr,approvedSourceMerge:profileRows.sourceMerge,originalExpectedLots:profileRows.expectedLots,originalDesignCapacity:s.capacity,candidateMetricProposal:calculated,unchangedNativeLevels:s.levels,changedExistingFloors:packed,mayActivate:false,formalRoomAndDoorAssignmentComplete:false};
}
export function composeReviewedIndoorProfilePack({baseLedgerBytes,incrementLedgerBytes}){
 ck(national&&metre===24,'national static source required');
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong source spine '+path);
 // Both prior source-merge pins must be populated by actual review, not a
 // caller flag. Until then this is a material preparation only and rejects.
 ck(typeof lineage.increment.sourceMerge==='string'&&lineage.increment.sourceMerge.length===40,'four-source adapter not yet independently merged');
 const a=input(baseLedgerBytes,'base'),b=input(incrementLedgerBytes,'increment');
 ck(eq(a.originalPin,b.originalPin)&&a.originalPin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&a.originalLotCount===2448&&b.additionalLots===9893&&b.combinedOriginalLots===12341&&b.unchangedPrior.rawSHA===lineage.base.rawSHA&&a.profiles.length===3&&b.profiles.length===34,'wrong exact combined source cohort');
 const pool=new Map(),profiles=[...a.profiles,...b.profiles].map(q=>associate(q,pool)).sort((a,b)=>a.oldSpecSHA.localeCompare(b.oldSpecSHA));
 ck(profiles.length===37&&new Set(profiles.map(p=>p.oldSpecSHA)).size===37&&profiles.reduce((n,p)=>n+p.originalExpectedLots,0)===12341,'wrong compact profile inventory');
 const floorObjects=Object.fromEntries([...pool.entries()].sort(([a],[b])=>a.localeCompare(b))),floorCount=profiles.reduce((n,p)=>n+p.changedExistingFloors.length,0);
 const roomAllocations=profiles.reduce((n,p)=>n+p.originalExpectedLots*p.changedExistingFloors.reduce((m,f)=>m+f.unassignedRoomAndDoorAllocations.length,0),0),markerAllocations=profiles.reduce((n,p)=>n+p.originalExpectedLots*p.changedExistingFloors.reduce((m,f)=>m+f.newUnassignedFixtureMarkers.length,0),0);
 const pack={header:{format:'xile-reviewed-native-indoor-profile-source-draft-v1',originalMapPin:a.originalPin,nativeSourcePins:pins,lineage,profileCount:profiles.length,originalLotCount:12341,existingFloorProfileBindingCount:floorCount,distinctExactFloorObjects:pool.size,unassignedRoomDoorProposals:roomAllocations,unassignedFixtureMarkerProposals:markerAllocations,sourceOnly:true,mayActivate:false,signedMapChanged:false,formalWriteAuthorized:false,originalNativeRuntimeOwnerUnchanged:true,requiresFinalExactChildFrameProof:true,requiresAuthoritativeNewRoomDoorAllocation:true,requiresOriginalNativeServiceFloorAndMapContractOwnerReview:true,actualOfficialAcceptance:null,heldStructurallyNewStoreys:[2533]},profiles,floorObjects};
 deepFreeze(pack);verified.add(pack);return pack;
}
// Source-only exact-native profile draft accessor. This does not accept a
// JSON object reconstructed from outside; no formal IDs, signature or
// active scene output. It only returns a detached drawing candidate after
// the exact original native spec and original floor digest match.
export function getReviewedOriginalProfileFloorDraft(pack,originalNativeSpec,level){
 ck(verified.has(pack)&&Number.isSafeInteger(level),'unverified source pack');
 const p=pack.profiles.find(p=>p.oldSpecSHA===hash(originalNativeSpec));
 if(!p||!eq(p.originalSignedSpec,originalNativeSpec))return null;
 const f=p.changedExistingFloors.find(f=>f.level===level);if(!f)return null;
 ck(hash(serviceFloor(originalNativeSpec,level))===f.originalNativeFloorSHA,'original native floor changed');
 const candidate=pack.floorObjects[f.candidateFloorObjectSHA];ck(candidate&&hash(candidate)===f.candidateFloorObjectSHA,'candidate drawing digest differs');
 return {sourceOnly:true,mayActivate:false,formalRoomIdsAssigned:false,formalDoorIdsAssigned:false,formalWriteAuthorized:false,oldSpecSHA:p.oldSpecSHA,level,candidateFloorSHA:f.candidateFloorObjectSHA,candidateDrawing:structuredClone(candidate),unassignedRoomAndDoorAllocations:structuredClone(f.unassignedRoomAndDoorAllocations),newUnassignedFixtureMarkers:structuredClone(f.newUnassignedFixtureMarkers),requiresActualChildFrameAndOwnerApproval:true};
}
