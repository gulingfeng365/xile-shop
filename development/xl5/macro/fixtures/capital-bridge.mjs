// Decompose the change in funded capital orders (NOT GDP) under the
// original cashOrder schedule. Intermediate amounts below explain a
// difference. They never change a budget, transfer, balance or receipt.
import {withEngine,pin} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {annualPlan} from './industry.mjs';
import {forecast} from './earnings.mjs';
import {add} from '../src/money.mjs';
import {cashOrder} from '../src/orders.mjs';
import {check,sum} from '../src/calibration.mjs';

export function trace(before,state){
  const q=before.economy.xl5,f=state.economy.xl5.flows;
  const [household,material,government,capital]=f.paid;
  check(f.inflows[3]===f.fixed+f.interest+f.distribution&&f.inflows[2]===f.taxes+f.deductions-f.returns&&
    f.inflows[0]===f.wages-f.deductions+f.returns&&f.inflows[1]===f.materials,'buyer cash trace');
  check(f.orders[3]===cashOrder(f.opening[3],q.inflows[3],3)&&capital<=f.orders[3],'order trace');
  return {period:state.lastPeriodKey,...(f.month===1&&q.openingTaxBudget!==undefined?
    {taxBudget:q.openingTaxBudget}:{}),opening:f.opening[3],previous:q.inflows[3],orders:f.orders[3],
    paid:capital,unfilled:f.orders[3]-capital,credits:f.inflows[3],closing:f.closing[3],
    profit:f.profits,fixed:f.fixed,interest:f.interest,tax:f.taxes,held:f.heldBack,transferred:f.distribution,
    notAvailable:f.profits-f.heldBack-f.distribution,government,publicCredits:f.inflows[2],
    personalCharges:f.deductions,returned:f.returns,household,material};
}
export function bridge(a,b,prior=null){
  // At opening compare the tax actually paid to the existing budget. In
  // subsequent periods compare earnings, tax and reserves to the previous
  // close. Never treat all tax as new every month.
  const planned=a.taxBudget??0;
  check(!prior||prior.credits===a.previous&&prior.closing===a.opening&&!planned,'wrong prior budget');
  for(const q of [a,b,...(prior?[prior]:[])]){
    check(q.orders===cashOrder(q.opening,q.previous,3)&&q.orders===q.paid+q.unfilled&&
      q.closing===q.opening-q.paid+q.credits&&q.credits===q.fixed+q.interest+q.transferred&&
      q.profit===q.held+q.transferred+q.notAvailable,'unreconciled record');
  }
  check(b.previous===a.credits&&a.closing===b.opening&&a.closing===a.opening-a.paid+a.credits,'broken capital chain');
  const normal=a.previous;
  // Replace one component of the *flow* at a time at unchanged orders
  // and payments from period one. The path also accounts for cent rounding.
  const pretax=q=>add(q.profit,q.fixed,q.interest,q.tax);
  const values={replenishment:0,production:(prior?pretax(prior):add(normal,planned))-pretax(a),
    tax:a.tax-(prior?.tax??planned),unavailable:a.notAvailable-(prior?.notAvailable??0),
    deferred:a.held-(prior?.held??0)};
  let previous=a.orders,receipts=normal;
  const impact={};
  for(const [key,value] of Object.entries(values)){
    receipts-=value;
    const next=cashOrder(a.opening-a.paid+receipts,receipts,3);
    impact[key]=previous-next;previous=next;
  }
  impact.unfilled=b.unfilled-a.unfilled;
  const decline=a.paid-b.paid;
  check(receipts===a.credits&&previous===b.orders&&sum(Object.values(impact),v=>v)===decline,'capital attribution');
  return {decline,orderDecline:a.orders-b.orders,impact};
}
export async function audit(policies=['staged','continuing','operating']){
  return withEngine(async ctx=>{
    const {p}=await annualPlan(ctx.source);
    const scenarios=[];
    for(const policy of policies){
      const flows=[];
      const t=forecast(ctx,p,policy,policy==='operating'?12:3,'baseline',(a,b)=>flows.push(trace(a,b)));
      scenarios.push({policy,flows,link:bridge(flows[0],flows[1]),
        later:flows.slice(2).map((r,i)=>bridge(flows[i+1],r,flows[i])),employment:t.months.map(m=>m.employed)});
    }
    return {formal:false,unit:'cent-v2',pin,scenarios};
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await audit(),null,2));
