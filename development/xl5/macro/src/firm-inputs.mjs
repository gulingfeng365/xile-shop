// Called only by the pinned temporary #26 copy. The inherited monthly
// scheduler, firm register, sector loop, hiring bound, losses, debt and
// bankruptcy decisions stay in #26. Monetary receipts below are in cents.
import {add,prorate,requireInt} from './money.mjs';
import {payroll,check,bps,rate,clamp,sectors} from './calibration.mjs';

export function minor(value){
  const n=Math.round(value*100);
  check(Number.isSafeInteger(n)&&Math.abs(value)<2**45&&n/100===value,'non-cent bridge '+value);
  return n;
}
export function orderPlan(e,demand){
  const z=e.xl5;
  const forecast=Math.max(0,demand/Math.max(.01,e.price)+z.targetStock-e.inventory);
  const caution=e.negativePeriods>0?Math.max(.83,1-.025*e.negativePeriods):1;
  return Math.min(e.capacity,forecast*caution);
}
export function stockQuote(e,output,sales){
  const z=e.xl5;
  const before=e.inventory+output;
  const unsold=before-sales;
  check(Number.isSafeInteger(unsold)&&unsold>=0,'negative stock');
  const loss=bps(unsold,sectors[e.industry].loss);
  const end=unsold-loss;
  const material=requireInt(output*z.input);
  const closingValue=before?prorate(add(z.stockValue,material),end,before):0;
  const change=closingValue-z.stockValue;
  const p=minor(e.price);
  const wage=payroll(z,e.employees);
  // No partial payroll from an arbitrary average. Use exact grade counts.
  e.wage=e.employees?wage/e.employees/100:e.wage;
  const r={workers:e.employees,opening:e.inventory,openingValue:z.stockValue,price:p,unitInput:z.input,
    grossOutput:output*p,baseOutput:output*z.price,baseInputs:output*z.baseInput,
    output,sales,loss,closing:end,closingValue,change,material,wage,revenue:sales*p,
    limit:Math.floor(Math.min(e.capacity,e.employees*e.productivity)),unitMargin:p-z.input};
  z.receipt=r;
  z.stockValue=closingValue;
  return r;
}

export function recordCosts(e,interestRateMonthly,taxRate){
  const z=e.xl5,r=z.receipt;
  const fixed=prorate(minor(e.fixedAssets),2,1000);
  const interest=prorate(minor(e.debt),Math.round(interestRateMonthly*12*10000),120000);
  const beforeTax=add(r.revenue,r.change,-r.material,-r.wage,-fixed,-interest);
  const tax=bps(Math.max(0,beforeTax),rate(clamp(e.taxRate??taxRate,0,1)));
  const profit=beforeTax-tax;
  const cash=add(minor(e.cash),profit,-r.change);
  Object.assign(r,{fixed,interest,tax,profit,shortfall:Math.max(0,-cash)});
  return {profit:profit/100,taxes:tax/100,interest:interest/100,cash:cash/100};
}

export function recordClosure(e){
  const z=e.xl5,r=z.receipt;
  r.failed=e.status==='bankrupt';
  r.estateStock=r.failed?r.closing:0;
  r.estateCash=r.failed?r.cashBeforeExit:0;
  r.distribution=r.failed?0:Math.min(Math.max(0,r.profit),Math.max(0,minor(e.cash)-z.reserve));
  e.cash=(minor(e.cash)-r.distribution)/100;
  if(r.failed)z.stockValue=0;
  // Clear stock and cash in the original bankruptcy handler. The separate
  // estate bridge records the displaced assets, without returning them
  // to active firms, buyers or the next period's GDP.
  return r;
}
export function sectorPressure(industry,firms){
  // Compare money against money at the current quote and normal staffed
  // capacity, not nominal spending against a count of physical units.
  const value=firms.reduce((s,e)=>s+e.xl5.normalUnits*e.price,0);
  const target=Math.max(1,value);
  return clamp((industry.demand-target)/target,-.65,.65);
}
