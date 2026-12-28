import reference from './poland-na.json' with {type:'json'};
import {withEngine,pin,seed} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {calibration,sectorKeys,sum,check,payroll} from '../src/calibration.mjs';
import {productionInputs,localTechnology} from '../src/pl-technology.mjs';
import {minor} from '../src/firm-inputs.mjs';
import {forecast} from './earnings.mjs';

export async function annualPlan(source,year=2025){
  const inputs=productionInputs(reference.years[year].rows);
  const p=await calibration(source,'joint',(id,efficiency,local)=>localTechnology(inputs[id],efficiency,local));
  return {p,inputs};
}
export function industryView(before,state,row){
  const firms=Object.values(state.economy.enterprises).filter(e=>e.lastPeriodKey===state.lastPeriodKey);
  const buckets=sectorKeys.map(id=>{
    const all=firms.filter(e=>e.industry===id).map(e=>e.xl5.receipt);
    const fields=['grossOutput','material','baseOutput','baseInputs','wage','revenue','profit','workers','limit','output','sales','loss','closing'];
    const s=Object.fromEntries(fields.map(k=>[k,sum(all,r=>r[k])]));
    return {id,...s,active:all.filter(r=>!r.failed).length,exits:all.filter(r=>r.failed).length,
      losses:all.filter(r=>r.profit<0).length,basic:s.grossOutput-s.material,real:s.baseOutput-s.baseInputs};
  });
  check(sum(buckets,s=>s.basic)===row.nominal&&sum(buckets,s=>s.real)===row.real&&
    sum(buckets,s=>s.wage)===row.payroll&&sum(buckets,s=>s.profit)===row.profit,'industry accounts');
  row.sectors=buckets;
  const f=state.economy.xl5.flows;
  row.public=f.publicPurchases;row.stockChange=f.stockMaterials+f.stockFinished;
  check(row.paid+row.public+row.capital+row.stockChange===row.nominal,'industry uses');
  if(before.economy.xl5.openingTaxBudget!==undefined){
    row.estimatedTaxBudget=before.economy.xl5.openingTaxBudget;
    row.paidCorporateTax=f.taxes;
    row.ordersBySource=f.orders;row.inflowBySource=f.inflows;
    row.balances=f.closing;
  }
  if(f.month===1)row.sources={opening:before.economy.xl5.balances,cash:sum(Object.values(before.economy.enterprises),e=>minor(e.cash))};
}
export function plannedSectors(p){
  return sectorKeys.map(id=>{
    const rows=p.rows.filter(r=>r.industry===id);
    const units=q=>Math.floor(q.workers*q.productivity);
    return {id,workers:sum(rows,r=>r.workers),seats:sum(rows,r=>r.seats),output:sum(rows,units),
      gross:sum(rows,q=>units(q)*q.price),material:sum(rows,q=>units(q)*q.input),
      payroll:sum(rows,q=>payroll(q,q.workers)),reserve:sum(rows,q=>q.reserve)};
  });
}
export async function industryTrial(months,shock,policy){
  return withEngine(async ctx=>{
    const {p,inputs}=await annualPlan(ctx.source);
    const start=plannedSectors(p);
    const trial=forecast(ctx,p,policy,months,shock,industryView);
    return {formal:false,pin,seed,unit:'cent-v2',report:'industry-hours',year:2025,inputs,start,trial};
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await industryTrial(Number(process.argv[2]),
  process.argv[3]||'baseline',process.argv[4]||'staged'),null,2));
