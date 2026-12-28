// Only calibrate parameters for the existing #26 firms. Sizes, hierarchy,
// baseline incumbents and vacancies come from the reviewed district inputs.
import {readFileSync} from 'node:fs';
import {basePrices,compareBasket,median,minimum,foodPrice} from './basket.mjs';
import {cents,prorate,requireInt} from './money.mjs';
import ref from '../fixtures/poland.json' with {type:'json'};
import {readIncomeAggregate} from '../../../society/world63-c38-income-read-runtime.mjs';

const read=file=>readFileSync(new URL('../../../../'+file,import.meta.url),'utf8');
export const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
export const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const bps=(n,r)=>prorate(n,r,10000);
export const rate=r=>Math.round(10000*r);
export function weightedMedian(rows,value,weight){
  const ordered=[...rows].sort((x,y)=>value(x)-value(y));
  const total=sum(rows,weight);
  let n=0;
  for(const row of ordered){
    n+=weight(row);
    if(total&&2*n>=total)return value(row);
  }
  return null;
}
export function allocate(n,weights){
  requireInt(n);
  const total=sum(weights,w=>requireInt(w));
  let used=0,cumulative=0;
  return weights.map(w=>{
    cumulative+=w;
    const next=prorate(n,cumulative,total);
    const delta=next-used;used=next;
    return delta;
  });
}
const wholesale=prorate(foodPrice,65,100);
// Physical quote per output unit, units per standard paid month, annual
// utilisation is a consequence of orders. These are sensitivity inputs,
// not Polish productivity observations. All quotes below are in cents.
export const sectors=Object.freeze({
  agriculture:{quote:wholesale,units:704,material:4300,pay:83,stock:450,capital:10,loss:85,label:'农产品篮当量'},
  manufacturing:{quote:12100,units:246,material:5500,pay:106,stock:900,capital:16,loss:18,label:'标准批件'},
  services:{quote:9750,units:156,material:1950,pay:100,stock:0,capital:6,loss:0,label:'可计费小时'},
  construction:{quote:18200,units:145,material:4650,pay:111,stock:0,capital:13,loss:0,label:'完工工时'}
});
export const sectorKeys=Object.keys(sectors);
const prices=ref.retail.prices;
const gradient=ref.cities.rent;
const metro=Object.values(gradient).reduce((a,b)=>a+b)/4;

function priceProfile(city){
  const {population:p,capital,urbanRate}=city;
  const tier=city.id==='YD-XL-XLC'?'federal':capital?'regional':'local';
  const size=Math.log(p/400000);
  const stress=.048*size+.08*(urbanRate-.74)+(capital ? .03 : 0);
  const local=rate(1+stress);
  const list=tier==='federal'?gradient.Warsaw:capital?
    gradient.Poznan+clamp((p-600000)/1000000,0,1)*(gradient.Krakow-gradient.Poznan):
    Math.round(gradient.Poznan*clamp(.94+.1*size,.68,1.04));
  // Match a single bedroom away from the centre to the *relative*
  // listing gradient. No conversion from an unspecified listing to m².
  const rentIndex=rate(list/metro);
  const saleIndex=rate(1+.095*size+(capital ? .045 : 0)+.12*(urbanRate-.74));
  const values={food:1+.31*stress,rent:rentIndex/10000,utilities:1+.25*stress,
    goods:1+.21*stress,transport:1+.6*stress,communications:1+.12*stress};
  const quotes=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,bps(basePrices[k],rate(v))]));
  const familyRent=bps(cents(prices.threeBedroomsOutskirts),rentIndex);
  const sale45=45*bps(cents(prices.saleOutsidePerM2),saleIndex);
  return {id:city.id,state:city.parentId,name:city.name,population:p,urbanRate,industry:city.industry,
    tier,local,rentIndex,saleIndex,quotes,familyRent,sale45,ratio:compareBasket(quotes).ratio};
}

function mix(d){
  const farm=Math.min(.45,d.farmJobs/d.employed);
  const industry=/制造|工业|船舶|能源|矿业|盐业/.test(d.industry);
  const agriculture=clamp(farm*.82+.02,.024,.39);
  const manufacturing=industry ? .31 : .18;
  const construction=.075+.025*d.urbanRate;
  return [agriculture,manufacturing,1-agriculture-manufacturing-construction,construction].map(rate);
}
const grades=[12,14,16,18,20],weights=[35,25,20,15,5];
export function payBands(plan,employed){
  const counts=allocate(employed,weights);
  return plan.salaries.map((salary,i)=>({salary,people:counts[i]}));
}
export function payroll(plan,workers){
  return requireInt(sum(payBands(plan,workers),r=>r.salary*r.people));
}

// Use only public C38 counts/statistics. Never resolve a named household.
export async function calibration(source,variant='joint',technology=null){
  check(technology===null||typeof technology==='function'&&variant==='joint','technology scenario');
  if(!['joint','physical'].includes(variant))throw Error('parameter scenario');
  const geo=JSON.parse(read('design/world/regions.json'));
  const income=await readIncomeAggregate(read('development/society/world63-c38-income-projection.json.gz.b64'));
  check(income.population===25000000&&income.households===13227834,'public C38 scope');
  const districtById=new Map(geo.filter(r=>r.tier==='district').map(d=>[d.id,d]));
  const cities=geo.filter(c=>c.tier==='city').map(c=>{
    check(/^[A-Z0-9-]+$/.test(c.id),'city key');
    const a=JSON.parse(read('design/world/cities/'+c.id+'.json'));
    check(a.version==='XL-GEO-1.0-rc1'&&a.status==='candidate'&&a.city.id===c.id&&
      a.city.name===c.name&&a.city.population===c.population&&a.city.parentId===c.parentId,'city provenance');
    return priceProfile(a.city);
  });
  const cityById=new Map(cities.map(c=>[c.id,c]));
  check(cities.length===63&&cityById.size===63&&cities.filter(c=>c.tier!=='local').length===12,'city coverage');
  const rows=[],samples=[],districts=[];
  const physical=variant==='physical';
  for(const leaf of source.districts){
    const d=districtById.get(leaf.id),city=cityById.get(leaf.parentId);
    check(d&&city&&['id','parentId','name','population','jobs','employed','urban','rural'].every(k=>d[k]===leaf[k]),'candidate lineage');
    const mixBps=mix(d),workers=allocate(d.employed,mixBps),open=allocate(d.jobs-d.employed,mixBps);
    // A village dwelling is a scenario proxy. No real lease is repriced.
    const rent=physical?d.medianRent*100:bps(city.quotes.rent,rate(.65+.35*d.urbanRate));
    districts.push({id:d.id,name:d.name,city:city.id,state:city.state,urban:d.urban,rural:d.rural,
      residents:d.population,employed:d.employed,jobs:d.jobs,rent});
    for(const [i,industry] of sectorKeys.entries()){
      const count=workers[i],s=sectors[industry];
      const scale=clamp(Math.log(count/5000),-2,3);
      const efficiency=rate(1+.018*scale+.07*(d.urbanRate-.72));
      const wageFactor=rate((city.local/10000)*s.pay/100*(1+.011*scale+.065*(d.urbanRate-.72)));
      const raw=grades.map(pay=>bps(median,wageFactor)*pay/14);
      allocate(count,weights).forEach((people,j)=>samples.push({people,score:raw[j]}));
      const localQuote=rate(1+.47*(city.local/10000-1));
      const plan=technology?.(industry,efficiency,localQuote);
      if(technology)check(plan&&requireInt(plan.price,1)>0&&requireInt(plan.material,1)<10000&&
        plan.productivity>0&&Number.isFinite(plan.productivity),'production inputs');
      const price=physical?100:bps(s.quote,localQuote);
      rows.push({id:d.id+'-'+industry,district:d.id,industry,workers:count,seats:count+open[i],
        price,material:s.material,efficiency,raw,...(plan?{price:plan.price,material:plan.material,productivity:plan.productivity}:{})});
    }
  }
  const anchor=weightedMedian(samples,r=>r.score,r=>r.people);
  for(const r of rows){
    const s=sectors[r.industry];
    r.salaries=r.raw.map(q=>physical?1200:Math.max(minimum,Math.round(q*median/anchor)));
    delete r.raw;
    const wage=payroll(r,r.workers);
    // Physical-only control retains the old wage of 12/month and price
    // 1/unit. It changes output and capacity, not the unit of account.
    if(!technology)r.productivity=physical?bps([33,41,24,35][sectorKeys.indexOf(r.industry)]*100,r.efficiency)/100:bps(s.units,r.efficiency);
    r.capacity=Math.floor(r.productivity*r.seats);
    r.fixed=s.capital*wage;
    r.debt=bps(r.fixed,1800);
    const input=bps(Math.floor(r.workers*r.productivity)*r.price,r.material);
    const months=rate(1.4+Math.min(.6,2000/r.workers));
    r.working=bps(wage+input,months);
    r.reserve=r.working;
    r.input=prorate(input,1,Math.floor(r.workers*r.productivity));
  }
  const jobs=sum(rows,r=>r.seats),employees=sum(rows,r=>r.workers);
  check(rows.length===1184&&new Set(rows.map(r=>r.id)).size===1184&&employees===11791445&&jobs===12678963,'opening slots');
  const medianSalary=weightedMedian(rows.flatMap(q=>payBands(q,q.workers)),p=>p.salary,p=>p.people);
  return {variant,cities,districts,rows,employees,jobs,medianSalary,scope:{population:income.population,
    households:income.households,calibration:income.calibration,groups:income.all.groups.map(g=>({
      households:g.households,people:g.people,income:g.householdTotal,workers:g.historicalEmployed,retired:g.retired}))}};
}
