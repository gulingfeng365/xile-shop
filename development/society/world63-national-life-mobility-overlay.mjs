// Independent, versioned counterfactual household mobility overlay. Original
// #1316 sealed checkpoint, household wallets, trips, sources and formal
// registration are NEVER modified. This module issues no title or receipt.
import {fingerprint} from './world63-national-life-checkpoint.mjs';
import {unpackMobilityLifeDay} from './world63-national-life-mobility-checkpoint.mjs';
import {validLifeClosure,validLifeProgress,validLifeCounts,validNationalCounts,lifeMetrics,publicLifeHash} from './world63-national-life-closure.mjs';
import {selectLifeReport,lifeCalendar} from './world63-national-life-report.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {openingWallets} from './offline-district-cycle/national-wallets.mjs';
import {child,workedFlag,dwelling} from './offline-district-cycle/national-roster.mjs';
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
function stock({group,settlement,housing,adults,seed}){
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
function books(d,state){
 const {flags}=state,households=state.report.households,families=new Uint32Array(households+1),places=[];
 check(flags.length===d.population&&state.cash.length===households,'overlay-household-shape');
 let person=0,home=0;
 for(const p of d.places){
  const first=person,from=home;
  check(Array.isArray(p.sizes)&&p.sizes.length===4&&p.sizes.every(nat),'overlay-source-sizes');
  for(let i=0;i<4;i++)for(let n=0;n<p.sizes[i];n++){families[home++]=person;person+=i+1}
  check(person-first===p.population,'overlay-place-population');places.push({first,home:from,end:home})
 }
 families[home]=person;
 check(person===d.population&&home===households,'overlay-household-count');return {families,places,flags}
}
function busAndLongWalk(state,d,book){
 const bus=new Uint8Array(d.population),long=new Uint32Array(d.places.length);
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
    check(nat(i)&&i>=first&&i<first+p.population&&!bus[i]&&(state.flags[i]&workedFlag),'overlay-bus-identity');bus[i]=1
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
  const book=books(d,state),{families}=book,{bus,long}=busAndLongWalk(state,d,book);
  const openingBand=new Uint8Array(row.households);
  if(!pin.completeMonth){
   // Exact original opening-wallet stratification and income calibration,
   // not extrapolated from an incomplete current month.
   openingWallets(d,book,income,(h,side,band)=>{check(nat(band)&&band<6,'overlay-opening-band');openingBand[h]=band});
  }
  const result=empty(),byIncome=groups(),byHousing=Object.fromEntries(ownedHousing.map(k=>[k,empty()])),bySettlement=Object.fromEntries(settlements.map(k=>[k,empty()]));
  const cars=new Uint8Array(row.households),band=new Uint8Array(row.households),busWorkers=new Uint8Array(row.households),walkWorkers=new Uint8Array(row.households),
   targetBus=new Uint8Array(row.households),targetWalk=new Uint8Array(row.households),activeCars=new Uint8Array(row.households),adultCount=new Uint8Array(row.households);
  const policy=mobilityOverlayPolicy,seedBase=parseInt(pin.root.slice(0,8),16)^row.ordinalFirst;let minorRank=0;
  const available=(h,size)=>{
   const cash=state.cash[h],earned=state.receipts.periodIncome[h],daily=Math.floor(earned/pin.observedIncomeDays);
   check(nat(cash)&&nat(earned),'overlay-income');
   const reserve=Math.min(cash,Math.max(size*policy.minimumReservePerResident,daily*policy.reserveIncomeDays));
   const allowance=Math.min(cash-reserve,Math.floor(daily*policy.dailyIncomeBudgetPermille/1000));
   return {cash,earned,reserve,allowance}
  };
  for(const [k,p] of d.places.entries()){
   const {home,end}=book.places[k];let eligibleWalk=0,localWorkers=0,localBus=0;
   check(Object.hasOwn(policy.settlementAdjustment,p.kind),'overlay-settlement-kind');
   for(let h=home;h<end;h++){
    const first=families[h],last=families[h+1],size=last-first,house=dwelling(p,h-home);
    check(size>=1&&size<=4&&house.tenure===null&&ownedHousing.includes(house.type),'overlay-housing');
    let adults=0,younger=0,working=0,riders=0;
    for(let i=first;i<last;i++){
     const f=state.flags[i];
     if(f&child){if((minorRank++*7)%18<14)younger++}else adults++;
     if(f&workedFlag){working++;if(bus[i])riders++}
    }
    check(adults>0&&working<=adults&&riders<=working,'overlay-household-commute');
    localWorkers+=working;localBus+=riders;
    const budget=available(h,size),group=pin.completeMonth?groupOf(budget.earned/equivalenceScale(size-younger,younger),pin.referenceMedian):openingBand[h];
    const stockCount=stock({group,settlement:p.kind,housing:house.type,adults,seed:seedBase^Math.imul(first+1,0x9e3779b9)});
    const operable=Math.min(stockCount,Math.floor(budget.allowance/policy.upkeepPerVehicleDay));
    const room=Math.min(operable,working,Math.floor((budget.allowance-operable*policy.upkeepPerVehicleDay)/(2*policy.variablePerLeg)));
    const b=Math.min(room,riders),w=Math.min(room-b,working-riders);
    cars[h]=stockCount;band[h]=group;busWorkers[h]=riders;walkWorkers[h]=working-riders;targetBus[h]=b;targetWalk[h]=w;activeCars[h]=operable;adultCount[h]=adults;
    eligibleWalk+=w;
   }
   check(localWorkers===state.report.places[k].worked&&localBus===state.report.places[k].busRiders,'overlay-place-worker-conservation');
   // The original sealed flows prove only the number of long walk-only
   // commuters in this settlement. Allocate a model scenario proportionally
   // across eligible households, never claim the particular original walker.
   const quota=Math.min(eligibleWalk,long[k]);let prefix=0,allocated=0;
   for(let h=home;h<end;h++){
    const size=families[h+1]-families[h],housing=dwelling(p,h-home).type,group=band[h],budget=available(h,size),count=cars[h],operable=activeCars[h],b=targetBus[h];
    prefix+=targetWalk[h];const through=eligibleWalk?Math.floor(prefix*quota/eligibleWalk):0,w=through-allocated;allocated=through;
    check(w<=targetWalk[h],'overlay-walk-quota');
    const upkeep=operable*policy.upkeepPerVehicleDay,variable=(b+w)*2*policy.variablePerLeg,cost=upkeep+variable;
    check(cost<=budget.allowance,'overlay-expense-conservation');
    const v={households:1,people:size,adults:adultCount[h],tenureUnknownHouseholds:1,
     noCarHouseholds:Number(count===0),oneCarHouseholds:Number(count===1),twoCarHouseholds:Number(count===2),
     scenarioVehicles:count,assumedCapitalValue:Math.round(pin.referenceMedian*policy.capitalMedianMonths[group]*count),
     originalPeriodIncome:budget.earned,originalClosingCash:budget.cash,originalWorked:busWorkers[h]+walkWorkers[h],
     originalBusLegs:2*busWorkers[h],originalWalkLegs:2*walkWorkers[h],
     scenarioCarLegsFromExactBus:2*b,scenarioCarLegsFromAggregateLongWalk:2*w,scenarioCarLegs:2*(b+w),
     scenarioBusLegs:2*(busWorkers[h]-b),scenarioWalkLegs:2*(walkWorkers[h]-w),
     originalCommuteLegs:2*(busWorkers[h]+walkWorkers[h]),scenarioOperableVehicles:operable,
     scenarioUpkeepAllocation:upkeep,scenarioVariableTripAllocation:variable,scenarioTransportAllocation:cost,
     protectedCash:budget.reserve,hypotheticalUnallocatedCash:budget.cash-budget.reserve-cost,unfundedUpkeepVehicles:count-operable,
     longWalkAllocatedWorkers:w};
    check(validateTotals(v),'overlay-household-invariant');add(result,v);add(byIncome[group],v);add(byHousing[housing],v);add(bySettlement[p.kind],v)
   }
   check(allocated===quota,'overlay-settlement-allocation');
   // Actual source quota is public aggregate; group rows retain only their
   // assigned subset. Do not claim an individual walk-only long route.
   check(quota<=long[k],'overlay-long-walk-source-cap');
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
