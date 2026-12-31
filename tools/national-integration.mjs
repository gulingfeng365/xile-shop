import {developmentOutput} from './national-output.mjs';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {default:snapshot}=await import('./national-snapshot.mjs');
const {streetPack}=await import('./national-street-pack.mjs');
const {constructionPack}=await import('./national-construction-pack.mjs');
const {finishConstruction,supplyReport}=await import('../development/society/national-life/housing-cycle.js');
const directory=process.argv[3]??'development/society/national-life/index';
const geo=streetPack(snapshot,directory);
const data={...snapshot,construction:constructionPack(snapshot,geo,directory)};
const {startNation,advanceNation,reportFor,settingsFor}=await import('../development/society/national-life/city2d-national-life.js');
const {schools}=await import('../site/city2d-schools.js');
const {address}=await import('../site/city2d-jobs.js');
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const map=expand(region(simulate(0)),0,()=>{});
const sites=[...schools.filter(s=>s.stage<3),...data.cities.map(c=>address(c.city,4))];
assert.equal(sites.length,630);
for(const s of sites){
 const tile=map.at(s.i*840+420,originY(s.j)+220);
 assert.ok(tile.stops[s.id],s.id);
 const lot=map.venues.get(s.id);
 assert.equal(lot.use,s.stage===undefined?'healthcare':'education');
 assert.equal(lot.plotId,s.id);
}
const initial=startNation(data);
assert.equal(initial.markets.flatMap(x=>x.groups).length,3552);
const first=advanceNation(initial);
const before=startNation(data,{built:false});
const oneCity=finishConstruction(before,0);
assert.equal(supplyReport(oneCity.housing).completed,1);
assert.equal(supplyReport(oneCity.housing,0).shortage,0);
assert.equal(finishConstruction(oneCity,0),oneCity);
assert.equal(supplyReport(before.housing).shortage,8154066);
assert.equal(supplyReport(first.housing).shortage,0);
assert.deepEqual(advanceNation(finishConstruction(oneCity)),first);
assert.equal(finishConstruction(first),first);
assert.throws(()=>finishConstruction(first,-1));
const closed=advanceNation(before);
const later=finishConstruction(closed);
assert.equal(later.economy,closed.economy);
assert.deepEqual(later.housing.cities,first.housing.cities);
assert.equal(finishConstruction(later),later);
assert.ok(first.economy.rentPaid>closed.economy.rentPaid);
assert.ok(first.economy.expenses>closed.economy.expenses);
const sumRent=(h,k)=>sum(h.cities,m=>m.totals[k]);
const leases=h=>({month:h.month,...Object.fromEntries(['rentalDemand','listings','leased','newLeases','renewals',
  'unmet','unaffordable','vacant','monthlyRent','saleSupply','saleDemand'].map(k=>[k,sumRent(h,k)]))});

assert.equal(first.mapped.totals.schoolDemand,3434040);
assert.equal(first.mapped.totals.population,25000000);
assert.equal(first.mapped.totals.schoolCapacity,567*850);
assert.equal(first.mapped.totals.medicalCapacity,63*60);
assert.equal(first.planned.totals.schoolCapacity,4302700);
assert.equal(first.planned.totals.medicalCapacity,544380);
assert.deepEqual(first,advanceNation(initial));
assert.deepEqual(initial,startNation(data));
assert.throws(()=>settingsFor({pricePct:-1}));
assert.throws(()=>settingsFor({clinicPct:Infinity}));
assert.throws(()=>settingsFor({capacityPct:0.5}));
assert.throws(()=>startNation({...data,cities:data.cities.slice(0,62)}));
assert.throws(()=>advanceNation(first,{}, {snapshots:[{id:'missing',day:1}]}));
const specific=advanceNation(first,{}, {verifiedOnly:true,snapshots:[
 {day:2,id:address(0,4).id,capacity:300,stock:3,verified:true,open:true},
 {day:2,id:schools[0].id,capacity:20,verified:true,open:true}
]});
assert.equal(specific.mapped.totals.treated,3);
assert.equal(specific.mapped.totals.enrolled,20);
assert.equal(specific.planned.totals.medicalCapacity,544380);
assert.deepEqual(advanceNation(JSON.parse(JSON.stringify(first))),advanceNation(first));

function verify(current,prev){
 for(const net of ['mapped','planned']){
   const q=current[net],t=q.totals;
   assert.equal(t.population,25000000);
   assert.equal(t.schoolDemand,3434040);
   assert.equal(sum(q.districts,d=>d.enrolled),t.enrolled);
   assert.equal(sum(q.facilities,d=>d.kind==='school'?d.used:0),t.enrolled);
   assert.equal(sum(q.facilities,d=>d.kind==='medical'?d.used:0),t.treated);
   assert.equal(t.previousWaitingMedical,prev[net]?.totals.waitingMedical??0);
   const facilities=new Map(q.facilities.map(f=>[f.id,f])),used=new Map();
   for(const d of q.districts){
     assert.equal(sum(d.visits.byAge,n=>n),d.treated);
     assert.equal(d.visits.sameDay+d.visits.fromQueue,d.treated);
     if(net==='mapped'){
       const hospital=facilities.get(d.visits.id);
       assert.equal(hospital.kind,'medical');
       assert.equal(hospital.city,d.city);
       assert.ok(Number.isFinite(d.visits.distanceKm));
       used.set(hospital.id,(used.get(hospital.id)??0)+d.treated);
       for(const g of d.stages){
         assert.equal(sum(g.placements,p=>p.students),g.enrolled);
         assert.equal(g.retained+g.transferred+g.admitted,g.enrolled);
         for(const p of g.placements){
           const school=facilities.get(p.id);
           assert.equal(school.city,d.city);
           assert.equal(school.stage,g.stage);
           assert.equal(p.retained+p.transferred+p.admitted,p.students);
           assert.ok(Number.isFinite(p.distanceKm));
           used.set(p.id,(used.get(p.id)??0)+p.students);
         }
       }
     }
     assert.equal(d.previousWaitingMedical+d.medicalDemand,d.waitingMedical+d.treated);
     assert.equal(d.enrolled+d.waitingSchool,d.schoolDemand);
     assert.equal(d.waitingMedical,sum(d.pending,n=>n));
     assert.ok(d.pending.every((n,i)=>n>=0&&n<=d.counts[i]));
   }
   for(const f of q.facilities){
     assert.ok(f.used>=0&&f.used<=f.capacity);
     if(net==='mapped')assert.equal(f.used,used.get(f.id)??0);
   }
   for(const city of data.cities){
     const r=reportFor(current,city.city,net);
     assert.equal(r.services.population,city.homes.summary.people);
     assert.equal(r.economy.demand,r.economy.sold+r.economy.stockout+r.economy.unaffordable);
   }
 }
 const h=current.housing;
 assert.equal(h.month,Math.ceil(current.day/30));
 const rents=leases(h);
 assert.equal(rents.rentalDemand,rents.leased+rents.unmet);
 assert.equal(rents.leased,rents.renewals+rents.newLeases);
 assert.equal(rents.listings,rents.leased+rents.vacant);
 assert.equal(rents.listings+rents.saleSupply,13227834);
 assert.equal(rents.rentalDemand,1719618);
 for(const m of current.markets){
   const old=prev.markets[m.city];
   assert.equal(m.day,current.day);
   const quotes=h.cities[m.city],due=quotes.bills;
   assert.equal(due.length,m.groups.length);
   for(const [i,g] of m.groups.entries()){
     const q=quotes.rows[Math.floor(i/6)];
     assert.equal(q.district,g.district);
     assert.equal(q.locality,g.locality);
     assert.equal(q.rentByBand[g.band],due[i]);
     assert.equal((old.groups[i].rentCarry??0)+due[i],30*g.rentDue+g.rentCarry);
     assert.equal((old.groups[i].rentArrears??0)+g.rentDue,g.rentArrears+g.rentPaid);
     assert.ok(g.rentPaid<=g.expenses&&g.expenses<=g.income+old.groups[i].cash);
   }
   for(const [i,f] of m.firms.entries()){
     assert.equal(old.firms[i].stock-f.sold+f.produced,f.stock);
     assert.ok(f.stock>=0&&f.cash>=0);
     assert.equal(f.cash-old.firms[i].cash,f.profit);
     if(i>0)assert.equal(f.sold,m.firms[i-1].inputUnits);
   }
 }
 assert.equal(current.writes,0);
}
const results={cutoffWorldMs:data.cutoffWorldMs,formal:false,writes:0,cities:63,districts:296,groups:3552,
   age:data.age,housingDesign:data.summary,construction:supplyReport(first.housing),beforeConstruction:leases(closed.housing),settlements:data.settlements,sites:sites.length,days:[]};
let state=initial;
const begin=performance.now();
for(let day=1;day<=365;day++){
 const prev=state;
 state=advanceNation(prev);
 verify(state,prev);
 if([1,7,30,90,180,365].includes(day))results.days.push({day,market:state.economy,rentals:leases(state.housing),mapped:state.mapped.totals,planned:state.planned.totals});
}
const stopped=advanceNation(first,{incomePct:0,capacityPct:0,schoolPct:0,clinicPct:0});
assert.equal(stopped.economy.income,0);
assert.equal(stopped.economy.produced,0);
assert.equal(stopped.mapped.totals.treated,0);
assert.equal(stopped.planned.totals.waitingSchool,3434040);
const resumed=advanceNation(stopped);
verify(resumed,stopped);
assert.ok(resumed.economy.produced>0&&resumed.mapped.totals.enrolled>0);
if(process.argv[2])writeFileSync(developmentOutput(process.argv[2]),JSON.stringify(results,null,2)+'\n');
console.log('365 days passed in',Math.round(performance.now()-begin),'ms',results.days[0],results.days.at(-1));
