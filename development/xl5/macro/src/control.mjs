// Run the untouched #26, then express the *same* receipts in alternative
// denominations. Never feed rebased money back through a nominal demand
// formula. Its units / money bug is one of the failures under investigation.
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {withEngine,pin,seed} from './engine.mjs';
import {check,sum} from './calibration.mjs';
import {shocks} from './orders.mjs';

const micros=x=>{
  const v=Math.round(1e6*x);
  check(Number.isSafeInteger(v)&&Math.abs(v/1e6-x)<1e-6,'control precision');
  return BigInt(v);
};
const money=['nominal','real','sales','payroll','profit','tax','debt','cash','equity','wage','basket'];
const quote=(n,factor)=>String(n*BigInt(factor));
export function denomination(row,factor){
  check([1,10,100].includes(factor),'invalid scale');
  const result={...row,factor};
  for(const key of money){
    check(typeof row[key]==='bigint','control metric');
    result[key]=quote(row[key],factor);
    check(BigInt(result[key])/BigInt(factor)===row[key],'reversibility');
  }
  const ratio=(a,b)=>BigInt(result[b])>0?Number(result[a])/Number(result[b]):null;
  result.wageShare=ratio('payroll','nominal');
  result.wageBaskets=ratio('wage','basket');
  check(BigInt(result.wage)*row.basket===row.wage*BigInt(result.basket)&&
    BigInt(result.payroll)*row.nominal===row.payroll*BigInt(result.nominal),'relative prices changed');
  return result;
}
function options(state,month,scenario){
  const s=shocks[scenario];
  if(month<s.start||month>s.end)return {};
  // The original model has one household-driven demand stream and
  // no separate public, capital or intermediate purchase budgets.
  const sectors=Object.values(state.economy.industries);
  const total=sum(sectors,r=>r.demandWeight);
  const desired=Math.round(sum(state.city.regions,d=>d.population)*(state.economy.households.avgWage||12)*.65);
  return {demandByIndustry:Object.fromEntries(sectors.map(r=>[r.id,desired*r.demandWeight/total*s.demand/10000]))};
}

export function controlSeries({api,clock,initial},scenario='baseline',target=120){
  check(['baseline','demand'].includes(scenario)&&Number.isInteger(target)&&target>=1&&target<=120,'control options');
  const started=performance.now(),rows=[],performanceRows=[],demandTrace=[];
  let state=initial(),lastActive=1184;
  for(let i=1;i<=target;i++){
    const prior=state.economy.enterprises,sample=clock(i-1),args=options(state,i,scenario);
    const previous=sum(Object.values(state.economy.industries),q=>q.demand);
    const result=api.advanceNationalState(state,sample,args);
    state=result.state;
    check(result.periods.length===1&&state.lastPeriodKey===sample.periodKey,'missing original close');
    const all=Object.values(state.economy.enterprises),period=state.lastPeriodKey;
    const closed=all.filter(e=>e.lastPeriodKey===period);
    check(closed.length===lastActive&&all.length===1184,'unexplained missing firm');
    if(args.demandByIndustry){
      const demand=Object.values(state.economy.industries);
      demandTrace.push({period,requested:sum(Object.values(args.demandByIndustry),x=>x),
        smoothed:sum(demand,x=>x.demand),previous});
    }
    const active=all.filter(e=>e.status==='active').length,exits=lastActive-active;
    const total=(rows,fn)=>rows.reduce((s,e)=>s+micros(fn(e)),0n);
    const paid=k=>closed.reduce((s,e)=>s+micros(e[k])-micros(prior[e.id][k]),0n);
    const {nominalGdp,realGdp,cpi,employment}=state.economy.indicators;
    const reporting=new Set(closed.map(e=>e.region));
    check(reporting.size||(!lastActive&&!nominalGdp&&!realGdp),'control GDP missing');
    const row={period,active,exits,employed:employment,nominal:micros(nominalGdp),real:micros(realGdp),
      sales:paid('lifetimeRevenue'),profit:total(closed,e=>e.lastProfit),payroll:paid('lifetimePayroll'),
      tax:paid('lifetimeTaxes'),debt:total(all,e=>e.debt),cash:total(all,e=>e.cash),equity:total(all,e=>e.equity),
      wage:micros(12),basket:micros(106),producerIndex:closed.length?cpi:null,
      districtsOperating:reporting.size,receipt:result.periods[0].stateHash};
    rows.push([1,10,100].map(f=>denomination(row,f)));
    lastActive=active;
    if([1,6,12,60,120,target].includes(i)){
      const again=api.advanceNationalState(state,sample,args);
      check(again.replayed&&!again.periods.length&&again.state.revision===state.revision,'control replay');
      const perf={i,period,active,elapsedMs:Math.round(performance.now()-started),peakRssKiB:process.resourceUsage().maxRSS};
      performanceRows.push(perf);
      if(target===120)console.error(JSON.stringify(perf));
    }
  }
  return {schema:'xl5_macro_control_v1',pin,seed,scenario,unit:'millionth of stated denomination, integer strings',
    scope:'unmodified candidate, no direct sales observation',rows,performanceRows,...(demandTrace.length?{demandTrace}:{})};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(await withEngine(ctx=>controlSeries(ctx,process.argv[2]||'baseline',Number(process.argv[3]||120)))));
