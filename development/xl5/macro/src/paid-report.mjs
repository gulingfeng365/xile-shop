// One verified 30-game-day attendance window, valued only once in the
// isolated #26 base period. No claim that the two calendars are identical.
import {withEngine,pin} from './engine.mjs';
import {adaptEngine} from './overlay.mjs';
import {calibration,check,sum} from './calibration.mjs';
import {initialize,positions,prepareOrders,shocks} from './orders.mjs';
import {monthAccounts} from './accounts.mjs';
import {bindAttendance,verifyWorkTotals} from './work-bridge.mjs';
import {sources} from './liquidity.mjs';
import {readPaidMonth} from '../fixtures/paid-month.mjs';
import {lifePin,monthEnd} from '../fixtures/life-sample.mjs';
import {exposure} from './paid-households.mjs';
import {minor} from './firm-inputs.mjs';

export function closeAttendance(ctx,p,receipt,verify,onClosed){
  const state=initialize(ctx.initial(),p),economy=state.economy;
  bindAttendance(economy,p,receipt,verify);
  const opts=prepareOrders(economy,shocks.baseline);
  const {state:next,periods}=ctx.api.advanceNationalState(state,ctx.clock(0),opts);
  check(periods.length===1&&ctx.api.validateEconomy(next.economy).ok,'attendance month rejected');
  const {leaves,cities,states,country}=monthAccounts(state,next,p,ctx.api);
  const q=next.economy.xl5,flow=q.flows;
  verifyWorkTotals(leaves,receipt);
  const firms=Object.values(next.economy.enterprises),bins=new Map();
  for(const e of firms){
    const r=e.xl5.receipt;
    const tally=bins.get(e.industry)??{industry:e.industry,firms:0,wage:0,cashBefore:0,cashAfter:0,
      grossOutput:0,material:0,cashDue:0,revenue:0,profit:0,distribution:0,losses:0,failures:0,
      costTimingGap:0,wageTimingGap:0,shortfall:0,shifts:0,costsUncovered:0,wagesUncovered:0,
      ...Object.fromEntries(sources.map(k=>[k,0]))};
    tally.firms++;
    for(const key of ['wage','grossOutput','material','cashDue','revenue','profit','distribution','costTimingGap',
      'wageTimingGap','shortfall'])tally[key]+=r[key];
    for(const [i,key] of sources.entries())tally[key]+=r.collected[i];
    tally.cashBefore+=minor(economy.enterprises[e.id].cash);
    tally.cashAfter+=minor(e.cash);
    tally.losses+=Number(r.profit<0);tally.failures+=Number(r.failed);
    tally.costsUncovered+=Number(r.costTimingGap>0);tally.wagesUncovered+=Number(r.wageTimingGap>0);
    tally.shifts+=e.xl5.work.shifts;
    bins.set(e.industry,tally);
  }
  const industries=[...bins.values()];
  for(const k of sources)check(sum(industries,r=>r[k])===flow[k],'buyer mismatch');
  check(sum(industries,r=>r.wage)===receipt.gross&&sum(industries,r=>r.shifts)===receipt.shifts&&
    flow.wages===receipt.gross&&positions(next.economy)===positions(economy),'payment mismatch');
  const saved=ctx.api.createNationalCheckpoint(next);
  const restored=ctx.api.restoreNationalCheckpoint(JSON.parse(JSON.stringify(saved)));
  const repeat=ctx.api.advanceNationalState(restored,ctx.clock(0));
  check(repeat.replayed&&!repeat.periods.length&&repeat.state.revision===next.revision&&
    JSON.stringify(repeat.state.economy.xl5)===JSON.stringify(q),'repeated payroll');
  if(onClosed)onClosed({economy,next:next.economy,worldMs:ctx.clock(0).worldMs});
  const citiesPaid=cities.map(({id,name,employed,wageShifts,payroll,profit,nominal,exits,gap})=>
    ({id,name,employed,wageShifts,payroll,profit,nominal,exits,gap}));
  return {restored:true,clock:next.lastPeriodKey,industries,flow,country,cities:citiesPaid,
    states:states.length,scope:'sector attribution estimated from district totals'};
}

export async function paidReport(repo,scratch){
  const data=await readPaidMonth(repo,scratch);
  const {receipt,statistics,days}=data;
  return withEngine(async ctx=>{
    const p=await calibration(ctx.source);
    check(receipt.digest===monthEnd&&receipt.month===1,'unverified month');
    const firms=closeAttendance(ctx,p,receipt,data.verify);
    const households=[false,true].map(withSurplus=>exposure(data,firms.flow,p.cities,{withSurplus}));
    for(const q of households){
      const towns=new Map(q.cities.map(r=>[r.id,r]));
      for(const c of firms.cities)check(c.payroll===towns.get(c.id).gross,'city payroll');
      check(q.all.workers===receipt.payees&&q.all.people===receipt.population,'household employment');
    }
    return {formal:false,scope:'nationwide synthetic sensitivity',reference:lifePin,calibration:pin,
      unit:'cent-v2',days,receipt,statistics,firms,households};
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await paidReport(...process.argv.slice(2)),null,2));
