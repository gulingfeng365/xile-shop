// Sensitivity only. Replace discretionary uses with the entire city rent
// quote. Never infer actual tenure or charge rent to the original balance.
import {check,sum} from './calibration.mjs';
import {requireInt} from './money.mjs';
import {distribution,scale} from './paid-households.mjs';

const fields=['homes','people','children','income','essentials','rent','incomeShort','incomeGap',
  'beforePayShort','beforePayGap','afterPayShort','afterPayGap','priorOrCurrentShort',
  'noRentShort','noRentGap','childHomes','childShort','pensionHomes','pensionShort',
  'singleWorkerHomes','singleWorkerShort','twoEarnersKids','twoEarnersKidsShort'];
const empty=()=>Object.fromEntries(fields.map(k=>[k,0]));
export function rentalStress(onQuarter=null){
  let n,ids,income,expenses,without,initial,ever,busy=false,month=0;
  function begin({cities,homes,receipt}){
    check(!busy&&receipt.month===month+1&&receipt.month<=3&&receipt.formal===false,'housing sequence');
    if(!month){
      ids=cities.slice();n=homes.size.length;
      check(n>0&&ids.length>0&&new Set(ids).size===ids.length,'empty or duplicate housing areas');
      [income,expenses,without,initial]=Array.from({length:4},()=>new Float64Array(n));
      ever=new Uint8Array(n);
    }
    check(n===homes.size.length&&ids.length===cities.length&&ids.every((id,i)=>id===cities[i]),'changed housing areas');
    const rows=cities.map(id=>({id,...empty()}));
    let cursor=0,closed=false;
    busy=true;
    function inspect(i,cash,paid,net,pension,benefit,closing,bill,rent){
      check(!closed&&i===cursor&&i<n&&requireInt(cash)>=requireInt(paid)&&
        cash-paid+requireInt(net)+requireInt(pension)+requireInt(benefit)===requireInt(closing),'housing allocation');
      check(Number.isInteger(homes.city[i])&&homes.city[i]>=0&&homes.city[i]<rows.length,'unknown housing region');
      if(!month)initial[i]=cash;
      const row=rows[homes.city[i]],size=homes.size[i],kids=homes.kids[i],working=homes.working[i];
      const full=requireInt(requireInt(bill)+requireInt(rent,1)),received=net+pension+benefit;
      expenses[i]=requireInt(expenses[i]+full);without[i]=requireInt(without[i]+bill);
      const early=Math.max(0,expenses[i]-initial[i]-income[i]);
      if(early)ever[i]=1;
      income[i]=requireInt(income[i]+received);
      const late=Math.max(0,expenses[i]-initial[i]-income[i]);
      const solo=working===1&&size===1,retired=size===homes.older[i],both=working>=2&&kids>0;
      const missing=Math.max(0,without[i]-initial[i]-income[i]);
      row.homes++;row.people+=size;row.children+=kids;
      row.income+=received;row.essentials+=bill;row.rent+=rent;
      row.incomeShort+=Number(received<full);row.incomeGap+=Math.max(0,full-received);
      row.beforePayShort+=Number(early>0);row.beforePayGap+=early;
      row.afterPayShort+=Number(late>0);row.afterPayGap+=late;row.priorOrCurrentShort+=ever[i];
      row.noRentShort+=Number(missing>0);row.noRentGap+=missing;
      row.childHomes+=Number(kids>0);row.childShort+=Number(kids>0&&late>0);
      row.pensionHomes+=Number(retired);row.pensionShort+=Number(retired&&late>0);
      row.singleWorkerHomes+=Number(solo);row.singleWorkerShort+=Number(solo&&late>0);
      row.twoEarnersKids+=Number(both);row.twoEarnersKidsShort+=Number(both&&late>0);
      cursor++;
    }
    function finish(){
      check(!closed&&cursor===n,'incomplete housing sample');
      const total=Object.fromEntries(fields.map(k=>[k,requireInt(sum(rows,r=>r[k]))]));
      check(total.people===receipt.population,'incomplete population');
      const values=new Float64Array(total.people);
      let j=0;
      for(let i=0;i<n;i++){
        const size=homes.size[i],young=homes.young[i];
        check(size>0&&size<=4&&young<=homes.kids[i]&&homes.kids[i]<size,'housing family size');
        const amount=income[i]*10/scale(size,young);
        for(let k=0;k<size;k++)values[j++]=amount;
      }
      check(j===values.length,'weighting count');
      const cumulativeIncome=distribution(values);
      // Only an in-process aggregation hook, before typed scratch is discarded.
      if(month===2&&onQuarter)onQuarter({cities,homes,income,expenses,without,initial,ever,cumulativeIncome});
      closed=true;busy=false;month++;
      return {month,total,cities:rows,cumulativeIncome};
    }
    return {inspect,finish};
  }
  return {begin};
}

// Verify a quarterly aggregate before a chart or comparison may use it.
export function validateRent(result,expected,last){
  const {month,cumulativeIncome:g,total:t,cities}=result;
  check(month===(last?.month??0)+1&&month===expected.month&&month<=3&&
    cities.length===expected.cities.length&&new Set(cities.map(c=>c.id)).size===cities.length,'housing regions');
  const source=new Map(expected.cities.map(h=>[h.id,h]));
  for(const r of cities.concat(t)){
    const h=r===t?expected.total:source.get(r.id);
    for(const k of fields)requireInt(r[k]);
    check(h&&r.homes===h.homes&&r.people===h.people&&r.essentials===h.bills&&r.income===h.income&&
      r.rent>0&&r.afterPayShort<=r.beforePayShort&&r.beforePayShort<=r.priorOrCurrentShort&&
      r.priorOrCurrentShort<=r.homes&&r.incomeShort<=r.homes&&r.noRentShort<=r.afterPayShort&&
      r.noRentGap<=r.afterPayGap&&r.afterPayGap<=r.beforePayGap&&r.children<=r.people&&
      r.childHomes+r.pensionHomes+r.singleWorkerHomes<=r.homes&&
      r.childShort+r.pensionShort+r.singleWorkerShort<=r.afterPayShort&&
      r.twoEarnersKids<=r.childHomes&&r.twoEarnersKidsShort<=r.childShort,'housing inputs or bounds');
    if(last)check((r===t?last.total:last.cities.find(q=>q.id===r.id)).priorOrCurrentShort<=r.priorOrCurrentShort,
      'lost prior shortage');
    for(const k of ['income','beforePay','afterPay','noRent'])
      check((r[k+'Gap']>0)===(r[k+'Short']>0)&&r[k+'Gap']>=r[k+'Short'],'housing shortfall');
    for(const k of ['child','pension','singleWorker','twoEarnersKids'])
      check(r[k+'Short']<=r[k+(k==='twoEarnersKids'?'':'Homes')],'housing groups');
  }
  for(const k of fields)check(sum(cities,r=>r[k])===t[k],'housing national sum');
  check(g.people===t.people&&Number.isFinite(g.mean)&&Number.isFinite(g.median)&&g.median>=0&&g.mean>=0&&
    Number.isFinite(g.gini)&&g.gini>=0&&g.gini<=1&&g.below60Share>=0&&g.below60Share<=1&&
    Number.isFinite(g.s80s20)&&g.s80s20>=1,'equivalence distribution');
  if(month===1)for(const k in g)check(g[k]===expected.income[k],'inconsistent first income');
  return t;
}
