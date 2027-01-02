// Expenditure and non-financial accounts only. No transfers, price
// changes or entitlements can be produced by this diagnostic.
import {check,sum} from './calibration.mjs';
import {requireInt} from './money.mjs';
import {annualGap,nationalAccounts} from './pl-national.mjs';

const total=rows=>sum(rows,v=>requireInt(v,Number.MIN_SAFE_INTEGER));
const add=q=>total(Object.values(q));
const map=(items,f)=>Object.fromEntries(items.map(k=>[k,f(k)]));
const divide=(q,n)=>map(Object.keys(q),k=>q[k]/n);
const sectors=['S11','S12','S13','S14','S15'];
const industries=['A','B-E','F','G-I','J','K','L','M_N','O-Q','R-U'];
export function accountUses(country,data){
  const {recv:r,paid:p,investment:i,sectors:s,consumption:c}=data;
  for(const record of [r,p,c,...Object.values(s),i.industry])add(record);
  check(r.B2A3G===r.B3G+r.B2G&&r.D1===r.D11+r.D12&&
    r.B5G===r.B2A3G+r.D1+r.D4-p.D4&&r.D42<=r.D4,'primary household income');
  check(r.B6G===r.B5G+r.D6-r.D63-p.D6-p.D5+r.D7-p.D7&&r.B7G===r.B6G+r.D63,
    'cash versus in-kind transfers');
  check(r.B6G+r.D8===r.B8G+p.P31&&p.P31===country.P31_S14,'household use of income');
  const income={wages:r.D11,mixed:r.B3G,operating:r.B2G,property:r.D4-p.D4,
    payrollAndTransfers:r.D12+r.D6-r.D63-p.D6-p.D5+r.D7-p.D7,pensionAdjustment:r.D8,
    negativeSavings:-r.B8G};
  check(add(income)===p.P31,'cash flow bridge');
  const difference={};
  for(const k of ['P51G','P5G']){
    check(sum(sectors,id=>s[id][k])===s.S1[k]&&i[k]===country[k],'sector or GDP total');
    difference[k]=i[k]-s.S1[k];
    check(Math.abs(difference[k])<=2e6,'unreviewed release divergence');
  }
  check(Object.keys(i.industry).sort().join()===industries.slice().sort().join()&&
    add(i.industry)===i.P51G&&i.P51G+i.P52+i.P53===i.P5G,'assets versus capital formation');
  const divisions=Object.keys(c).filter(k=>/^CP\d\d$/.test(k));
  const rounded=sum(divisions,id=>c[id])-c.TOTAL;
  check(divisions.length===13&&Math.abs(rounded)<=100000&&c.CP041+c.CP042<=c.CP04&&
    c.CP073<=c.CP07&&c.CP111<=c.CP11,'domestic consumption detail');
  return {income,expenditure:p.P31,perPerson:divide(income,country.POP_NC),
    fixed:i.P51G,inventory:i.P52,valuables:i.P53,formation:i.P5G,
    businessFormation:s.S11.P5G,householdFormation:s.S14.P5G,governmentFormation:s.S13.P5G,
    institutionalDifference:difference,domesticMinusResident:c.TOTAL-p.P31,rounding:rounded,
    imputedRent:c.CP042,actualRent:c.CP041};
}

// The two sides use different definitions of saving, social contributions
// and non-cash benefits. Keep each subtotal visible. The model assigns
// every worker labour pay. Mixed income must never be added to that pay.
export function firstYearUses(country,data,run,ledger){
  const pl=nationalAccounts(country),actual=accountUses(country,data);
  check(run.policy==='operating'&&run.shock==='baseline'&&ledger.policy===run.policy&&
    ledger.flows.length===12,'operating year');
  const [year]=annualGap(pl,run,25_000_000);
  const m=run.months.slice(0,12),rows=ledger.flows;
  const amount=k=>sum(rows,r=>requireInt(r[k],Number.MIN_SAFE_INTEGER));
  for(const [i,r] of rows.entries()){
    const q=m[i];
    check(q.period===r.period&&q.capital===r.paid&&q.paid===r.household&&q.public===r.government&&
      r.transferred===q.transferred&&r.credits===r.fixed+r.interest+r.transferred&&
      r.opening+r.credits===r.paid+r.closing&&r.personalCharges-r.returned===q.payroll-q.income&&
      q.opening+q.income===q.paid+q.closing&&q.nominal===q.paid+q.public+q.capital+q.stockChange&&
      (!i||r.opening===rows[i-1].closing&&q.opening===m[i-1].closing),'funded month');
  }
  const aggregate=k=>sum(m,r=>requireInt(r[k],Number.MIN_SAFE_INTEGER));
  const income={wages:aggregate('payroll'),mixed:0,operating:0,property:0,
    payrollAndTransfers:amount('returned')-amount('personalCharges'),pensionAdjustment:0,
    negativeSavings:m[0].opening-m.at(-1).closing};
  const cents=add(income);
  check(cents===amount('household')&&cents===aggregate('paid'),'model household expenditure');
  const perPerson=divide(income,100*year.people);
  const gap=map(Object.keys(income),k=>actual.perPerson[k]-perPerson[k]);
  const consumptionGap=pl.householdPerPerson-year.purchasePerPerson;
  check(Math.abs(sum(Object.values(gap),v=>v)-consumptionGap)<1e-6,'household composition');
  const funds={profits:amount('transferred'),fixed:amount('fixed'),interest:amount('interest'),
    openingDraw:rows[0].opening-rows.at(-1).closing};
  const paid=amount('paid'),sources=add(funds);
  check(sources===paid&&paid===aggregate('capital'),'capital sources');
  // There are no approved invoices linking those purchases to asset types.
  // The measured change in stock is separate. Do not count it twice.
  return {formal:false,reference:actual,year,
    model:{perPerson,income,cents,capital:{funds,paid,shares:divide(funds,paid),fixedFormation:null,
      unidentifiedUse:paid,stockChange:aggregate('stockChange'),shareOfGva:paid/aggregate('nominal')}},
    gap,consumptionGap,wagesAndMixedGap:gap.wages+gap.mixed};
}
