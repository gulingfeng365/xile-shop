// A stock-flow bridge for the isolated engine's demandByIndustry hook.
// Buyers can only order against their carried balances. Material and
// capital purchases are distinct from household consumption. No official
// accounts, IOUs or policy writes are created.
import {allocate,bps,check,clamp,payroll,rate,sectors,sectorKeys,sum} from './calibration.mjs';
import {add,prorate,requireInt} from './money.mjs';
import {verifyWorkPeriod} from './work-bridge.mjs';
import {attributeReceipts} from './liquidity.mjs';
import {minor,costs} from './firm-inputs.mjs';

const firms=eco=>Object.values(eco.enterprises);
const useRates=[6700,8500,8000,9100]; // fraction of each cash pool normally spent
const total=m=>sum(m,x=>x);
const apportion=(n,w)=>n?allocate(n,w):w.map(()=>0);
export const positions=eco=>add(sum(firms(eco),e=>minor(e.cash)-minor(e.debt)),
  eco.xl5.estate,total(eco.xl5.balances));

export function initialize(state,params){
  const eco=state.economy,districts=new Map(params.districts.map(d=>[d.id,d]));
  check(eco.periodIndex===0&&state.history.length===0&&!eco.xl5,'non-opening initialization');
  const weights=Object.fromEntries(sectorKeys.map(id=>[id,0]));
  let payrollTotal=0,inputs=0;
  for(const plan of params.rows){
    const e=eco.enterprises[plan.id],s=sectors[plan.industry];
    check(e?.status==='active'&&e.region===plan.district&&e.industry===plan.industry,'firm join');
    const units=Math.floor(plan.workers*plan.productivity),stock=bps(units,s.stock);
    const wage=payroll(plan,plan.workers);
    const p=plan.price,stockValue=stock*plan.input;
    const z={...plan,baseInput:plan.input,normalUnits:units,stockValue,targetStock:stock,
      weight:units*p,lifetimeRevenue:0,lifetimePayroll:0,lifetimeTaxes:0,receipt:null};
    Object.assign(e,{employees:plan.workers,productivity:plan.productivity,capacity:plan.capacity,
      cash:plan.working/100,price:p/100,debt:plan.debt/100,wage:wage/plan.workers/100,
      unitCost:plan.input/p,inventory:stock,fixedAssets:plan.fixed/100,liabilities:plan.debt/100,
      assets:(plan.working+plan.fixed+stockValue)/100,equity:(plan.working+plan.fixed+stockValue-plan.debt)/100,xl5:z});
    weights[e.industry]+=units*p;
    payrollTotal+=wage;inputs+=plan.input*units;
  }
  const revenue=total(Object.values(weights));
  // One-off ordering buffers. The non-wage surplus is the remainder of
  // full-capacity reference sales after material and labour, not a GDP target.
  const normal=[bps(payrollTotal,9100),inputs,bps(payrollTotal,900),revenue-inputs-payrollTotal];
  check(normal.every(n=>n>=0),'opening demand imbalance');
  for(const s of Object.values(eco.industries)){
    s.demand=weights[s.id]/100;
    const group=firms(eco).filter(e=>e.industry===s.id);
    s.wage=s.previousWage=sum(group,e=>e.wage*e.employees)/sum(group,e=>e.employees);
    s.demandWeight=100*weights[s.id]/revenue;
  }
  eco.xl5={variant:params.variant,weights,normal,estate:0,inputStock:inputs*2,
    balances:normal.map((amount,i)=>prorate(amount,10000,useRates[i])),
    inflows:normal.slice(),flows:null};
  eco.xl5.openingNet=positions(eco);
  eco.households.avgWage=payrollTotal/params.employees/100;
  eco.households.disposableIncome=normal[0]/100;
  eco.households.consumption=normal[0]/100;
  // Preserve actual opening employment, with a small model labour buffer
  // above job capacity. Original 63% of working age can exclude incumbents.
  const pop=new Map(state.population.regions.map(r=>[r.id,r]));
  const salaries=new Map();
  for(const p of params.rows)salaries.set(p.district,(salaries.get(p.district)??0)+payroll(p,p.workers));
  for(const c of state.city.regions){
    const d=districts.get(c.id),p=pop.get(c.id),h=state.housing.regions[c.id];
    check(d&&h&&p&&d.residents===p.population,'district dimensions');
    const eligible=p.ageGroups['15-24']+p.ageGroups['25-44']+p.ageGroups['45-64'];
    const labour=Math.min(eligible,Math.ceil(d.jobs*1.035));
    check(labour>=d.employed,'employment exceeds working age');
    p.labour.participation=labour/eligible;p.labour.employment=d.employed/labour;
    c.medianRent=h.medianRent=d.rent/100;
    h.averageIncome=salaries.get(c.id)/d.employed/100;
    if(params.variant==='joint')h.medianPrice=params.cities.find(x=>x.id===d.city).sale45/100;
  }
  return state;
}

export const shocks=Object.freeze({
  baseline:{start:0,end:0,demand:10000,supply:10000,materials:10000},
  demand:{start:4,end:8,demand:7200,supply:10000,materials:10000},
  supply:{start:4,end:8,demand:10000,supply:6300,materials:12600},
  distress:{start:2,end:19,demand:1800,supply:5500,materials:15200}
});
// Without verified shareholder receipts, households cannot order from a
// corporate surplus. In the retention case the unassigned portion stays
// with the original firm. In the investment sensitivity it funds future
// capital orders only. Neither changes demand for the month just opened.
export function businessFunding(eco,policy){
  const s=eco.xl5;
  check(s?.variant==='joint'&&!s.funding&&!s.pending&&eco.periodIndex===0&&
    ['retain','invest','staged','continuing','operating'].includes(policy),'funding policy');
  const afterTax=policy==='operating',continuing=afterTax||policy==='continuing';
  let estimate=0;
  s.funding=continuing?'staged':policy;
  if(continuing)s.initialPlans=0;
  for(const e of firms(eco)){
    const z=e.xl5;
    z.funding=s.funding;
    if(continuing){
      // No new money or opening sales. Estimate outstanding project
      // intent from normal output and the ACTUAL opening cash. Interest
      // and taxes are charged and rechecked at the close before release.
      const due=add(payroll(z,z.workers),z.normalUnits*z.input,prorate(z.fixed,2,1000));
      const margin=Math.max(0,z.normalUnits*z.price-due);
      if(afterTax){
        const normal={revenue:z.normalUnits*z.price,material:z.normalUnits*z.input,wage:payroll(z,z.workers),change:0};
        const line=costs(e,normal,eco.policy.interestRateAnnual/12,eco.policy.incomeTaxRate);
        estimate=add(estimate,line.tax);
      }
      z.continuing=true;
      z.projectCarry=Math.min(Math.max(0,minor(e.cash)-due),bps(margin,7000));
      s.initialPlans=add(s.initialPlans,z.projectCarry);
    }
  }
  if(afterTax){
    // Estimate how the EXISTING buyer cash was split before the first
    // observed month. This is not a tax receipt, credit or public grant.
    for(const amounts of [s.normal,s.balances,s.inflows]){
      check(estimate<=amounts[3],'unfunded opening reclassification');
      amounts[2]=add(amounts[2],estimate);amounts[3]-=estimate;
    }
    s.openingTaxBudget=estimate;
    check(positions(eco)===s.openingNet,'opening tax reclassification');
  }
}

export function cashOrder(balance,previous,i){
  check(Number.isInteger(i)&&i>=0&&i<useRates.length,'buyer index');
  return Math.min(requireInt(balance),prorate(bps(balance,useRates[i])*7+requireInt(previous)*3,1,10));
}
export function prepareOrders(eco,shock,householdLimit=null){
  const s=eco.xl5;
  verifyWorkPeriod(eco);
  check(!s.pending&&positions(eco)===s.openingNet,'bad opening balances');
  const month=eco.periodIndex+1,active=month>=shock.start&&month<=shock.end;
  const apply=k=>active?shock[k]:10000;
  const values=s.balances.map((value,i)=>{
    const order=cashOrder(value,s.inflows[i],i);
    // A household demand cut carries unspent funds to future months.
    return bps(order,i===0||i===3?apply('demand'):10000);
  });
  if(s.funding){
    check(['retain','invest','staged'].includes(s.funding)&&firms(eco).every(e=>e.xl5.funding===s.funding),
      'inconsistent funding policy');
  }
  if(householdLimit!==null){
    check(s.funding&&requireInt(householdLimit)<=s.balances[0],'unsupported household limit');
    values[0]=Math.min(values[0],householdLimit);
  }
  const totalOrders=total(values);
  const budgets=apportion(totalOrders,sectorKeys.map(k=>s.weights[k]));
  const demandByIndustry=Object.fromEntries(sectorKeys.map((id,i)=>[id,budgets[i]/100]));
  const live=firms(eco).filter(e=>e.status==='active');
  const priceSignal=rate(clamp(eco.indicators.cpi/100,.6,1.6));
  let possibleInputs=0;
  for(const e of live){
    const z=e.xl5;
    const disruption=e.industry==='agriculture'||e.industry==='manufacturing';
    z.input=Math.max(1,bps(bps(z.baseInput,priceSignal),disruption?apply('materials'):10000));
    z.weight=z.normalUnits*z.price;
    const capacity=disruption?bps(z.capacity,apply('supply')):z.capacity;
    e.capacity=capacity;
    possibleInputs+=e.capacity*z.input;
    z.targetStock=bps(Math.min(z.normalUnits,capacity),sectors[e.industry].stock);
    z.receipt=null;
  }
  if(possibleInputs>s.inputStock){
    for(const e of live)e.capacity=Math.floor(e.capacity*(s.inputStock/possibleInputs));
  }
  s.pending={values,active,month};
  return {demandByIndustry,xl5HouseholdOrders:values[0]/100};
}

// Invoked once, inside the original period loop, before the fiscal, housing
// and household readers. Replaying a closed clock never enters this hook.
export function closeBuyers(eco){
  const q=eco.xl5,{values,active,month}=q.pending;
  check(eco.periodIndex===month,'settlement month');
  const receipts=[];
  const a={sales:0,output:0,materials:0,wages:0,taxes:0,fixed:0,interest:0,distribution:0,estate:0,shortfall:0,
    profits:0,exits:0,real:0};
  for(const e of firms(eco)){
    if(e.lastPeriodKey!==eco.periodKey)continue;
    const r=e.xl5.receipt;
    receipts.push(r);
    a.sales+=r.revenue;a.output+=r.grossOutput;a.materials+=r.material;
    a.wages+=r.wage;a.taxes+=r.tax;a.fixed+=r.fixed;a.interest+=r.interest;
    a.distribution+=r.distribution;a.estate+=r.estateCash;a.shortfall+=r.shortfall;
    a.profits+=r.profit;a.exits+=Number(r.failed);a.real+=r.baseOutput-r.baseInputs;
  }
  check(a.sales<=total(values),'sales exceed authorised orders');
  const paid=apportion(a.sales,values);
  attributeReceipts(receipts,paid,values,q.balances);
  const deductions=bps(a.wages,2000),returns=bps(deductions,5500);
  const householdSurplus=q.funding?0:bps(a.distribution,7000);
  if(q.funding){
    a.heldBack=sum(receipts,r=>requireInt(r.heldBack));
    if(q.funding==='staged'){
      a.projects=Object.fromEntries(['previous','proposed','released','carry','cancelled']
        .map(k=>[k,sum(receipts,r=>requireInt(r.project[k]))]));
      const d=a.projects;
      check(d.previous+d.proposed===d.released+d.carry+d.cancelled,'project balance');
    }
    check(receipts.every(r=>r.distribution+r.heldBack===r.availableProfit&&
      r.heldBack===(q.funding==='invest'?0:bps(r.availableProfit,7000)-(r.project?.released??0))&&
      (q.funding!=='staged'||r.project.released<=r.project.previous&&
        r.project.previous+r.heldBack===r.project.cancelled+r.project.carry)),'unfunded capital transfer');
  }
  const disposable=a.wages-deductions+returns+householdSurplus;
  const inflows=[disposable,a.materials,a.taxes+deductions-returns,
    a.fixed+a.interest+a.distribution-householdSurplus];
  const opening=q.balances;
  q.balances=opening.map((v,i)=>requireInt(add(v,-paid[i],inflows[i])));
  q.inflows=inflows;
  q.estate+=a.estate;
  const [consumption,procurement,publicPurchases,investment]=paid;
  const stockFinished=a.output-a.sales,stockMaterials=procurement-a.materials;
  const initialInputs=q.inputStock;
  q.inputStock=requireInt(add(initialInputs,stockMaterials));
  const valueAdded=a.output-a.materials;
  const expenditure=add(consumption,publicPurchases,investment,stockMaterials,stockFinished);
  check(expenditure===valueAdded&&minor(eco.indicators.nominalGdp)===valueAdded&&
    minor(eco.indicators.realGdp)===a.real,'national output bridge');
  check(positions(eco)===q.openingNet,'net cash and credit');
  q.flows={...a,month,active,opening,orders:values,paid,inflows,deductions,returns,householdSurplus,
    disposable,consumption,procurement,publicPurchases,investment,initialInputs,stockMaterials,stockFinished,
    expenditure,valueAdded,productTax:0,productSubsidy:0,closing:q.balances.slice()};
  eco.households.consumption=consumption/100;
  eco.households.disposableIncome=disposable/100;
  eco.households.savings=q.balances[0]/100;
  Object.assign(eco.indicators,{consumption:consumption/100,governmentDemand:publicPurchases/100,
    investment:investment/100,inventoryChange:(stockMaterials+stockFinished)/100,payroll:a.wages/100,bankruptcies:a.exits});
  delete q.pending;
  return eco;
}
