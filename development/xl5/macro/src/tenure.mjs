// Partial identification only. Market-rental rates refer to residents.
// Do not create contracts, household counts or addresses from these rates.
import {check,sum} from './calibration.mjs';
import {requireInt} from './money.mjs';

export const compositions=['A1','A1_DCH','A2','A2_DCH1','A2_DCH2','A_GE3','A_GE3_DCH'];
const bands=['A_60','B_60'];
const fields=['homes','people','children','shortHomes','shortPeople','shortChildren','shortCents',
  'everPeople','rentOnly40','needed','zeroIncome'];
export function validateCells(cells,housing){
  check(cells.formal===false&&cells.kind==='rental-sensitivity-cells'&&
    housing.formal===false&&housing.kind==='all-renter-budget-sensitivity'&&housing.unit==='cent-v2'&&
    cells.compositions.length===compositions.length&&compositions.every((c,i)=>cells.compositions[i]===c)&&
    cells.bands.length===2&&bands.every((b,i)=>cells.bands[i]===b),'tenure labels');
  const rows=cells.cities,base=housing.results[2],count=compositions.length;
  check(rows.length===63&&base.cities.length===63&&new Set(rows.map(r=>r.city)).size===63&&
    cells.receipt===base.receipt&&/^[a-f0-9]{64}$/.test(cells.receipt),'tenure sample');
  const verified=new Map(base.cities.map(c=>[c.id,c]));
  for(const r of rows){
    const h=verified.get(r.city);
    check(h&&r.groups.length===2*count,'missing tenure area');
    for(const [i,q] of r.groups.entries()){
      for(const k of fields)requireInt(q[k]);
      const c=compositions[i%count],minSize=[1,2,2,3,4,3,4][i%count],maxSize=[1,4,2,3,4,4,4][i%count];
      check(q.people>=minSize*q.homes&&q.people<=maxSize*q.homes&&q.shortHomes<=q.homes&&
        q.shortPeople>=minSize*q.shortHomes&&q.shortPeople<=maxSize*q.shortHomes&&
        q.shortPeople<=q.everPeople&&q.everPeople<=q.people&&q.shortPeople<=q.needed&&q.needed<=q.people&&
        q.rentOnly40+q.zeroIncome<=q.people&&q.shortChildren<=q.children&&q.shortChildren<=q.shortPeople&&
        (c.includes('DCH')?q.children>=q.homes&&q.children<=(maxSize-1)*q.homes:q.children===0)&&
        (q.shortHomes===0)===(q.shortCents===0)&&q.shortCents>=q.shortHomes,'invalid tenure group');
    }
    for(const [field,original] of [['people','people'],['homes','homes'],['children','children'],
      ['shortHomes','afterPayShort'],['shortCents','afterPayGap']])
      check(sum(r.groups,q=>q[field])===h[original],'housing coverage '+field);
  }
  const groups=Array.from({length:2*count},(_,i)=>Object.fromEntries(fields.map(k=>[k,
    requireInt(sum(rows,r=>r.groups[i][k]))])));
  check(sum(groups,q=>q.people)===25000000&&sum(groups,q=>q.homes)===13227834&&
    sum(groups.slice(count),q=>q.people)/25000000===base.cumulativeIncome.below60Share,'income bands');
  return groups;
}

// Bounds on the intersection when only the two marginal totals are known.
// Products assume equal exposure within a stratum. None are observed counts.
export function marketRate(source,band,group){
  const cell=source[band]?.[group];
  check(Number.isFinite(cell?.TOTAL)&&cell.TOTAL>0&&cell.TOTAL<=100&&
    Number.isFinite(cell.RENT_MKT)&&cell.RENT_MKT>=0&&cell.RENT_MKT<=cell.TOTAL,'missing rent rate');
  return cell.RENT_MKT/cell.TOTAL;
}
export function intersection(n,affected,rate){
  check(requireInt(n)>=requireInt(affected)&&Number.isFinite(rate)&&rate>=0&&rate<=1,'tenure bounds');
  const renters=n*rate;
  return {renters,lower:Math.max(0,renters+affected-n),central:rate*affected,upper:Math.min(renters,affected)};
}

// Within each income band, preserve the Polish odds ratios across family
// types while matching the band-wide share under the C38 composition.
export function adjustedRates(groups,distribution){
  const n=compositions.length;
  return bands.flatMap((band,j)=>{
    const rows=groups.slice(j*n,j*n+n);
    const raw=compositions.map(k=>marketRate(distribution,band,k));
    const population=sum(rows,r=>r.people);
    const target=marketRate(distribution,band,'TOTAL')*population;
    const at=x=>raw.map(p=>p===0||p===1?p:x*p/((1-x)*(1-p)+x*p));
    const count=a=>rows.reduce((s,r,i)=>s+r.people*a[i],0);
    let lo=0,hi=1;
    check(rows.length===n&&population>0&&count(at(lo))<=target&&count(at(hi))>=target,'infeasible tenure mix');
    for(let i=0;i<64;i++){
      const x=(lo+hi)/2;
      if(count(at(x))<target)lo=x;
      else hi=x;
    }
    const p=at((lo+hi)/2);
    check(Math.abs(count(p)-target)<1e-5,'unbalanced tenure rates');
    return p;
  });
}

function estimate(groups,distribution,model,rates){
  const total={people:0,renters:0,lower:0,central:0,upper:0,earlier:0,rentOnly40:0,zeroIncome:0,shortChildren:0};
  const n=compositions.length;
  for(const [i,q] of groups.entries()){
    const type=compositions[i%n];
    const band=model==='national'?'TOTAL':bands[Math.floor(i/n)];
    const group=model==='composition'?type:model==='children'?(type.includes('DCH')?'DCH':'NDCH'):'TOTAL';
    const p=model==='adjusted'?rates[i]:marketRate(distribution,band,group);
    const b=intersection(q.people,q.shortPeople,p);
    total.people+=q.people;
    for(const k of ['renters','lower','central','upper'])total[k]+=b[k];
    total.earlier+=q.everPeople*p;
    total.rentOnly40+=q.rentOnly40*p;
    total.zeroIncome+=q.zeroIncome*p;
    total.shortChildren+=q.shortChildren*p;
  }
  check(total.lower<=total.central+1e-6&&total.central<=total.upper+1e-6&&total.upper<=total.renters+1e-6,
    'out of bounds');
  return total;
}
export function tenureReport(cells,housing,silc){
  const groups=validateCells(cells,housing);
  check(silc.kind==='EU-SILC'&&silc.country==='PL'&&silc.unit==='percent','tenure source');
  const series=Object.entries(silc.years).map(([year,{distribution,gini100,overburden}])=>{
    check(Number.isFinite(gini100)&&gini100>=0&&gini100<=100&&
      Number.isFinite(overburden.RENT_MKT)&&overburden.RENT_MKT>=0&&overburden.RENT_MKT<=100,'SILC source');
    const d=distribution.TOTAL.TOTAL;
    check(d.TOTAL===100&&Math.abs(d.OWN+d.RENT-100)<.11&&Math.abs(d.RENT_FR+d.RENT_MKT-d.RENT)<.11,
      'bad national tenure');
    const rates=adjustedRates(groups,distribution);
    const models=Object.fromEntries(['national','income','children','composition','adjusted'].map(key=>
      [key,estimate(groups,distribution,key,rates)]));
    check(Math.abs(models.adjusted.renters-models.income.renters)<1e-5,'different income exposure');
    return {year,source:{gini:gini100/100,overburden,tenure:d},rates,models};
  });
  check(series.map(r=>r.year).join(',')==='2023,2024,2025','missing tenure year');
  const d=silc.years['2025'].distribution;
  const cities=cells.cities.map(r=>({id:r.city,...estimate(r.groups,d,'adjusted',series.at(-1).rates)}));
  const main=series.at(-1).models.adjusted;
  // Max/min do not commute with summing across cities. Holding a local
  // rate fixed in each stratum tightens bounds but preserves point estimates.
  for(const key of Object.keys(main))if(key!=='lower'&&key!=='upper')
    check(Math.abs(main[key]-sum(cities,r=>r[key]))<1e-5,'city estimates');
  const cityBounds={lower:sum(cities,r=>r.lower),upper:sum(cities,r=>r.upper)};
  check(main.lower<=cityBounds.lower+1e-5&&main.upper>=cityBounds.upper-1e-5&&
    cityBounds.lower<=main.central+1e-5&&main.central<=cityBounds.upper+1e-5,'tenure aggregation');
  return {cityBounds,formal:false,kind:'market-rent-exposure',receipt:cells.receipt,unit:'people',
    allRented:{people:sum(groups,q=>q.people),short:sum(groups,q=>q.shortPeople),
      children:sum(groups,q=>q.shortChildren),rentOnly40:sum(groups,q=>q.rentOnly40)},series,cities};
}
