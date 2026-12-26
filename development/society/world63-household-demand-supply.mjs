// Whole-district food signals for the supply and employer owners. Each
// observation is rebuilt from their snapshots. No new save, stock, order,
// market price, physical movement, or transfer to another district.
import {compileHouseholdDemand} from './world63-household-demand-pop.mjs';
import {projectHouseholdStock} from './world63-household-demand-stock.mjs';
import {requireHousehold as check} from './world63-household-demand-family.mjs';
import {natural} from './world63-household-demand-plan.mjs';

// Limiting supply and low income may coincide. Keep the actual allocation
// separate from the question "how many could pay at the quoted prices?"
// The price-only ceiling is never exposed as inventory or an allocation.
function affordability(project,packet,population){
 const markets=packet.markets.map(m=>({...m,offers:m.offers.map(o=>({...o,stock:population.get(m.districtId)}))}));
 return project({...packet,markets}).districts;
}
function observe(project,input,relocation,authority){
 let signals;
 const daily=projectHouseholdStock({...input,project:packet=>{
  const actual=project({...packet,relocation}),population=new Map(actual.districts.map(d=>[d.districtId,d.population]));
  const priceOnly=affordability(project,packet,population);
  const markets=new Map(packet.markets.map(m=>[m.districtId,m]));
  signals=actual.districts.map((d,i)=>{
   const {city,districtId,totals:{food}}=d;
   const offers=markets.get(districtId)?.offers??[],open=offers.filter(o=>o.open);
   const possible=priceOnly[i].totals.food.allocated,supplied=food.allocated;
   const stock=open.reduce((v,o)=>v+o.stock,0);
   // A closed store is a service interruption, not evidence that all
   // shoppers are poor. An unknown wallet never implies willingness to buy.
   const unknown=food.unverified,known=food.needed-unknown;
   const closed=open.length?0:known;
   const overBudget=open.length?known-possible:0;
   const restock=possible-supplied;
   check([overBudget,restock,closed,stock].every(v=>natural(v))&&supplied<=stock&&
    supplied+unknown+closed+overBudget+restock===food.needed,'invalid-supply-envelope');
   return {city,districtId,residents:d.population,modeledHouseholds:d.modeledHouseholds,
    modeledWorkers:d.employed,stores:offers.length,open:open.length,
    priceFrom:open.length?Math.min(...open.map(o=>o.price)):null,stock,supplied,unknown,closed,overBudget,restock};
  });
  return actual;
 }},authority);
 return {day:daily.day,worldMs:daily.worldMs,marketVersion:daily.marketVersion,revision:daily.revision,
  epoch:daily.epoch,population:daily.population,relocation:daily.relocation,signals};
}
const total=(rows,key)=>rows.reduce((v,r)=>v+r[key],0);

// Compare two adjacent authoritative frames. Intra-day revisions replace the
// earlier forecast. A gap in observations never becomes several days of
// fabricated arrears. "Repeated" is a district condition, not an attribution
// to a particular family, and no unmet meal is charged or owed.
export function compileHouseholdSupply(settlements){
 const project=compileHouseholdDemand(settlements);
 return function compare({current,previous=null,move=null}={},authority){
  const before=previous?observe(project,previous,null,authority):null;
  check(!move||before,'prior-market-required');
  const relocation=move?{before:previous.lifecycle,intent:move.intent,receipt:move.receipt}:null;
  const today=observe(project,current,relocation,authority);
  let interval='initial';
  if(before){
   check(before.epoch===today.epoch&&before.marketVersion<=today.marketVersion&&before.revision<=today.revision&&
    before.worldMs<=today.worldMs,'stale-supply-snapshot');
   if(before.marketVersion===today.marketVersion){
    check(before.worldMs===today.worldMs&&before.revision===today.revision&&
     JSON.stringify(previous.grant)===JSON.stringify(current.grant)&&
     JSON.stringify(before.signals)===JSON.stringify(today.signals),'conflicting-supply-observation');
    interval='unchanged';
   }else interval=today.day===before.day?'same-day':today.day===before.day+1?'next-day':'observation-gap';
  }
  const prior=new Map(before?.signals.map(d=>[d.districtId,d]));
  const districts=today.signals.map(d=>{
   const old=prior.get(d.districtId),change=old?d.residents-old.residents:0;
   const expected=d.districtId===today.relocation?.fromDistrict?-today.relocation.people:
    d.districtId===today.relocation?.toDistrict?today.relocation.people:0;
   check(change===expected,'unverified-district-transfer');
   return {...d,change,restockChange:old?d.restock-old.restock:null,
    repeatedShortage:interval==='next-day'&&old.restock>0&&d.restock>0,
    repeatedBudgetGap:interval==='next-day'&&old.overBudget>0&&d.overBudget>0};
  });
  const totals=Object.fromEntries(['residents','modeledHouseholds','modeledWorkers','stock','supplied','unknown','closed','overBudget','restock','change']
   .map(k=>[k,total(districts,k)]));
  check(totals.change===0&&totals.residents===today.population,'population-not-conserved');
  return {formal:false,projectionOnly:true,orders:0,charges:0,interval,epoch:today.epoch,day:today.day,
   revision:today.revision,marketVersion:today.marketVersion,relocation:today.relocation??null,totals,districts};
 };
}
