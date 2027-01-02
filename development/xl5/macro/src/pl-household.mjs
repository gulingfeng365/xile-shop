// A reference sensitivity table only. No tax, transfer or benefit is
// posted here or added to the cash flows of the national simulation.
import rules from '../fixtures/pl-household.json' with {type:'json'};
import {cents,add,prorate,requireInt} from './money.mjs';
import {median,minimum} from './basket.mjs';

const policy=rules.personalIncome,r=rules.employee;
const rate=(n,bps)=>prorate(n,bps,10000);
const relief=prorate(cents(policy.standardDeductionAnnual),1,12);
const cost=cents(policy.costPerMonth);
const regular=cents(policy.bracketLimitAnnual);
const benefit=cents(rules.household.eligibleChildMonthly);

// Monthly reference for one stable local salaried job, adult aged 26+,
// no PPK or special exemptions, 1/12 of the standard tax reduction.
// Only the lower annual bracket is supported. This is not a PIT return.
export function referencePay(gross){
  requireInt(gross);
  const pension=rate(gross,r.pensionBps),disability=rate(gross,r.disabilityBps),sickness=rate(gross,r.sicknessBps);
  const social=add(pension,disability,sickness);
  const health=rate(gross-social,r.healthAfterSocialBps);
  const taxable=100*prorate(Math.max(0,gross-social-cost),1,100);
  if(12*taxable>regular)throw RangeError('outside first-band example');
  const tax=100*prorate(Math.max(0,rate(taxable,policy.firstRateBps)-relief),1,100);
  const net=add(gross,-social,-health,-tax);
  return {gross,pension,disability,sickness,social,health,taxable,tax,net};
}

export function householdCases(q,basket){
  const {workers,gross,children,essentials,rent,food}=q;
  requireInt(workers,1);requireInt(children);requireInt(basket,1);
  const net=requireInt(referencePay(gross/workers).net*workers);
  const upperBound=requireInt(benefit*children);
  // Bracket the exposure without assigning eligibility to any household.
  const variants=[0,...(children?[upperBound]:[])].map(childAllowance=>{
    const resources=add(net,childAllowance);
    return {childAllowance,resources,remaining:resources-essentials,affordableExampleBaskets:resources/basket,
      rentShare:rent/resources,essentialShare:essentials/resources,foodShare:food/resources,
      affordableRent:Math.max(0,resources-(essentials-rent))};
  });
  return {workers,children,gross,net,food,rent,essentials,variants};
}

export function referenceTable(impact){
  const profiles=['low','single','parents','rural','upper'];
  const cities=impact.cities.map(c=>({id:c.id,name:c.name,
    households:Object.fromEntries(profiles.map(key=>[key,householdCases(c.burden[key],c.quotes.food)]))}));
  const counts=Object.fromEntries(profiles.map(key=>{
    const cases=cities.map(c=>c.households[key]);
    return [key,{shortWithout:cases.filter(q=>q.variants[0].remaining<0).length,
      shortIfAllEligible:cases.filter(q=>q.variants.at(-1).remaining<0).length,
      above40PercentRent:cases.filter(q=>q.variants[0].rentShare>.4).length}];
  }));
  return {kind:'Polish payroll sensitivity only',unit:'PLN cents at 1:1 design comparison',
    minimum:referencePay(minimum),median:referencePay(median),counts,cities};
}
