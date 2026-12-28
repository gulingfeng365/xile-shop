import {withEngine,pin,seed} from './engine.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const sum=(rows,key)=>rows.reduce((s,e)=>s+e[key],0);
export function diagnosis(e){
  const sales=e.price*Math.min(e.capacity/e.employees,e.productivity);
  const valueAdded=sales*(1-e.unitCost);
  return {outputPerWorker:e.productivity,capacityPerWorker:e.capacity/e.employees,price:e.price,
    intermediateFraction:e.unitCost,sales,valueAdded,wage:e.wage,marginBeforeOverhead:valueAdded-e.wage,
    unitsForWages:e.wage/(e.price*(1-e.unitCost)),viableBeforeOverhead:valueAdded>=e.wage};
}
export function reproduce({api,initial,clock,source},resumeAfter=0){
  let state=initial();
  const firms=state=>Object.values(state.economy.enterprises);
  const probe=diagnosis(firms(state)[0]);
  const original=new Map(firms(state).map(e=>[e.id,e]));
  const focus=source.districts.filter(d=>['银杏区','鹭浦区','日港区'].includes(d.name));
  assert.equal(focus.length,3);
  const rows=[],trace=[];
  for(let i=0;i<12;i++){
    if(i&&i===resumeAfter)state=api.restoreNationalCheckpoint(api.createNationalCheckpoint(state));
    const opening=firms(state);
    const {state:next,periods}=api.advanceNationalState(state,clock(i));
    assert.equal(periods.length,1);
    const replay=api.advanceNationalState(next,clock(i));
    assert.ok(replay.replayed&&replay.periods.length===0&&replay.state.revision===next.revision);
    state=next;
    const {periodKey,gdp,employment}=api.economySummaryTables(state.economy);
    const districtGDP=new Map(gdp.filter(r=>r.level==='region').map(r=>[r.id,r.nominalGdp]));
    const employmentRows=new Set(employment.filter(r=>r.level==='region').map(r=>r.id));
    const end=firms(state),failed=end.filter(e=>e.status==='bankrupt').length;
    const {nominalGdp,realGdp,cpi,payroll}=state.economy.indicators;
    const missing=source.districts.filter(d=>!districtGDP.has(d.id));
    const closed=new Set(opening.filter(e=>e.status==='active').map(e=>e.region));
    for(const d of missing)assert.ok(!closed.has(d.id),'unexplained missing region '+d.id);
    rows.push({periodKey,nominalGdp,realGdp,cpi,closingPayroll:payroll,employment:sum(end,'employees'),
      profit:end.reduce((n,e)=>n+(e.lastPeriodKey===periodKey?e.lastProfit:0),0),failed,
      newFailures:failed-(rows.at(-1)?.failed??0),missingGdpDistricts:missing.map(d=>d.id),
      missingJobs:296-employmentRows.size,receipt:periods[0].stateHash});
    for(const d of focus){
      const entities=end.filter(e=>e.region===d.id);
      assert.equal(entities.length,4);
      trace.push({periodKey,id:d.id,name:d.name,reportedGdp:districtGDP.get(d.id)??null,
        payrollRow:employmentRows.has(d.id),reason:districtGDP.has(d.id)?null:'all-bankrupt-before-month',
        firms:entities.map(e=>{
          const o=original.get(e.id),settled=e.lastPeriodKey===periodKey;
          return {sector:e.industry,startWorkers:o.employees,startCashPerWorker:o.cash/o.employees,
            salaryRate:e.wage,cumulativeWages:e.lifetimePayroll,stock:e.inventory,cash:e.cash,debt:e.debt,equity:e.equity,
            lossMonths:e.negativePeriods,status:e.status,settled,profit:settled?e.lastProfit:null};
        })});
    }
  }
  return {schema:'xl5_macro_original_v1',scope:'candidate',pin,seed,period:'month UTC+08',currency:'联邦币',
    openingPopulation:25000000,enterprises:original.size,probe,annualNominal:sum(rows,'nominalGdp'),rows,trace};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log(JSON.stringify(await withEngine(ctx=>reproduce(ctx)),null,2));
}
