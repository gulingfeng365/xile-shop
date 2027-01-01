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
const districts=['YD-BC-01-D02','YD-BC-04-D03'];
const refs=[{sequence:1,target:1805046630409,digest:'3289222b8aafbe994d5836e1bfe8382dd1637e72955b2028f5a6538c22ce2306'},{sequence:2,target:1805061030409,digest:'8f5ec44c3b6419c88fd5137ac001c3fa7ccf779d4ea12c9e9d06c561c587a35f'}];
const sealed=new Map();for(const [i,name] of ['national','national-seq2'].entries()){const r=refs[i],b=Buffer.from(readFileSync(phase+'/'+name+'.json','utf8').trimEnd());assert.equal(await fingerprint(b),r.digest);sealed.set('/national/'+r.digest+'.json',b);for(const d of districts){const dh=JSON.parse(b).districts.find(x=>x[0]===d)[1],file=d===districts[0]?'positive-seq'+(i+1):i===0?'district':'district-seq2',db=Buffer.from(readFileSync(phase+'/'+file+'.json','utf8').trimEnd());assert.equal(await fingerprint(db),dh);sealed.set('/'+d+'/'+dh+'.json',db)}}
const [epochId,epoch,,opening]=m.anchor,through=refs[1].target,readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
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

const archive=new MemoryR2(),budget={get:64,put:36,readBytes:8*1024*1024,writeBytes:2*1024*1024,districts:1};
const runner=ref=>createEconomicPrivateRunner({archive,manifest:m,phaseBridge:bridge,approvedRef:ref,scope:{modelOnly:true,formalWrites:0,authorizesPay:false,manifestHash:m.manifestHash,phaseDigest:ref.digest,sequence:ref.sequence,target:ref.target,capWorldMs:through,districts,isolatedSubset:true,budget,...(ref.sequence>1?{previous:{phaseSequence:refs[0].sequence,phaseDigest:refs[0].digest,through:refs[0].target}}:{})},enabled:()=>true,guard:async()=>guard,loadDistrict:async r=>sources.get(r.district),bindingProof:{verified:true,modelOnly:true,distinctFromInputAndOpeningAndFormal:true}},economicPrivateRunnerAuthority);
let results=[];for(const ref of refs){let a=await runner(ref);await assert.rejects(()=>a.run({...ref,digest:'f'.repeat(64)}),/private queue scope/);guard=false;await assert.rejects(()=>a.run(ref),/private queue scope/);guard=true;const r1=await a.run(ref);assert.equal(r1.processed,1);assert(!r1.complete&&!r1.national);assert(r1.ok);a=await runner(ref);const r2=await a.run(ref);assert.equal(r2.processed,2);assert(r2.complete&&!r2.national);assert.equal(r2.totals.population,64059);const before=archive.ops.put,again=await a.run(ref);assert.equal(again.progressDigest,r2.progressDigest);assert.equal(archive.ops.put,before);for(const r of [r1,r2,again]){assert.equal(r.formalWrites,0);assert.equal(r.actualWages,null);assert(Object.entries(r.usage).every(([k,v])=>v<=budget[k]))}results.push({first:r1,second:r2})}
assert(results[1].second.totals.modelSales>0);
console.log(JSON.stringify({modelOnly:true,formalWrites:0,districts,results,archiveOps:archive.ops,phaseReads:reads,storedBytes:[...archive.map.values()].reduce((a,x)=>a+x.b.length,0)}));
