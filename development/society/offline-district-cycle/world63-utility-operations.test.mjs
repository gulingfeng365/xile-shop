import test from 'node:test';
import assert from 'node:assert/strict';
import regions from '../../../design/world/regions.json' with {type:'json'};
import {cities,shiftMs} from '../../../site/city2d-jobs.js';
import {utilityBaseline,utilityDemand,createUtilityOperations,advanceUtilityOperations,
 advanceUtilityCity,admittedUtilityScope} from './world63-utility-operations.mjs';

const rows=regions.filter(r=>r.tier==='district');
const fresh=row=>createUtilityOperations(row,{startMs:0});
const total=(list,f)=>list.reduce((v,x)=>v+f(x),0);
const home=rows.filter(r=>r.cityId===cities[0].id);
const reload=s=>JSON.parse(JSON.stringify(s));
const plenty=Object.fromEntries(['waterL','powerKWh','wasteTrucks','wasteCrews',
 'fireEngines','fireCrews','roadCrews','roadMaterialKg'].map(k=>[k,1e11]));

test('all districts, actual 63-city geography, six shifts reproduce the demand ledger',()=>{
 assert.equal(rows.length,296);
 assert.equal(cities.length,63);
 let waterL=0,powerKWh=0,residents=0,buildings=0;
 for(const city of cities){
  let states=rows.filter(r=>r.cityId===city.id).map(fresh);
  residents+=total(states,s=>s.base.residents);
  buildings+=total(states,s=>s.base.buildings);
  for(let k=1;k<=6;k++){
   states=advanceUtilityCity(states,{endMs:k*shiftMs,supply:plenty});
   for(const {last,backlog} of states){
    waterL+=last.used.waterL;
    powerKWh+=last.used.powerKWh;
    assert.deepEqual(backlog,{alarms:0,roadMinutes:0,wasteKg:0});
    assert.equal(last.waterL.short+last.powerKWh.short+last.standby.short,0);
    assert.equal(last.writes,0);
    assert.equal(last.authorizesDispatch,false);
   }
  }
 }
 assert.equal(residents,25000000);
 assert.equal(buildings,3374342);
 assert.equal(waterL,3964456450);
 assert.equal(powerKWh,17588859*24);
});

test('movement, building stock, rush hour, weather and heavy vehicles change workloads',()=>{
 const b=utilityBaseline(rows[0]), d=utilityDemand(b,0);
 for(const more of [{residents:2*b.residents},{buildings:2*b.buildings}]){
  const n=utilityDemand(b,0,more);
  for(const k of ['waterL','powerKWh','standbyCrews','wasteKg','roadMinutes'])assert.ok(n[k]>d[k],k);
 }
 assert.ok(utilityDemand(b,2*shiftMs).powerKWh>utilityDemand(b,4*shiftMs).powerKWh);
 assert.equal(utilityDemand(b,0,{storm:true,heavyTrips:16}).roadMinutes,2*d.roadMinutes+4);
 assert.equal(utilityDemand(b,0,{residents:0,buildings:0,roadM2:0}).roadMinutes,0);
});

test('short shifts queue work, not lost electricity or water. Fire takes priority',()=>{
 const start=fresh(rows[0]),district=rows[0].id;
 const request={district,endMs:shiftMs,alarmCounter:3,
  supply:{fireCrews:3,fireEngines:2,waterL:4600,powerKWh:19,wasteTrucks:2,
   wasteCrews:1,roadCrews:3,roadMaterialKg:17}};
 const a=advanceUtilityOperations(start,request),x=a.last;
 assert.equal(x.response.served,1);
 assert.equal(x.standby.served,1);
 assert.equal(x.waterL.served,1600);
 assert.equal(x.roadMinutes.served,8);
 assert.equal(x.wasteKg.served,6000);
 assert.equal(a.backlog.alarms,2);
 assert.equal(x.powerKWh.served,19);
 assert.equal(start.alarmCounter,0);
 assert.deepEqual(advanceUtilityOperations(reload(a),request),a);
 const b=advanceUtilityOperations(reload(a),{district,endMs:2*shiftMs,supply:plenty});
 assert.equal(b.last.called,0);
 assert.equal(b.last.response.served,2);
 assert.equal(b.last.wasteKg.served,a.backlog.wasteKg+b.last.request.demand.wasteKg);
 assert.equal(b.last.roadMinutes.served,a.backlog.roadMinutes+b.last.request.demand.roadMinutes);
 assert.equal(b.last.waterL.served,b.last.request.demand.waterL);
 assert.equal(b.last.powerKWh.served,b.last.request.demand.powerKWh);
 assert.equal(b.backlog.alarms+b.backlog.roadMinutes+b.backlog.wasteKg,0);
});

test('a city does not copy the same crew, hydrants or material into every district',()=>{
 const initial=home.map(fresh);
 const supply={waterL:7321,powerKWh:103,fireEngines:3,fireCrews:2,
  wasteTrucks:4,wasteCrews:3,roadCrews:2,roadMaterialKg:501};
 const request={endMs:shiftMs,supply,districts:{[home[1].id]:{alarmCounter:2},[home[3].id]:{alarmCounter:1}}};
 const states=advanceUtilityCity(initial,request);
 const used=k=>total(states,s=>s.last.used[k]);
 assert.equal(used('waterL'),7321);
 assert.equal(used('powerKWh'),103);
 assert.equal(used('fireCrewShifts'),2);
 assert.equal(total(states,s=>s.backlog.alarms),1);
 assert.equal(used('wasteTrips'),3);
 assert.equal(used('roadMaterialKg'),500);
 assert.equal(used('roadCrewMinutes'),250);
 assert.deepEqual(advanceUtilityCity(initial.slice().reverse(),request),states);
 assert.deepEqual(advanceUtilityCity(reload(states),request),states);
 assert.throws(()=>advanceUtilityCity(states,{...request,supply:{...supply,waterL:2}}));
 assert.throws(()=>advanceUtilityCity(initial.slice(1),request));
 assert.throws(()=>advanceUtilityCity(initial,{...request,districts:{wrong:{}}}));
});

test('internal service owner ranges are a separate scenario, never added to the baseline',()=>{
 const bases=home.map(utilityBaseline);
 const verifiedRangeDistricts=bases.map(b=>({district:b.district,baselinePopulation:b.residents,admitted:42}));
 const p={ok:true,scope:'formal-public-service-planning-v1',city:0,
  worldVersion:42,epochId:'test',epochAt:0,processedMs:shiftMs,
  population:{baselineDistricts:home.length,baselinePopulation:3000000,
   verifiedRangeDistricts,admittedWithinCity:home.length*42}};
 const a=admittedUtilityScope(p,bases);
 assert.equal(a.districts[0].admitted,42);
 assert.equal(total(a.districts,d=>d.admitted),252);
 assert.equal(total(bases,d=>d.residents),3000000);
 assert.throws(()=>admittedUtilityScope({...p,scope:'formal-public-service-read-v1'},bases));
 assert.throws(()=>admittedUtilityScope({...p,city:1},bases));
 p.population.admittedWithinCity++;
 assert.throws(()=>admittedUtilityScope(p,bases));
 p.population.admittedWithinCity--;
 verifiedRangeDistricts[1]=verifiedRangeDistricts[0];
 assert.throws(()=>admittedUtilityScope(p,bases));
});

test('bad input cannot roll back, mint supply or skip shifts',()=>{
 const start=fresh(rows[0]),district=rows[0].id;
 const a=advanceUtilityOperations(start,{district,endMs:shiftMs,alarmCounter:3});
 assert.equal(a.last.used.waterL+a.last.used.powerKWh+a.last.used.fireCrewShifts,0);
 assert.equal(a.backlog.alarms,3);
 for(const change of [{district:rows[1].id},{supply:{powerKWh:NaN}},{load:{residents:-1}},
  {load:{storm:1}},{alarmCounter:2},{endMs:3*shiftMs},{endMs:shiftMs,alarmCounter:4}]){
  assert.throws(()=>advanceUtilityOperations(a,{district,endMs:2*shiftMs,...change}));
 }
 assert.throws(()=>fresh(regions[0]));
});

import {utilityShiftInputs} from './world63-utility-operations.mjs';

test('existing heavy rain forecast and transport loads affect the right district only',()=>{
 const startMs=14*shiftMs;
 const initial=home.map(r=>createUtilityOperations(r,{startMs}));
 const world={now:startMs,tick:14};
 const cohort={basis:'admitted-range-scenario',city:0,processedMs:startMs,
  districts:home.map(r=>({district:r.id,admitted:15}))};
 const request=utilityShiftInputs(initial,world,{cohort,operations:{[home[1].id]:{heavyTrips:12}}});
 const after=advanceUtilityCity(initial,request);
 assert.equal(total(after,s=>s.last.request.demand.residents),90);
 for(const [i,state] of after.entries()){
  const dry=utilityDemand(state.base,startMs,{residents:15});
  assert.equal(state.last.request.demand.roadMinutes,2*dry.roadMinutes+(i===1?3:0));
 }
 assert.throws(()=>utilityShiftInputs(initial,{...world,tick:15}));
 assert.throws(()=>utilityShiftInputs(initial,world,{cohort:{...cohort,processedMs:0}}));
 assert.deepEqual(world,{now:startMs,tick:14});
});

import {createUtilityDepot,advanceUtilityDepot} from './world63-utility-operations.mjs';

test('city storage persists, transfer limits leave refuse on the street and emptying restores collection',()=>{
 const capacity={waterL:5000,powerKWh:600,roadMaterialKg:1000,wasteKg:1701};
 const depot=createUtilityDepot(home.map(fresh),{capacity,stock:{...capacity,wasteKg:201}});
 const frame={endMs:shiftMs,roster:plenty,districts:{[home[0].id]:{alarmCounter:1}}};
 const a=advanceUtilityDepot(depot,frame);
 assert.deepEqual(a.stock,{waterL:0,powerKWh:0,roadMaterialKg:0,wasteKg:1701});
 assert.equal(a.last.collectedKg,1500);
 assert.equal(total(a.states,s=>s.last.fireWaterL),3000);
 assert.equal(total(a.states,s=>s.last.waterL.served),2000);
 assert.deepEqual(advanceUtilityDepot(reload(a),frame),a);
 assert.throws(()=>advanceUtilityDepot(a,{...frame,processedKg:1}));
 const b=advanceUtilityDepot(reload(a),{endMs:shiftMs*2,roster:plenty});
 assert.equal(b.last.collectedKg,0);
 assert.equal(total(b.states,s=>s.last.used.wasteTrips),0);
 assert.equal(total(b.states,s=>s.last.waterL.served+s.last.powerKWh.served+s.last.roadMinutes.served),0);
 for(const [i,s] of b.states.entries())
  assert.equal(s.backlog.wasteKg,a.states[i].backlog.wasteKg+s.last.request.demand.wasteKg);
 const c=advanceUtilityDepot(b,{endMs:3*shiftMs,processedKg:999,received:{waterL:50},roster:{wasteTrucks:1,wasteCrews:1}});
 assert.equal(c.last.collectedKg,999);
 assert.equal(total(c.states,s=>s.last.used.wasteTrips),1);
 assert.equal(total(c.states,s=>s.last.waterL.served),50);
 assert.equal(c.stock.wasteKg,1701);
 assert.equal(depot.stock.waterL,5000);
});

test('only actual consumption depletes the depot, malformed deliveries cannot mint resources',()=>{
 const capacity={waterL:3000,powerKWh:12,roadMaterialKg:7,wasteKg:22};
 const init=createUtilityDepot(home.map(fresh),{capacity,stock:capacity});
 const districts=Object.fromEntries(home.map(r=>[r.id,{load:{buildings:0,residents:0,roadM2:0}}]));
 const step={endMs:shiftMs,districts};
 const a=advanceUtilityDepot(init,step);
 assert.deepEqual(a.stock,capacity);
 for(const change of [{received:{waterL:1}},{processedKg:23},{roster:{roadCrews:-1}},
  {endMs:shiftMs*2},{received:{powerKWh:0.5}}])assert.throws(()=>advanceUtilityDepot(init,{...step,...change}));
 const b=advanceUtilityDepot(a,{endMs:shiftMs*2,districts:{[home[0].id]:{alarmCounter:1}}});
 assert.equal(b.stock.waterL,0);
 assert.equal(b.stock.roadMaterialKg,7);
 assert.equal(total(b.states,s=>s.backlog.alarms),1);
 assert.throws(()=>advanceUtilityDepot(b,{endMs:shiftMs*2,received:{waterL:3}}));
});
