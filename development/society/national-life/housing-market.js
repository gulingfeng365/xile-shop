// Anonymous planning market. C38 tenantTarget includes rent-free households:
// it is an upper-bound demand scenario, never a count of signed contracts.
// A listing means supply offered for this use, including modeled renewals.
// No real vacancy, title, credit, household assignment or payment is inferred.
const areas=[30,60,72,83.8];
const sum=a=>a.reduce((s,v)=>s+v,0);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ratio=(a,b)=>b?a/b:0;
const fields=['households','shortage','rentalDemand','listings','leased','vacant','unmet',
  'unaffordable','newLeases','renewals','monthlyRent','saleDemand','saleSupply'];
const totals=rows=>Object.fromEntries(fields.map(k=>[k,sum(rows.map(r=>r[k]))]));
function check(ok,label) {
  if(!ok) throw new RangeError('住房市场 · '+label);
}

// Largest remainders. Partition existing and missing capacities separately
// so completion adds precisely the rental/owner mix in constructionDemand.
function split(n,weights) {
  const whole=sum(weights);
  check(nat(n)&&weights.every(nat)&&n<=whole,'分组数量');
  if(!n) return weights.map(()=>0);
  const out=weights.map(w=>Math.floor(w*n/whole));
  const ranked=weights.map((w,i)=>({i,r:w*n%whole})).sort((a,b)=>b.r-a.r||a.i-b.i);
  const extra=n-sum(out);
  for(let i=0;i<extra;i++) out[ranked[i].i]++;
  return out;
}

// Prices are whole modeled federation credits. Floor and quality adjust
// the same unit, never create additional supply. The benchmark is a
// two-bed 60 m² home at a neutral floor; sale value capitalizes monthly rent.
export function quoteHome(row,{beds,areaM2=areas[Math.min(beds,4)-1],floor=1,levels=floor,
  quality='standard',monthlyIncome=null}={}) {
  check(nat(beds)&&beds>0&&Number.isFinite(areaM2)&&areaM2>0,'面积与床位');
  check(nat(floor)&&floor>=1&&nat(levels)&&levels>=floor,'楼层');
  check(monthlyIncome===null||(Number.isFinite(monthlyIncome)&&monthlyIncome>=0),'收入');
  const grade={basic:0.69,standard:1,premium:row.affluent?1.68:1.42}[quality];
  check(Number.isFinite(grade),'品质');
  const height=levels===1?1:1+0.12*((floor-1)/(levels-1)-0.5);
  const size=(areaM2/60)**0.78*clamp(1+0.035*(beds-2),0.9,1.15);
  const rent=Math.max(1,Math.round(row.rent*size*grade*height));
  const price=Math.round(rent*row.capitalMonths*(quality==='premium'?1.12:1));
  check(nat(price)&&price>0,'报价');
  const rentBudget=monthlyIncome===null?null:Math.floor(monthlyIncome*0.3);
  return {beds,areaM2,floor,levels,quality,price,rent,pricePerM2:Math.round(price/areaM2),
    rentBudget,affordable:rentBudget===null?null:rent<=rentBudget};
}

function rentPool(row,beds,households,shortage,counts,budgets,listings,prior) {
  const areaM2=areas[beds-1];
  const rentalDemand=sum(counts);
  const basic=Math.round(listings*(row.affluent?0.25:0.35));
  const premium=Math.round(listings*(row.affluent?0.25:0.09));
  const offered={premium,standard:listings-basic-premium,basic};
  // Highest price first. Remove absorbed requests before considering the
  // next tier. An empty premium unit cannot satisfy a lower-budget request.
  const available=counts.slice(), rentByBand=counts.map(()=>0);
  const tiers={};
  for(const quality of ['premium','standard','basic']) {
    const quote=quoteHome(row,{beds,areaM2,quality});
    let vacant=offered[quality];
    for(let i=available.length-1;i>=0&&vacant;i--) {
      if(budgets[i]<quote.rent) continue;
      const take=Math.min(available[i],vacant);
      vacant-=take;
      available[i]-=take;
      rentByBand[i]+=take*quote.rent;
    }
    const leased=offered[quality]-vacant;
    // 1/12 of last month's leases turn over, bounded by current absorption.
    const renewals=Math.min(leased,Math.floor((prior?.tiers[quality].leased??0)*11/12));
    tiers[quality]={rent:quote.rent,price:quote.price,listings:offered[quality],leased,
      vacant,renewals,newLeases:leased-renewals,monthlyRent:leased*quote.rent};
  }
  const leased=rentalDemand-sum(available);
  const renewals=sum(Object.values(tiers).map(t=>t.renewals));
  const unaffordable=sum(counts.map((n,i)=>budgets[i]<tiers.basic.rent?n:0));
  return {beds,areaM2,households,shortage,rentByBand,rentalDemand,listings,leased,renewals,
    newLeases:leased-renewals,unmet:rentalDemand-leased,vacant:listings-leased,unaffordable,
    saleDemand:households-rentalDemand,saleSupply:households-shortage-listings,
    monthlyRent:sum(Object.values(tiers).map(t=>t.monthlyRent)),tiers,
    price:tiers.standard.price,rent:tiers.standard.rent,
    premiumRent:tiers.premium.rent,premiumPrice:tiers.premium.price};
}

function marketRow(d,locality,home,gap,built,prior,incomePct) {
  const {groups,households,tenantTarget}=d[locality];
  check(sum(home.bySize)===households&&sum(groups.map(g=>g.households))===households&&
    tenantTarget===home.tenantTarget&&groups.length===6,'住户总数');
  const missing=gap?.bySize??[0,0,0,0];
  const covered=home.bySize.map((n,i)=>n-missing[i]);
  const absent=split(gap?.rental??0,missing);
  const current=split(tenantTarget-sum(absent),covered);
  const shortages=built?[0,0,0,0]:missing;
  const shortageRate=ratio(sum(shortages),households);
  const highIncomeShare=ratio(groups[4].households+groups[5].households,households);
  const meanIncome=ratio(sum(groups.map(g=>g.householdTotal)),households)*incomePct/100;
  check(Number.isFinite(d.medianRent)&&d.medianRent>0&&Number.isFinite(d.landValue)&&d.landValue>0,'区域基准');
  // The geography archive and C38 use different nominal scales. Use land
  // and median rent as relative indices around rounded district medians.
  // Local earning power sets the scale. High-income areas retain basic stock.
  const affluent=highIncomeShare>=0.17&&(d.landValue>=645||highIncomeShare>=0.195);
  const location=clamp((d.medianRent/460)**0.30*(d.landValue/400)**0.09,0.78,1.65);
  const anchor=(0.25*clamp(meanIncome,420,1300))*location*(locality==='urban'?1:0.78)*
    (affluent?1.15:1)*(1+0.25*shortageRate);
  // Only last month's unmet *affordable* requests bid up the quote.
  // Empty listings depress it. Reversion to the local anchor bounds drift.
  const pressure=prior?ratio(prior.unmet-prior.unaffordable,prior.rentalDemand)-
    ratio(prior.vacant,prior.listings):0;
  const target=anchor*(1+0.18*pressure);
  const rent=prior?clamp(Math.round(0.65*prior.rent+0.35*target),Math.ceil(prior.rent*.95),Math.floor(prior.rent*1.05)):
    Math.round(anchor);
  const row={district:d.district,locality,affluent,meanIncome,highIncomeShare,rent,
    rentChangePct:prior?Math.round((rent/prior.rent-1)*10000)/100:0,
    capitalMonths:Math.round(190+36*(location-1)+(affluent?50:0)+30*shortageRate)};
  row.price=quoteHome(row,{beds:2}).price;
  // There is no income × household-size joint census here. Use proportional
  // band shares without replacement. This preserves both marginal totals.
  const remaining=split(tenantTarget,groups.map(g=>g.households));
  const budgets=groups.map(g=>Math.floor(0.30*ratio(g.householdTotal,g.households)*incomePct/100));
  row.bySize=home.bySize.map((n,i)=>{
    const demand=current[i]+absent[i];
    const counts=split(demand,remaining);
    counts.forEach((x,j)=>remaining[j]-=x);
    return rentPool(row,i+1,n,shortages[i],counts,budgets,built?demand:current[i],prior?.bySize[i]);
  });
  row.rentByBand=groups.map((_,i)=>sum(row.bySize.map(b=>b.rentByBand[i])));
  Object.assign(row,totals(row.bySize));
  check(sum(row.rentByBand)===row.monthlyRent,'分组租金');
  return row;
}

export function housingMarket(city,constructionDemand,built=false,{previous=null,incomePct=100}={}) {
  check(city.city===constructionDemand.city&&typeof built==='boolean','城市与补建');
  check(Number.isFinite(incomePct)&&incomePct>=0&&incomePct<=500,'收入比例');
  check(!previous||(previous.city===city.city&&nat(previous.month)),'上月城市');
  const key=r=>r.district+'/'+r.locality;
  const gaps=new Map(constructionDemand.rows.map(r=>[key(r),r]));
  check(gaps.size===constructionDemand.rows.length,'重复补建');
  const homes=new Map(city.homes.districts.map(d=>[d.district,d]));
  const prior=new Map((previous?.rows??[]).map(r=>[key(r),r]));
  const rows=[];
  for(const d of city.districts) {
    const home=homes.get(d.district);
    check(home,'缺失或重复的区');
    homes.delete(d.district);
    for(const locality of ['urban','rural']) {
      const id=d.district+'/'+locality;
      const gap=gaps.get(id);
      gaps.delete(id);
      check(!previous||prior.has(id),'上月区域');
      rows.push(marketRow(d,locality,home[locality],gap,built,prior.get(id),incomePct));
    }
  }
  check(!gaps.size&&!homes.size,'未知区域');
  return {city:city.city,month:(previous?.month??0)+1,rows,totals:totals(rows),built,
    formal:false,writes:0,mayAllocate:false,maySignLease:false};
}
