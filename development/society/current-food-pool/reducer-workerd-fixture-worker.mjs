import {fingerprint} from './development/society/current-national-model-baseline/current-phase-owner.mjs';
import {openVerifiedEconomicLanePages,economicLanePageAuthority as P} from './development/society/current-food-pool/economic-lane-pages.mjs';
import {reduceEconomicDistrictCandidates,economicDistrictReducerAuthority as R} from './development/society/current-food-pool/economic-district-reducer.mjs';
import * as roster from './roster.mjs';import accounts from './accounts.bin';import pageBytes from './pages.bin';import f from './reduce-fixture.json';
const check=(x,t)=>{if(!x)throw Error(t)};
async function actual(tamper=false){
 const {scope,stock,expected}=f,{households:h,units:u}=scope;
 check(await fingerprint(new Uint8Array(accounts))===f.accountSha,'actual account digest');
 const opening={modelOnly:true,formalWrites:0,openingSha:scope.openingSha,householdCash:new Float64Array(accounts.slice(0,h*8)),businessFunds:new Float64Array(accounts.slice(h*8,(h+u)*8)),need:new Uint8Array(accounts.slice((h+u)*8)),stock};
 let reads=0,maxPage=0;const lanes=[];
 for(const x of f.manifests){const l=await openVerifiedEconomicLanePages({manifest:x.manifest,manifestSha:x.manifestSha,expected:x.source,authorizeManifest:async m=>m.manifestSha===x.manifestSha,getPage:async p=>{const [from,n]=f.offsets[p.sha];check(n===p.bytes,'page offset');reads++;maxPage=Math.max(maxPage,n);const b=new Uint8Array(pageBytes,from,n);if(tamper&&reads===1){const z=b.slice();z[0]^=1;return z}return b}},P);lanes.push(l)}
 const r=await reduceEconomicDistrictCandidates({scope,lanes,verifyLane:async l=>lanes.includes(l),opening,quote:roster.quote,closePayroll:()=>{throw Error('not day close')},enabled:()=>true,exclusiveBufferProof:async ({lease})=>lease===opening},R);
 check(r.eventDigest===expected.eventDigest&&r.wage.wageModelPaid===expected.wage&&r.food.queuedShoppingEntries===expected.shopping&&r.wage.workedPersonMs===expected.workedPersonMs,'actual page reduction mismatch');
 return{modelOnly:true,formalWrites:0,actualWages:null,actualSales:null,population:scope.population,households:h,lanes:lanes.length,pageReads:reads,maxPage,eventDigest:r.eventDigest,counts:r.counts,wage:r.wage,food:r.food,stock:r.stockPacks};
}
async function stress(){
 // Explicit synthetic dimensional capacity envelope ONLY. No claim this is
 // actual maximum district data, activity, sales, or formal model.
 const population=2342670,households=1240030,units=60422,epoch=1802479753842,openingAt=epoch+29*86400000,from=openingAt+4*3600000,through=openingAt+8*3600000,stock=population*2;
 const cash=new Float64Array(households).fill(100),funds=new Float64Array(units).fill(5000),need=new Uint8Array(households).fill(3);for(let i=0;i<stock-households*3;i++)need[i]++; // sum need exact
 const opening={modelOnly:true,formalWrites:0,openingSha:'a'.repeat(64),accountTotal:households*100+units*5000,need,stock};
 const previous={sequence:1,through:from,state:{cash,funds,pantry:new Uint16Array(households),served:new Uint16Array(households),payroll:new Uint32Array(units),queue:new Uint16Array(households).fill(241),stock,sold:0,capacityNumerator:0,clearing:0}};
 const scope={modelOnly:true,formalWrites:0,district:'SYNTHETIC-CAPACITY-ONLY',openingSha:opening.openingSha,phaseDigest:'b'.repeat(64),phaseParentDigest:'c'.repeat(64),phaseCounts:[population,0,0,0,0,0,0,0,0,0,0,0],population,households,units,sequence:2,from,through,epoch,opening:openingAt};
 const lanes=[];for(let first=0;first<population;first+=65536){const count=Math.min(65536,population-first),events=Math.min(4096,count);const m={kind:'anonymous-economic-lane-candidate-v1',modelOnly:true,formalWrites:0,district:scope.district,openingSha:scope.openingSha,phaseDigest:scope.phaseDigest,phaseParentDigest:scope.phaseParentDigest,phaseSequence:2,from,through,first,count,counts:[count,0,0,0,0,0,0,0,0,0,0,0],workedPersonMs:events*3600000,wageEvents:events,shoppingEvents:events};
 lanes.push({meta:m,digest:'d'.repeat(64),async *openPages(k){const width=k==='wage'?28:8;for(let j=0;j<events;j+=1024){const count=Math.min(1024,events-j),b=new Uint8Array(count*width),d=new DataView(b.buffer);for(let q=0;q<count;q++){const x=j+q,i=first+x,home=i%households,p=q*width;if(k==='wage'){d.setUint32(p,1000+x,true);d.setUint32(p+4,i,true);d.setFloat64(p+8,14400000,true);d.setUint32(p+16,home,true);d.setUint32(p+20,i%units,true);d.setUint32(p+24,166,true)}else{d.setUint32(p,60000*(Math.floor(x/30)+1),true);d.setUint32(p+4,home,true)}}yield b}}});
 }
 const r=await reduceEconomicDistrictCandidates({scope,lanes,verifyLane:async l=>lanes.includes(l),opening,previous,verifyPrevious:async x=>x===previous,quote:roster.quote,closePayroll:()=>{throw Error('not day close')},enabled:()=>true,exclusiveBufferProof:async ({lease})=>lease===previous.state},R);
 return{syntheticCapacityOnly:true,modelOnly:true,formalWrites:0,population,households,units,lanes:lanes.length,wageCandidateRows:r.wage.eligibleWageEvents,shoppingCandidateRows:r.food.queuedShoppingEntries,queueAtStart:households,actualWages:null,actualSales:null,arraysBytes:Object.values(r.state).filter(ArrayBuffer.isView).reduce((n,x)=>n+x.byteLength,0),conserved:true};
}
export default{async fetch(req){const path=new URL(req.url).pathname,t=Date.now();try{const r=path==='/real-paged-test'?await actual():path==='/synthetic-capacity-test'?await stress():path==='/tamper-test'?await actual(true):null;if(!r)return new Response('isolated fixture only',{status:404});return Response.json({...r,elapsedWallMs:Date.now()-t})}catch(e){return Response.json({error:String(e),formalWrites:0},{status:422})}}};
