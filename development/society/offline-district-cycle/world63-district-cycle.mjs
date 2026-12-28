// Isolated projection of a fixed, explicitly scoped set of districts. The
// caller owns family changes. Only a fresh opening snapshot can start a shift.
import {createWorkdays,openWorkdays,workdayObserver,settleMeals,workdayReport,walkMs}
 from './world63-household-workday.mjs';
import {shiftMs} from '../../../site/city2d-jobs.js';
import {projectFamilyActivity} from './world63-family-lifecycle-activity.mjs';
import {advancePassengerSchedule} from './world63-passenger-flow-schedule.mjs';
import {passengerScene} from './world63-passenger-flow.mjs';
import {advanceSupplyChain,checkSupplyChain,supplyChainLaneTotals,supplyChainTraffic}
 from './world63-supply-chain.mjs';
import {advanceUtilityDepot,utilityShiftInputs} from './world63-utility-operations.mjs';

const scope='isolated-world63-district-cycle-v1';
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
function check(ok,msg){if(!ok)throw new RangeError('district cycle: '+msg)}

function consistent(s){
 check(s?.scope===scope&&s.formal===false&&nat(s.nowMs)&&s.freight.simulationOnly===true&&
  s.freight.now===s.nowMs&&s.passengers.flow.nowMs===s.nowMs,'different clocks');
 const start=s.active?s.active.endMs-shiftMs:s.nowMs;
 check(start%shiftMs===0&&start<=s.nowMs&&s.nowMs<start+shiftMs&&
  s.depots.every(d=>d.throughMs===start&&d.states.every(r=>r.throughMs===start)),'different shifts');
 if(s.last)check(s.last.endMs===start&&[s.last.population,s.last.planned,s.last.newMeals,s.last.heavyEvents].every(nat),
  'invalid prior shift totals');
 if(s.active)check(nat(s.active.population),'invalid active population');
 const f=s.passengers.flow;
 check(sum(f.waiting,'count')+sum(f.vehicles,'load')+f.completed===f.entered,'lost passengers');
 // The same physical vehicle cannot belong to a dedicated freight fleet
 // and the current passenger timetable, even if it is between stops.
 const passengerIds=new Set(f.services.flatMap(route=>route.vehicleIds));
 for(const vehicle of f.vehicles)passengerIds.add(vehicle.vehicleId);
 check(s.freight.vehicles.every(v=>!passengerIds.has(v.id)),'overlapping passenger and freight fleets');
 const totals=checkSupplyChain(s.freight);
 const accounts=Object.values(s.food).flatMap(pool=>pool.accounts);
 check(sum(accounts,'requested')===totals.requested&&sum(accounts,'shortage')===totals.shortage,
  'unbalanced district demand');
 return s;
}

// coverage is a scenario survey, not a count inferred from occupied homes.
// A district's households can share a store with another district in the city.
// Every freight endpoint must have a district, even outside the home city.
export function createDistrictCycle({passengers,freight,depots,coverage,locations,employment}){
 const places=new Map(),cities=new Set();
 check(depots.length>0,'no depots');
 for(const depot of depots){
  const city=depot.states[0].base.city;
  check(!cities.has(city),'repeated city');cities.add(city);
  for(const {base} of depot.states){
   const id=base.district, d=coverage[id];
   check(base.city===city&&!places.has(id)&&nat(d?.buildings)&&nat(d.roadM2),'incomplete survey');
   places.set(id,city);
  }
 }
 check(places.size===Object.keys(coverage).length,'unknown district');
 for(const q of Object.values(freight.nodes)){
  if(q.sector!==8)check(places.get(locations[q.id])===q.city,'unmapped freight endpoint');
 }
 const food={};
 for(const id of Object.keys(coverage).sort()){
  const d=coverage[id];
  if(d.door!==undefined){
   const q=freight.nodes[d.door];
   check(q?.sector==='shop'&&q.open&&q.city===places.get(id),'wrong catchment');
   const pool=food[d.door]??={cursor:0,accounts:[]};
   pool.accounts.push({district:id,requested:0,shortage:0});
  }
 }
 const workdays=employment&&createWorkdays(employment);
 if(workdays)for(const {contract:{counter}} of workdays.workers){
  if(counter)check(Object.hasOwn(food,counter.door),'unserved counter');
 }
 return consistent(structuredClone({scope,formal:false,nowMs:freight.now,passengers,freight,
  ...(workdays?{workdays}:{}),depots,coverage,locations,food,active:null,last:null,source:null,meals:null}));
}

// Share each unit actually issued at a store among its districts in turn.
// Keep one counter per area, independent of how long a shortage lasts.
// The position persists across refills, so batching does not favor a district.
function issue(food,previous,freight){
 for(const [door,pool] of Object.entries(food)){
  const {accounts}=pool,store=freight.nodes[door];
  let count=store.fulfilled-previous.nodes[door].fulfilled;
  check(nat(count)&&count<=sum(accounts,'shortage'),'unexpected store release');
  while(count>0){
   const row=accounts[pool.cursor];
   pool.cursor=(pool.cursor+1)%accounts.length;
   if(row.shortage>0){row.shortage--;count--}
  }
  check(sum(accounts,'shortage')===store.shortage&&sum(accounts,'requested')===store.requested,
   'store and districts disagree');
 }
 return food;
}

function openShift(s,{family,bindings,privateCarCids,busyCids,output=[],cities={},alarmCounters={}}){
 const worldMs=s.nowMs,endMs=worldMs+shiftMs;
 const unavailable=new Set([...(privateCarCids??[]),...(busyCids??[])]);
 let returns=[];
 if(s.workdays){
  const opened=openWorkdays(s.workdays,family,worldMs,endMs,unavailable,bindings??[]);
  s={...s,workdays:opened.workdays};
  bindings=opened.bindings;
  returns=opened.returns;
 }
 const activity=projectFamilyActivity(family,{worldMs,endMs,bindings,privateCarCids,busyCids});
 if(returns.length){
  activity.arrivals.push(...returns);
  activity.arrivals.sort((a,b)=>a.atMs-b.atMs||(a.id<b.id?-1:1));
 }
 // Filtering new arrivals alone would still allow a commuter already in
 // a queue or a vehicle at a shift boundary to start a second journey.
 if(unavailable.size){
  const available=p=>p.cid==null||!unavailable.has(p.cid);
  const flow=s.passengers.flow;
  check(flow.waiting.every(available)&&flow.vehicles.every(v=>v.riders.every(available)),
   'overlapping passenger assignment at shift boundary');
 }
 const {epochId,epochAt,revision,worldVersion}=family,prior=s.source;
 check(nat(worldVersion)&&(!prior||epochId===prior.epochId&&epochAt===prior.epochAt&&
  revision>prior.revision&&worldVersion>prior.worldVersion),'stale family snapshot');
 check(Object.keys(cities).every(id=>s.depots.some(d=>String(d.states[0].base.city)===id))&&
  Object.keys(alarmCounters).every(id=>Object.hasOwn(s.coverage,id)),'unknown service area');

 // Daily baskets follow the person across moves. A birth can add a new unit
 // mid-day. An outstanding order stays at the original shop until fulfilled.
 const covered=new Set(s.meals?.day===activity.mealDay?s.meals.people:[]);
 const wallets=new Map(s.workdays?.wallets.map(a=>[a.household,a]));
 const travelling=new Set([...unavailable,...activity.arrivals.map(b=>b.cid),
  ...s.passengers.flow.waiting.map(p=>p.cid),...s.passengers.flow.vehicles.flatMap(v=>v.riders.map(p=>p.cid))]);
 for(const p of s.workdays?.workers??[])if(p.phase!=='home')travelling.add(p.contract.cid);
 for(const a of wallets.values()){
  a.residentBuyer=false;
  // Restore the original catchment from older single-district checkpoints
  // before updating the household’s current address.
  a.pending??=a.needs?[{district:a.district,units:a.needs}]:[];
 }
 const orders=new Map(),food=structuredClone(s.food);
 for(const h of family.households){
  const door=s.coverage[h.district]?.door;
  check(door&&Object.hasOwn(s.coverage,h.district),'no food catchment');
  const account=food[door].accounts.find(row=>row.district===h.district);
  let wallet=wallets.get(h.householdId);
  if(s.workdays){
   if(!wallet){
    wallet={household:h.householdId,cash:0,needs:0,consumed:0,pending:[]};
    s.workdays.wallets.push(wallet);
    wallets.set(h.householdId,wallet);
   }
   wallet.district=h.district;
   wallet.residentBuyer=h.members.some(m=>m.homeId===h.homeId&&m.age>=18&&m.lifeState==='active'&&
    !m.occupation&&!travelling.has(m.cid));
  }
  for(const m of h.members){
   const token=JSON.stringify([m.cid,m.ordinal,m.generation]);
   if(covered.has(token))continue;
   covered.add(token);
   if(wallet){
    let order=wallet.pending.find(o=>o.district===h.district);
    if(!order){order={district:h.district,units:0};wallet.pending.push(order)}
    order.units++;
    wallet.needs++;
   }
   account.requested++;
   account.shortage++;
   orders.set(door,(orders.get(door)??0)+1);
  }
 }
 const demand=Array.from(orders,([door,units])=>({door,units,seq:(s.freight.nodes[door].seq??0)+1}));
 for(const trip of activity.arrivals){
  const service=s.passengers.flow.services.find(r=>r.key===trip.service);
  const from=service?.stops.indexOf(trip.from);
  check(from>=0&&service.stops.indexOf(trip.to)>from,'unserved journey');
 }
 const before=supplyChainLaneTotals(s.freight);
 const freight=advanceSupplyChain(s.freight,{now:worldMs,demand,output});
 const next={...s,freight,food:issue(food,s.freight,freight),source:{epochId,epochAt,revision,worldVersion},
  meals:{day:activity.mealDay,people:[...covered]},
  active:{endMs,before,cities:structuredClone(cities),alarmCounters:structuredClone(alarmCounters),
   population:activity.population,districts:activity.districts,arrivals:activity.arrivals,
   planned:activity.arrivals.length,newMeals:sum(demand,'units')}};
 // Reject bad deliveries, missing districts and regressed counters before
 // saving a partial frame. Actual road loads settle at the closing boundary.
 closeShift(next);
 return next;
}

function closeShift(s){
 const {active:a}=s, start=a.endMs-shiftMs;
 const prior=new Map(a.before.map(r=>[r.routeId,r]));
 const traffic=new Map();
 // One event at the dispatching district and one at the receiving
 // district. Empty returns and intervening frames never increment either.
 for(const lane of supplyChainLaneTotals(s.freight)){
  const b=prior.get(lane.routeId);
  for(const [node,key] of [[lane.from,'departures'],[lane.to,'arrivals']]){
   const id=s.locations[node],delta=lane[key]-b[key];
   check(nat(delta),'freight counter regressed');
   traffic.set(id,(traffic.get(id)??0)+delta);
  }
 }
 const depots=s.depots.map(depot=>{
  const {states}=depot, city=states[0].base.city;
  const operations={};
  for(const {base:{district:id}} of states){
   const {roadM2,buildings}=s.coverage[id];
   operations[id]={buildings,roadM2,heavyTrips:traffic.get(id)??0,alarmCounter:a.alarmCounters[id]};
  }
  const {districts}=utilityShiftInputs(states,{now:start,tick:start/shiftMs},{operations});
  // Only this scenario's roster is counted. Do not mix in planning totals.
  for(const [id,d] of Object.entries(districts))d.load.residents=a.districts[id]?.population??0;
  const {roster,received,processedKg}=a.cities[city]??{};
  return advanceUtilityDepot(depot,{endMs:a.endMs,districts,roster,received,processedKg});
 });
 const {endMs,population,planned,newMeals}=a;
 return {...s,depots,active:null,last:{endMs,population,planned,newMeals,heavyEvents:
  [...traffic.values()].reduce((v,k)=>v+k,0)}};
}

// Opening facts cover [start,end). Samples may stop anywhere inside the
// shift. Arrival events are consumed exactly once, including at the opening.
export function advanceDistrictCycle(previous,{nowMs,opening},cross){
 consistent(previous);
 check(nat(nowMs)&&nowMs>=previous.nowMs,'clock regressed');
 check(previous.active?opening===undefined:!!opening,'unexpected or missing opening');
 const s=previous.active?previous:openShift(previous,opening);
 const {active:a}=s;
 check(nowMs<=a.endMs,'missing intermediate family snapshot');
 if(previous.active&&nowMs===previous.nowMs)return previous;
 const arrivals=a.arrivals.filter(r=>r.atMs<=nowMs);
 const workdays=s.workdays&&structuredClone(s.workdays);
 const passengers=advancePassengerSchedule(s.passengers,{cross,nowMs,arrivals,population:a.population},
  workdays&&workdayObserver(workdays));
 const freight=advanceSupplyChain(s.freight,{now:nowMs});
 const food=issue(structuredClone(s.food),s.freight,freight);
 if(workdays&&nowMs===a.endMs)settleMeals(workdays,food,nowMs);
 const next={...s,...(workdays?{workdays}:{}),nowMs,passengers,freight,food,active:{...a,arrivals:a.arrivals.slice(arrivals.length)}};
 return consistent(nowMs===a.endMs?closeShift(next):next);
}

// This view stays local. The station renderer needs CIDs to suppress actors
// already present. Only districtCycleReport is suitable for aggregate logs.
export function districtCycleScene(s,filter){
 consistent(s);
 return {scope,formal:false,nowMs:s.nowMs,passengers:passengerScene(s.passengers.flow,filter),
  ...(s.workdays?{arrivals:s.workdays.workers.map(p=>p.resident&&p.arrival)
   .filter(r=>r&&s.nowMs-r.atMs<walkMs&&(!filter?.stops||filter.stops.includes(r.stop)))
   .slice(0,filter?.limit??48).map(r=>({...r}))}:{}),
  traffic:supplyChainTraffic(s.freight)};
}

export function districtCycleReport(s){
 consistent(s);
 const f=s.passengers.flow,{requested,fulfilled,shortage,inTransit}=checkSupplyChain(s.freight);
 const rows=s.depots.flatMap(d=>d.states).filter(r=>r.last);
 return {scope,formal:false,nowMs:s.nowMs,completedThrough:s.depots[0].throughMs,
  ...(s.workdays?{workday:workdayReport(s.workdays)}:{}),
  population:s.active?.population??s.last?.population??null,
  entered:f.entered,waiting:sum(f.waiting,'count'),riding:sum(f.vehicles,'load'),
  completed:f.completed,leftBehind:f.leftBehind,requested,fulfilled,shortage,inTransit,
  vehiclesOnRoad:supplyChainTraffic(s.freight).length,
  foodByDistrict:Object.values(s.food).flatMap(pool=>pool.accounts.map(({district,requested,shortage})=>
   ({district,requested,fulfilled:requested-shortage,shortage}))),
  lastShift:s.last&&{endMs:s.last.endMs,population:s.last.population,planned:s.last.planned,
   newMeals:s.last.newMeals,heavyEvents:s.last.heavyEvents,waterL:sum(rows.map(r=>r.last.waterL),'required'),
   powerKWh:sum(rows.map(r=>r.last.powerKWh),'required'),wasteKg:sum(rows.map(r=>r.backlog),'wasteKg'),
   alarms:sum(rows.map(r=>r.backlog),'alarms'),roadMinutes:sum(rows.map(r=>r.backlog),'roadMinutes')}};
}
