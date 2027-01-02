// Replay exactly once per supplied 30-day close. Keep resident-level
// arrays in memory. Only anonymous city and nationwide totals leave here.
import {withEngine,pin,seed} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {calibration,check} from '../src/calibration.mjs';
import {initialize,businessFunding,prepareOrders,shocks} from '../src/orders.mjs';
import {planPurchases} from '../src/funded-families.mjs';
import {bindAttendance,verifyWorkTotals} from '../src/work-bridge.mjs';
import {monthAccounts} from '../src/accounts.mjs';
import {basePrices} from '../src/basket.mjs';
import {samplePrices} from '../src/indicators.mjs';
import {prorate} from '../src/money.mjs';
import {readPaidMonth} from './paid-month.mjs';
import {annualPlan} from './industry.mjs';
import {snapshot,restored} from './earnings.mjs';
import {payPeriod} from './life-sample.mjs';

function quotes(p,last){
  if(!last)return p.cities;
  return p.cities.map(c=>{
    const q={...c.quotes};
    // The known last sale index moves the next cycle's necessities.
    // No household tenure file: market rent stays a separate stress.
    for(const key of ['food','goods','utilities','transport','communications']){
      check(last[key]>0,'missing previous price');
      q[key]=prorate(q[key],last[key],basePrices[key]);
    }
    return {...c,quotes:q};
  });
}
export async function quarter(repo,paths,policies=['retain','invest'],bank=null){
  if(bank)check(policies.length===1,'independent bank replay');
  check(paths.length>0&&paths.length<=3&&new Set(paths).size===paths.length,'quarter inputs');
  return withEngine(async ctx=>{
    const operating=policies.includes('operating');
    check(!operating||policies.length===1,'distinct production assumptions');
    const p=operating?(await annualPlan(ctx.source)).p:await calibration(ctx.source);
    const runs=policies.map(policy=>{
      const state=initialize(ctx.initial(),p);
      businessFunding(state.economy,policy);
      return {state,carry:null,last:null,policy,months:[]};
    });
    for(const [i,path] of paths.entries()){
      const data=await readPaidMonth(repo,path,{month:i+1,lastDuty:true});
      const {receipt,verify,statistics}=data;
      const period=payPeriod(i+1);
      for(const run of runs){
        const {state,carry,months}=run;
        const eco=state.economy;
        check(eco.periodIndex===i&&receipt.digest===period.digest,'unexpected month');
        const plan=planPurchases(data,quotes(p,run.last),eco.xl5.balances[0],carry);
        bindAttendance(eco,p,receipt,verify);
        const opts=prepareOrders(eco,shocks.baseline,plan.limit);
        const res=ctx.api.advanceNationalState(state,ctx.clock(i),opts);
        const next=res.state;
        check(res.periods.length===1&&state.revision+1===next.revision,'duplicate month');
        const accounts=monthAccounts(state,next,p,ctx.api);
        verifyWorkTotals(accounts.leaves,receipt);
        const firms=snapshot(state,next,p,ctx.api);
        const flows=next.economy.xl5.flows;
        const audit=bank?.begin(data,flows);
        const paid=plan.reconcile(flows,audit?.inspect);
        check(firms.payroll===receipt.gross&&firms.income===paid.report.total.income&&
          firms.closing===paid.report.total.closing&&firms.employed===receipt.active&&
          paid.report.total.people===receipt.population,'cash and attendance');
        const earnings={reference:period.revision,head:receipt.digest,prior:period.prior,shifts:receipt.shifts,
          employees:receipt.active,payees:receipt.payees,gross:receipt.gross,...statistics};
        if(audit)await audit.check({period:ctx.clock(i),before:eco,after:next.economy,households:paid.report});
        run.carry=paid.carry;
        run.state=restored(ctx,next,i);
        run.last=samplePrices(p,next).prices;
        months.push({firms,earnings,homes:paid.report});
        console.error(run.policy,i+1,receipt.gross,plan.limit,firms.orders,firms.paid,paid.report.total.shortHomes);
      }
    }
    return {formal:false,kind:'attendance-linked-cash-scenario',pin,seed,unit:'cent-v2',
      runs:runs.map(({policy,months})=>({policy,months}))};
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await quarter(process.argv[2],process.argv.slice(3)),null,2));
