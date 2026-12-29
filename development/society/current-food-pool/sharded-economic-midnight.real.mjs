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
import {buildEconomicLaneDescriptor,computeEconomicLaneCandidate,verifyEconomicLaneCandidate,economicLaneAuthority as L} from './economic-lane-candidate.mjs';
import {reduceEconomicDistrictCandidates,openLaneCandidate,economicDistrictReducerAuthority as R} from './economic-district-reducer.mjs';
import {privateEconomicReceiptAuthority} from '../current-economic-events/events.mjs';
import {splitElapsedEconomicWindow} from './economic-elapsed-window.mjs';
import {createShardedEconomicArchive,shardedEconomicArchiveAuthority as S} from './sharded-economic-archive.mjs';
const district='YD-BC-01-D02',row=JSON.parse(cat).rows.find(x=>x.district===district),entry=m.entries.find(x=>x.district===district),[epochId,epoch,,opening]=m.anchor;
const refs=[{sequence:1,target:opening+4*3600000,digest:await fingerprint(new TextEncoder().encode('ISOLATED-MIDNIGHT-FIXTURE-1'))},{sequence:2,target:opening+8*3600000,digest:await fingerprint(new TextEncoder().encode('ISOLATED-MIDNIGHT-FIXTURE-2'))}];
const through=refs.at(-1).target,readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
let book;const capture={...roster,planWorksites(o,b){book=b;return roster.planWorksites(o,b)}},v=await verifyCurrentOpening({manifest:m,entry,row,sourceBytes:readFileSync(src+'/inputs/districts/'+district+'.json'),compressed:readFileSync(f+'/'+entry.sha+'.gz'),roster:capture,epoch,openingWorldMs:opening});assert(book);
const raw=v.openingColumns,dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),base=Math.ceil((4+dv.getUint32(0,true))/8)*8,[p,h,j,e,u]=v.header.fields,cash=new Float64Array(h[2]),funds=new Float64Array(u[2]),need=new Uint8Array(h[2]);for(let i=0;i<cash.length;i++){cash[i]=dv.getFloat64(base+p[3]+8*i,true);for(let q=book.families[i];q<book.families[i+1];q++)need[i]+=book.flags[q]&1?1:2}for(let i=0;i<funds.length;i++)funds[i]=dv.getFloat64(base+p[3]+h[3]+j[3]+e[3]+8*i,true);
const descriptors=[];for(let first=0;first<row.population;first+=65536){const count=Math.min(65536,row.population-first),s=await buildEconomicLaneDescriptor({verifiedOpening:v,book,wage:roster.wage,first,count},L);descriptors.push(s)}
class MemoryR2{
 constructor(){this.map=new Map();this.ops={get:0,put:0,headPut:0};this.seq=0}
 async get(k){this.ops.get++;const x=this.map.get(k);return x?{size:x.b.length,etag:x.etag,arrayBuffer:async()=>x.b.buffer.slice(x.b.byteOffset,x.b.byteOffset+x.b.byteLength)}:null}
 async put(k,b,o={}){this.ops.put++;if(k.endsWith('/head.json'))this.ops.headPut++;const x=this.map.get(k),c=o.onlyIf??{};if(c.etagDoesNotMatch==='*'&&x||c.etagMatches!==undefined&&x?.etag!==c.etagMatches)return null;const y={b:b.slice(),etag:String(++this.seq)};this.map.set(k,y);return{size:y.b.length,etag:y.etag}}
}
const archive=new MemoryR2(),oracleBinding=createCombinedModelFoodBinding(combinedModelFoodBindingAuthority);let oracleCheckpoint=null,oracleFood=null,oracleSeq=0,output=[];
for(const [index,ref] of refs.entries()){
 const from=index?refs[index-1].target:opening,phaseParentDigest=index?refs[index-1].digest:m.manifestHash;
 const counts=new Array(12).fill(0);for(const s of descriptors)v.range(s.meta.first,s.meta.count).plan.forEach((i,phase)=>counts[phase(Math.floor((ref.target-epoch)/86400000)+1,Math.floor(((ref.target-epoch)%86400000)/60000),ref.target)]++);
 const scope={modelOnly:true,formalWrites:0,district,openingSha:v.openingSha,phaseDigest:ref.digest,phaseParentDigest,phaseCounts:counts,population:row.population,households:row.households,units:row.units,sequence:ref.sequence,from,through:ref.target,epoch,opening};
 const segments=splitElapsedEconomicWindow(scope);assert.equal(segments.length,index?2:1);
 const makeOwner=checkpoint=>createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock,checkpoint,retainPrivateRows:true},currentEconomicEventAuthority);
 const create=()=>createShardedEconomicArchive({archive,manifestHash:m.manifestHash,scope,enabled:()=>true,guard:async()=>true,verifyOpeningSource:async ({source,candidate})=>descriptors[source.first/65536].sha===source.sourceSha&&candidate.meta.sourceSha===source.sourceSha,loadOpening:async ({previous})=>({modelOnly:true,formalWrites:0,openingSha:v.openingSha,stock:v.header.openingModelInventory,need:need.slice(),...(previous?{accountTotal:v.header.openingModelCash+v.header.openingModelBusinessFunds}:{householdCash:cash.slice(),businessFunds:funds.slice()})}),quote:roster.quote,closePayroll:(c,amount)=>roster.closePayroll(c,book,amount),bindingProof:{verified:true,modelOnly:true,distinctFromInputAndOpeningAndFormal:true}},S);
 const oracleSegments=[];
 for(const seg of segments){
  const host=await create();
  for(const s of descriptors){const previous=await host.loadPriorLane(s.meta.first,seg.segmentIndex),record={...s.meta,sha:s.sha},source={district,openingSha:v.openingSha,phaseDigest:ref.digest,from:seg.from,through:seg.through,first:s.meta.first,count:s.meta.count,sourceSha:s.sha,...(segments.length>1?{segmentIndex:seg.segmentIndex,segmentCount:seg.segmentCount}:{})};
   const c=await computeEconomicLaneCandidate({record,descriptor:s.bytes,phaseDescriptor:s.phaseRaw,row,entry,roster,previous,from:seg.from,through:seg.through,phaseSequence:ref.sequence,phaseParentDigest,phaseDigest:ref.digest,segmentIndex:seg.segmentIndex,segmentCount:seg.segmentCount,verifySource:async r=>r.sha===s.sha,verifyPrevious:async x=>x===previous},L);
   const baseExperience=previous?.experience??v.openingColumns.subarray(base+p[3]+h[3]+j[3]+source.first,base+p[3]+h[3]+j[3]+source.first+source.count);
   await host.stageLane({candidate:c,source,baseExperience,previousCandidateDigest:previous?.candidateDigest??null});
  }
  if(seg.segmentIndex<segments.length-1){const missing=await host.settleDistrict();assert.equal(missing.code,'lane-not-ready');assert.equal(archive.ops.headPut,index)}
  const owner=await makeOwner(oracleCheckpoint),wr=await owner.advance({expectedSequence:oracleSeq,through:seg.through}),cp=await owner.exportPrivateCheckpoint(),prepared=await oracleBinding.prepare({district:{verifiedOpening:v,book,wage:roster.wage,quote:roster.quote,closePayroll:roster.closePayroll},owner,receipt:wr,checkpoint:cp,previousFood:oracleFood});
  const rr=prepared.receipt,fr=prepared.foodRecord,head={modelOnly:true,formalWrites:0,stateDigest:rr.digest,through:seg.through,foodDigest:fr.foodDigest,foodBlobSha:fr.sha,foodAccountStageDigest:fr.accountStageDigest};await prepared.complete(head);oracleCheckpoint=prepared.checkpoint;oracleFood={record:fr,bytes:prepared.foodBytes,head};oracleSeq++;oracleSegments.push(rr);
 }
 const host=await create(),r=await host.settleDistrict();assert(r.ok&&r.headVerified);assert.equal(archive.ops.headPut,index+1);assert.equal(r.formalWrites,0);
 const o=oracleSegments.at(-1);assert.equal(r.closingModelHouseholdCash,o.closingModelHouseholdCash);assert.equal(r.closingModelBusinessFunds,o.closingModelBusinessFunds);assert.equal(r.modelFoodClearing,o.modelFoodClearing);assert.equal(r.stockPacks,o.foodModelReceipt.stockPacks);assert.equal(r.newPoolConsumedServings,o.foodModelReceipt.newPoolConsumedServings);assert.equal(r.newPoolPantryServings,o.foodModelReceipt.newPoolPantryServings);
 if(index){assert.equal(r.elapsedSubsegments.length,2);for(let i=0;i<2;i++){const a=r.elapsedSubsegments[i],b=oracleSegments[i];assert.equal(a.eventDigest,b.eventDigest);assert.equal(a.foodSaleDigest,b.foodModelReceipt.foodSaleDigest);assert.equal(a.food.clearingDistributed,b.foodModelReceipt.events.clearingDistributed)}assert(r.elapsedSubsegments[0].food.clearingDistributed>0);assert.equal(r.elapsedSubsegments[1].food.clearingDistributed,0)}
 const before=archive.ops.put,again=await host.settleDistrict();assert(again.replayed);assert.equal(archive.ops.put,before);output.push({sequence:ref.sequence,localSyntheticPhaseOnly:true,segments,modelWage:r.wage.wageModelPaid,food:r.food,stock:r.stockPacks,clearing:r.modelFoodClearing,subsegments:r.elapsedSubsegments??null,head:r.envelopeSha,formalWrites:0})
}
console.log(JSON.stringify({modelOnly:true,localSyntheticPhaseOnly:true,formalWrites:0,district,population:row.population,output,archiveOps:archive.ops,storedBytes:[...archive.map.values()].reduce((a,x)=>a+x.b.length,0)}));
