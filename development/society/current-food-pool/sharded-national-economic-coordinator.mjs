// National anonymous economic seal coordinator. It reads completed sharded
// district CAS envelopes and actual immutable phase district proofs. No actor
// or account mutation, HTTP route or production binding. At most 8 districts
// are reconciled per bounded invocation; national seal only once all 296 match.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const shardedNationalEconomicAuthority=Symbol('private national sharded economy seal');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),json=x=>enc.encode(JSON.stringify(x)),dig=x=>fingerprint(json(x));
const NUM=['population','modelWage','modelFoodSpent','modelSales','closingModelHouseholdCash','closingModelBusinessFunds','modelFoodClearing','stockPacks','newPoolPurchasedPacks','newPoolConsumedServings','newPoolPantryServings','unservedByNewPool'];
const empty=()=>({counts:new Array(12).fill(0),totals:Object.fromEntries(NUM.map(k=>[k,0]))});
function add(a,b){for(let i=0;i<12;i++)a.counts[i]+=b.counts[i];for(const k of NUM)a.totals[k]+=b.totals[k];check(a.counts.every(N)&&Object.values(a.totals).every(N),'national aggregate overflow')}
export async function createShardedNationalEconomicCoordinator({archive,manifest,bridge,approvedRef,previousPhase,sharedBudget,scope,enabled,guard,bindingProof}={},authority){
 check(authority===shardedNationalEconomicAuthority&&manifest?.complete===true&&manifest.modelOnly===true&&manifest.formalWrites===0&&manifest.entries?.length===296&&H(manifest.manifestHash)&&typeof bridge?.window==='function'&&typeof bridge?.district==='function'&&scope?.modelOnly===true&&scope.formalWrites===0&&scope.authorizesPay===false&&scope.phaseDigest===approvedRef?.digest&&scope.target===approvedRef.target&&scope.sequence===approvedRef.sequence&&N(scope.target)&&scope.target<=scope.capWorldMs&&typeof enabled==='function'&&typeof guard==='function'&&bindingProof?.verified===true&&bindingProof.modelOnly===true&&bindingProof.distinctFromInputAndOpeningAndFormal===true,'private national economic seal scope');
 const rows=new Map(manifest.entries.map(x=>[x.district,x])),all=[...rows.keys()].sort(),districts=scope.isolatedDistricts?[...scope.isolatedDistricts]:all,subset=!!scope.isolatedDistricts;
 check(rows.size===296&&districts.length>0&&districts.every((d,i)=>rows.has(d)&&(!i||districts[i-1]<d))&&(!subset||scope.isolatedSubset===true)&&N(scope.batch)&&scope.batch>0&&scope.batch<=8,'canonical district coverage');
 check(subset||typeof sharedBudget?.reserve==='function'&&H(sharedBudget.budgetDigest),'global approved economic budget');
 const w=await bridge.window({...approvedRef,previous:previousPhase});
 const scopeDigest=await dig({manifestHash:manifest.manifestHash,phaseDigest:w.phaseDigest,target:w.through,sequence:w.phaseSequence,districts,subset,batch:scope.batch,budgetDigest:sharedBudget?.budgetDigest??null});
 const root='current-model-economic-sharded-v1/'+manifest.manifestHash+'/',prefix=root+'national/'+scopeDigest+'/',progressKey=prefix+'progress.json',nationalKey=root+'national/head.json';
 async function get(k,max){const x=await archive.get(k);if(!x)return null;check(N(x.size)&&x.size>0&&x.size<=max&&typeof x.etag==='string','bounded coordinator read');const b=new Uint8Array(await x.arrayBuffer());check(b.length===x.size,'coordinator truncation');return{bytes:b,etag:x.etag}}
 async function immutable(k,b,sha){check(enabled()&&await fingerprint(b)===sha,'coordinator immutable proof');let x;try{x=await archive.put(k,b,{onlyIf:{etagDoesNotMatch:'*'}})}catch(e){if(e?.name==='BudgetExceeded')throw e}if(!x){const old=await get(k,b.length);check(old&&await fingerprint(old.bytes)===sha,'coordinator content conflict')}else check(x.size===b.length,'coordinator write size')}
 async function previousNational(){const x=await get(nationalKey,8192);if(!x)return {head:null,etag:null};
  const h=JSON.parse(dec.decode(x.bytes));check(h.kind==='anonymous-national-economic-head-v1'&&h.modelOnly===true&&h.formalWrites===0&&h.manifestHash===manifest.manifestHash&&H(h.phaseDigest)&&H(h.sealSha)&&N(h.sequence)&&N(h.through),'national head');const proof=await get(root+'national/objects/'+h.sealSha+'.json',MAX);check(proof&&await fingerprint(proof.bytes)===h.sealSha,'prior national seal');return{head:h,etag:x.etag}}
 const MAX=262144;
 async function readProgress(){const p=await get(progressKey,8192);if(!p)return {etag:null,index:0,lastBatch:manifest.manifestHash,aggregate:empty()};const x=JSON.parse(dec.decode(p.bytes)),{digest,...body}=x;check(await dig(body)===digest&&x.kind==='anonymous-national-economic-progress-v1'&&x.scopeDigest===scopeDigest&&x.modelOnly===true&&x.formalWrites===0&&N(x.index)&&x.index>0&&x.index<=districts.length&&H(x.lastBatch)&&x.aggregate.counts.length===12&&x.aggregate.counts.every(N)&&NUM.every(k=>N(x.aggregate.totals[k])),'progress proof');const last=await get(prefix+x.lastBatch+'.json',MAX);check(last&&await fingerprint(last.bytes)===x.lastBatch,'last reconcile batch seal');const l=JSON.parse(dec.decode(last.bytes));check(l.scopeDigest===scopeDigest&&l.to===x.index&&JSON.stringify(l.aggregate)===JSON.stringify(x.aggregate),'batch progress mismatch');return{etag:p.etag,index:x.index,lastBatch:x.lastBatch,aggregate:x.aggregate}}
 async function verifyBatchChain(old){
  let cursor=old.index,sha=old.lastBatch,acc=empty();
  while(cursor>0){check(H(sha),'batch chain hash');const b=await get(prefix+sha+'.json',MAX);check(b&&await fingerprint(b.bytes)===sha,'national batch chain missing or corrupt');const x=JSON.parse(dec.decode(b.bytes));check(x.kind==='anonymous-national-economic-batch-v1'&&x.scopeDigest===scopeDigest&&x.modelOnly===true&&x.formalWrites===0&&x.to===cursor&&N(x.from)&&x.from<x.to&&x.to-x.from<=scope.batch&&Array.isArray(x.entries)&&x.entries.length===x.to-x.from&&H(x.parent),'national batch chain shape');for(let i=0;i<x.entries.length;i++){const e=x.entries[i],d=districts[x.from+i];check(e.district===d&&e.openingSha===rows.get(d).sha&&e.phaseDigest===w.phaseDigest&&H(e.districtSealDigest)&&H(e.economicEnvelopeSha)&&H(e.economicStateDigest)&&e.modelOnly===true&&e.formalWrites===0&&e.totals.population===rows.get(d).people&&e.counts.length===12&&e.counts.every(N)&&e.counts.reduce((a,b)=>a+b,0)===e.totals.population&&NUM.every(k=>N(e.totals[k])),'batch entry proof');add(acc,e)}cursor=x.from;sha=x.parent}
  check(sha===manifest.manifestHash&&JSON.stringify(acc)===JSON.stringify(old.aggregate),'national batch closure mismatch');return acc
 }
 async function verifyDistrict(d){
  const row=rows.get(d),p=root+d+'/',x=await get(p+'head.json',8192);if(!x)return null;
  const h=JSON.parse(dec.decode(x.bytes));if(h.sequence!==w.phaseSequence||h.through!==w.through||h.phaseDigest!==w.phaseDigest)return null;
  check(h.kind==='anonymous-sharded-economic-head-v1'&&h.modelOnly===true&&h.formalWrites===0&&h.manifestHash===manifest.manifestHash&&h.district===d&&h.openingSha===row.sha&&H(h.stateDigest)&&H(h.envelopeSha),'district economic head');
  const b=await get(p+'objects/'+h.envelopeSha+'.json',524288);check(b&&await fingerprint(b.bytes)===h.envelopeSha,'district economic envelope digest');
  const e=JSON.parse(dec.decode(b.bytes)),r=e.receipt;
  check(e.kind==='anonymous-sharded-economic-envelope-v1'&&e.modelOnly===true&&e.formalWrites===0&&e.district===d&&e.openingSha===row.sha&&e.manifestHash===manifest.manifestHash&&e.sequence===w.phaseSequence&&e.through===w.through&&e.phaseDigest===w.phaseDigest&&e.phaseParentDigest===w.phaseParentDigest&&e.stateDigest===h.stateDigest&&e.lanes.length===Math.ceil(row.people/65536)&&r.ok===true&&r.committedModelOnly===true&&r.modelOnly===true&&r.formalWrites===0&&r.actualWages===null&&r.actualSales===null&&r.actualConsumption===null&&r.actualHunger===null&&r.stateDigest===h.stateDigest,'district economic receipt');
  const t=await bridge.district(w,d);check(t.population===row.people&&t.phaseDigest===w.phaseDigest&&JSON.stringify(t.counts)===JSON.stringify(r.counts),'actual sealed district phase counts');
  const totals={population:row.people,modelWage:r.wage.wageModelPaid,modelFoodSpent:r.food.modelSpent,modelSales:r.food.sales,closingModelHouseholdCash:r.closingModelHouseholdCash,closingModelBusinessFunds:r.closingModelBusinessFunds,modelFoodClearing:r.modelFoodClearing,stockPacks:r.stockPacks,newPoolPurchasedPacks:r.newPoolPurchasedPacks,newPoolConsumedServings:r.newPoolConsumedServings,newPoolPantryServings:r.newPoolPantryServings,unservedByNewPool:r.food.unservedByNewPool};
  check(NUM.every(k=>N(totals[k]))&&totals.newPoolConsumedServings+totals.newPoolPantryServings===2*totals.newPoolPurchasedPacks,'district aggregate proof');
  return{district:d,openingSha:row.sha,phaseDigest:w.phaseDigest,districtSealDigest:t.districtSealDigest,economicEnvelopeSha:h.envelopeSha,economicStateDigest:h.stateDigest,counts:r.counts,totals,modelOnly:true,formalWrites:0}
 }
 async function run(){
  check(enabled()&&await guard({scopeDigest,phaseDigest:w.phaseDigest,target:w.through})===true,'national reconcile guard');
  if(!subset){const prior=await previousNational();if(prior.head?.sequence===w.phaseSequence&&prior.head.phaseDigest===w.phaseDigest)return{ok:true,complete:true,national:true,replayed:true,sealSha:prior.head.sealSha,formalWrites:0,modelOnly:true};check(prior.head?prior.head.sequence===w.phaseSequence-1&&prior.head.phaseDigest===w.phaseParentDigest&&prior.head.through===w.from:w.phaseSequence===1,'national prior economic seal required')}
  const old=await readProgress();
  if(old.index<districts.length){
   if(sharedBudget){const max={attempts:1,get:4+3*scope.batch,put:3,readBytes:524288*scope.batch+262144,writeBytes:262144};const reserve=await sharedBudget.reserve(max);if(!reserve.ok)return{ok:false,code:reserve.code,processed:old.index,formalWrites:0,modelOnly:true}}
   const entries=[],aggregate=structuredClone(old.aggregate);
   for(let i=old.index;i<Math.min(districts.length,old.index+scope.batch);i++){const r=await verifyDistrict(districts[i]);if(!r)break;entries.push(r);add(aggregate,r)}
   if(!entries.length)return{ok:false,code:'district-not-ready',processed:old.index,expected:districts.length,modelOnly:true,formalWrites:0};
   const to=old.index+entries.length,body={kind:'anonymous-national-economic-batch-v1',scopeDigest,from:old.index,to,parent:old.lastBatch,entries,aggregate,modelOnly:true,formalWrites:0},bytes=json(body),sha=await fingerprint(bytes);check(bytes.length<=MAX,'batch cap');await immutable(prefix+sha+'.json',bytes,sha);
   const p={kind:'anonymous-national-economic-progress-v1',scopeDigest,index:to,lastBatch:sha,aggregate,modelOnly:true,formalWrites:0},pb=json({...p,digest:await dig(p)});let put;try{put=await archive.put(progressKey,pb,{onlyIf:old.etag?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}})}catch{}
   const observed=await readProgress();if(observed.index!==to||observed.lastBatch!==sha)return{ok:false,code:'national-progress-conflict',processed:observed.index,modelOnly:true,formalWrites:0};
   return{ok:true,complete:false,national:false,readyToSeal:to===districts.length,processed:to,expected:districts.length,aggregate,modelOnly:true,formalWrites:0};
  }
  if(subset){await verifyBatchChain(old);return{ok:true,complete:true,national:false,isolatedSubset:true,processed:old.index,expected:districts.length,aggregate:old.aggregate,modelOnly:true,formalWrites:0}}
  check(old.aggregate.totals.population===25000000&&JSON.stringify(old.aggregate.counts)===JSON.stringify(w.counts),'full national sealed phase coverage');
  const prior=await previousNational();check(prior.head?prior.head.sequence===w.phaseSequence-1&&prior.head.phaseDigest===w.phaseParentDigest&&prior.head.through===w.from:w.phaseSequence===1,'national prior economic seal required');
  const reserve=await sharedBudget.reserve({attempts:1,get:6+Math.ceil(districts.length/scope.batch),put:2,readBytes:524288+MAX*Math.ceil(districts.length/scope.batch),writeBytes:262144});if(!reserve.ok)return{ok:false,code:reserve.code,processed:old.index,formalWrites:0,modelOnly:true};
  await verifyBatchChain(old);
  const seal={kind:'anonymous-national-economic-seal-v1',modelOnly:true,formalWrites:0,actualWages:null,actualSales:null,actualConsumption:null,actualHunger:null,manifestHash:manifest.manifestHash,sequence:w.phaseSequence,through:w.through,phaseDigest:w.phaseDigest,phaseParentDigest:w.phaseParentDigest,parentEconomicSeal:prior.head?.sealSha??manifest.manifestHash,districts:296,population:25000000,aggregate:old.aggregate,batchClosureSha:old.lastBatch,scopeDigest};
  const bytes=json(seal),sha=await fingerprint(bytes);await immutable(root+'national/objects/'+sha+'.json',bytes,sha);check(enabled()&&await guard({scopeDigest,phaseDigest:w.phaseDigest,target:w.through,sealSha:sha})===true,'national seal guard');
  const h={kind:'anonymous-national-economic-head-v1',modelOnly:true,formalWrites:0,manifestHash:manifest.manifestHash,sequence:w.phaseSequence,through:w.through,phaseDigest:w.phaseDigest,sealSha:sha};
  let put;try{put=await archive.put(nationalKey,json(h),{onlyIf:prior.etag?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}})}catch{}
  const observed=await previousNational();check(observed.head?.sealSha===sha,'national seal CAS conflict');return{ok:true,national:true,complete:true,replayed:!put,sealSha:sha,aggregate:old.aggregate,modelOnly:true,formalWrites:0}
 }
 return Object.freeze({run,scopeDigest});
}
