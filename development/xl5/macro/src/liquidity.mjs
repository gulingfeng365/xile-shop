// Cash bridge for the inherited #26 monthly close. Profit contains the
// change in stock. Stock is not cash and credit is not a customer payment.
import {requireInt,add,prorate} from './money.mjs';
import {allocate,check} from './calibration.mjs';
import manifest from '../manifest.json' with {type:'json'};
const rules=manifest.isolatedScenario.calculationRules.operatingCash;
export const sources=Object.freeze(['consumption','procurement','publicPurchases','investment']);
const bills=['wage','material','fixed','interest','tax'];
check(!rules.allowUnfundedRevenue&&rules.bankruptcy&&
  sources.join()===rules.reconcileSales.join()&&bills.join()===rules.reserveBeforeDistribution.join(),'cash rules');

export function operatingCash(opening,r){
  requireInt(opening);
  const due=add(...bills.map(key=>requireInt(r[key])));
  const unfinanced=add(opening,requireInt(r.revenue),-due);
  // Timings within a month are not observed. Report both the conservative
  // pre-collection need and the funded shortfall at the actual close.
  return {due,unfinanced,wagesBeforeReceipts:Math.max(0,r.wage-opening),
    costsBeforeReceipts:Math.max(0,due-opening),shortfall:Math.max(0,-unfinanced)};
}
export function payout(cash,minimum,r){
  requireInt(cash);requireInt(minimum);
  requireInt(r.profit,Number.MIN_SAFE_INTEGER);
  if(r.failed||r.shortfall||r.profit<=0)return 0;
  // Retain the greater of the planned buffer and a full current cycle
  // of bills. No transfer is made merely to fill an underfunded reserve.
  return Math.min(r.profit,Math.max(0,cash-Math.max(minimum,requireInt(r.cashDue))));
}

// Attribute settled sales, not placed orders. This is an estimated
// breakdown of anonymous aggregate cash pools, never merchant identities.
// Both payer and recipient margins must match down to the last cent.
export function attributeReceipts(rows,paid,orders,opening){
  check([paid,orders,opening].every(x=>Array.isArray(x)&&x.length===sources.length),'buyer dimensions');
  const remaining=paid.map((n,i)=>{
    check(requireInt(n)<=requireInt(orders[i])&&orders[i]<=requireInt(opening[i]),'unfunded order');
    return n;
  });
  let balance=add(...remaining);
  const allocation=[];
  for(const r of rows){
    const amount=requireInt(r.revenue);
    check(amount<=balance&&!Object.hasOwn(r,'collected'),'unfunded or repeated sale');
    const shares=amount?allocate(amount,remaining):remaining.map(()=>0);
    for(let i=0;i<remaining.length;i++)remaining[i]=requireInt(remaining[i]-shares[i]);
    balance-=amount;
    allocation.push(shares);
  }
  check(!balance&&remaining.every(x=>x===0),'payments without sales');
  for(const [i,r] of rows.entries())r.collected=allocation[i];
}

// A reservation is an internal plan, never a second asset. An earlier
// project can proceed only from surplus cash already there before sales,
// and under the current profit, payroll and liquidity limits. Unfunded
// plans lapse instead of becoming payables or implied loans.
export function stageProjects({opening,cash,minimum,previous,continuing=false},r){
  requireInt(opening);requireInt(previous);requireInt(r.cashDue);
  check(previous<=opening,'unfunded project plan');
  const floor=Math.max(minimum,r.cashDue);
  const eligible=payout(cash,minimum,r);
  const proposed=prorate(eligible,7,10);
  // Existing firms may have a capital plan for cash above one cycle
  // of mandatory bills. Settle it only AFTER actual sales, when the
  // entire planned buffer will still remain after the transfer.
  const committed=continuing?r.cashDue:floor;
  const released=Math.min(previous,proposed,Math.max(0,opening-committed));
  const heldBack=proposed-released,distribution=eligible-heldBack;
  const carry=Math.min(proposed,Math.max(0,cash-distribution-committed));
  const cancelled=add(previous,-released,proposed,-carry);
  check(cancelled>=0&&distribution>=0&&distribution<=eligible&&carry<=cash-distribution&&
    (!distribution||cash-distribution>=floor),'project funding');
  return {previous,proposed,released,carry,cancelled};
}
