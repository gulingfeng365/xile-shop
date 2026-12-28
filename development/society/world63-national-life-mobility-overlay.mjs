// Independent, versioned counterfactual household mobility overlay. Original
// #1316 sealed checkpoint, household wallets, trips, sources and formal
// registration are NEVER modified. This module issues no title or receipt.
import {fingerprint} from './world63-national-life-checkpoint.mjs';
import {unpackMobilityLifeDay} from './world63-national-life-mobility-checkpoint.mjs';
import {validLifeClosure,validLifeProgress,validLifeCounts,validNationalCounts,lifeMetrics,publicLifeHash} from './world63-national-life-closure.mjs';
import {selectLifeReport,lifeCalendar} from './world63-national-life-report.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {bandSizes} from './offline-district-cycle/national-wallets.mjs';
import {child,workedFlag,dwelling,upper} from './offline-district-cycle/national-roster.mjs';
import {GROUPS,groupOf,equivalenceScale,TARGET} from './world63-c38-income-distribution.mjs';

export const mobilityOverlayAuthority=Symbol('verified sealed model-only mobility scenario');
export const mobilityOverlayPolicy=freezeTree({
 id:'national-life-household-mobility-overlay-v1',basis:'explicit-counterfactual-model-assumptions',
 incomeOwnershipPermille:[150,350,590,760,900,970],incomeTwoCarPermille:[0,20,60,120,260,420],
 settlementAdjustment:{main:-60,satellite:-20,town:20,village:80,hamlet:100,dispersed:120},
 dwellingAdjustment:{house:50,'low-rise':10,'high-rise':-40},
 capitalMedianMonths:[5,8,12,16,24,36],dailyIncomeBudgetPermille:200,
 reserveIncomeDays:2,minimumReservePerResident:2,upkeepPerVehicleDay:1,variablePerLeg:1,longWalkMinutes:30,
 maxCarsPerHousehold:2
});
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0,sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const check=(q,why)=>{if(!q)throw Error(why)};
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const bytes=x=>x instanceof Uint8Array&&x.byteLength>0;
const parse=x=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(x));
const matched=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const bounded=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const noAuthority=Object.freeze({modelOnly:true,counterfactual:true,formalIdentityLink:false,actualRegisteredVehicles:null,
 actualDriverLicences:null,actualParkingRights:null,actualCarJourneys:null,formalBudget:null,formalDebit:0,writes:0,
 authorizesAssets:false,authorizesMovement:false,authorizesPurchase:false,authorizesParking:false,actualAssignment:false});
const tokenIndex=new WeakMap(),rowIndex=new WeakMap();
const encode=x=>new TextEncoder().encode(JSON.stringify(x));
async function exact(raw,expected,max){
 check(bytes(raw)&&raw.byteLength<=max&&sha(expected)&&await fingerprint(raw)===expected,'overlay-source-digest');
 return parse(raw)
}
export async function openSealedMobilityOverlay({scope,catalogueBytes,progressBytes,reportBytes,closureBytes},authority){
 if(authority!==mobilityOverlayAuthority)return null;
 try{
  check(scope&&sha(scope.root)&&scope.epochId&&positive(scope.epochAt)&&positive(scope.worldVersion)&&nat(scope.processedWorldMs),'overlay-scope');
  const catalogue=await exact(catalogueBytes,scope.root,512*1024);
  const index=populationIndexInfo().districts;
  check(catalogue.format==='national-life-source-v2'&&catalogue.policy==='c38-local-day-v17'&&sha(catalogue.kernelSha)&&catalogue.rows?.length===296&&
   catalogue.rows.every((r,i)=>matched(r,index[i],['district','city','population','ordinalFirst','ordinalLast'])&&r.employed===index[i].baselineEmployed&&sha(r.digest)&&positive(r.households)&&positive(r.settlements))&&
   sum(catalogue.rows,'population')===25000000&&sum(catalogue.rows,'households')===13227834,'overlay-catalogue');
  check(bytes(progressBytes)&&progressBytes.length<=2048,'overlay-progress');
  // Caller supplies latest actually published private archive pointer under
  // owner scope, never a client day or provisional district result.
  const progress=parse(progressBytes);
  check(validLifeProgress(progress,scope)&&progress.worldVersion<=scope.worldVersion&&progress.processedWorldMs<=scope.processedWorldMs&&progress.day>1,'overlay-unsealed');
  const day=progress.day-1,start=lifeCalendar(scope.epochAt,scope.processedWorldMs)?.start;
  check(nat(start)&&progress.processedWorldMs>=start+day*86400000,'overlay-clock');
  const report=await exact(reportBytes,progress.reportHash,512*1024);
  const closed=await exact(closureBytes,progress.closedHash,4*1024*1024);
  const selected=selectLifeReport(report,{...scope,processedWorldMs:start+day*86400000});
  check(selected&&report.closedHash===progress.closedHash&&closed.day===day&&validLifeClosure(closed,{root:scope.root,day})&&
   closed.entries.every((e,i)=>e.district===catalogue.rows[i].district&&e.settlements===catalogue.rows[i].settlements&&sha(e.hash)&&sha(e.streetHash))&&
   lifeMetrics.every(k=>closed.totals[k]===report.totals[k])&&await publicLifeHash(report.totals,report.rows)===closed.publicHash,'overlay-closure');
  const completeMonth=day%30===0;
  if(completeMonth)check(closed.lastMonth?.day===day&&Number.isFinite(closed.lastMonth.median)&&closed.lastMonth.median>0&&closed.lastMonth.people===25000000&&closed.lastMonth.households===13227834&&closed.lastMonth.periodIncome===closed.periodIncome,'overlay-month');
  const publicPin=Object.freeze({root:scope.root,epochId:scope.epochId,epochAt:scope.epochAt,sourceDay:day,sourceSeal:progress.closedHash,
   reportHash:progress.reportHash,progressHash:await fingerprint(progressBytes),completeMonth,policy:mobilityOverlayPolicy.id,
   incomeBasis:completeMonth?'sealed-completed-month-equivalised-income':'opening-calibration-provisional-stock-and-observed-period-daily-income',
   observedIncomeDays:(day-1)%30+1,referenceMedian:completeMonth?closed.lastMonth.median:TARGET.median,
   originalPopulation:25000000,originalHouseholds:13227834,...noAuthority});
  tokenIndex.set(publicPin,{catalogue,closed,report,scope});return publicPin;
 }catch{return null}
}
function mix(seed){
 let x=seed>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0
}
function stock(group,settlement,housing,adults,seed){
 const p=mobilityOverlayPolicy,adjust=p.settlementAdjustment[settlement]+p.dwellingAdjustment[housing];
 const owns=mix(seed)%1000<bounded(p.incomeOwnershipPermille[group]+adjust,0,995);
 if(!owns)return 0;
 const second=adults>=2&&mix(seed^0x51f15e43)%1000<bounded(p.incomeTwoCarPermille[group]+Math.floor(adjust/2),0,850);
 return second?2:1
}
const metrics=['households','people','adults','tenureUnknownHouseholds','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles','assumedCapitalValue',
 'originalPeriodIncome','originalClosingCash','originalWorked','originalBusLegs','originalWalkLegs','scenarioCarLegsFromExactBus','scenarioCarLegsFromAggregateLongWalk',
 'scenarioBusLegs','scenarioWalkLegs','scenarioCarLegs','originalCommuteLegs','scenarioOperableVehicles','scenarioUpkeepAllocation','scenarioVariableTripAllocation',
 'scenarioTransportAllocation','protectedCash','hypotheticalUnallocatedCash','unfundedUpkeepVehicles','longWalkAllocatedWorkers'];
const empty=()=>Object.fromEntries(metrics.map(k=>[k,0]));
function add(a,b){for(const k of metrics){const n=a[k]+b[k];check(nat(n),'mobility-overflow');a[k]=n}}
const groups=()=>Array.from({length:6},empty);
function validateTotals(v){
 return metrics.every(k=>nat(v[k]))&&v.noCarHouseholds+v.oneCarHouseholds+v.twoCarHouseholds===v.households&&
  v.scenarioVehicles===v.oneCarHouseholds+2*v.twoCarHouseholds&&v.scenarioVehicles<=v.adults&&v.scenarioOperableVehicles<=v.scenarioVehicles&&
  v.scenarioUpkeepAllocation+v.scenarioVariableTripAllocation===v.scenarioTransportAllocation&&
  v.protectedCash+v.scenarioTransportAllocation+v.hypotheticalUnallocatedCash===v.originalClosingCash&&
  v.originalBusLegs+v.originalWalkLegs===v.originalCommuteLegs&&v.scenarioBusLegs+v.scenarioWalkLegs+v.scenarioCarLegs===v.originalCommuteLegs&&
  v.scenarioCarLegs===v.scenarioCarLegsFromExactBus+v.scenarioCarLegsFromAggregateLongWalk&&
  v.scenarioCarLegsFromExactBus<=v.originalBusLegs&&v.scenarioCarLegsFromAggregateLongWalk===2*v.longWalkAllocatedWorkers&&v.scenarioCarLegsFromAggregateLongWalk<=v.originalWalkLegs&&
  v.scenarioBusLegs===v.originalBusLegs-v.scenarioCarLegsFromExactBus&&v.scenarioWalkLegs===v.originalWalkLegs-v.scenarioCarLegsFromAggregateLongWalk&&
  v.originalWorked*2===v.originalCommuteLegs&&v.scenarioCarLegs<=v.scenarioOperableVehicles*2&&v.tenureUnknownHouseholds===v.households
}
// The original wallet band assignment orders each (urban/rural, size)
// pool separately. Reuse its exact bandSizes and upper-bound functions,
// but compute the index directly from source place prefix counts. No
// opening wallet is fabricated or allocated; current sealed cash stays intact.
const urban=kind=>kind==='main'||kind==='satellite'||kind==='town';
function openingBandPlan(d,income){
 const count=[[0,0,0,0],[0,0,0,0]];
 for(const p of d.places){const side=+urban(p.kind);for(let i=0;i<4;i++)count[side][i]+=p.sizes[i]}
 const pools=count.map((sizes,side)=>{const rows=bandSizes((side?income.urban:income.rural).groups,sizes);return sizes.map((total,i)=>{
  let step=367;while(true){let a=step,b=total||1;while(b)[a,b]=[b,a%b];if(a===1)break;step+=2}
  let end=0;const ends=rows.map(r=>end+=r[i]);check(end===total,'overlay-band-pool');
  return {total,step,ends}
 })});
 const used=[[0,0,0,0],[0,0,0,0]],ranges=d.places.map(p=>{const side=+urban(p.kind),before=used[side].slice();for(let i=0;i<4;i++)used[side][i]+=p.sizes[i];return {side,before}});
 check(used.every((a,side)=>a.every((n,i)=>n===pools[side][i].total)),'overlay-band-count');
 return (place,size,within)=>{const {side,before}=ranges[place],pool=pools[side][size-1],index=((before[size-1]+within)*pool.step+17)%pool.total;const band=upper(pool.ends,index);
  check(nat(band)&&band<6,'overlay-opening-band');return band};
}
function books(d,state){
 const {flags}=state,households=state.report.households,places=[];
 check(flags.length===d.population&&state.cash.length===households,'overlay-household-shape');
 let person=0,home=0;
 for(const p of d.places){
  const first=person,from=home;
  check(Array.isArray(p.sizes)&&p.sizes.length===4&&p.sizes.every(nat),'overlay-source-sizes');
  for(let i=0;i<4;i++){home+=p.sizes[i];person+=(i+1)*p.sizes[i]}
  check(person-first===p.population,'overlay-place-population');places.push({first,home:from,end:home,last:person})
 }
 check(person===d.population&&home===households,'overlay-household-count');return {places,flags}
}
const onBus=(bus,i)=>(bus[i>>>3]&(1<<(i&7)))!==0;
function busAndLongWalk(state,d,book){
 const bus=new Uint8Array(Math.ceil(d.population/8)),long=new Uint32Array(d.places.length);
 let totalBus=0,worked=0;
 for(const [k,p] of d.places.entries()){
  const place=state.report.places[k],{first}=book.places[k];
  check(place?.id===p.id&&nat(place.worked)&&nat(place.busRiders)&&Array.isArray(place.flows)&&Array.isArray(place.rides??[]),'overlay-source-journeys');
  let fromFlows=0;const left=place.flows.map(f=>{check(Array.isArray(f)&&positive(f[3])&&nat(f[2]),'overlay-flow');fromFlows+=f[3];return f[3]});
  check(fromFlows===place.worked,'overlay-work-flow-count');
  let riders=0;
  for(const trip of place.rides??[]){
   const i=trip.flowIndex;
   check(nat(i)&&i<left.length&&positive(trip.count)&&Array.isArray(trip.slots)&&trip.slots.length===trip.count&&left[i]>=trip.count,'overlay-bus-slots');
   left[i]-=trip.count;riders+=trip.count;
   for(const i of trip.slots){
    check(nat(i)&&i>=first&&i<first+p.population&&!onBus(bus,i)&&(state.flags[i]&workedFlag),'overlay-bus-identity');bus[i>>>3]|=1<<(i&7)
   }
  }
  check(riders===place.busRiders&&place.walkOnly===place.worked-riders,'overlay-bus-conservation');
  long[k]=left.reduce((n,count,i)=>n+(place.flows[i][2]>=mobilityOverlayPolicy.longWalkMinutes?count:0),0);
  totalBus+=riders;worked+=place.worked;
 }
 check(totalBus===state.report.busRiders&&worked===state.report.worked,'overlay-commute-reconciliation');return {bus,long}
}
const ownedHousing=['house','low-rise','high-rise'];
const settlements=Object.keys(mobilityOverlayPolicy.settlementAdjustment);
function freezeTree(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freezeTree(v);Object.freeze(x)}return x}
function decisionOwner(pin,d,state,book,bus,row,income){
 const openingBand=pin.completeMonth?null:openingBandPlan(d,income),policy=mobilityOverlayPolicy,seedBase=parseInt(pin.root.slice(0,8),16)^row.ordinalFirst;
 const decision={},homeOffset=state.range?.fromHome??0,personOffset=state.range?.fromPerson??0;
 function derive(p,k,h,first,size,within,rank){
 const house=dwelling(p,h-book.places[k].home),housing=house.type;
 check(house.tenure===null&&ownedHousing.includes(housing),'overlay-housing');
 let adults=0,younger=0,working=0,riders=0;
 for(let i=first;i<first+size;i++){
  const f=state.flags[i-personOffset];
  if(f&child){if((rank++*7)%18<14)younger++}else adults++;
  if(f&workedFlag){working++;if(onBus(bus,i-personOffset))riders++}
 }
 check(adults>0&&working<=adults&&riders<=working,'overlay-household-commute');
 const cash=state.cash[h-homeOffset],earned=state.receipts.periodIncome[h-homeOffset],daily=Math.floor(earned/pin.observedIncomeDays);
 check(nat(cash)&&nat(earned),'overlay-income');
 const reserve=Math.min(cash,Math.max(size*policy.minimumReservePerResident,daily*policy.reserveIncomeDays));
 const allowance=Math.min(cash-reserve,Math.floor(daily*policy.dailyIncomeBudgetPermille/1000));
 const group=pin.completeMonth?groupOf(earned/equivalenceScale(size-younger,younger),pin.referenceMedian):openingBand(k,size,within);
 const count=stock(group,p.kind,housing,adults,seedBase^Math.imul(first+1,0x9e3779b9));
 const operable=Math.min(count,Math.floor(allowance/policy.upkeepPerVehicleDay));
 const room=Math.min(operable,working,Math.floor((allowance-operable*policy.upkeepPerVehicleDay)/(2*policy.variablePerLeg)));
 const b=Math.min(room,riders),w=Math.min(room-b,working-riders);
 decision.housing=housing;decision.adults=adults;decision.working=working;decision.riders=riders;decision.cash=cash;decision.earned=earned;
 decision.reserve=reserve;decision.allowance=allowance;decision.group=group;decision.count=count;decision.operable=operable;decision.b=b;decision.w=w;
 return rank
}

 return {decision,derive}
}
function aggregateDecision(v,decision,size,w,pin){
 const policy=mobilityOverlayPolicy,{housing,adults,working,riders,cash,earned,reserve,allowance,group,count,operable,b,w:eligible}=decision;
 check(w<=eligible,'overlay-walk-quota');
 const upkeep=operable*policy.upkeepPerVehicleDay,variable=(b+w)*2*policy.variablePerLeg,cost=upkeep+variable;
 check(cost<=allowance,'overlay-expense-conservation');
 v.households=1;v.people=size;v.adults=adults;v.tenureUnknownHouseholds=1;
 v.noCarHouseholds=Number(count===0);v.oneCarHouseholds=Number(count===1);v.twoCarHouseholds=Number(count===2);
 v.scenarioVehicles=count;v.assumedCapitalValue=Math.round(pin.referenceMedian*policy.capitalMedianMonths[group]*count);
 v.originalPeriodIncome=earned;v.originalClosingCash=cash;v.originalWorked=working;
 v.originalBusLegs=2*riders;v.originalWalkLegs=2*(working-riders);v.originalCommuteLegs=2*working;
 v.scenarioCarLegsFromExactBus=2*b;v.scenarioCarLegsFromAggregateLongWalk=2*w;v.scenarioCarLegs=2*(b+w);
 v.scenarioBusLegs=2*(riders-b);v.scenarioWalkLegs=2*(working-riders-w);v.scenarioOperableVehicles=operable;
 v.scenarioUpkeepAllocation=upkeep;v.scenarioVariableTripAllocation=variable;v.scenarioTransportAllocation=cost;
 v.protectedCash=reserve;v.hypotheticalUnallocatedCash=cash-reserve-cost;v.unfundedUpkeepVehicles=count-operable;
 v.longWalkAllocatedWorkers=w;
 check(validateTotals(v),'overlay-household-invariant');return {housing,group};
}
export async function projectSealedMobilityDistrict(pin,{district,sourceBytes,checkpointBytes},authority){
 if(authority!==mobilityOverlayAuthority||!tokenIndex.has(pin))return null;
 try{
  const {catalogue,closed,report}=tokenIndex.get(pin),n=catalogue.rows.findIndex(r=>r.district===district),row=catalogue.rows[n],entry=closed.entries[n],original=report.rows[n];
  check(row&&entry.district===district&&validLifeCounts(original),'overlay-district');
  const {d,income}=await exact(sourceBytes,row.digest,4*1024*1024);
  check(matched(d,row,['district','city','population'])&&income.district===district&&d.places.length===row.settlements&&
   bytes(checkpointBytes)&&await fingerprint(checkpointBytes)===entry.hash,'overlay-checkpoint-digest');
  const state=await unpackMobilityLifeDay(checkpointBytes,closed,row);
  check(state.report.policy===catalogue.policy&&state.report.incomeDays===pin.observedIncomeDays&&state.receipts.periodIncome?.length===row.households&&
   (!('cash' in original)||state.report.cash===original.cash)&&state.report.worked===original.worked&&state.report.busRiders===original.busRiders&&state.report.commuteLegs===original.commuteLegs,'overlay-checkpoint-public-counts');
  const book=books(d,state),{bus,long}=busAndLongWalk(state,d,book);
  const result=empty(),byIncome=groups(),byHousing=Object.fromEntries(ownedHousing.map(k=>[k,empty()])),bySettlement=Object.fromEntries(settlements.map(k=>[k,empty()]));
  const policy=mobilityOverlayPolicy;let minorRank=0;
  // The first pass derives only one household's decision at a time and
  // counts eligible walkers. The second pass recomputes exactly the same
  // pure decision, allocates the bounded settlement quota, and discards
  // the row after aggregating. No O(households) decision arrays.
  const v=empty(),{decision,derive}=decisionOwner(pin,d,state,book,bus,row,income);
  for(const [k,p] of d.places.entries()){
   const place=book.places[k],startRank=minorRank;
   let eligibleWalk=0,localWorkers=0,localBus=0,h=place.home,first=place.first;
   check(Object.hasOwn(policy.settlementAdjustment,p.kind),'overlay-settlement-kind');
   for(let size=1;size<=4;size++)for(let within=0;within<p.sizes[size-1];within++,h++,first+=size){
    minorRank=derive(p,k,h,first,size,within,minorRank);
    localWorkers+=decision.working;localBus+=decision.riders;eligibleWalk+=decision.w;
   }
   check(h===place.end&&first===place.last&&localWorkers===state.report.places[k].worked&&localBus===state.report.places[k].busRiders,'overlay-place-worker-conservation');
   const quota=Math.min(eligibleWalk,long[k]);let prefix=0,allocated=0,rank=startRank;
   h=place.home;first=place.first;
   for(let size=1;size<=4;size++)for(let within=0;within<p.sizes[size-1];within++,h++,first+=size){
    rank=derive(p,k,h,first,size,within,rank);
    const eligible=decision.w;prefix+=eligible;const through=eligibleWalk?Math.floor(prefix*quota/eligibleWalk):0,w=through-allocated;allocated=through;
    const {housing,group}=aggregateDecision(v,decision,size,w,pin);
    add(result,v);add(byIncome[group],v);add(byHousing[housing],v);add(bySettlement[p.kind],v)
   }
   check(rank===minorRank&&prefix===eligibleWalk&&allocated===quota&&quota<=long[k],'overlay-settlement-allocation');
  }
  check(validateTotals(result)&&result.households===row.households&&result.people===row.population&&result.originalWorked===original.worked&&
   result.originalBusLegs===original.busRiders*2&&result.originalCommuteLegs===original.commuteLegs&&result.originalClosingCash===state.report.cash&&
   result.originalPeriodIncome===state.report.periodIncome,'overlay-district-conservation');
  const sourceLongWalkCapacityWorkers=long.reduce((a,b)=>a+b,0);
  check(result.longWalkAllocatedWorkers<=sourceLongWalkCapacityWorkers,'overlay-long-walk-capacity');
  const body=freezeTree({...noAuthority,source:'sealed-household-mobility-district-overlay-v1',district,city:row.city,sourceRoot:pin.root,sourceDay:pin.sourceDay,
   sourceSeal:pin.sourceSeal,sourceCheckpoint:entry.hash,sourceDistrictDigest:row.digest,policy:pin.policy,incomeBasis:pin.incomeBasis,
   completeMonth:pin.completeMonth,monthlyStockAvailable:pin.completeMonth,observedIncomeDays:pin.observedIncomeDays,referenceMedian:pin.referenceMedian,
   capitalBasis:'assumed-opening-stock-scenario-no-cash-debit',moneyUnit:'legacy-model-unit',originalCashUnchanged:true,
   ...result,sourceLongWalkCapacityWorkers,byIncome:byIncome.map((v,i)=>({group:GROUPS[i],...v})),byHousing,bySettlement,
   originalWalkInference:'settlement-flow-quota-not-individual-route',scenarioTransportRecipient:'hypothetical-mobility-business-not-original-firm'});
  const proof=await fingerprint(encode(body));const out=freezeTree({...body,overlayDigest:proof});rowIndex.set(out,pin);return out
 }catch{return null}
}
const groupTokens=new WeakMap();
function sameMetricPartition(rows,v){return metrics.every(k=>sum(rows,k)===v[k])}
function validPartitions(v){
 return validateTotals(v)&&Array.isArray(v.byIncome)&&v.byIncome.length===6&&v.byIncome.every((x,i)=>x.group===GROUPS[i]&&validateTotals(x))&&sameMetricPartition(v.byIncome,v)&&
 v.byHousing&&Object.keys(v.byHousing).length===ownedHousing.length&&ownedHousing.every(k=>validateTotals(v.byHousing[k]))&&sameMetricPartition(Object.values(v.byHousing),v)&&
 v.bySettlement&&Object.keys(v.bySettlement).length===settlements.length&&settlements.every(k=>validateTotals(v.bySettlement[k]))&&sameMetricPartition(Object.values(v.bySettlement),v);
}
function verifiedAuthority(v){return Object.keys(noAuthority).every(k=>v[k]===noAuthority[k])}
async function restoreDistrictBody(pin,row){
 const {catalogue,closed,report}=tokenIndex.get(pin),i=catalogue.rows.findIndex(r=>r.district===row.district),expected=catalogue.rows[i],original=report.rows[i],entry=closed.entries[i];
 if(!expected||!entry||!original||!verifiedAuthority(row)||row.source!=='sealed-household-mobility-district-overlay-v1'||
  row.sourceRoot!==pin.root||row.sourceSeal!==pin.sourceSeal||row.sourceDay!==pin.sourceDay||row.policy!==pin.policy||row.city!==expected.city||
  row.incomeBasis!==pin.incomeBasis||row.completeMonth!==pin.completeMonth||row.monthlyStockAvailable!==pin.completeMonth||row.observedIncomeDays!==pin.observedIncomeDays||
  row.referenceMedian!==pin.referenceMedian||row.moneyUnit!=='legacy-model-unit'||row.originalCashUnchanged!==true||
  row.sourceCheckpoint!==entry.hash||row.sourceDistrictDigest!==expected.digest||row.households!==expected.households||row.people!==expected.population||
  row.originalWorked!==original.worked||row.originalBusLegs!==original.busRiders*2||row.originalCommuteLegs!==original.commuteLegs||
  !nat(row.sourceLongWalkCapacityWorkers)||row.longWalkAllocatedWorkers>row.sourceLongWalkCapacityWorkers||!validPartitions(row))return null;
 const {overlayDigest,...body}=row;
 if(!sha(overlayDigest)||await fingerprint(encode(body))!==overlayDigest)return null;
 const out=freezeTree(row);rowIndex.set(out,pin);return out;
}
// Only the private cache owner may restore prior district computations;
// verifyOwner must authenticate the owner-authored immutable scope envelope.
export async function restoreSealedMobilityDistrict(pin,row,verifyOwner,authority){
 if(authority!==mobilityOverlayAuthority||!tokenIndex.has(pin)||!row||typeof verifyOwner!=='function')return null;
 try{return await verifyOwner(row)===true?await restoreDistrictBody(pin,row):null}catch{return null}
}
function accumulate(rows){
 const totals=empty(),byIncome=groups(),byHousing=Object.fromEntries(ownedHousing.map(k=>[k,empty()])),bySettlement=Object.fromEntries(settlements.map(k=>[k,empty()]));
 for(const v of rows){add(totals,v);for(let i=0;i<6;i++)add(byIncome[i],v.byIncome[i]);for(const k of ownedHousing)add(byHousing[k],v.byHousing[k]);for(const k of settlements)add(bySettlement[k],v.bySettlement[k])}
 return {...totals,sourceLongWalkCapacityWorkers:sum(rows,'sourceLongWalkCapacityWorkers'),byIncome:byIncome.map((v,i)=>({group:GROUPS[i],...v})),byHousing,bySettlement};
}
function groupRows(pin,group){
 const {catalogue}=tokenIndex.get(pin);return Number.isInteger(group)&&group>=0&&group<37?catalogue.rows.slice(group*8,group*8+8):null
}
export async function sealMobilityGroup(pin,group,rows,authority){
 if(authority!==mobilityOverlayAuthority||!tokenIndex.has(pin)||!Array.isArray(rows)||rows.length!==8||rows.some(r=>rowIndex.get(r)!==pin))return null;
 const expected=groupRows(pin,group),byDistrict=new Map(rows.map(r=>[r.district,r]));
 if(!expected||byDistrict.size!==8||expected.some(r=>!byDistrict.has(r.district)))return null;
 const ordered=expected.map(r=>byDistrict.get(r.district));
 const body=freezeTree({...noAuthority,source:'sealed-household-mobility-group-overlay-v1',sourceRoot:pin.root,sourceSeal:pin.sourceSeal,sourceDay:pin.sourceDay,
  policy:pin.policy,group,...accumulate(ordered),districts:ordered.map(r=>({district:r.district,digest:r.overlayDigest}))});
 const result=freezeTree({...body,groupDigest:await fingerprint(encode(body))});groupTokens.set(result,pin);return result
}
export async function restoreMobilityGroup(pin,row,verifyOwner,authority){
 if(authority!==mobilityOverlayAuthority||!tokenIndex.has(pin)||!row||typeof verifyOwner!=='function')return null;
 try{
  if(await verifyOwner(row)!==true||!verifiedAuthority(row)||row.source!=='sealed-household-mobility-group-overlay-v1'||row.sourceRoot!==pin.root||
   row.sourceSeal!==pin.sourceSeal||row.sourceDay!==pin.sourceDay||row.policy!==pin.policy||!validPartitions(row))return null;
  const expected=groupRows(pin,row.group),{catalogue,report}=tokenIndex.get(pin);if(!expected||row.districts?.length!==8)return null;
  const originals=expected.map(r=>report.rows[catalogue.rows.indexOf(r)]);
  if(row.districts.some((d,i)=>d.district!==expected[i].district||!sha(d.digest))||row.households!==sum(expected,'households')||
   row.people!==sum(expected,'population')||row.originalWorked!==sum(originals,'worked')||row.originalBusLegs!==2*sum(originals,'busRiders')||
   row.originalCommuteLegs!==sum(originals,'commuteLegs')||!nat(row.sourceLongWalkCapacityWorkers)||row.longWalkAllocatedWorkers>row.sourceLongWalkCapacityWorkers)return null;
  const {groupDigest,...body}=row;
  if(!sha(groupDigest)||await fingerprint(encode(body))!==groupDigest)return null;
  const result=freezeTree(row);groupTokens.set(result,pin);return result
 }catch{return null}
}
async function nationalFromAggregate(pin,aggregated,districts){
 const {report,closed}=tokenIndex.get(pin);
 const {sourceLongWalkCapacityWorkers,byIncome,byHousing,bySettlement,...totals}=aggregated;
 if(!validateTotals(totals)||!validNationalCounts(report.totals)||totals.people!==25000000||totals.households!==13227834||totals.originalWorked!==report.totals.worked||
  totals.originalBusLegs!==report.totals.busRiders*2||totals.originalCommuteLegs!==report.totals.commuteLegs||totals.originalPeriodIncome!==closed.periodIncome)return null;
 const out=freezeTree({...noAuthority,source:'sealed-household-mobility-national-overlay-v1',sourceRoot:pin.root,sourceSeal:pin.sourceSeal,sourceDay:pin.sourceDay,
  policy:pin.policy,incomeBasis:pin.incomeBasis,completeMonth:pin.completeMonth,monthlyStockAvailable:pin.completeMonth,observedIncomeDays:pin.observedIncomeDays,
  referenceMedian:pin.referenceMedian,moneyUnit:'legacy-model-unit',capitalBasis:'assumed-opening-stock-scenario-no-cash-debit',originalCashUnchanged:true,
  ...totals,sourceLongWalkCapacityWorkers,byIncome,byHousing,bySettlement,districts,
  originalWalkInference:'settlement-flow-quota-not-individual-route',scenarioTransportRecipient:'hypothetical-mobility-business-not-original-firm'});
 return freezeTree({...out,overlayDigest:await fingerprint(encode(out))})
}
export async function closeSealedMobilityOverlay(pin,rows,authority){
 if(authority!==mobilityOverlayAuthority||!tokenIndex.has(pin)||!Array.isArray(rows)||rows.length!==296||rows.some(r=>rowIndex.get(r)!==pin))return null;
 const {catalogue}=tokenIndex.get(pin),byDistrict=new Map(rows.map(r=>[r.district,r]));
 if(byDistrict.size!==296||catalogue.rows.some(r=>!byDistrict.has(r.district)))return null;
 const ordered=catalogue.rows.map(r=>byDistrict.get(r.district));
 return nationalFromAggregate(pin,accumulate(ordered),ordered.map(r=>({district:r.district,digest:r.overlayDigest})))
}
export async function closeSealedMobilityGroups(pin,groups,authority){
 if(authority!==mobilityOverlayAuthority||!tokenIndex.has(pin)||!Array.isArray(groups)||groups.length!==37||groups.some(r=>groupTokens.get(r)!==pin))return null;
 const byGroup=new Map(groups.map(r=>[r.group,r]));if(byGroup.size!==37)return null;
 const ordered=Array.from({length:37},(_,i)=>byGroup.get(i));
 if(ordered.some(x=>!x))return null;
 return nationalFromAggregate(pin,accumulate(ordered),ordered.flatMap(r=>r.districts))
}

// Bounded district range path. Every range is contained in exactly one
// original place, at most 32768 households, no invented route or identity.
// Two passes use verified original source/checkpoint and exact prefix quotas.
const rangePlanTokens=new WeakMap(),rangeScanTokens=new WeakMap(),rangeQuotaTokens=new WeakMap(),rangeResultTokens=new WeakMap();
const maxRangeHomes=32768;
function rangePlaceBook(d,row){
 const places=[];let home=0,first=0;
 for(const p of d.places){check(Array.isArray(p.sizes)&&p.sizes.length===4&&p.sizes.every(nat),'range-source-sizes');const h=home,f=first;
  for(let size=1;size<=4;size++){home+=p.sizes[size-1];first+=size*p.sizes[size-1]}
  check(first-f===p.population,'range-source-population');places.push({home:h,first:f,end:home,last:first})}
 check(home===row.households&&first===row.population&&places.length===row.settlements,'range-source-coverage');return {places}
}
function personAt(p,place,h){
 check(h>=place.home&&h<=place.end,'range-home-index');let left=h-place.home,total=place.first;
 for(let size=1;size<=4;size++){const n=Math.min(left,p.sizes[size-1]);total+=n*size;left-=n}
 check(left===0,'range-person-index');return total
}
function makeRanges(d,book){
 const ranges=[];for(const [place,q] of book.places.entries())for(let fromHome=q.home;fromHome<q.end;){
  const toHome=Math.min(fromHome+maxRangeHomes,q.end),p=d.places[place],fromPerson=personAt(p,q,fromHome),toPerson=personAt(p,q,toHome);
  ranges.push({index:ranges.length,place,fromHome,toHome,fromPerson,toPerson});fromHome=toHome
 }return ranges
}
async function verifiedRangeSource(pin,district,sourceBytes){
 const {catalogue,closed,report}=tokenIndex.get(pin),i=catalogue.rows.findIndex(r=>r.district===district),row=catalogue.rows[i],entry=closed.entries[i],original=report.rows[i];
 check(row&&entry?.district===district&&validLifeCounts(original),'range-scope');
 const {d,income}=await exact(sourceBytes,row.digest,4*1024*1024);
 check(matched(d,row,['district','city','population'])&&income.district===district&&d.places.length===row.settlements,'range-source');
 const book=rangePlaceBook(d,row),ranges=makeRanges(d,book);
 return {row,entry,original,d,income,book,ranges,closed,catalogue}
}
export async function openMobilityDistrictRanges(pin,{district,sourceBytes},authority){
 if(authority!==mobilityOverlayAuthority||!tokenIndex.has(pin))return null;
 try{const x=await verifiedRangeSource(pin,district,sourceBytes);
  const body=freezeTree({sourceRoot:pin.root,sourceSeal:pin.sourceSeal,sourceDay:pin.sourceDay,policy:pin.policy,district,sourceDistrictDigest:x.row.digest,
   sourceCheckpoint:x.entry.hash,people:x.row.population,households:x.row.households,ranges:x.ranges,modelOnly:true,formal:false,authorizesAssets:false});
  const out=freezeTree({...body,planDigest:await fingerprint(encode(body))});rangePlanTokens.set(out,{pin,...x});return out
 }catch{return null}
}
function rangeBus(x,state,r){
 const p=x.d.places[r.place],place=state.report.places[r.place],frame=x.book.places[r.place],bus=new Uint8Array(Math.ceil((r.toPerson-r.fromPerson)/8));
 check(place?.id===p.id&&nat(place.worked)&&nat(place.busRiders)&&Array.isArray(place.flows)&&Array.isArray(place.rides??[]),'range-source-journeys');
 let fromFlows=0,riders=0,local=0;
 const left=place.flows.map(f=>{check(Array.isArray(f)&&positive(f[3])&&nat(f[2]),'range-flow');fromFlows+=f[3];return f[3]});
 check(fromFlows===place.worked,'range-work-flow-count');
 for(const trip of place.rides??[]){
  const i=trip.flowIndex;check(nat(i)&&i<left.length&&positive(trip.count)&&Array.isArray(trip.slots)&&trip.slots.length===trip.count&&left[i]>=trip.count,'range-bus-slots');left[i]-=trip.count;riders+=trip.count;
  for(const slot of trip.slots){check(nat(slot)&&slot>=frame.first&&slot<frame.last,'range-bus-position');
   if(slot<r.fromPerson||slot>=r.toPerson)continue;
   const j=slot-r.fromPerson;check(!onBus(bus,j)&&(state.flags[j]&workedFlag),'range-bus-identity');bus[j>>>3]|=1<<(j&7);local++
  }
 }
 check(riders===place.busRiders&&place.walkOnly===place.worked-riders,'range-bus-conservation');
 const long=left.reduce((n,count,i)=>n+(place.flows[i][2]>=mobilityOverlayPolicy.longWalkMinutes?count:0),0);
 return {bus,local,long,worked:place.worked,riders}
}
function forRange(x,r,visit){
 const p=x.d.places[r.place],place=x.book.places[r.place];let home=place.home,first=place.first,seen=0;
 for(let size=1;size<=4;size++){
  const n=p.sizes[size-1],h0=Math.max(home,r.fromHome),h1=Math.min(home+n,r.toHome);
  for(let h=h0;h<h1;h++){const within=h-home;visit(p,h,first+within*size,size,within);seen++}
  home+=n;first+=n*size
 }
 check(seen===r.toHome-r.fromHome,'range-visit-count')
}
async function prepareRange(plan,index,checkpointBytes){
 const x=rangePlanTokens.get(plan),r=x?.ranges[index],{pin,row,entry,closed,original,catalogue}=x??{};
 check(r&&index===r.index,'range-checkpoint');
 const slice=sliceTokens.get(checkpointBytes);let state;
 if(slice){check(slice.plan===plan&&checkpointBytes.index===index,'range-slice-token');state=slice.state}
 else{check(bytes(checkpointBytes)&&await fingerprint(checkpointBytes)===entry.hash,'range-checkpoint');state=await unpackMobilityLifeDay(checkpointBytes,closed,row,r)}
 check(state.report.policy===catalogue.policy&&state.report.incomeDays===pin.observedIncomeDays&&state.report.cash>=0&&
  state.report.worked===original.worked&&state.report.busRiders===original.busRiders&&state.report.commuteLegs===original.commuteLegs&&
  state.cash.length===r.toHome-r.fromHome&&state.receipts.periodIncome.length===state.cash.length&&state.flags.length===r.toPerson-r.fromPerson,'range-source-counts');
 const sourceBus=rangeBus(x,state,r),owner=decisionOwner(pin,x.d,state,x.book,sourceBus.bus,row,x.income);return {x,r,state,sourceBus,...owner}
}
function scanPrepared(p,visit=null){
 const {x,r,state,sourceBus,decision,derive}=p;let rank=state.range.minorPrefix,eligibleWalk=0,worked=0,bus=0,cash=0,earned=0;
 forRange(x,r,(place,h,first,size,within)=>{
  rank=derive(place,r.place,h,first,size,within,rank);eligibleWalk+=decision.w;worked+=decision.working;bus+=decision.riders;cash+=decision.cash;earned+=decision.earned;
  if(visit)visit(place,size,decision)
 });
 check(bus===sourceBus.local,'range-local-rider-count');return {eligibleWalk,worked,bus,originalClosingCash:cash,originalPeriodIncome:earned,longCapacity:sourceBus.long,placeWorked:sourceBus.worked,placeBus:sourceBus.riders,
  districtCash:state.report.cash,districtPeriodIncome:state.report.periodIncome}
}
export async function scanMobilityRange(plan,index,checkpointBytes,authority){
 if(authority!==mobilityOverlayAuthority||!rangePlanTokens.has(plan)||!Number.isSafeInteger(index))return null;
 try{const p=await prepareRange(plan,index,checkpointBytes),summary=scanPrepared(p),body=freezeTree({planDigest:plan.planDigest,index,range:p.r,...summary,modelOnly:true,formal:false});
  const v=freezeTree({...body,scanDigest:await fingerprint(encode(body))});rangeScanTokens.set(v,plan);return v
 }catch{return null}
}
export async function closeMobilityRangeQuota(plan,rows,authority){
 if(authority!==mobilityOverlayAuthority||!rangePlanTokens.has(plan)||!Array.isArray(rows)||rows.length!==plan.ranges.length||rows.some(v=>rangeScanTokens.get(v)!==plan))return null;
 try {
  const x=rangePlanTokens.get(plan),ordered=plan.ranges.map((r,i)=>rows.find(v=>v.index===i));check(ordered.every(Boolean),'range-scan-coverage');
  check(ordered.every(v=>v.districtCash===ordered[0].districtCash&&v.districtPeriodIncome===ordered[0].districtPeriodIncome)&&
   sum(ordered,'originalClosingCash')===ordered[0].districtCash&&sum(ordered,'originalPeriodIncome')===ordered[0].districtPeriodIncome&&
   sum(ordered,'worked')===x.original.worked&&sum(ordered,'bus')===x.original.busRiders,'range-scan-district');
  const quotas=[];for(let place=0;place<x.book.places.length;place++){
   const batch=ordered.filter(v=>v.range.place===place);check(batch.length>0,'range-empty-place');
   const {longCapacity,placeWorked,placeBus}=batch[0];
   check(batch.every(v=>v.longCapacity===longCapacity&&v.placeWorked===placeWorked&&v.placeBus===placeBus)&&sum(batch,'worked')===placeWorked&&sum(batch,'bus')===placeBus,'range-scan-place');
   const eligible=sum(batch,'eligibleWalk'),quota=Math.min(eligible,longCapacity);let prefix=0;
   for(const v of batch){quotas.push({index:v.index,scanDigest:v.scanDigest,scanEligibleWalk:v.eligibleWalk,prefix,eligible,quota,sourceLongWalkCapacityWorkers:v===batch[0]?longCapacity:0});prefix+=v.eligibleWalk}
   check(prefix===eligible,'range-quota-prefix');
  }
  const body=freezeTree({planDigest:plan.planDigest,ranges:quotas,modelOnly:true,formal:false});
  const out=freezeTree({...body,quotaDigest:await fingerprint(encode(body))});rangeQuotaTokens.set(out,{plan,ordered});return out
 }catch{return null}
}
export async function projectMobilityRange(plan,quota,index,checkpointBytes,authority){
 if(authority!==mobilityOverlayAuthority||rangeQuotaTokens.get(quota)?.plan!==plan||!Number.isSafeInteger(index))return null;
 try{const p=await prepareRange(plan,index,checkpointBytes),q=quota.ranges.find(r=>r.index===index),scan=rangeQuotaTokens.get(quota).ordered[index],pin=p.x.pin;
  check(q&&scan?.scanDigest===q.scanDigest,'range-quota-source');
  const totals=empty(),byIncome=groups(),byHousing=Object.fromEntries(ownedHousing.map(k=>[k,empty()])),bySettlement=Object.fromEntries(settlements.map(k=>[k,empty()])),v=empty();
  let prefix=q.prefix,allocated=q.eligible?Math.floor(q.prefix*q.quota/q.eligible):0;
  const start=allocated,summary=scanPrepared(p,(place,size,decision)=>{
   prefix+=decision.w;const through=q.eligible?Math.floor(prefix*q.quota/q.eligible):0,w=through-allocated;allocated=through;
   const {housing,group}=aggregateDecision(v,decision,size,w,pin);add(totals,v);add(byIncome[group],v);add(byHousing[housing],v);add(bySettlement[place.kind],v)
  });
  check(Object.keys(summary).every(k=>summary[k]===scan[k])&&prefix===q.prefix+scan.eligibleWalk&&allocated-start===totals.longWalkAllocatedWorkers&&
   validateTotals(totals)&&totals.households===p.r.toHome-p.r.fromHome&&totals.people===p.r.toPerson-p.r.fromPerson,'range-projection-conservation');
  const body=freezeTree({planDigest:plan.planDigest,quotaDigest:quota.quotaDigest,index,range:p.r,...totals,sourceLongWalkCapacityWorkers:q.sourceLongWalkCapacityWorkers,
   byIncome:byIncome.map((v,i)=>({group:GROUPS[i],...v})),byHousing,bySettlement,modelOnly:true,formal:false});
  const out=freezeTree({...body,rangeDigest:await fingerprint(encode(body))});rangeResultTokens.set(out,quota);return out
 }catch{return null}
}
export async function closeMobilityDistrictRanges(plan,quota,rows,authority){
 if(authority!==mobilityOverlayAuthority||rangeQuotaTokens.get(quota)?.plan!==plan||!Array.isArray(rows)||rows.length!==plan.ranges.length||rows.some(v=>rangeResultTokens.get(v)!==quota))return null;
 try{const x=rangePlanTokens.get(plan),{row,entry,original,pin}=x,ordered=plan.ranges.map((r,i)=>rows.find(v=>v.index===i));
  check(ordered.every(Boolean),'range-projection-coverage');
  const a=accumulate(ordered),{sourceLongWalkCapacityWorkers,byIncome,byHousing,bySettlement,...result}=a;
  check(validateTotals(result)&&result.households===row.households&&result.people===row.population&&result.originalWorked===original.worked&&
   result.originalBusLegs===original.busRiders*2&&result.originalCommuteLegs===original.commuteLegs&&result.longWalkAllocatedWorkers<=sourceLongWalkCapacityWorkers&&
   result.originalClosingCash===rangeQuotaTokens.get(quota).ordered[0].districtCash&&result.originalPeriodIncome===rangeQuotaTokens.get(quota).ordered[0].districtPeriodIncome,'range-district-conservation');
  const body=freezeTree({...noAuthority,source:'sealed-household-mobility-district-overlay-v1',district:plan.district,city:row.city,sourceRoot:pin.root,sourceDay:pin.sourceDay,
   sourceSeal:pin.sourceSeal,sourceCheckpoint:entry.hash,sourceDistrictDigest:row.digest,policy:pin.policy,incomeBasis:pin.incomeBasis,
   completeMonth:pin.completeMonth,monthlyStockAvailable:pin.completeMonth,observedIncomeDays:pin.observedIncomeDays,referenceMedian:pin.referenceMedian,
   capitalBasis:'assumed-opening-stock-scenario-no-cash-debit',moneyUnit:'legacy-model-unit',originalCashUnchanged:true,
   ...result,sourceLongWalkCapacityWorkers,byIncome,byHousing,bySettlement,
   originalWalkInference:'settlement-flow-quota-not-individual-route',scenarioTransportRecipient:'hypothetical-mobility-business-not-original-firm'});
  const out=freezeTree({...body,overlayDigest:await fingerprint(encode(body))});rowIndex.set(out,pin);return out
 }catch{return null}
}

const rangeKeys=['index','place','fromHome','toHome','fromPerson','toPerson'];
export async function restoreMobilityRangeScan(plan,v,verifyOwner,authority){
 if(authority!==mobilityOverlayAuthority||!rangePlanTokens.has(plan)||!v||typeof verifyOwner!=='function')return null;
 try{
  const expected=plan.ranges[v.index],{scanDigest,...body}=v;
  if(!expected||!matched(v.range,expected,rangeKeys)||v.planDigest!==plan.planDigest||v.modelOnly!==true||v.formal!==false||
   !['eligibleWalk','worked','bus','originalClosingCash','originalPeriodIncome','longCapacity','placeWorked','placeBus','districtCash','districtPeriodIncome'].every(k=>nat(v[k]))||
   v.eligibleWalk>v.worked||v.bus>v.worked||v.worked>expected.toPerson-expected.fromPerson||v.placeBus>v.placeWorked||
   v.bus>v.placeBus||v.worked>v.placeWorked||v.eligibleWalk>v.worked-v.bus||v.originalClosingCash>v.districtCash||v.originalPeriodIncome>v.districtPeriodIncome||
   !sha(scanDigest)||await fingerprint(encode(body))!==scanDigest||await verifyOwner(v)!==true)return null;
  v=freezeTree(v);rangeScanTokens.set(v,plan);return v
 }catch{return null}
}
export async function restoreMobilityRangeQuota(plan,v,scan,verifyOwner,authority){
 if(authority!==mobilityOverlayAuthority||rangeScanTokens.get(scan)!==plan||!v||typeof verifyOwner!=='function')return null;
 try{
  const {quotaDigest,...body}=v;
  if(v.planDigest!==plan.planDigest||v.modelOnly!==true||v.formal!==false||!Array.isArray(v.ranges)||v.ranges.length!==plan.ranges.length||
   !sha(quotaDigest)||await fingerprint(encode(body))!==quotaDigest||await verifyOwner(v)!==true)return null;
  let prefix=0,place=-1,eligible=0,quota=0,prior=null;
  for(const [i,q] of v.ranges.entries()){
   const r=plan.ranges[i];if(q.index!==i||!sha(q.scanDigest)||!['scanEligibleWalk','prefix','eligible','quota','sourceLongWalkCapacityWorkers'].every(k=>nat(q[k]))||q.quota>q.eligible)return null;
   if(r.place!==place){
    if(prior&&prefix!==eligible)return null;
    place=r.place;prefix=0;eligible=q.eligible;quota=q.quota;
    if(quota!==Math.min(eligible,q.sourceLongWalkCapacityWorkers))return null;
   }else if(q.sourceLongWalkCapacityWorkers!==0)return null;
   if(q.prefix!==prefix||q.eligible!==eligible||q.quota!==quota||q.scanEligibleWalk>r.toPerson-r.fromPerson)return null;
   prefix+=q.scanEligibleWalk;prior=q;
  }
  if(prefix!==eligible)return null;
  const q=v.ranges[scan.index];if(!q||q.scanDigest!==scan.scanDigest||q.scanEligibleWalk!==scan.eligibleWalk)return null;
  const ordered=[];ordered[scan.index]=scan;v=freezeTree(v);rangeQuotaTokens.set(v,{plan,ordered});return v
 }catch{return null}
}
export async function restoreMobilityRangeResult(plan,quota,v,verifyOwner,authority){
 if(authority!==mobilityOverlayAuthority||rangeQuotaTokens.get(quota)?.plan!==plan||!v||typeof verifyOwner!=='function')return null;
 try{
  const q=quota.ranges[v.index],r=plan.ranges[v.index],{rangeDigest,...body}=v;
  if(!q||!r||!matched(v.range,r,rangeKeys)||v.planDigest!==plan.planDigest||v.quotaDigest!==quota.quotaDigest||v.modelOnly!==true||v.formal!==false||
   !validPartitions(v)||v.households!==r.toHome-r.fromHome||v.people!==r.toPerson-r.fromPerson||v.sourceLongWalkCapacityWorkers!==q.sourceLongWalkCapacityWorkers||
   v.longWalkAllocatedWorkers!==(q.eligible?Math.floor((q.prefix+q.scanEligibleWalk)*q.quota/q.eligible)-Math.floor(q.prefix*q.quota/q.eligible):0)||
   !sha(rangeDigest)||await fingerprint(encode(body))!==rangeDigest||await verifyOwner(v)!==true)return null;
  v=freezeTree(v);rangeResultTokens.set(v,quota);return v
 }catch{return null}
}
// Extract at most eight adjacent ranges in one streaming pass. The private
// owner signs each immutable derived slice under the original seal/digest.
// Both computation phases consume that exact slice instead of rereading
// the full original gzip for every range.
const sliceTokens=new WeakMap();
const maxSliceBytes=5*1024*1024,maxExtractRanges=8;
const sliceFields=['policy','incomeDays','cash','periodIncome','worked','busRiders','commuteLegs'];
function packedSlice(plan,r,state,minorPrefix){
 const metadata={version:'mobility-original-range-slice-v1',planDigest:plan.planDigest,sourceCheckpoint:plan.sourceCheckpoint,sourceDistrictDigest:plan.sourceDistrictDigest,
  range:r,minorPrefix,report:Object.fromEntries(sliceFields.map(k=>[k,state.report[k]])),place:state.report.places[r.place]};
 const h=encode(metadata),start=Math.ceil((4+h.length)/8)*8,homes=r.toHome-r.fromHome,people=r.toPerson-r.fromPerson,b=new Uint8Array(start+homes*10+people);
 check(h.length>0&&b.length<=maxSliceBytes,'range-slice-size');
 new DataView(b.buffer).setUint32(0,h.length,true);b.set(h,4);
 const ho=r.fromHome-state.range.fromHome,po=r.fromPerson-state.range.fromPerson;
 const views=[state.cash.subarray(ho,ho+homes),state.receipts.periodIncome.subarray(ho,ho+homes),state.flags.subarray(po,po+people)];
 let offset=start;for(const v of views){const a=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);b.set(a,offset);offset+=a.length}
 check(offset===b.length,'range-slice-frame');return b
}
export async function extractMobilityRangeBatch(plan,first,count,checkpointBytes,authority){
 if(authority!==mobilityOverlayAuthority||!rangePlanTokens.has(plan)||!nat(first)||!positive(count)||count>maxExtractRanges||first+count>plan.ranges.length)return null;
 try{
  const x=rangePlanTokens.get(plan),rs=plan.ranges.slice(first,first+count),a=rs[0],z=rs.at(-1),union={fromHome:a.fromHome,toHome:z.toHome,fromPerson:a.fromPerson,toPerson:z.toPerson};
  check(rs.every((r,i)=>i===0||r.fromHome===rs[i-1].toHome&&r.fromPerson===rs[i-1].toPerson)&&bytes(checkpointBytes)&&await fingerprint(checkpointBytes)===x.entry.hash,'range-extract-source');
  const state=await unpackMobilityLifeDay(checkpointBytes,x.closed,x.row,union,{batch:true});
  check(state.report.policy===x.catalogue.policy&&state.report.incomeDays===x.pin.observedIncomeDays&&state.report.worked===x.original.worked&&
   state.report.busRiders===x.original.busRiders&&state.report.commuteLegs===x.original.commuteLegs,'range-extract-report');
  const out=[];let rank=state.range.minorPrefix,pos=0;
  for(const r of rs){
   const n=r.fromPerson-union.fromPerson;while(pos<n){if(state.flags[pos]&child)rank++;pos++}
   const data=packedSlice(plan,r,state,rank);out.push({index:r.index,bytes:data,digest:await fingerprint(data)})
  }return out
 }catch{return null}
}
export async function restoreMobilityRangeSlice(plan,index,raw,verifyOwner,authority){
 if(authority!==mobilityOverlayAuthority||!rangePlanTokens.has(plan)||!nat(index)||typeof verifyOwner!=='function'||!bytes(raw)||raw.length>maxSliceBytes)return null;
 try{
  if(await verifyOwner(raw)!==true)return null;
  const x=rangePlanTokens.get(plan),r=x.ranges[index];check(r,'range-slice-index');
  const n=new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getUint32(0,true),start=Math.ceil((4+n)/8)*8,homes=r.toHome-r.fromHome,people=r.toPerson-r.fromPerson;
  check(positive(n)&&start+homes*10+people===raw.length,'range-slice-frame');
  const m=parse(raw.subarray(4,4+n));
  check(m.version==='mobility-original-range-slice-v1'&&m.planDigest===plan.planDigest&&m.sourceCheckpoint===plan.sourceCheckpoint&&
   m.sourceDistrictDigest===plan.sourceDistrictDigest&&matched(m.range,r,rangeKeys)&&nat(m.minorPrefix)&&m.minorPrefix<=r.fromPerson&&
   m.report?.policy===x.catalogue.policy&&m.report.incomeDays===x.pin.observedIncomeDays&&nat(m.report.cash)&&nat(m.report.periodIncome)&&
   m.report.worked===x.original.worked&&m.report.busRiders===x.original.busRiders&&m.report.commuteLegs===x.original.commuteLegs&&m.place?.id===x.d.places[r.place].id,
   'range-slice-scope');
  // Copy only bounded columns so unaligned readback buffers are safe.
  const cash=new Float64Array(Uint8Array.from(raw.subarray(start,start+8*homes)).buffer),periodIncome=new Uint16Array(Uint8Array.from(raw.subarray(start+8*homes,start+10*homes)).buffer),
   flags=Uint8Array.from(raw.subarray(start+10*homes)),places=[];places[r.place]=m.place;
  const state={report:{...m.report,places},cash,receipts:{periodIncome},flags,range:{...r,minorPrefix:m.minorPrefix}};
  const token=Object.freeze({index,planDigest:plan.planDigest,sliceDigest:await fingerprint(raw)});sliceTokens.set(token,{plan,state});return token
 }catch{return null}
}
