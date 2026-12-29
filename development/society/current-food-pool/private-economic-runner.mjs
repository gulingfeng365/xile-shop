// Private model-only bounded coordinator. No HTTP route, queue or production
// bindings registered here. Host supplies exact physical binding proof, private
// phase scope and source loader; never allow caller-supplied district rosters.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {createCurrentCompactEconomicArchive,currentCompactEconomicArchiveAuthority} from '../current-economic-events/archive-compact.mjs';
import {createPhaseBoundPublication,phaseEconomicBridgeAuthority} from './phase-economic-bridge.mjs';
import {createCombinedModelFoodBinding,combinedModelFoodBindingAuthority} from './combined-food-binding.mjs';
export const economicPrivateRunnerAuthority=Symbol('private sealed anonymous economic runner');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,check=(x,t)=>{if(!x)throw Error(t)};
const enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),json=x=>enc.encode(JSON.stringify(x)),dig=x=>fingerprint(json(x));
class BudgetExceeded extends Error{constructor(){super('isolated economic invocation budget exhausted');this.name='BudgetExceeded'}}
export async function createEconomicPrivateRunner({archive,manifest,phaseBridge,approvedRef,scope,enabled,guard,loadDistrict,bindingProof,sharedBudget=null}={},authority){
 check(authority===economicPrivateRunnerAuthority&&typeof archive?.get==='function'&&typeof archive?.put==='function'&&typeof enabled==='function'&&typeof guard==='function'&&typeof loadDistrict==='function'&&bindingProof?.verified===true&&bindingProof.modelOnly===true&&bindingProof.distinctFromInputAndOpeningAndFormal===true,'private runner authority');
 check(manifest?.entries?.length===296&&await dig(Object.fromEntries(Object.entries(manifest).filter(([k])=>k!=='manifestHash')))===manifest.manifestHash&&manifest.complete===true&&manifest.modelOnly===true&&manifest.formalWrites===0&&scope?.modelOnly===true&&scope.formalWrites===0&&scope.authorizesPay===false&&scope.manifestHash===manifest.manifestHash&&scope.phaseDigest===approvedRef?.digest&&scope.sequence===approvedRef.sequence&&scope.target===approvedRef.target&&H(approvedRef.digest)&&N(approvedRef.sequence)&&approvedRef.sequence>0&&N(approvedRef.target)&&scope.target<=scope.capWorldMs,'exact phase runner scope');
 const rows=new Map(manifest.entries.map(r=>[r.district,r]));check(rows.size===296,'district catalogue');
 const all=[...rows.keys()].sort(),districts=scope.districts?[...scope.districts]:all,subset=scope.districts!==undefined;
 check(districts.length>0&&districts.length<=296&&new Set(districts).size===districts.length&&districts.every(d=>rows.has(d))&&districts.every((x,i)=>!i||districts[i-1]<x)&&(!subset||scope.isolatedSubset===true),'canonical scoped districts');
 const cap=scope.budget,limits=cap&&{get:cap.get,put:cap.put,readBytes:cap.readBytes,writeBytes:cap.writeBytes,districts:cap.districts};check(limits&&Object.values(limits).every(x=>N(x)&&x>0)&&limits.get>=3&&limits.put>=2&&limits.readBytes>=262144&&limits.writeBytes>=262144&&limits.districts<=8,'explicit invocation budget');
 const previous=scope.previous??phaseBridge.initialPrevious();check(previous.phaseSequence===approvedRef.sequence-1&&H(previous.phaseDigest)&&N(previous.through)&&previous.through<scope.target,'exact prior phase reference');
 const scopeDigest=await dig({manifestHash:manifest.manifestHash,phaseDigest:approvedRef.digest,target:scope.target,sequence:scope.sequence,previous,districts,subset,cap:limits});
 check(subset||sharedBudget?.budgetDigest&&typeof sharedBudget.reserve==='function','national processing requires shared overall budget');
 const prefix='current-model-economic-food-phase-bound-v1/'+manifest.manifestHash+'/',progressKey=prefix+'coordinator/'+scopeDigest+'/progress.json';
 const maxProgress=262144;
 function budgeted(){
  const used={get:0,put:0,readBytes:0,writeBytes:0},r={};
  async function get(k,max=maxProgress,reserve=true){if(used.get+(reserve?1:0)>=limits.get)throw new BudgetExceeded();used.get++;const o=await archive.get(k);if(!o)return null;check(N(o.size)&&o.size>0,'R2 object size');if(used.readBytes+o.size+(reserve?maxProgress:0)>limits.readBytes)throw new BudgetExceeded();used.readBytes+=o.size;return o}
  async function put(k,b,o,reserve=true){if(!(b instanceof Uint8Array)||used.put+(reserve?1:0)>=limits.put||used.writeBytes+b.length+(reserve?maxProgress:0)>limits.writeBytes)throw new BudgetExceeded();used.put++;used.writeBytes+=b.length;return archive.put(k,b,o)}
  r.get=k=>{check(k.startsWith(prefix)&&k!==progressKey,'private archive namespace');return get(k,undefined,true)};
  r.put=(k,b,o)=>{check(k.startsWith(prefix)&&k!==progressKey,'private archive namespace');return put(k,b,o,true)};
  return{used,archive:r,get,put};
 }
 async function progress(b){
  const o=await b.get(progressKey,maxProgress,false);if(!o)return {etag:null,entries:[]};
  check(o.size<=maxProgress,'progress cap');const bytes=new Uint8Array(await o.arrayBuffer());check(bytes.length===o.size,'progress length');
  const x=JSON.parse(dec.decode(bytes)),{digest,...body}=x;check(H(digest)&&await dig(body)===digest&&x.kind==='anonymous-combined-model-economic-progress-v1'&&x.scopeDigest===scopeDigest&&x.modelOnly===true&&x.formalWrites===0&&Array.isArray(x.entries)&&x.entries.length<=districts.length,'coordinator progress proof');
  for(let i=0;i<x.entries.length;i++)check(validEntry(x.entries[i],districts[i]),'progress entry proof');
  return{etag:o.etag,entries:x.entries};
 }
 function validEntry(x,d){return x?.district===d&&x.population===rows.get(d).people&&x.phaseDigest===approvedRef.digest&&x.through===approvedRef.target&&H(x.economicDigest)&&H(x.foodDigest)&&H(x.envelopeSha)&&x.modelOnly===true&&x.formalWrites===0&&x.actualWages===null&&x.actualSales===null&&Array.isArray(x.phaseCounts)&&x.phaseCounts.length===12&&x.phaseCounts.every(N)&&x.phaseCounts.reduce((a,b)=>a+b,0)===x.population&&[x.modelWage,x.modelSpent,x.modelSales,x.modelFoodClearing,x.stockPacks,x.newPoolConsumedServings,x.newPoolPantryServings].every(N)}
 async function run({sequence,target,digest}={}){
  check(enabled()&&sequence===approvedRef.sequence&&target===approvedRef.target&&digest===approvedRef.digest&&await guard({phase:approvedRef,scopeDigest})===true,'private queue scope');
  const sealedWindow=await phaseBridge.window({...approvedRef,previous});
  const b=budgeted(),before=await progress(b),entries=before.entries.slice();
  let reservation=null;if(entries.length<districts.length&&sharedBudget){reservation=await sharedBudget.reserve({attempts:1,get:limits.get,put:limits.put,readBytes:limits.readBytes,writeBytes:limits.writeBytes});if(!reservation.ok)return{ok:false,status:reservation.code,scopeDigest,modelOnly:true,formalWrites:0,charged:reservation.charged,cap:reservation.cap,usage:b.used};}
  let status='window-progress';
  const host=await createCurrentCompactEconomicArchive({archive:b.archive,manifest,enabled,publicationGuard:async info=>enabled()&&await guard({phase:approvedRef,scopeDigest,...info})===true,bindingProof,phaseBinding:createPhaseBoundPublication({bridge:phaseBridge,approvedRef},phaseEconomicBridgeAuthority),foodBinding:createCombinedModelFoodBinding(combinedModelFoodBindingAuthority),loadDistrict},currentCompactEconomicArchiveAuthority);
  for(let n=0;n<limits.districts&&entries.length<districts.length;n++){
   if(!enabled()){status='paused';break}
   const d=districts[entries.length];
   try{
    const r=await host.continueDistrict({district:d,expectedSequence:sequence-1,through:target});
    check(r.ok&&r.foodStageCombined&&r.modelOnly===true&&r.formalWrites===0&&r.actualWages===null&&r.actualPurchases===null,'economic district not committed');
    const h=await host.inspectDistrict(d),s=r.foodModelReceipt;
    check(h.sequence===sequence&&h.through===target&&h.stateDigest===r.digest&&h.foodDigest===r.foodModelDigest&&h.phaseProof.phaseDigest===digest&&h.phaseProof.phaseCountsVerified===true&&s.actualSales===null&&s.actualConsumption===null&&s.actualHunger===null,'same atomic district head readback');
    const x={district:d,population:rows.get(d).people,phaseDigest:digest,through:target,economicDigest:h.stateDigest,foodDigest:h.foodDigest,envelopeSha:h.phaseEnvelopeSha,phaseCounts:h.phaseProof.phaseCounts,modelWage:r.events.wageModelPaid,modelSpent:s.events.modelSpent,modelSales:s.events.sales,modelFoodClearing:r.modelFoodClearing,stockPacks:s.stockPacks,newPoolConsumedServings:s.newPoolConsumedServings,newPoolPantryServings:s.newPoolPantryServings,modelOnly:true,formalWrites:0,actualWages:null,actualSales:null};
    check(validEntry(x,d),'district summary');entries.push(x);
   }catch(e){if(e instanceof BudgetExceeded||/budget exhausted/.test(String(e))){status='budget-exhausted';break}throw e}
  }
  const complete=entries.length===districts.length,national=complete&&!subset,counts=new Array(12).fill(0),totals={population:0,modelWage:0,modelSpent:0,modelSales:0,modelFoodClearing:0,stockPacks:0,newPoolConsumedServings:0,newPoolPantryServings:0};
  for(const x of entries){for(const k in totals)totals[k]+=x[k];for(let i=0;i<12;i++)counts[i]+=x.phaseCounts[i]}
  check(Object.values(totals).every(N),'aggregate numeric bound');
  if(national)check(totals.population===25000000&&JSON.stringify(counts)===JSON.stringify(sealedWindow.counts),'national population/phase mismatch');
  if(complete)status=national?'national-complete':'isolated-subset-complete';
  const body={kind:'anonymous-combined-model-economic-progress-v1',scopeDigest,phaseDigest:digest,target,sequence,entries,complete,national,counts,totals,modelOnly:true,formalWrites:0,actualWages:null,actualSales:null};
  const progressDigest=await dig(body),bytes=json({...body,digest:progressDigest});check(bytes.length<=maxProgress,'progress object cap');
  if(entries.length!==before.entries.length){
   check(enabled()&&await guard({phase:approvedRef,scopeDigest})===true,'private queue commit guard');
   const cond=before.etag?{etagMatches:before.etag}:{etagDoesNotMatch:'*'};
   let put;try{put=await b.put(progressKey,bytes,{onlyIf:cond},false)}catch{}
   if(!put){return {ok:false,status:'coordinator-conflict',scopeDigest,next:before.entries.length,modelOnly:true,formalWrites:0,usage:b.used}}
   check(put.size===bytes.length,'coordinator write size');const observed=await b.get(progressKey,maxProgress,false);check(observed?.size===bytes.length&&await fingerprint(new Uint8Array(await observed.arrayBuffer()))===await fingerprint(bytes),'coordinator CAS readback');
  }
  return{ok:true,status,scopeDigest,progressDigest,complete,national,processed:entries.length,expected:districts.length,counts,totals,modelOnly:true,formalWrites:0,actualWages:null,actualSales:null,usage:b.used,...(reservation?{budgetDigest:reservation.budgetDigest,conservativelyCharged:reservation.charged}: {})};
 }
 return Object.freeze({run,scopeDigest});
}
