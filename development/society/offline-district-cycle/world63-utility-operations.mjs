// District workload in a separate simulation. No payroll, attendance, fires,
// stock transfers or changes to the authoritative world are inferred here.
import {forecast} from '../weather.mjs';
import {cities,shiftMs} from '../../../site/city2d-jobs.js';
import {territories} from '../../../site/city2d-territories.js';

const schema = 'world63-utility-operations-v1';
const districtCities = new Map(territories.filter(x=>x.tier==='district').map(x=>[x.id,x.parentId]));
const cityIndex = new Map(cities.map((c,i)=>[c.id,i]));
const water = [7,16,22,16,24,15], electricity = [10,14,18,17,24,17];
const sum = (rows,field)=>rows.reduce((n,row)=>n+row[field],0);

function check(test,message){
 if(!test) throw new RangeError(message);
}
function count(n,max=Number.MAX_SAFE_INTEGER){
 check(Number.isSafeInteger(n)&&n>=0&&n<=max,'invalid utility quantity');
 return n;
}
// Daily profiles are local UTC+8. Rounding each shift separately loses units.
function share(total,part,profile){
 const end=profile.slice(0,part+1).reduce((a,b)=>a+b,0);
 return Math.floor(total*end/100)-Math.floor(total*(end-profile[part])/100);
}
const even=[16,17,17,16,17,17];

// Input is one district row from design/world/regions.json, never an aggregate
// and never an assertion that the planned buildings have actually been built.
export function utilityBaseline(row){
 const city=cityIndex.get(row?.cityId);
 check(row?.tier==='district'&&city!==undefined&&districtCities.get(row.id)===row.cityId&&
  row.cityId===row.parentId,'unknown district');
 const residents=count(row.population,25000000), buildings=count(row.buildings,10000000);
 check(residents&&buildings&&Number.isFinite(row.waterM3Day)&&row.waterM3Day>=0&&
  Number.isFinite(row.constructionKm2?.transport)&&row.constructionKm2.transport>=0,'missing district load');
 return {district:row.id,city,residents,buildings,
  waterL:count(Math.round(row.waterM3Day*1000),1e10),powerKw:count(row.powerKw,1e8),
  // Existing transport land includes more than roads. It is a workload proxy,
  // never a measured street length. Surveyed road surface can replace it.
  transportM2:count(Math.round(row.constructionKm2.transport*1e6),4e11)};
}

// This adapter deliberately takes the internal, district-level owner result.
// The public city summary alone cannot establish a district's population.
export function admittedUtilityScope(plan,baselines){
 check(plan?.ok===true&&plan.scope==='formal-public-service-planning-v1'&&
  typeof plan.epochId==='string'&&plan.epochId.length>0,'unverified public service scope');
 const city=count(plan.city,cities.length-1), p=plan.population, rows=p?.verifiedRangeDistricts;
 const expected=[...districtCities].filter(([,id])=>id===cities[city].id).map(([id])=>id);
 const source=new Map(baselines.map(b=>[b.district,b]));
 check(Array.isArray(rows)&&rows.length===expected.length&&p.baselineDistricts===rows.length&&
  baselines.length===rows.length&&source.size===rows.length,'incomplete district list');
 const byId=new Map(rows.map(r=>[r.district,r]));
 const districts=expected.map(id=>{
  const b=source.get(id),r=byId.get(id);
  check(b?.city===city&&r?.baselinePopulation===b.residents,'district scope mismatch');
  return {district:id,admitted:count(r.admitted,b.residents)};
 });
 check(sum(districts,'admitted')===p.admittedWithinCity&&sum(baselines,'residents')===p.baselinePopulation,
  'city totals disagree');
 return {basis:'admitted-range-scenario',city,worldVersion:count(plan.worldVersion),
  epochId:plan.epochId,epochAt:count(plan.epochAt),processedMs:count(plan.processedMs),districts};
}

export function createUtilityOperations(row,{startMs,alarmCounter=0}){
 const base=utilityBaseline(row);
 check(count(startMs)%shiftMs===0,'start at a shift boundary');
 return {schema,base,throughMs:startMs,alarmCounter:count(alarmCounter),
  backlog:{wasteKg:0,roadMinutes:0,alarms:0},last:null};
}

// All coefficients below are tunable simulation values. The reference
// district exactly reproduces waterM3Day and 24 * powerKw over a complete day.
export function utilityDemand(base,startMs,{residents=base.residents,buildings=base.buildings,
 roadM2=base.transportM2,heavyTrips=0,storm=false}={}){
 check(count(startMs)%shiftMs===0&&typeof storm==='boolean','invalid shift conditions');
 count(residents,25000000); count(buildings,10000000); count(roadM2,4e11); count(heavyTrips,1e8);
 const part=(Math.floor(startMs/shiftMs)+2)%6;
 const people=residents/base.residents,sites=buildings/base.buildings;
 const dailyWater=count(Math.round(base.waterL*(.85*people+.15*sites)),1e11);
 const dailyPower=count(Math.round(base.powerKw*24*(.7*people+.3*sites)),1e11);
 const refuse=Math.round((8*residents+12*buildings)/10);
 // Fire standby is a coverage target, not an automatically generated incident.
 const standbyCrews=Math.ceil(residents/50000+buildings/10000);
 const roadDaily=Math.ceil(roadM2/2000+residents/100+buildings/20);
 return {residents,buildings,roadM2,roadBasis:roadM2===base.transportM2?'transport-land-proxy':'road-surface',
  heavyTrips,storm,waterL:share(dailyWater,part,water),powerKWh:share(dailyPower,part,electricity),
  wasteKg:share(refuse,part,even),standbyCrews,
  roadMinutes:share(roadDaily,part,even)*(storm?2:1)+Math.ceil(heavyTrips/4)};
}

const resources=['waterL','powerKWh','wasteTrucks','wasteCrews','fireEngines','fireCrews',
 'roadCrews','roadMaterialKg'];
const truckKg=6000, minutesPerShift=shiftMs/60000, litresPerResponse=3000;
function balance(required,available){
 const served=Math.min(required,available);
 return {required,served,short:required-served,unused:available-served};
}

// One completed four-hour window per call. Replaying after reload is safe.
// Missing capacity means zero service. Counter deltas refer only to new calls
// from the same district, not the unrelated city-wide service.mjs missions.
export function advanceUtilityOperations(state,{district,endMs,alarmCounter=state.alarmCounter,
 supply={},load={}}){
 check(state?.schema===schema&&district===state.base.district,'foreign district');
 const startMs=count(endMs)-shiftMs;
 check(startMs===state.throughMs||endMs===state.throughMs&&state.last,'gap or stale utility shift');
 const demand=utilityDemand(state.base,startMs,load);
 const cap=Object.fromEntries(resources.map(k=>[k,count(supply[k]===undefined?0:supply[k],1e12)]));
 if(supply.wasteLimitKg!==undefined) cap.wasteLimitKg=count(supply.wasteLimitKg,1e12);
 const request={endMs,demand,cap,alarmCounter:count(alarmCounter)};
 if(endMs===state.throughMs){
  check(JSON.stringify(request)===JSON.stringify(state.last.request),'conflicting replay');
  return state;
 }
 check(alarmCounter>=state.alarmCounter,'alarm counter regressed');
 const called=alarmCounter-state.alarmCounter;
 const queued=count(state.backlog.alarms+called,1e9);
 const availableTeams=Math.min(cap.fireCrews,cap.fireEngines);
 // Each response takes one engine and crew for this shift. Hydrants have first
 // call on delivered water. Standby is re-evaluated, not carried as an alarm.
 const response=balance(queued,Math.min(availableTeams,Math.floor(cap.waterL/litresPerResponse)));
 const fireWaterL=response.served*litresPerResponse;
 const standby=balance(demand.standbyCrews,availableTeams-response.served);
 const waterL=balance(demand.waterL,cap.waterL-fireWaterL);
 const powerKWh=balance(demand.powerKWh,cap.powerKWh);
 const wasteKg=balance(count(state.backlog.wasteKg+demand.wasteKg),
  Math.min(Math.min(cap.wasteTrucks,cap.wasteCrews)*truckKg,cap.wasteLimitKg??Infinity));
 const roadMinutes=balance(count(state.backlog.roadMinutes+demand.roadMinutes),
  Math.min(cap.roadCrews*minutesPerShift,Math.floor(cap.roadMaterialKg/2)));
 const used={waterL:fireWaterL+waterL.served,powerKWh:powerKWh.served,
  wasteTrips:Math.ceil(wasteKg.served/truckKg),roadMaterialKg:roadMinutes.served*2,
  roadCrewMinutes:roadMinutes.served,fireCrewShifts:response.served+standby.served};
 const needed={wasteCrews:Math.ceil(wasteKg.required/truckKg),
  fireCrews:queued+demand.standbyCrews,roadCrews:Math.ceil(roadMinutes.required/minutesPerShift)};
 return {schema,base:state.base,throughMs:endMs,alarmCounter,
  backlog:{alarms:response.short,wasteKg:wasteKg.short,roadMinutes:roadMinutes.short},
  last:{request,called,fireWaterL,response,standby,waterL,powerKWh,wasteKg,roadMinutes,
   needed,used,scope:'simulation-only',writes:0,authorizesDispatch:false}};
}

// Allocate a single city pool. Largest remainders rotate ties between shifts.
// Use integers even when liters * total demand would exceed 2^53.
function split(needs,available,turn){
 const total=count(needs.reduce((a,b)=>a+b,0));
 if(available>=total)return needs.slice();
 const weights=needs.map(n=>BigInt(n)*BigInt(available)),den=BigInt(total);
 const amounts=weights.map(n=>Number(n/den));
 const rank=weights.map((n,i)=>({i,remainder:Number(n%den),tie:(i+turn)%needs.length}));
 rank.sort((a,b)=>b.remainder-a.remainder||a.tie-b.tie);
 const left=available-amounts.reduce((a,b)=>a+b,0);
 for(let i=0;i<left;i++) amounts[rank[i].i]++;
 return amounts;
}

// One full city at the same world boundary. Loads are keyed by district ID.
// Lower per-district API remains useful for independently staffed districts.
export function advanceUtilityCity(states,{endMs,supply={},districts={}}){
 check(Array.isArray(states)&&states.length>0,'empty city');
 const city=states[0].base.city,start=states[0].throughMs;
 const ids=[...districtCities].filter(([,id])=>id===cities[city].id).map(([id])=>id);
 const byId=new Map(states.map(s=>[s.base.district,s]));
 check(states.length===ids.length&&ids.every(id=>byId.get(id)?.throughMs===start)&&
  Object.keys(districts).every(id=>byId.has(id)),'incomplete or mixed utility city');
 const cap=Object.fromEntries(resources.map(k=>[k,count(supply[k]===undefined?0:supply[k],1e12)]));
 if(supply.wasteLimitKg!==undefined) cap.wasteLimitKg=count(supply.wasteLimitKg,1e12);
 const input=ids.map(id=>{
  const s=byId.get(id),r=districts[id]??{};
  const alarmCounter=count(r.alarmCounter??s.alarmCounter);
  return {demand:utilityDemand(s.base,count(endMs)-shiftMs,r.load),alarmCounter};
 });
 const key=i=>JSON.stringify({endMs,cap,...input[i]});
 if(start===endMs){
  check(ids.every((id,i)=>byId.get(id).cityReplay===key(i)),'conflicting city replay');
  return states;
 }
 check(endMs===start+shiftMs,'gap or stale city shift');
 const turn=start/shiftMs;
 const needs=ids.map((id,i)=>{
  const s=byId.get(id),d=input[i].demand;
  return {...d,alarms:count(s.backlog.alarms+input[i].alarmCounter-s.alarmCounter,1e9),
   waste:Math.ceil((s.backlog.wasteKg+d.wasteKg)/truckKg),
   roads:count(s.backlog.roadMinutes+d.roadMinutes)};
 });
 const allocate=(k,n)=>split(needs.map(x=>x[k]),n,turn);
 const teams=Math.min(cap.fireCrews,cap.fireEngines);
 const emergency=allocate('alarms',Math.min(teams,Math.floor(cap.waterL/litresPerResponse)));
 const active=emergency.reduce((x,y)=>x+y,0);
 const reserve=allocate('standbyCrews',teams-active);
 const taps=allocate('waterL',cap.waterL-active*litresPerResponse);
 const power=allocate('powerKWh',cap.powerKWh);
 const waste=allocate('waste',Math.min(cap.wasteCrews,cap.wasteTrucks));
 const intake=cap.wasteLimitKg===undefined?null:split(needs.map((d,i)=>
  Math.min(waste[i]*truckKg,byId.get(ids[i]).backlog.wasteKg+d.wasteKg)),cap.wasteLimitKg,turn);
 const roads=split(needs.map(d=>Math.ceil(d.roads/minutesPerShift)),cap.roadCrews,turn);
 const materials=split(needs.map((d,i)=>Math.min(d.roads,roads[i]*minutesPerShift)),
  Math.floor(cap.roadMaterialKg/2),turn);
 return ids.map((id,i)=>{
  const engines=emergency[i]+reserve[i];
  const next=advanceUtilityOperations(byId.get(id),{district:id,endMs,
   alarmCounter:input[i].alarmCounter,load:districts[id]?.load,
   supply:{fireCrews:engines,fireEngines:engines,waterL:taps[i]+emergency[i]*litresPerResponse,
    powerKWh:power[i],wasteCrews:waste[i],wasteTrucks:waste[i],wasteLimitKg:intake?.[i],
    roadCrews:roads[i],roadMaterialKg:materials[i]*2}});
  return {...next,cityReplay:key(i)};
 });
}

// Build one scenario for a city at the opening of a shift. The caller must
// explicitly identify the complete cohort, including districts with zero
// people. Never add those counts to the planning ledger, or use absent
// coverage as evidence of an empty neighborhood. Other fields are per shift.
export function utilityShiftInputs(states,world,{cohort,operations={},supply}={}){
 const start=states[0].throughMs,city=states[0].base.city;
 check(count(world.tick)===start/shiftMs&&world.now===start,'different utility clock');
 const front=forecast(world.tick,city);
 const storm=front.active&&front.sky!=='浓雾';
 const ids=new Set(states.map(s=>s.base.district));
 check(Object.keys(operations).every(k=>ids.has(k)),'unknown operating district');
 let people=null;
 if(cohort!==undefined){
  check(cohort?.basis==='admitted-range-scenario'&&cohort.city===city&&cohort.processedMs===start&&
   cohort.districts.length===ids.size,'wrong population scenario');
  people=new Map(cohort.districts.map(d=>[d.district,count(d.admitted,25000000)]));
  check(people.size===ids.size&&[...ids].every(id=>people.has(id)),'missing population');
 }
 const districts={};
 for(const id of ids){
  const {alarmCounter,buildings,heavyTrips,roadM2}=operations[id]??{};
  districts[id]={alarmCounter,load:{storm,buildings,roadM2,heavyTrips,residents:people?.get(id)}};
 }
 return {endMs:start+shiftMs,supply,districts};
}

// A depot belongs to one city. Water, stored energy and repair material carry
// over between shifts. Crew and vehicle assignments expire at the boundary.
// A full transfer station leaves refuse in the district until space opens.
const depotSchema='world63-utility-depot-v1';
const stores=['waterL','powerKWh','roadMaterialKg'];
const shifts=resources.filter(k=>!stores.includes(k));
const quantities=(keys,obj,limits={})=>Object.fromEntries(keys.map(k=>
 [k,count(obj[k]===undefined?0:obj[k],limits[k]??1e12)]));

export function createUtilityDepot(states,{capacity,stock={}}){
 const first=states[0], throughMs=first?.throughMs;
 check(first?.schema===schema&&states.every(s=>s.schema===schema&&s.throughMs===throughMs&&
  s.base.city===first.base.city),'mixed utility clocks');
 const keys=[...stores,'wasteKg'], cap=quantities(keys,capacity);
 return {schema:depotSchema,throughMs,capacity:cap,stock:quantities(keys,stock,cap),
  states:structuredClone(states),last:null};
}

export function advanceUtilityDepot(depot,{endMs,districts={},roster={},received={},processedKg=0}){
 check(depot?.schema===depotSchema,'invalid utility depot');
 const {capacity,stock,states,throughMs}=depot;
 const replay=endMs===throughMs;
 check(replay?depot.last:endMs===throughMs+shiftMs,'gap or stale depot shift');
 const delivery=quantities(stores,received);
 const teams=quantities(shifts,roster);
 const opening=replay?depot.last.opening:stock;
 count(processedKg,opening.wasteKg);
 const available=Object.fromEntries(stores.map(k=>[k,count(opening[k]+delivery[k],capacity[k])]));
 const wasteLimitKg=capacity.wasteKg-opening.wasteKg+processedKg;
 const next=advanceUtilityCity(states,{endMs,districts,supply:{...teams,...available,wasteLimitKg}});
 if(replay)return depot;
 const used=Object.fromEntries(stores.map(k=>[k,sum(next.map(s=>s.last.used),k)]));
 const collectedKg=sum(next.map(s=>s.last.wasteKg),'served');
 const balance=Object.fromEntries(stores.map(k=>[k,count(available[k]-used[k],capacity[k])]));
 balance.wasteKg=count(opening.wasteKg-processedKg+collectedKg,capacity.wasteKg);
 return {schema:depotSchema,throughMs:endMs,capacity,states:next,stock:balance,
  last:{opening,received:delivery,used,processedKg,collectedKg}};
}
