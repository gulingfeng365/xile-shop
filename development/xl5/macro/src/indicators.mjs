import {distributionStats} from '../../../society/world63-c38-income-distribution.mjs';
import {basePrices,compareBasket,foodPrice} from './basket.mjs';
import {payBands,sum,weightedMedian,check,allocate} from './calibration.mjs';

// Report a sample index, never silently impute a missing quote or use
// current quantities as weights. A base change starts a new series.
export function priceIndex(lines){
  const seen=new Set();
  let observed=0,relative=0,total=0;
  for(const {id,weight,base,current} of lines){
    check(typeof id==='string'&&id.length>0&&!seen.has(id),'invalid price key');
    seen.add(id);
    check(Number.isSafeInteger(weight)&&weight>0&&Number.isSafeInteger(base)&&base>0,'price base');
    total+=weight;
    if(current===null)continue;
    check(Number.isSafeInteger(current)&&current>0,'bad price');
    observed+=weight;relative+=weight*current/base;
  }
  return {index:observed?100*relative/observed:null,coverage:total?observed/total:0,sample:observed!==total};
}

function groupIncome(params,flows,employed){
  // No identity crosswalk from the public C38 aggregates to #26 firms.
  // Use the C38 quantile curve, not reconstructed individual earnings.
  // The lower bands have greater labour exposure in this sensitivity
  // estimate. We never change salaries to meet a distribution target.
  const {scope:{calibration:c,groups,population},employees}=params;
  const active=employed/employees;
  const amounts=groups.map((g,i)=>Math.max(1,Math.round(g.income*Math.max(.03,1+(active-1)*(1.4-.13*i)))));
  const cash=allocate(flows.disposable,amounts);
  const sample=[];
  let n=0;
  for(const [i,g] of groups.entries()){
    const scale=cash[i]/100/g.income;
    // 512 weighted cells per public band. The integer population count
    // in each band is preserved even at the two quintile cutoffs.
    for(let k=0;k<512;k++){
      const people=Math.floor((k+1)*g.people/512)-Math.floor(k*g.people/512);
      const x=(n+people/2)/population-.5;
      sample.push({people,income:scale*c.scale*Math.exp(c.a*x+c.b*x*x*x)});
      n+=people;
    }
  }
  check(n===population&&sum(cash,x=>x)===flows.disposable,'household distribution');
  if(!flows.disposable)return {people:n,median:0,mean:0,gini:null,s80s20:null,poverty:null};
  return distributionStats(sample);
}

const byCategory={
  food:{agriculture:65,manufacturing:35},goods:{manufacturing:100},
  utilities:{services:55,manufacturing:45},transport:{services:60,manufacturing:40},
  communications:{services:85,manufacturing:15}
};
export function samplePrices(params,state){
  // Quote observed by the scenario during the month, not the next quote.
  const groups=new Map(),jobs=[];
  let available=0,weighted=0,eligible=0;
  for(const e of Object.values(state.economy.enterprises)){
    eligible+=e.xl5.normalUnits*e.xl5.price;
    if(e.lastPeriodKey!==state.lastPeriodKey)continue;
    const r=e.xl5.receipt;
    jobs.push(...payBands(e.xl5,r.workers));
    if(!r.sales)continue;
    available+=e.xl5.normalUnits*e.xl5.price;weighted+=e.xl5.normalUnits*r.price;
    const g=groups.get(e.industry)??{atBase:0,now:0};
    g.now+=e.xl5.normalUnits*r.price;g.atBase+=e.xl5.normalUnits*e.xl5.price;
    groups.set(e.industry,g);
  }
  const prices={};
  let rent=0,baseRent=0;
  for(const d of params.districts){
    const current=state.housing.regions[d.id].medianRent;
    rent+=d.residents*current*100;baseRent+=d.residents*d.rent;
  }
  prices.rent=rent>0?Math.round(basePrices.rent*rent/baseRent):null;
  for(const [k,weights] of Object.entries(byCategory)){
    const entries=Object.entries(weights);
    prices[k]=entries.some(([id])=>!groups.has(id))?null:
      Math.round(basePrices[k]*sum(entries,([id,w])=>w*groups.get(id).now/groups.get(id).atBase)/100);
  }
  const {coverage,ratio}=compareBasket(prices);
  const median=weightedMedian(jobs,p=>p.salary,p=>p.people);
  const food=prices.food;
  return {kind:'scenario-price-sample',coverage,prices,index:ratio===null?null:ratio*100,
    quoteShare:available/eligible,tradedProducer:available?100*weighted/available:null,matchedSectors:groups.size,
    foodBase:foodPrice,medianGross:median,baskets:median&&food?median/food:null,
    shiftBaskets:median&&food?median/44/food:null};
}

export function cycle(current,prior){
  const recent=prior.slice(-5).concat(current);
  if(recent.length<6||recent.some(r=>r.priceCoverage!==recent[0].priceCoverage||r.series!==current.series))
    return {phase:'insufficient-history',change:null};
  const before=sum(recent.slice(0,3),q=>q.real),now=sum(recent.slice(3),q=>q.real);
  if(!before)return {phase:'base-unavailable',change:null};
  const change=now/before-1;
  // Descriptive three-month volume comparison, not an official recession call.
  const jobs=recent.at(-1).employed-recent[2].employed;
  return {phase:change<-.01&&jobs<0?'contraction':change>.01&&jobs>0?'expansion':
    Math.abs(change)<=.01?'stable':'mixed',change,jobs};
}
export function indicators(params,state,accounts,earlier,series){
  const e=state.economy,f=e.xl5.flows,n=accounts.country;
  const price=params.variant==='joint'?samplePrices(params,state):null;
  const income=params.variant==='joint'?groupIncome(params,f,n.employed):null;
  const record={series,period:n.period,nominal:n.nominal,real:n.real,people:n.people,employed:n.employed,
    payroll:n.payroll,sales:n.sales,exits:n.exits,active:n.active,prices:price,priceCoverage:price?.coverage??null,
    incomeEstimate:income,producerIndex:e.indicators.cpi,profit:n.profit,creditGap:n.gap,inventory:n.stock,
    consumption:f.consumption,wealthEffect:false,scenarioFlows:f,estimatedIncomeScope:income?'fixed C38 opening cohort':null};
  return {...record,cycle:cycle(record,earlier)};
}
