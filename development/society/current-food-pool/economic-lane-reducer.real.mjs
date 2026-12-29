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
const district=process.env.ECON_LARGE==='1'?'YD-CG-03-D01':'YD-BC-01-D02',row=JSON.parse(cat).rows.find(x=>x.district===district),entry=m.entries.find(x=>x.district===district);
const refs=[{sequence:1,target:1805046630409,digest:'3289222b8aafbe994d5836e1bfe8382dd1637e72955b2028f5a6538c22ce2306'},...(process.env.ECON_LARGE==='1'?[]:[{sequence:2,target:1805061030409,digest:'8f5ec44c3b6419c88fd5137ac001c3fa7ccf779d4ea12c9e9d06c561c587a35f'}])];
const seals=[];for(const [i,ref] of refs.entries()){const nat=Buffer.from(readFileSync(phase+'/'+(i?'national-seq2':'national')+'.json','utf8').trimEnd());assert.equal(await fingerprint(nat),ref.digest);const dh=JSON.parse(nat).districts.find(x=>x[0]===district)[1],file=process.env.ECON_LARGE==='1'?'large-seq1':'positive-seq'+(i+1),b=Buffer.from(readFileSync(phase+'/'+file+'.json','utf8').trimEnd());assert.equal(await fingerprint(b),dh);seals.push(JSON.parse(b))}
const [epochId,epoch,,opening]=m.anchor,through=refs.at(-1).target,readModelClock=async()=>({ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId,epochAt:epoch,elapsedWorldMs:through-epoch,clockRevision:1,motionMs:123456,rate:1.5,paused:false,formalWrites:0,clockWrites:0,authorizesPay:false});
let book;const capture={...roster,planWorksites(o,b){book=b;return roster.planWorksites(o,b)}},v=await verifyCurrentOpening({manifest:m,entry,row,sourceBytes:readFileSync(src+'/inputs/districts/'+district+'.json'),compressed:readFileSync(f+'/'+entry.sha+'.gz'),roster:capture,epoch,openingWorldMs:opening});assert(book);
const raw=v.openingColumns,dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),base=Math.ceil((4+dv.getUint32(0,true))/8)*8,[p,h,j,e,u]=v.header.fields,cash=new Float64Array(h[2]),funds=new Float64Array(u[2]),need=new Uint8Array(h[2]);for(let i=0;i<cash.length;i++){cash[i]=dv.getFloat64(base+p[3]+8*i,true);for(let q=book.families[i];q<book.families[i+1];q++)need[i]+=book.flags[q]&1?1:2}for(let i=0;i<funds.length;i++)funds[i]=dv.getFloat64(base+p[3]+h[3]+j[3]+e[3]+8*i,true);
const descriptors=[];for(let first=0;first<row.population;first+=65536){const count=Math.min(65536,row.population-first),s=await buildEconomicLaneDescriptor({verifiedOpening:v,book,wage:roster.wage,first,count},L);descriptors.push(s)}
const mono=await createCurrentDistrictEconomy({verifiedOpening:v,book,wage:roster.wage,readModelClock,retainPrivateRows:true},currentEconomicEventAuthority);
let prior=null,oldLanes=null,output=[];
for(const [index,ref] of refs.entries()){
 const from=index?refs[index-1].target:opening,phaseParentDigest=index?refs[index-1].digest:m.manifestHash,lanes=[];
 for(let i=0;i<descriptors.length;i++){const s=descriptors[i],record={...s.meta,sha:s.sha},old=oldLanes?.[i];const previous=old?{through:old.meta.through,first:old.meta.first,count:old.meta.count,phaseDigest:old.meta.phaseDigest,phase:old.phase,accrued:old.accrued}:null;
 const c=await computeEconomicLaneCandidate({record,descriptor:s.bytes,phaseDescriptor:s.phaseRaw,row,entry,roster,previous,from,through:ref.target,phaseSequence:ref.sequence,phaseParentDigest,phaseDigest:ref.digest,verifySource:async r=>r.sha===s.sha,verifyPrevious:async x=>x===previous},L);
 assert(await verifyEconomicLaneCandidate(c,{district,openingSha:v.openingSha,phaseDigest:ref.digest,from,through:ref.target,first:s.meta.first,count:s.meta.count,sourceSha:s.sha}));lanes.push(c)}
 const views=lanes.map(openLaneCandidate),scope={modelOnly:true,formalWrites:0,district,openingSha:v.openingSha,phaseDigest:ref.digest,phaseParentDigest,phaseCounts:seals[index].counts,population:row.population,households:row.households,units:row.units,sequence:ref.sequence,from,through:ref.target,epoch,opening};
 const r=await reduceEconomicDistrictCandidates({scope,lanes:views,verifyLane:async l=>views.includes(l),opening:{modelOnly:true,formalWrites:0,openingSha:v.openingSha,householdCash:cash,businessFunds:funds,need,stock:v.header.openingModelInventory},previous:prior,verifyPrevious:async x=>x===prior,quote:roster.quote,closePayroll:(c,amount)=>roster.closePayroll(c,book,amount),enabled:()=>true},R);
 const monoReceipt=await mono.advance({expectedSequence:index,through:ref.target});assert.equal(r.eventDigest,monoReceipt.eventDigest);assert.equal(r.wage.wageModelPaid,monoReceipt.events.wageModelPaid);assert.equal(r.wage.workedPersonMs,monoReceipt.events.workedPersonMs);
 // Seq1 food no sales; at seq2 both old independent positive flow and new
 // reducer currently use same starting funded state; no previous food debit.
 if(index===0)assert.equal(r.food.sales,0);
 if(index===1){assert.equal(r.wage.wageModelPaid,30880);assert.equal(r.food.sales,3067);assert.equal(r.modelFoodClearing,46005);assert.equal(r.stockPacks,96474);assert.equal(r.foodSaleDigest,'fe5e11bfccae52d02192898913ce7b5aad3f3284dcc6626de582c1027830b751')}
 output.push({sequence:ref.sequence,lanes:lanes.length,population:row.population,candidateBytes:lanes.reduce((n,c)=>n+c.phase.byteLength+c.accrued.byteLength+c.wageBytes.byteLength+c.shopBytes.byteLength,0),eventDigest:r.eventDigest,foodSaleDigest:r.foodSaleDigest,wage:r.wage,food:r.food,modelFoodClearing:r.modelFoodClearing,phaseCounts:r.counts,formalWrites:0});prior=r;oldLanes=lanes;
}
console.log(JSON.stringify({modelOnly:true,formalWrites:0,district,output,maxRssKiB:process.resourceUsage().maxRSS}));
