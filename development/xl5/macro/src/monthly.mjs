// Read-only estimates from the closed period. Consumption profiles assume
// the adults in the named example still worked. They are not a headcount
// of households in need or a record of any identifiable worker.
import {check,sectorKeys,payBands,sum,sectors} from './calibration.mjs';
import {basePrices} from './basket.mjs';
import {profiles} from './burden.mjs';
import {prorate} from './money.mjs';

export function householdSamples(state,params,current){
  const employers=new Map(params.cities.map(c=>[c.id,{pay:[],rent:0,base:0}]));
  for(const d of params.districts){
    const city=employers.get(d.city);
    const rentCents=Math.round(state.housing.regions[d.id].medianRent*100);
    check(rentCents>=0,'missing rent');
    city.rent+=d.residents*rentCents;city.base+=d.residents*d.rent;
    for(const id of sectorKeys){
      const e=state.economy.enterprises[d.id+'-'+id];
      if(e.lastPeriodKey===state.lastPeriodKey&&e.xl5.receipt.workers)
        city.pay.push(...payBands(e.xl5,e.xl5.receipt.workers));
    }
  }
  const result=[];
  for(const c of params.cities){
    const {pay,rent,base}=employers.get(c.id);
    const prefix={period:state.lastPeriodKey,city:c.id};
    if(!base||!rent||!pay.length||Object.values(current).some(v=>v===null)){
      result.push({...prefix,profile:null,reason:!pay.length?'no-paid-jobs':'missing-price'});
      continue;
    }
    const quotes={rent:prorate(c.quotes.rent,rent,base)};
    for(const k of ['food','goods','utilities','transport','communications'])
      quotes[k]=prorate(c.quotes[k],current[k],basePrices[k]);
    quotes.fuel=prorate(596,current.transport,basePrices.transport);
    const listing={quotes,familyRent:prorate(c.familyRent,rent,base)};
    for(const [profile,q] of Object.entries(profiles(listing,pay))){
      result.push({...prefix,profile,reason:null,basket:quotes.food,...q});
    }
  }
  check(new Set(result.map(q=>q.city)).size===63,'city household sample');
  return result;
}

export function industrySamples(state,accounts){
  const samples=sectorKeys.map(industry=>{
    const all=Object.values(state.economy.enterprises).filter(e=>e.industry===industry);
    const matched=all.filter(e=>e.lastPeriodKey===state.lastPeriodKey&&e.xl5.receipt.sales);
    const observations=sum(matched,e=>e.xl5.price*e.xl5.normalUnits);
    const priceIndex=observations?100*sum(matched,e=>e.xl5.receipt.price*e.xl5.normalUnits)/observations:null;
    const receipts=all.filter(e=>e.lastPeriodKey===state.lastPeriodKey).map(e=>e.xl5.receipt);
    const total=key=>sum(receipts,r=>r[key]);
    const output=total('output'),sales=total('sales'),gross=total('grossOutput'),material=total('material');
    const basic=gross-material,capacity=total('limit');
    const profit=total('profit'),payroll=total('wage');
    const cashGap=total('shortfall'),active=all.filter(e=>e.status==='active').length;
    check(basic===accounts.country[industry]&&output<=capacity,'sector coverage');
    return {period:state.lastPeriodKey,industry,priceIndex,observations,unit:sectors[industry].label,output,sales,
      opening:total('opening'),loss:total('loss'),stock:total('closing')-total('estateStock'),
      estateStock:total('estateStock'),capacity,utilization:capacity?output/capacity:null,
      gross,material,basic,real:total('baseOutput')-total('baseInputs'),payroll,profit,
      netMarginPerProducedUnit:output?profit/output:null,
      grossMarginPerProducedUnit:output?basic/output:null,
      revenue:total('revenue'),cashGap,active,lossMaking:receipts.filter(r=>r.profit<0).length,
      employed:sum(all,e=>e.employees),exits:receipts.length-active,settled:receipts.length};
  });
  for(const field of ['basic','payroll','profit','real','employed','active','exits'])
    check(sum(samples,q=>q[field])===accounts.country[field],'sector '+field);
  check(sum(samples,q=>q.cashGap)===accounts.country.gap,'sector credit');
  return samples;
}
