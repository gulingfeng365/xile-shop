// Mutually exclusive forecasts on #26. A funded capital order is not
// issued to a person. No account or company is created here.
import {withEngine,pin,seed} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {calibration,check,sum} from '../src/calibration.mjs';
import {businessFunding,initialize,positions,prepareOrders,shocks} from '../src/orders.mjs';
import {monthAccounts} from '../src/accounts.mjs';
import {samplePrices} from '../src/indicators.mjs';
import {digest} from '../src/simulation.mjs';

export function snapshot(before,state,p,api){
  const {country:c,leaves,cities,states}=monthAccounts(before,state,p,api);
  const eco=state.economy,q=eco.xl5,f=q.flows;
  const rows=Object.values(eco.enterprises).filter(e=>e.lastPeriodKey===state.lastPeriodKey).map(e=>e.xl5.receipt);
  check(api.validateEconomy(eco).ok&&positions(eco)===q.openingNet&&f.expenditure===c.nominal&&
    f.householdSurplus===0&&f.disposable===f.wages-f.deductions+f.returns&&
    f.closing[0]===f.opening[0]+f.disposable-f.consumption&&
    f.heldBack+f.distribution===sum(rows,r=>r.availableProfit)&&f.distribution===c.drawn&&
    f.consumption<=f.orders[0]&&f.orders[0]<=f.opening[0]&&
    leaves.length===296&&cities.length===63&&states.length===12,'funding close');
  const fields=['period','people','employed','hires','losses','active','exits','nominal','real','sales','payroll',
    'profit','cash','debt','gap','stock'];
  const cityDigest=digest(cities);
  return {...Object.fromEntries(fields.map(k=>[k,c[k]])),cityDigest,priceIndex:samplePrices(p,state).index,
    lossMaking:rows.filter(r=>r.profit<0).length,preSalesWageGap:sum(rows,r=>r.wageTimingGap),
    opening:f.opening[0],income:f.disposable,orders:f.orders[0],paid:f.consumption,closing:f.closing[0],
    ...(f.projects?{projects:f.projects}:{}),
    capital:f.investment,held:f.heldBack,transferred:f.distribution,unfilled:f.orders[0]-f.consumption};
}

export function restored(ctx,state,index){
  const checkpoint=ctx.api.createNationalCheckpoint(state);
  const back=ctx.api.restoreNationalCheckpoint(JSON.parse(JSON.stringify(checkpoint)));
  const again=ctx.api.advanceNationalState(back,ctx.clock(index));
  check(again.replayed&&!again.periods.length&&state.revision===again.state.revision&&
    digest(state.economy)===digest(again.state.economy),'replayed orders');
  return back;
}

export function forecast(ctx,p,policy,length,shock='baseline',observe=null){
  check([3,12,24,120].includes(length)&&Object.hasOwn(shocks,shock),'unsupported trial');
  let state=initialize(ctx.initial(),p);
  businessFunding(state.economy,policy);
  const initial=state.economy.xl5.initialPlans??0;
  const months=[],recovered=[];
  for(let i=0;i<length;i++){
    const options=prepareOrders(state.economy,shocks[shock]);
    const result=ctx.api.advanceNationalState(state,ctx.clock(i),options);
    check(result.periods.length===1&&result.state.revision===state.revision+1,'period count');
    const row=snapshot(state,result.state,p,ctx.api);
    if(observe)observe(state,result.state,row);
    if(i)check(months.at(-1).closing===row.opening,'lost household carry');
    if(row.projects)check(row.projects.previous===(months.at(-1)?.projects.carry??initial),'lost project plan');
    months.push(row);
    state=result.state;
    if(i===0||i===5||i%12===11||i===length-1){
      state=restored(ctx,state,i);recovered.push(i+1);
    }
  }
  const annual=[];
  for(let m=12;m<=months.length;m+=12){
    const year=months.slice(m-12,m),end=year.at(-1);
    const flows=['nominal','real','payroll','profit','income','paid','capital','held','transferred','gap','exits'];
    annual.push({year:end.period.slice(0,4),...Object.fromEntries(flows.map(k=>[k,sum(year,r=>r[k])])),
      active:end.active,employed:end.employed,closing:end.closing,index:end.priceIndex});
  }
  return {policy,shock,recovered,annual,months};
}
export async function report(policies=['retain','invest']){
  return withEngine(async ctx=>{
    const p=await calibration(ctx.source);
    const trials=[];
    for(const mode of policies){
      for(const [months,shock] of [[120,'baseline'],[24,'distress']]){
        const run=forecast(ctx,p,mode,months,shock);
        trials.push(run);
        console.error(mode,shock,JSON.stringify(run.annual.at(-1)));
      }
    }
    return {formal:false,kind:'funded-orders-forecast',pin,seed,unit:'cent-v2',assumedShifts:44,trials};
  },adaptEngine);
}
if(import.meta.main){
  check(process.argv.length===2||process.argv.length===3&&process.argv[2]==='staged','unknown forecast');
  console.log(JSON.stringify(await report(process.argv[2]?['staged']:undefined),null,2));
}
