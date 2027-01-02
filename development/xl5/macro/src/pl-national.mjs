// Annual production accounts. Prices are current PLN. This module does
// not revalue or alter any game state and never accepts a target GDP.
import {check,sum} from './calibration.mjs';
import {requireInt} from './money.mjs';

export const groups={
  agriculture:['A'],manufacturing:['B-E'],services:['G-I','J','K','L','M','N','O-Q','R-U'],construction:['F']
};
const items=['P1','P2','B1G','P51C','D1','D11','D29X39','EMP_DC','SAL_DC','SELF_DC'];
const integer=n=>requireInt(n,Number.MIN_SAFE_INTEGER);
const ratio=(a,b)=>integer(a)/requireInt(b,1);
export function nationalAccounts(raw){
  const {rows}=raw;
  const codes=Object.values(groups).flat();
  check(codes.length===new Set(codes).size&&Object.keys(rows).sort().join()===['TOTAL',...codes].sort().join(),'NACE coverage');
  for(const r of Object.values(rows)){
    for(const key of items)integer(r[key]);
    check(r.P1-r.P2===r.B1G&&r.EMP_DC===r.SAL_DC+r.SELF_DC&&
      Math.abs(r.hours.EMP_DC-r.hours.SAL_DC-r.hours.SELF_DC)<=1000,'sector identity');
  }
  const t=rows.TOTAL;
  for(const key of items)check(t[key]===sum(codes,id=>rows[id][key]),'sector total '+key);
  for(const key of ['EMP_DC','SAL_DC','SELF_DC','B1G','D1','D11'])
    check(raw[key]===t[key],'national accounts alignment '+key);
  check(raw.D21-raw.D31===raw.D21X31&&raw.B1G+raw.D21X31===raw.B1GQ&&
    raw.D1===raw.D11+raw.D12&&raw.P5G===raw.P51G+raw.P52_P53&&
    raw.B1GQ===raw.P31_S14+raw.P31_S15+raw.P3_S13+raw.P5G+raw.P6-raw.P7,'GDP identity');
  const sectors={};
  for(const [key,columns] of Object.entries(groups)){
    const aggregate=fn=>integer(sum(columns,k=>fn(rows[k])));
    const v=Object.fromEntries(items.map(k=>[k,aggregate(q=>q[k])]));
    const hours=aggregate(q=>q.hours.EMP_DC);
    sectors[key]={columns,...v,hours,workHoursPerYear:ratio(hours,v.EMP_DC),
      grossPerHour:ratio(v.P1,hours),inputShare:ratio(v.P2,v.P1),
      annualGvaPerJob:ratio(v.B1G,v.EMP_DC),monthlyEmployeePay:ratio(v.D11,12*v.SAL_DC)};
  }
  const rounding=sum(Object.values(sectors),r=>r.hours)-t.hours.EMP_DC;
  check(Math.abs(rounding)<=6000,'hours outside source rounding');
  return {people:raw.POP_NC,workers:t.EMP_DC,employees:t.SAL_DC,selfEmployed:t.SELF_DC,
    gross:t.P1,inputs:t.P2,basic:raw.B1G,productTaxes:raw.D21,productSubsidies:raw.D31,
    market:raw.B1GQ,gdpPerPerson:ratio(raw.B1GQ,raw.POP_NC),basicPerPerson:ratio(raw.B1G,raw.POP_NC),
    netTaxPerPerson:ratio(raw.D21X31,raw.POP_NC),workRatio:ratio(t.EMP_DC,raw.POP_NC),
    basicPerJob:ratio(raw.B1G,t.EMP_DC),wageShare:ratio(raw.D11,raw.B1G),
    householdPerPerson:ratio(raw.P31_S14,raw.POP_NC),rounding,sectors};
}

// Jobs are monthly headcounts. Population uses the same calendar-day
// midpoint exposure as monthAccounts. Do not use opening or December
// population as the full-year denominator.
export function annualGap(reference,run,openingPeople){
  check(run.shock==='baseline'&&run.months.length===run.annual.length*12,'annual baseline');
  let initial=requireInt(openingPeople,1);
  return run.annual.map((a,i)=>{
    const months=run.months.slice(i*12,i*12+12);
    let days=0,exposure=0;
    for(const [j,m] of months.entries()){
      check(m.period===a.year+'-'+String(j+1).padStart(2,'0')&&m.exits===0,'incomplete employment');
      const d=new Date(Date.UTC(Number(a.year),j+1,0)).getUTCDate();
      exposure+=d*(initial+requireInt(m.people));days+=d;initial=m.people;
    }
    const people=requireInt(exposure,1)/(2*days),workers=sum(months,m=>requireInt(m.employed))/12;
    check(a.nominal===sum(months,m=>m.nominal)&&workers>0,'annual production');
    // The isolated controls do not levy product taxes or pay product subsidies.
    const basic=a.nominal/100,basicPerPerson=basic/people,basicPerJob=basic/workers,workRatio=workers/people;
    const employment=(reference.workRatio-workRatio)*(reference.basicPerJob+basicPerJob)/2;
    const productivity=(reference.basicPerJob-basicPerJob)*(reference.workRatio+workRatio)/2;
    const netTax=reference.netTaxPerPerson;
    const gap=reference.gdpPerPerson-basicPerPerson;
    check(Math.abs(employment+productivity+netTax-gap)<1e-6,'gap bridge');
    return {year:a.year,people,workers,workRatio,basic,basicPerPerson,basicPerJob,
      relativeBasicGap:1-basicPerPerson/reference.basicPerPerson,relativeJobGap:1-basicPerJob/reference.basicPerJob,
      constantPricePerPerson:a.real/100/people,deflator:100*a.nominal/a.real,wageShare:a.payroll/a.nominal,
      purchasePerPerson:a.paid/100/people,gap,components:{netTax,employment,productivity}};
  });
}
