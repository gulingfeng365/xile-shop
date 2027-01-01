// Current opening scenario: model suggestions only; exact committed elapsed-time
// anchor, no historical replay, issued rights, account/financial operations or routes.
import {GROUPS,TARGET,pickIncomeProjection} from '../world63-c38-income-distribution.mjs';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {benchmarks,calibrateDemand} from '../../../tools/world63-family-mobility-reference-calibrate.mjs';
import {currentMobilityReadAuthority,readCurrentInitializedCoverage} from './current-coverage.mjs';

const EXPECTED_SHA='284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9';
const EXPECTED_PROOF_SHA='179ce32a3150e99b8fe10bf89fd7e0c5f469602275759a5ed76a38afde6668d9';
const EPOCH='national-initial-world.formal.v2', HORIZON=4*60*60*1000;
const N=x=>Number.isSafeInteger(x)&&x>=0;
const NE=x=>Number.isFinite(x)&&x>=0;
const assert=(p,code)=>{if(!p)throw Error(code)};
const headPins=['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'];
const actualNone=()=>({income:null,wages:null,vehicleOwnership:null,vehicleRegistration:null,vehicleLeases:null,
  trips:null,homeOccupancy:null,bankBalances:null,formalEmployment:null,authorizesPay:false,
  authorizesVehicleOwnership:false,authorizesMovement:false});
const fields=['partitions','selected','initialized','adults','reserved'];
const emptyCoverage=()=>Object.fromEntries(fields.map(k=>[k,0]));
function checkHead(h){
 assert(h?.ok===true&&h.source==='formal-committed-processed-clock-v1'&&h.epochId===EPOCH&&
  N(h.epochAt)&&h.epochAt>0&&N(h.worldVersion)&&h.worldVersion>=2&&N(h.processedWorldMs)&&h.processedWorldMs>=h.epochAt&&
  N(h.clockRevision)&&N(h.authoritativeWorldMs)&&h.authoritativeWorldMs>=h.processedWorldMs&&
  typeof h.paused==='boolean'&&h.lagMs===h.authoritativeWorldMs-h.processedWorldMs&&
  h.maxActualEventWorldMs===h.processedWorldMs&&h.readyForActualActivities===(!h.paused&&h.lagMs<=300000)&&
  h.writes===0&&h.clockWrites===0&&h.authorizesPay===false,'unverified-clock');
 assert(Number.isSafeInteger(h.processedWorldMs+HORIZON),'period-overflow');
}
function coverage(rows,head,districts){
 assert(Array.isArray(rows)&&rows.length<=districts.length,'invalid-coverage');
 const result=new Map(),t=emptyCoverage(),known=new Map(districts.map(x=>[x.district,x.people]));
 for(const r of rows){
  assert(known.has(r.district)&&!result.has(r.district)&&
   headPins.slice(0,4).every(k=>r[k]===head[k])&&fields.every(k=>N(r[k]))&&
   r.partitions>0&&r.selected>=r.partitions&&r.selected<=r.partitions*512&&r.selected<=known.get(r.district)&&
   r.initialized+r.reserved===r.selected&&r.adults<=r.initialized,'invalid-coverage-row');
  const v=Object.fromEntries(fields.map(k=>[k,r[k]]));result.set(r.district,v);
  for(const k of fields)t[k]+=v[k];
 }
 assert(t.selected<=600000&&t.partitions<=1322,'cohort-out-of-scope');
 return {districts:result.size,status:result.size===districts.length&&t.selected===600000&&t.partitions===1322
    ?'matched-full-600000-table-records':'incomplete-or-revoked-table-records',
  counts:result.size?t:null,byDistrict:result,verifiedPartitionRehash:false};
}
// #1413 original C38 conditional utility. Compact price ratio is exactly 1 in
// original calibration, so it cancels; use the already fitted area offsets.
function referenceScore(group,size,transit,income){
 return .20*(group-2)+.70*Math.min(3,size-1)-1.15*transit+
  .55*Math.log(Math.max(.001,income/TARGET.median));
}
const logistic=x=>1/(1+Math.exp(-x));
function referenceWeights(proof,calibration){
 const weights={};
 for(const area of ['urban','rural']){
  const ref=proof.validation[area],offset=calibration.offset[area];
  const map=new Map();
  for(const [group,g] of ref.groups.entries()){
   for(const single of [true,false]){
    const n=single?g.singleHouseholds:g.multiHouseholds;
    if(!n)continue;
    const people=single?n:g.people-g.singleHouseholds;
    const score=referenceScore(group,people/n,benchmarks[area].referenceTransit,g.meanHousehold);
    const any=logistic(score+offset.first),multiple=single?0:any*logistic(score+offset.second);
    map.set(group+':'+single,{zero:1-any,one:any-multiple,multiple});
   }
  }
  weights[area]=map;
 }
 return weights;
}
function projectArea(data,weights){
 const totals={zero:0,one:0,multiple:0};
 assert(data?.groups?.length===GROUPS.length,'invalid-income-groups');
 for(const [group,g] of data.groups.entries()){
  assert(g.name===GROUPS[group]&&N(g.households)&&N(g.singleHouseholds)&&N(g.multiHouseholds)&&N(g.people)&&
   g.singleHouseholds+g.multiHouseholds===g.households&&g.people>=g.singleHouseholds+2*g.multiHouseholds,'invalid-income-cell');
  for(const single of [true,false]){
   const n=single?g.singleHouseholds:g.multiHouseholds;if(!n)continue;
   const w=weights.get(group+':'+single);assert(w&&NE(g.meanHousehold),'invalid-mean-income');
   for(const k of Object.keys(totals))totals[k]+=n*w[k];
  }
 }
 assert(Math.abs(totals.zero+totals.one+totals.multiple-data.households)<1e-6,'household-conservation');
 return {...totals,vehiclesAtTwo:totals.one+2*totals.multiple};
}
function sumTo(a,b){for(const k of Object.keys(a))a[k]+=b[k];return a}
function planStatic(model,proof){
 assert(proof?.validation?.sha===EXPECTED_SHA&&proof?.sourceScan?.rawSha===EXPECTED_SHA,'proof-source-mismatch');
 const index=populationIndexInfo(),calibration=calibrateDemand(proof),weights=referenceWeights(proof,calibration),districts=[];
 const total={people:0,households:0,zero:0,one:0,multiple:0,vehiclesAtTwo:0};
 for(const item of index.districts){
  const d=model.districts?.find(x=>x.district===item.district);
  const all=pickIncomeProjection(model,{district:item.district,area:'all'});
  assert(d?.city===item.city&&all?.people===item.population,'district-model-mismatch');
  const v={zero:0,one:0,multiple:0,vehiclesAtTwo:0};
  for(const area of ['urban','rural']){
   const p=pickIncomeProjection(model,{district:item.district,area});
   sumTo(v,projectArea(p,weights[area]));
  }
  assert(Math.abs(v.zero+v.one+v.multiple-all.households)<1e-6,'district-conservation');
  const row={district:item.district,city:item.city,people:all.people,households:all.households,
   monthlyHouseholdIncomeMeanModel:all.meanHousehold,monthlyEquivalentIncomeMeanModel:all.meanEquivalent,
   monthlyAffordableRentMeanModel:all.meanAffordableRent,privateCarDemandModel:v};
  districts.push(row);sumTo(total,{people:row.people,households:row.households,...v});
 }
 assert(districts.length===296&&new Set(districts.map(x=>x.district)).size===296&&
  new Set(districts.map(x=>x.city)).size===63&&total.people===25000000&&total.households===13227834&&
  Math.abs(total.vehiclesAtTwo-calibration.scenarioExpected)<1e-5,'national-conservation');
 return {districts,national:total,sourceSHA:EXPECTED_SHA};
}
// Compile once from the verified static aggregate; bind only to each trusted
// request's current environment. No auth, DB, head or user objects in cache.
async function checkedProof(proof){
 const proofSHA=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(proof)))),x=>x.toString(16).padStart(2,'0')).join('');
 assert(proofSHA===EXPECTED_PROOF_SHA,'proof-source-mismatch');
}
function readerFactory(staticModel){
 return Object.freeze({bind({readHead,db}={},authority){
  assert(authority===currentMobilityReadAuthority&&typeof readHead==='function'&&db,'trusted-model-source-required');
  async function read(withCoverage){
   try{
    const pinned=await readHead();checkHead(pinned);
    const c=withCoverage?coverage(await readCurrentInitializedCoverage(db,pinned,authority),pinned,staticModel.districts):null;
    const fresh=await readHead();checkHead(fresh);
    assert(headPins.every(k=>pinned[k]===fresh[k])&&pinned.paused===fresh.paused&&
      fresh.authoritativeWorldMs>=pinned.authoritativeWorldMs,'clock-head-changed');
    const view={ok:true,scope:'read-only-current-opening-scenario',model:true,actual:actualNone(),
     clock:{...Object.fromEntries(headPins.map(k=>[k,pinned[k]])),elapsedMs:pinned.processedWorldMs-pinned.epochAt,
       currentPlanStartWorldMs:pinned.processedWorldMs,currentPlanEndWorldMs:pinned.processedWorldMs+HORIZON,
       paused:fresh.paused,actualActivitiesReady:fresh.readyForActualActivities,actualEventThroughWorldMs:pinned.processedWorldMs},
     sourceSHA:staticModel.sourceSHA,national:structuredClone(staticModel.national),writes:0,clockWrites:0,historyReplay:false};
    if(c)Object.assign(view,{cohort:{districtCount:c.districts,status:c.status,counts:c.counts,verifiedPartitionRehash:false,
       cohortHouseholds:null,cohortVehicleDemand:null,actualTrips:null},
     districts:staticModel.districts.map(d=>({...structuredClone(d),matchedInitialization:c.byDistrict.get(d.district)??null}))});
    return view;
   }catch{return {ok:false,code:'current-opening-unavailable-or-changed',writes:0,clockWrites:0,actual:actualNone()}}
  }
  return Object.freeze({read:()=>read(true),readModelOnly:()=>read(false)});
 }});
}
export async function createCurrentEconomicMobilityReader({projectionBytes,proof,readHead,db}={},authority){
 assert(authority===currentMobilityReadAuthority&&projectionBytes instanceof Uint8Array&&projectionBytes.length===1556514,'trusted-model-source-required');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',projectionBytes)),x=>x.toString(16).padStart(2,'0')).join('');
 assert(sha===EXPECTED_SHA,'model-source-hash');await checkedProof(proof);
 return readerFactory(planStatic(JSON.parse(new TextDecoder().decode(projectionBytes)),proof)).bind({readHead,db},authority);
}
// Production-source reader deliberately reuses the exact existing packed
// static source verifier: no second archive decompression in this path.
export async function createCurrentEconomicMobilityFactoryFromEncoded({encoded,proof}={},authority){
 assert(authority===currentMobilityReadAuthority&&typeof encoded==='string'&&encoded.length<=1000000,'trusted-model-source-required');
 await checkedProof(proof);
 const {readIncomeAggregate}=await import('../pop-formal-income-runtime.mjs');
 const model=await readIncomeAggregate(encoded);
 assert(model,'model-source-hash');
 return readerFactory(planStatic(model,proof));
}
