// Presentation-only comparisons. Unit is the stated denomination in
// decimal strings. Keep the original six places on #26, cents on XL5.
import {pin,seed} from './engine.mjs';
import {check,sum} from './calibration.mjs';

const amounts=['nominal','real','payroll','sales','profit','tax','creditGap','consumption'];
const currencies=[...amounts,'inventory'];
const horizons=[12,60,120];
const percent=(a,b)=>b>0?Number(a)/Number(b):null;
function format(x,digits){
  if(x==null)return null;
  const n=BigInt(x);
  const s=(n<0?-n:n).toString().padStart(digits+1,'0');
  return (n<0?'-':'')+s.slice(0,-digits)+'.'+s.slice(-digits);
}
function sumAmount(rows,k){
  return rows.some(r=>r[k]==null)?null:rows.reduce((s,r)=>s+BigInt(r[k]),0n);
}
function horizon(rows,n,digits){
  const part=rows.slice(0,n),q=part.at(-1),year=part.slice(-12);
  const total=list=>Object.fromEntries(amounts.map(k=>[k,format(sumAmount(list,k),digits)]));
  const w=list=>percent(sumAmount(list,'payroll'),sumAmount(list,'nominal'));
  const peak=part.reduce((a,b)=>b.exits>a.exits?b:a);
  const atRisk=part.filter(r=>r.creditGap>0).length;
  return {month:n,period:q.period,cumulative:total(part),lastYear:total(year),cumulativeWageShare:w(part),
    lastYearWageShare:w(year),lastYearProfitMargin:percent(sumAmount(year,'profit'),sumAmount(year,'sales')),
    endEmployed:q.employed,people:q.people,endActive:q.active,exits:sum(part,r=>r.exits),
    worstMonth:peak.exits?peak.period:null,mostExits:peak.exits,monthsWithGap:q.creditGap==null?null:atRisk,
    lowestEmployment:Math.min(...part.map(r=>r.employed)),lowestEmploymentMonth:
      part.find(r=>r.employed===Math.min(...part.map(x=>x.employed))).period,
    endQuote:q.producerIndex,endTrade:q.tradeIndex,endBasket:q.priceIndex,
    endGini:q.gini,endS80S20:q.s80s20,endFoodBaskets:q.wageBaskets,
    firstMonthAnnualised:format(BigInt(part[0].nominal)*12n,digits)};
}
function summarize(series,rows,digits){
  check([12,24,60,120].includes(rows.length),'report horizon');
  let active=1184;
  for(const [i,q] of rows.entries()){
    const expected=2026+Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
    check(q.period===expected&&q.active===active-q.exits&&q.active>=0,'report gap');
    active=q.active;
    for(const k of currencies){
      const x=q[k];
      check(x===null||Number.isSafeInteger(x)||typeof x==='string'&&/^-?\d+$/.test(x),'report unit '+k);
    }
  }
  const results=[...new Set(horizons.filter(n=>n<=rows.length).concat(rows.length))].map(n=>horizon(rows,n,digits));
  const monthly=rows.map(q=>({...q,...Object.fromEntries(currencies.map(k=>[k,format(q[k],digits)]))}));
  return {series,digits,results,monthly};
}

export function legacy(control){
  check(control.pin===pin&&control.seed===seed&&control.schema==='xl5_macro_control_v1'&&
    ['baseline','demand'].includes(control.scenario)&&control.rows.length===120,'original provenance');
  return [1,10,100].map((factor,i)=>{
    const sample=control.rows.map(group=>{
      const q=group[i];
      check(q.factor===factor&&q.receipt===group[0].receipt&&q.active===group[0].active&&
        q.employed===group[0].employed&&q.exits===group[0].exits,'redesignated non-money');
      for(const k of ['nominal','real','payroll','sales','profit','tax','debt','cash','equity','basket','wage'])
        check(BigInt(q[k])===BigInt(group[0][k])*BigInt(factor),'denomination drift');
      return {period:q.period,employed:q.employed,people:null,active:q.active,exits:q.exits,
        nominal:q.nominal,real:q.real,sales:q.sales,payroll:q.payroll,profit:q.profit,tax:q.tax,
        creditGap:null,consumption:null,inventory:null,wageShare:q.wageShare,producerIndex:q.producerIndex,
        tradeIndex:null,priceIndex:null,priceCoverage:null,wageBaskets:q.districtsOperating?q.wageBaskets:null,
        gini:null,s80s20:null,phase:null};
    });
    return summarize('legacy-x'+factor+'-'+control.scenario,sample,6);
  });
}
export function candidate(run){
  const rows=run.records.map((q,i)=>{
    const sectors=run.industries.slice(4*i,4*i+4);
    const weight=sum(sectors,s=>s.observations);
    const trade=percent(sum(sectors,s=>s.observations*(s.priceIndex??0)),weight);
    return {period:q.period,employed:q.employed,people:q.people,active:q.active,exits:q.exits,
      nominal:q.nominal,real:q.real,sales:q.sales,payroll:q.payroll,profit:q.profit,tax:q.scenarioFlows.taxes,
      creditGap:q.creditGap,consumption:q.consumption,inventory:q.inventory,wageShare:percent(q.payroll,q.nominal),
      producerIndex:q.producerIndex,tradeIndex:trade,priceIndex:q.prices?.index??null,
      priceCoverage:q.priceCoverage,wageBaskets:q.prices?.baskets??null,
      gini:q.incomeEstimate?.gini??null,s80s20:q.incomeEstimate?.s80s20??null,phase:q.cycle.phase};
  });
  return summarize(run.meta.series,rows,2);
}

export function difference(base,alternative){
  const root=base.series.split('-')[0];
  check(base.series===root+'-baseline'&&alternative.series.startsWith(root+'-')&&
    base.digits===alternative.digits&&base.monthly.length>=alternative.monthly.length,'unmatched series');
  return alternative.monthly.map((q,i)=>{
    const r=base.monthly[i];
    check(r.period===q.period,'comparison period');
    function gap(k){
      if(q[k]===null||r[k]===null)return null;
      if(currencies.includes(k)){
        const raw=v=>BigInt(v.replace('.',''));
        return format(raw(q[k])-raw(r[k]),base.digits);
      }
      return Number(q[k])-Number(r[k]);
    }
    return {period:q.period,nominal:gap('nominal'),real:gap('real'),
      realChange:Number(r.real)>0?Number(q.real)/Number(r.real)-1:null,
      employed:gap('employed'),profit:gap('profit'),consumption:gap('consumption'),
      exits:gap('exits'),pricePoints:gap('priceIndex')};
  });
}
