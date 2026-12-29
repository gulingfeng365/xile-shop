import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {verifyCurrentOpening} from '../current-national-model-baseline/current-phase-opening-adapter.mjs';
import {createCurrentDistrictEconomy,currentEconomicEventAuthority} from '../current-economic-events/events.mjs';
import {createCurrentCompactEconomicArchive,currentCompactEconomicArchiveAuthority} from '../current-economic-events/archive-compact.mjs';
import {createSealedPhaseEconomicBridge,createPhaseBoundPublication,phaseEconomicBridgeAuthority as A} from './phase-economic-bridge.mjs';
import {createCombinedModelFoodBinding,combinedModelFoodBindingAuthority} from './combined-food-binding.mjs';
const src=process.env.MODEL_FIXTURE,f=process.env.OPENING_FIXTURE,phase=process.env.PHASE_SEAL_FIXTURE;
const rawModel=readFileSync(src+'/model-build/national-life.mjs');assert.equal(await fingerprint(rawModel),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
const original=rawModel.toString('utf8')+'\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior,C1 as wage,m1 as originalShiftMs,v0 as quote,B8 as closePayroll};';
const roster=await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'));assert.equal(roster.originalShiftMs,4*3600000);
const m=JSON.parse(readFileSync(f+'/manifest.json')),cat=readFileSync(src+'/inputs/catalogue.json');assert.equal(await fingerprint(cat),m.sourceRoot);
import {createEconomicPrivateRunner,economicPrivateRunnerAuthority} from './private-economic-runner.mjs';
const districts=['YD-CG-03-D01'];const refs=[{sequence:1,target:1805046630409,digest:'3289222b8aafbe994d5836e1bfe8382dd1637e72955b2028f5a6538c22ce2306'}];
const sealed=new Map();const n=Buffer.from(readFileSync(phase+'/national.json','utf8').trimEnd());assert.equal(await fingerprint(n),refs[0].digest);sealed.set('/national/'+refs[0].digest+'.json',n);const dh=JSON.parse(n).districts.find(x=>x[0]===districts[0])[1],db=Buffer.from(readFileSync(phase+'/large-seq1.json','utf8').trimEnd());assert.equal(await fingerprint(db),dh);sealed.set('/'+districts[0]+'/'+dh+'.json',db);
const [epochId,epoch,,opening]=m.anchor,through=refs[0].target,readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
const sources=new Map();
for(const d of districts){const row=JSON.parse(cat).rows.find(x=>x.district===d),entry=m.entries.find(x=>x.district===d),sourceBytes=readFileSync(src+'/inputs/districts/'+d+'.json'),compressed=readFileSync(f+'/'+entry.sha+'.gz');let book;const capture={...roster,planWorksites(o,b){book=b;return roster.planWorksites(o,b)}};const v=await verifyCurrentOpening({manifest:m,entry,row,sourceBytes,compressed,roster:capture,epoch,openingWorldMs:opening});assert(book);sources.set(d,{verifiedOpening:v,book,wage:roster.wage,quote:roster.quote,closePayroll:roster.closePayroll,createOwner:checkpoint=>createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock,checkpoint,retainPrivateRows:true},currentEconomicEventAuthority)})}
let reads=0,guard=true;
const readPhaseObject=async key=>{reads++;for(const [k,b] of sealed)if(key.endsWith(k))return b;return null};
const scope={modelOnly:true,formalWrites:0,authorizesPay:false,manifestHash:m.manifestHash,openingClosureHash:'0e23f5cd78e64744f28455a34177fe66b1cef8e58516b9cd97fad6e4dc9f7aeb',capWorldMs:through,sealedReferences:refs};
const bridge=await createSealedPhaseEconomicBridge({openingManifest:m,readPhaseObject,readModelClock,approvedScope:scope,enabled:()=>true},A);
class MemoryR2{
 constructor(){this.map=new Map();this.ops={get:0,put:0,headPut:0};this.seq=0}
 async get(k){this.ops.get++;const x=this.map.get(k);return x?{size:x.b.length,etag:x.etag,arrayBuffer:async()=>x.b.buffer.slice(x.b.byteOffset,x.b.byteOffset+x.b.byteLength)}:null}
 async put(k,b,o={}){this.ops.put++;if(k.endsWith('/head.json'))this.ops.headPut++;const x=this.map.get(k),c=o.onlyIf??{};if(c.etagDoesNotMatch==='*'&&x||c.etagMatches!==undefined&&x?.etag!==c.etagMatches)return null;const y={b:b.slice(),etag:String(++this.seq)};this.map.set(k,y);return{size:y.b.length,etag:y.etag}}
}

const archive=new MemoryR2(),budget={get:64,put:36,readBytes:32*1024*1024,writeBytes:8*1024*1024,districts:1};
const runner=(ref,b)=>createEconomicPrivateRunner({archive,manifest:m,phaseBridge:bridge,approvedRef:ref,scope:{modelOnly:true,formalWrites:0,authorizesPay:false,manifestHash:m.manifestHash,phaseDigest:ref.digest,sequence:ref.sequence,target:ref.target,capWorldMs:through,districts,isolatedSubset:true,budget:b},enabled:()=>true,guard:async()=>guard,loadDistrict:async r=>sources.get(r.district),bindingProof:{verified:true,modelOnly:true,distinctFromInputAndOpeningAndFormal:true}},economicPrivateRunnerAuthority);
const start=process.hrtime.bigint(),low=await runner(refs[0],{...budget,put:2}),blocked=await low.run(refs[0]);assert.equal(blocked.status,'budget-exhausted');assert.equal(blocked.processed,0);assert.equal(archive.ops.headPut,0);assert(blocked.usage.put<=2);
const high=await runner(refs[0],budget),r=await high.run(refs[0]);assert(r.ok&&r.complete&&!r.national);assert.equal(r.totals.population,263426);assert.equal(archive.ops.headPut,1);assert.equal(r.formalWrites,0);assert.equal(r.actualWages,null);const prior=archive.ops.put,again=await high.run(refs[0]);assert.equal(again.progressDigest,r.progressDigest);assert.equal(archive.ops.put,prior);
console.log(JSON.stringify({modelOnly:true,formalWrites:0,district:districts[0],blocked,r,archiveOps:archive.ops,phaseReads:reads,storedBytes:[...archive.map.values()].reduce((a,x)=>a+x.b.length,0),wallMs:Number(process.hrtime.bigint()-start)/1e6,maxRssKiB:process.resourceUsage().maxRSS}));