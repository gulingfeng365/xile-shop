// Exact live seq1 immutable seal bytes downloaded read-only from authorized
// anonymous model R2, mirrored locally. No R2 production write or model launch.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCurrentCompactEconomicArchive,currentCompactEconomicArchiveAuthority} from '../current-economic-events/archive-compact.mjs';
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {verifyCurrentOpening} from '../current-national-model-baseline/current-phase-opening-adapter.mjs';
import {createCurrentDistrictEconomy,currentEconomicEventAuthority} from '../current-economic-events/events.mjs';
import {createSealedPhaseEconomicBridge,createPhaseBoundPublication,phaseEconomicBridgeAuthority as A} from './phase-economic-bridge.mjs';
const src=process.env.MODEL_FIXTURE,f=process.env.OPENING_FIXTURE,phase=process.env.PHASE_SEAL_FIXTURE;
const rawModel=readFileSync(src+'/model-build/national-life.mjs');assert.equal(await fingerprint(rawModel),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
const original=rawModel.toString('utf8')+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior,C1 as wage,m1 as originalShiftMs};';
const roster=await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'));assert.equal(roster.originalShiftMs,4*3600000);
const openingManifest=JSON.parse(readFileSync(f+'/manifest.json')),cat=readFileSync(src+'/inputs/catalogue.json');assert.equal(await fingerprint(cat),openingManifest.sourceRoot);
const nat=readFileSync(phase+'/national.json'),dist=readFileSync(phase+'/district.json'),n=JSON.parse(nat),d=JSON.parse(dist);
assert.equal(await fingerprint(nat),'3289222b8aafbe994d5836e1bfe8382dd1637e72955b2028f5a6538c22ce2306');assert.equal(await fingerprint(dist),'7305b6a71591bf37dec0f8dfa2210429b3f185a697e64774061a436abf76495d');
const row=JSON.parse(cat).rows.find(x=>x.district===d.district),entry=openingManifest.entries.find(x=>x.district===d.district);
const [epochId,epoch,,opening]=openingManifest.anchor,through=n.target,readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
const sourceBytes=readFileSync(src+'/inputs/districts/'+d.district+'.json'),compressed=readFileSync(f+'/'+entry.sha+'.gz');
let book;const capture={...roster,planWorksites(o,b){book=b;return roster.planWorksites(o,b)}};
const v=await verifyCurrentOpening({manifest:openingManifest,entry,row,sourceBytes,compressed,roster:capture,epoch,openingWorldMs:opening});assert(book);
const econ=await createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock},currentEconomicEventAuthority),receipt=await econ.advance({expectedSequence:0,through}),checkpoint=await econ.exportPrivateCheckpoint();
let reads=0,corrupt=false,paused=false,enabled=true;
const readPhaseObject=async(key)=>{reads++;if(key.endsWith('/national/3289222b8aafbe994d5836e1bfe8382dd1637e72955b2028f5a6538c22ce2306.json'))return nat;if(key.endsWith('/'+d.district+'/7305b6a71591bf37dec0f8dfa2210429b3f185a697e64774061a436abf76495d.json')){if(corrupt){const x=Uint8Array.from(dist);x[0]^=1;return x}return dist}return null};
const scope={modelOnly:true,formalWrites:0,authorizesPay:false,manifestHash:openingManifest.manifestHash,openingClosureHash:'0e23f5cd78e64744f28455a34177fe66b1cef8e58516b9cd97fad6e4dc9f7aeb',capWorldMs:through,sealedReferences:[{sequence:1,target:through,digest:'3289222b8aafbe994d5836e1bfe8382dd1637e72955b2028f5a6538c22ce2306'}]};
const bridge=await createSealedPhaseEconomicBridge({openingManifest,readPhaseObject,readModelClock:async()=>({...await readModelClock(),paused}),approvedScope:scope,enabled:()=>enabled},A);
const ref=scope.sealedReferences[0],w=await bridge.window(ref),t=await bridge.district(w,d.district),x=await bridge.confirmEconomicStage({ticket:t,receipt,checkpoint});
assert(x.phaseCountsVerified);assert.deepEqual(x.phaseCounts,d.counts);assert.equal(x.formalWrites,0);assert.equal(reads,2);assert.equal(x.phaseDigest,ref.digest);
assert.equal((await bridge.window(ref)).phaseDigest,ref.digest);assert.equal(reads,2); // national immutable cache approved same target
await assert.rejects(()=>bridge.window({sequence:2,target:through+4*3600000,digest:'f'.repeat(64),previous:{phaseSequence:1,phaseDigest:ref.digest,through}}),/explicitly sealed/);
await assert.rejects(()=>bridge.window({...ref,previous:{phaseSequence:0,phaseDigest:'a'.repeat(64),through:opening}}),/exact opening/);
corrupt=true;await assert.rejects(()=>bridge.district(w,d.district),/digest/);corrupt=false;
await assert.rejects(()=>bridge.confirmEconomicStage({ticket:{...t},receipt,checkpoint}),/private stage proof/);
const bad=checkpoint.bytes.slice();bad[bad.length-1]^=1;await assert.rejects(()=>bridge.confirmEconomicStage({ticket:t,receipt,checkpoint:{...checkpoint,bytes:bad}}),/private stage proof/);
await assert.rejects(()=>bridge.confirmEconomicStage({ticket:t,receipt:{...receipt,actualWages:1},checkpoint}),/stage scope/);
paused=true;await assert.rejects(()=>bridge.confirmEconomicStage({ticket:t,receipt,checkpoint}),/cap changed/);paused=false;
enabled=false;await assert.rejects(()=>bridge.district(w,d.district),/private window ticket/);
console.log(JSON.stringify({tests:10,actualSealedNationalDigest:ref.digest,actualDistrictSealDigest:t.districtSealDigest,population:d.population,phaseCounts:x.phaseCounts,modelWageInternal:receipt.events.wageModelPaid,actualWages:null,formalWrites:0,nationalAndDistrictReadCount:2,phaseTarget:through,isolatedEconomicDigest:receipt.digest}));

// Existing compact CAS contract with the new optional sealed phase proof
// envelope. Native in-memory isolated archive, not an actual production R2.
enabled=true;
class MemoryR2{
 constructor(){this.map=new Map();this.ops={get:0,put:0};this.seq=0}
 async get(k){this.ops.get++;let x=this.map.get(k);return x?{size:x.b.length,etag:x.etag,arrayBuffer:async()=>x.b.buffer.slice(x.b.byteOffset,x.b.byteOffset+x.b.byteLength)}:null}
 async put(k,b,o={}){this.ops.put++;let x=this.map.get(k),c=o.onlyIf??{};if(c.etagDoesNotMatch==='*'&&x||c.etagMatches!==undefined&&x?.etag!==c.etagMatches)return null;const y={b:b.slice(),etag:String(++this.seq)};this.map.set(k,y);return{size:y.b.length,etag:y.etag}}
}
const phaseBinding=createPhaseBoundPublication({bridge,approvedRef:ref},A),archive=new MemoryR2();let guard=true;
const host=await createCurrentCompactEconomicArchive({archive,manifest:openingManifest,enabled:()=>true,publicationGuard:async()=>guard,bindingProof:{verified:true,modelOnly:true,distinctFromInputAndOpeningAndFormal:true},phaseBinding,
 loadDistrict:async()=>({verifiedOpening:v,createOwner:checkpoint=>createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock,checkpoint},currentEconomicEventAuthority)})},currentCompactEconomicArchiveAuthority);
const req={district:d.district,expectedSequence:0,through};
guard=false;await assert.rejects(()=>host.continueDistrict(req),/publication guard/);assert.equal((await host.inspectDistrict(d.district)).sequence,0);
guard=true;const first=await host.continueDistrict(req);assert(first.phaseProof.phaseCountsVerified);assert.equal(first.phaseProof.phaseDigest,ref.digest);assert.equal(first.digest,receipt.digest);
const saved=await host.inspectDistrict(d.district);assert.equal(saved.phaseProof.economicStateDigest,first.digest);assert.equal(saved.phaseProof.phaseParentDigest,n.parent);
const before=archive.ops.put,replayed=await host.continueDistrict(req);assert(replayed.replayed);assert.equal(archive.ops.put,before);
await assert.rejects(()=>host.continueDistrict({...req,expectedSequence:1,through:through+4*3600000}),/bound economic window target/);
const prefix='current-model-economic-phase-bound-v1/'+openingManifest.manifestHash+'/'+d.district+'/',envKey=prefix+saved.phaseEnvelopeSha+'.json',ob=archive.map.get(envKey),tamper=ob.b.slice();tamper[0]^=1;archive.map.set(envKey,{...ob,b:tamper});
await assert.rejects(()=>host.continueDistrict(req),/phase envelope proof/);
console.log(JSON.stringify({tests:5,nativePhaseBoundArchive:true,actualSealedPhaseDigest:ref.digest,phaseEnvelopeSha:saved.phaseEnvelopeSha,modelEconomicDigest:saved.stateDigest,isolatedArchiveOps:archive.ops,formalWrites:0}));
