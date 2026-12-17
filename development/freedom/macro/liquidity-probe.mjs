// Isolated counterfactual, not a money supply measure or a pricing authority.
// No wallet/ledger access. Inputs are disjoint synthetic aggregates in the
// economy fixture's currency unit and target period.
import {advanceMonth} from '../../macro/economy.mjs';
const amount=n=>Number.isSafeInteger(n)&&n>=0;
function checkedTotal(parts){
 let n=0;
 for(const x of parts){
  if(!amount(x)||!amount(n+x))throw new TypeError('invalid synthetic aggregate');
  n+=x;
 }
 return n;
}
export function compareLiquidity(state,{periodKey,arms,intendedByIndustry}){
 if(typeof periodKey!=='string'||!periodKey||!Array.isArray(arms)||arms.length<2||arms.length>8)
  throw new TypeError('invalid synthetic comparison');
 if(state.receipts?.['period:'+periodKey]||state.periodKey===periodKey)
  throw new Error('comparison requires an open model period');
 const ids=Object.keys(state.industries);
 if(!intendedByIndustry||Object.keys(intendedByIndustry).length!==ids.length||
    ids.some(id=>!Object.hasOwn(intendedByIndustry,id)))throw new Error('missing synthetic sector intention');
 const planned=checkedTotal(ids.map(id=>intendedByIndustry[id]));
 const names=new Set();
 return arms.map(arm=>{
  if(arm?.source!=='synthetic' || arm.periodKey!==periodKey || arm.currency!==state.currency ||
     arm.currencyUnit!==state.currencyUnit || typeof arm.name!=='string'||!arm.name||names.has(arm.name))
   throw new Error('synthetic period, currency or label mismatch');
  names.add(arm.name);
  // No reserved money, existing billings, or transfers are themselves demand.
  const available=checkedTotal([arm.wallet,arm.checkoutDeposit]);
  checkedTotal([arm.bankReserve]);
  const budgetScale=planned>0?Math.min(1,available/planned):0;
  const demandByIndustry=Object.fromEntries(ids.map(id=>[id,intendedByIndustry[id]*budgetScale]));
  const next=advanceMonth(state,{periodKey,demandByIndustry});
  const modeledReceipt=next.receipts['period:'+periodKey].summary;
  return {name:arm.name,spendable:available,
   demand:Object.fromEntries(ids.map(id=>[id,next.industries[id].demand])),
   priceIndices:Object.fromEntries(ids.map(id=>[id,next.industries[id].priceIndex])),
   firms:Object.fromEntries(Object.entries(next.enterprises).map(([id,e])=>[id,{price:e.price,inventory:e.inventory,wage:e.wage,capacity:e.capacity}])),
   cpi:next.indicators.cpi,recordedSales:modeledReceipt.recordedSales};
 });
}
