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
const d='YD-BC-01-D02',row=JSON.parse(cat).rows.find(x=>x.district===d),entry=m.entries.find(x=>x.district===d);
const refs=[{sequence:1,target:1805046630409,digest:'3289222b8aafbe994d5836e1bfe8382dd1637e72955b2028f5a6538c22ce2306'},{sequence:2,target:1805061030409,digest:'8f5ec44c3b6419c88fd5137ac001c3fa7ccf779d4ea12c9e9d06c561c587a35f'}];
const sealed=new Map();for(const [i,name] of ['national','national-seq2'].entries()){const r=refs[i],b=Buffer.from(readFileSync(phase+'/'+name+'.json','utf8').trimEnd());assert.equal(await fingerprint(b),r.digest);const dh=JSON.parse(b).districts.find(x=>x[0]===d)[1],db=Buffer.from(readFileSync(phase+'/positive-seq'+(i+1)+'.json','utf8').trimEnd());assert.equal(await fingerprint(db),dh);sealed.set('/national/'+r.digest+'.json',b);sealed.set('/'+d+'/'+dh+'.json',db)}
const [epochId,epoch,,opening]=m.anchor,through=refs[1].target,readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
const sourceBytes=readFileSync(src+'/inputs/districts/'+d+'.json'),compressed=readFileSync(f+'/'+entry.sha+'.gz');
let book;const capture={...roster,planWorksites(o,b){book=b;return roster.planWorksites(o,b)}};
const v=await verifyCurrentOpening({manifest:m,entry,row,sourceBytes,compressed,roster:capture,epoch,openingWorldMs:opening});assert(book);
let reads=0,guard=true;
const readPhaseObject=async key=>{reads++;for(const [k,b] of sealed)if(key.endsWith(k))return b;return null};
const scope={modelOnly:true,formalWrites:0,authorizesPay:false,manifestHash:m.manifestHash,openingClosureHash:'0e23f5cd78e64744f28455a34177fe66b1cef8e58516b9cd97fad6e4dc9f7aeb',capWorldMs:through,sealedReferences:refs};
const bridge=await createSealedPhaseEconomicBridge({openingManifest:m,readPhaseObject,readModelClock,approvedScope:scope,enabled:()=>true},A);
class MemoryR2{
 constructor(){this.map=new Map();this.ops={get:0,put:0,headPut:0};this.seq=0}
 async get(k){this.ops.get++;const x=this.map.get(k);return x?{size:x.b.length,etag:x.etag,arrayBuffer:async()=>x.b.buffer.slice(x.b.byteOffset,x.b.byteOffset+x.b.byteLength)}:null}
 async put(k,b,o={}){this.ops.put++;if(k.endsWith('/head.json'))this.ops.headPut++;const x=this.map.get(k),c=o.onlyIf??{};if(c.etagDoesNotMatch==='*'&&x||c.etagMatches!==undefined&&x?.etag!==c.etagMatches)return null;const y={b:b.slice(),etag:String(++this.seq)};this.map.set(k,y);return{size:y.b.length,etag:y.etag}}
}
const archive=new MemoryR2();
const host=ref=>createCurrentCompactEconomicArchive({archive,manifest:m,enabled:()=>true,publicationGuard:async()=>guard,bindingProof:{verified:true,modelOnly:true,distinctFromInputAndOpeningAndFormal:true},phaseBinding:createPhaseBoundPublication({bridge,approvedRef:ref},A),foodBinding:createCombinedModelFoodBinding(combinedModelFoodBindingAuthority),
loadDistrict:async()=>({verifiedOpening:v,book,wage:roster.wage,quote:roster.quote,closePayroll:roster.closePayroll,createOwner:checkpoint=>createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock,checkpoint,retainPrivateRows:true},currentEconomicEventAuthority)})},currentCompactEconomicArchiveAuthority);
const check=r=>{
 assert(r.ok&&r.foodStageCombined&&r.foodFinalizeVerified&&r.phaseProof.phaseCountsVerified);assert.equal(r.formalWrites,0);assert.equal(r.actualWages,null);assert.equal(r.actualPurchases,null);assert.equal(r.foodModelReceipt.actualSales,null);assert.equal(r.foodModelReceipt.actualHunger,null);assert.equal(r.closingModelHouseholdCash+r.closingModelBusinessFunds+r.modelFoodClearing,v.header.openingModelCash+v.header.openingModelBusinessFunds);const s=r.foodModelReceipt;assert.equal(s.stockPacks+s.newPoolPurchasedPacks,v.header.openingModelInventory);assert.equal(s.newPoolConsumedServings+s.newPoolPantryServings,2*s.newPoolPurchasedPacks);return {phase:r.phaseProof,modelDigest:r.digest,foodDigest:r.foodModelDigest,modelWage:r.events.wageModelPaid,modelFood:s,modelFoodClearing:r.modelFoodClearing,foodBlobBytes:r.foodBlobBytes,formalWrites:r.formalWrites}
};
const first=await host(refs[0]),req1={district:d,expectedSequence:0,through:refs[0].target},r1=await first.continueDistrict(req1);const p1=check(r1);assert.equal(archive.ops.headPut,1);
const puts=archive.ops.put;assert((await first.continueDistrict(req1)).replayed);assert.equal(archive.ops.put,puts);
const second=await host(refs[1]),req2={district:d,expectedSequence:1,through:refs[1].target};
const h1=await first.inspectDistrict(d);
guard=false;await assert.rejects(()=>second.continueDistrict(req2),/publication guard/);assert.equal((await second.inspectDistrict(d)).stateDigest,h1.stateDigest);assert.equal(archive.ops.headPut,1);guard=true;
const r2=await second.continueDistrict(req2),p2=check(r2);assert.equal(r2.phaseProof.phaseParentDigest,refs[0].digest);assert.equal(r2.parent,r1.digest);assert.equal(archive.ops.headPut,2);
const h2=await second.inspectDistrict(d);assert.equal(h2.phaseProof.phaseDigest,refs[1].digest);assert.equal(h2.foodDigest,r2.foodModelDigest);
const before=archive.ops.put;assert((await second.continueDistrict(req2)).replayed);assert.equal(archive.ops.put,before);
assert.equal((await first.continueDistrict(req1)).code,'head-conflict');
const foodKey=[...archive.map.keys()].find(k=>k.endsWith(h2.foodBlobSha+'.food')),ob=archive.map.get(foodKey);const bad=ob.b.slice();bad[0]^=1;archive.map.set(foodKey,{...ob,b:bad});await assert.rejects(()=>second.continueDistrict(req2),/combined food object digest/);archive.map.set(foodKey,ob);
console.log(JSON.stringify({actualSealedChain:true,modelOnly:true,population:v.header.population,households:v.header.households,first:p1,second:p2,isolatedArchiveOps:archive.ops,isolatedArchiveStoredBytes:[...archive.map.values()].reduce((a,x)=>a+x.b.length,0),phaseReads:reads,formalWrites:0}));
