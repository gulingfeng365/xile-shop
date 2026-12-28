// Partial identification only. Market-rental rates refer to residents.
// Do not create contracts, household counts or addresses from these rates.
import {check,sum} from './calibration.mjs';
import {requireInt} from './money.mjs';

export const compositions=['A1','A1_DCH','A2','A2_DCH1','A2_DCH2','A_GE3','A_GE3_DCH'];
const bands=['A_60','B_60'];
const fields=['homes','people','children','shortHomes','shortPeople','shortChildren','shortCents',
  'everPeople','rentOnly40','needed','zeroIncome','halfShort','halfChildren','halfOnly40'];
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
        q.halfShort<=q.shortPeople&&q.halfChildren<=q.shortChildren&&q.halfChildren<=q.halfShort&&
        q.halfOnly40<=q.rentOnly40&&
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

function fitRates(weights,raw,target){
  check(weights.length===raw.length&&weights.length>0&&weights.every(w=>Number.isFinite(w)&&w>=0)&&
    raw.every(p=>Number.isFinite(p)&&p>=0&&p<=1),'tenure weights');
  const at=x=>raw.map(p=>p===0||p===1?p:x*p/((1-x)*(1-p)+x*p));
  const count=a=>weights.reduce((s,w,i)=>s+w*a[i],0);
  let lo=0,hi=1;
  check(count(at(lo))<=target&&count(at(hi))>=target,'infeasible tenure mix');
  for(let i=0;i<64;i++){
    const x=(lo+hi)/2;
    if(count(at(x))<target)lo=x;
    else hi=x;
  }
  const p=at((lo+hi)/2);
  check(Math.abs(count(p)-target)<1e-5,'unbalanced tenure rates');
  return p;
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
    check(rows.length===n&&population>0,'empty income band');
    return fitRates(rows.map(r=>r.people),raw,target);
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

// The survey merges households renting below market with those paying
// nothing. Preserve this joint rate and isolate the game's assumed split.
// Fit to people still outside market rent. This cannot reclassify a resident
// already counted as a market tenant, even in high-exposure strata.
export const rentGoal=Object.freeze({min:2000000,max:3500000});
export function coverage(people){
  check(Number.isFinite(people)&&people>=0,'invalid renter count');
  return people<rentGoal.min?'below':people>rentGoal.max?'above':'within';
}
function jointRates(groups,d,market){
  const n=compositions.length;
  return bands.flatMap((band,j)=>{
    const rows=groups.slice(j*n,j*n+n);
    const residual=rows.map((_,i)=>1-market[j*n+i]);
    const conditional=compositions.map(k=>{
      const x=d[band][k],room=x.TOTAL-x.RENT_MKT;
      check(room>0&&Number.isFinite(x.RENT_FR)&&x.RENT_FR>=0&&x.RENT_FR<=room,'reduced or free stratum');
      return x.RENT_FR/room;
    });
    const all=d[band].TOTAL;
    check(all.TOTAL===100&&all.RENT_FR>=0&&all.RENT_FR+all.RENT_MKT<=100,'reduced or free total');
    const target=sum(rows,q=>q.people)*all.RENT_FR/100;
    const fitted=fitRates(rows.map((q,i)=>q.people*residual[i]),conditional,target);
    return fitted.map((p,i)=>p*residual[i]);
  });
}

function population(groups,full,combined,share){
  const x={people:0,market:0,reduced:0,free:0,other:0,paid:0,shortMarket:0,shortReduced:0,
    shortPeople:0,shortChildren:0,rentOnly40:0};
  for(const [i,q] of groups.entries()){
    const p=full[i],r=combined[i]*share,f=combined[i]-r;
    check(p>=0&&r>=0&&f>=0&&p+combined[i]<=1+1e-12,'overlapping tenure');
    x.people+=q.people;
    x.market+=q.people*p;x.reduced+=q.people*r;x.free+=q.people*f;
    x.other+=q.people*(1-p-combined[i]);
    x.shortMarket+=p*q.shortPeople;x.shortReduced+=r*q.halfShort;
    x.shortChildren+=p*q.shortChildren+r*q.halfChildren;
    x.rentOnly40+=p*q.rentOnly40+r*q.halfOnly40;
  }
  x.paid=x.market+x.reduced;
  x.shortPeople=x.shortMarket+x.shortReduced;
  check(Math.abs(x.paid+x.free+x.other-x.people)<1e-5&&x.shortPeople<=x.paid&&
    x.shortChildren<=x.shortPeople&&x.rentOnly40<=x.paid,'rental count conservation');
  return x;
}

export function paidRentReport(cells,housing,silc,{share=.5}={}){
  check(Number.isFinite(share)&&share>=0&&share<=1,'invalid fraction of reduced or free residents');
  const base=tenureReport(cells,housing,silc),groups=validateCells(cells,housing);
  const {rates,year,models}=base.series.at(-1);
  const combined=jointRates(groups,silc.years[year].distribution,rates);
  const national=population(groups,rates,combined,share);
  const cities=cells.cities.map(c=>({id:c.city,...population(c.groups,rates,combined,share)}));
  for(const key of Object.keys(national))
    check(Math.abs(sum(cities,c=>c[key])-national[key])<1e-5,'rental city sum');
  check(Math.abs(national.market-models.adjusted.renters)<1e-5&&
    Math.abs(national.shortMarket-models.adjusted.central)<1e-5,'market baseline changed');
  const scenarios=[0,.25,.5,.75,1].map(value=>{
    const q=population(groups,rates,combined,value);
    return {share:value,paid:q.paid,shortPeople:q.shortPeople,status:coverage(q.paid)};
  });
  return {formal:false,kind:'paying-renter-sensitivity',unit:'people',year,receipt:cells.receipt,
    share,priceFraction:.5,reference:rentGoal,status:coverage(national.paid),national,scenarios,cities};
}
