// node tools/national-production-check.mjs [report.json] [index directory]
// Verify model orders, cash, rent and the shadow ledger. No external data.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {developmentOutput} from './national-output.mjs';
process.env.CITY_NATIONAL='1';
const {default:snapshot}=await import('./national-snapshot.mjs');
const {streetPack}=await import('./national-street-pack.mjs');
const {constructionPack}=await import('./national-construction-pack.mjs');
const {step}=await import('../development/society/national-life/city2d-national-market.js');
const {startNation,advanceNation}=await import('../development/society/national-life/city2d-national-life.js');
const {exerciseSectors,observationDays,productionLimit,beginProductionTest}=await import('../development/society/national-life/market-exercise.js');
const dir=process.argv[3]??'development/society/national-life/index';
const data={...snapshot,construction:constructionPack(snapshot,streetPack(snapshot,dir),dir)};
const zero=startNation(data),first=advanceNation(zero);
const sum=(a,get)=>a.reduce((n,x)=>n+get(x),0);
const factory={city:0,sector:7,availablePct:0};
for(const input of [null,{}, {city:-1},{city:63},{city:0.5},{city:'0'},{sector:4},{sector:9},{sector:11},
  {sector:'6'},{availablePct:101},{availablePct:-1},{availablePct:3.5},{stock:99},{verified:true},{cash:500}]){
  const bad=input===null||!Object.keys(input).length?input:{...factory,...input};
  assert.throws(()=>productionLimit(bad,3));
}
for(const d of [0,-1,31,1.2,'3',NaN])assert.throws(()=>beginProductionTest(first,factory,d));
const s=beginProductionTest(first,factory,3);
assert.throws(()=>beginProductionTest(s,factory,1));
assert.throws(()=>step(first.markets[1],{},null,factory));
assert.deepEqual(first.study,null);
const second=advanceNation(s),ordinary=advanceNation(first);
assert.deepEqual(second.markets.slice(1),ordinary.markets.slice(1));
assert.deepEqual(second.mapped,ordinary.mapped);
assert.deepEqual(second.planned,ordinary.planned);
assert.deepEqual(second.housing,ordinary.housing);
assert.deepEqual(second.study.baseline,ordinary.markets[0]);
assert.deepEqual(advanceNation(JSON.parse(JSON.stringify(s))).study,second.study);
assert.equal(second.markets[0].totals.sold,ordinary.markets[0].totals.sold);
assert.equal(second.markets[0].firms[1].produced,0);
assert.ok(second.markets[0].firms[0].inputLoss>0);
const constraints=['marginLoss','capacityLoss','cashLoss','inputLoss'];
function verify(before,after){
 const t=after.totals;
 assert.equal(t.demand,t.sold+t.stockout+t.unaffordable);
 assert.equal(t.spent,t.profit+t.operatingCosts);
 assert.equal(t.stockout,sum(after.groups,g=>g.stockout));
 assert.equal(t.unaffordable,sum(after.groups,g=>g.unaffordable));
 for(const [i,g] of after.groups.entries()){
   const a=before.groups[i];
   assert.equal(g.cash,a.cash+g.income-g.expenses-g.spent);
   assert.equal(g.rentArrears,a.rentArrears+g.rentDue-g.rentPaid);
   assert.equal(g.demand,g.sold+g.stockout+g.unaffordable);
   assert.ok(g.cash>=0&&g.rentArrears>=0&&g.stockout>=0&&g.unaffordable>=0);
 }
 for(const [i,f] of after.firms.entries()){
   const old=before.firms[i];
   assert.equal(f.startStock,old.stock);
   assert.equal(f.startCash,old.cash);
   assert.equal(f.profit,f.cash-old.cash);
   assert.equal(f.produced+f.startStock,f.sold+f.stock);
   assert.equal(f.orders,f.sold+f.unfilledOrders);
   assert.equal(f.orders,i?after.firms[i-1].plannedRuns:t.demand-t.unaffordable);
   assert.equal(f.unfilledOrders,i?after.firms[i-1].inputLoss/2:t.stockout);
   assert.equal(f.requestedOutput,f.produced+sum(constraints,k=>f[k]));
   assert.ok(f.produced<=f.capacity&&f.cash>=0&&f.stock>=0&&f.arrears>=0);
   assert.equal(f.inputCost,i===3?0:after.firms[i+1].revenue);
   assert.ok(constraints.every(k=>Number.isSafeInteger(f[k])&&f[k]>=0));
 }
}
const results={formal:false,writes:0,cities:63,city:0,name:data.cities[0].name,
  duration:3,after:observationDays,exercises:[]};
for(const sector of exerciseSectors){
 const limit={...factory,sector};
 let state=beginProductionTest(first,limit,3),baseline=first;
 for(let i=0;i<3+observationDays;i++){
   const previous=state;
   state=advanceNation(state);
   baseline=advanceNation(baseline);
   const a=state.markets[0],b=baseline.markets[0],row=state.study.history.at(-1);
   verify(previous.markets[0],a);
   assert.equal(a.firms.find(f=>f.sector===sector).availablePct,i<3?0:100);
   assert.equal(row.limited,i<3);
   for(const k of ['profit','sold','stock','stockout','unaffordable','rentArrears']){
     assert.equal(row.actual[k],a.totals[k]);
     assert.equal(row.baseline[k],b.totals[k]);
   }
   assert.equal(state.economy.profit,baseline.economy.profit+a.totals.profit-b.totals.profit);
   assert.equal(state.economy.cash,baseline.economy.cash+a.totals.cash-b.totals.cash);
 }
 const {history}=state.study;
 const gap=k=>sum(history,d=>d.actual[k]-d.baseline[k]);
 assert.equal(state.study.baseline,null);
 assert.equal(advanceNation(state).study,state.study);
 assert.equal(history[0].actual.sold,history[0].baseline.sold);
 assert.ok(history[1].actual.stockout>history[1].baseline.stockout);
 assert.ok(history[3].actual.stock>0);
 assert.ok(history[4].actual.sold>0);
 results.exercises.push({sector,changeInSales:gap('sold'),changeInProfit:gap('profit'),history});
}
// Cross month and vary both the market controls and residential rent model.
let state=first;
while(state.day<29)state=advanceNation(state);
let control=state;
state=beginProductionTest(state,{...factory,city:62,availablePct:35},4);
for(let d=30;d<38;d++){
 const policy={incomePct:d<33?40:105,pricePct:d===35?15:100,capacityPct:140};
 const prev=state;
 state=advanceNation(state,policy);control=advanceNation(control,policy);
 assert.deepEqual(state.study.baseline,control.markets[62]);
 verify(prev.markets[62],state.markets[62]);
}
// Stress each industry separately across all cities, including partial
// curtailment and re-opening. Discounts affect margins, not starting stock.
for(const m of first.markets){
 const rents=first.housing.cities[m.city].bills;
 for(const sector of exerciseSectors){
   let x=m;
   for(const pct of [0,0,0,25,50,75,100,100,100]){
     const next=step(x,{},rents,{city:m.city,sector,availablePct:pct});
     verify(x,next);x=next;
   }
   assert.ok(x.firms.every(f=>f.produced>0));
 }
}
const cheap=step(first.markets[0],{pricePct:0},first.housing.cities[0].bills);
assert.ok(cheap.firms[0].marginLoss>0);
const broke=structuredClone(first.markets[0]);
broke.firms[1].cash=0;
const noFloat=step(broke,{},first.housing.cities[0].bills);
assert.ok(noFloat.firms[1].cashLoss>0);
if(process.argv[2])writeFileSync(developmentOutput(process.argv[2]),JSON.stringify(results,null,2)+'\n');
console.log('63 cities × 4 production limits, recovery, changed rents and cash checked',
   results.exercises.map(({sector,changeInSales,changeInProfit})=>[sector,changeInSales,changeInProfit]));
