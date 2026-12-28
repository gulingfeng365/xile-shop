// Sensitivity of a fully reconciled payroll. The only available income
// and starting cash are the amounts in the #26 household pool. The split
// is statistical. It confers no pension, stock, job or welfare entitlement.
import {foodBudget} from './life-budget.mjs';
import {check} from './calibration.mjs';
import {minimum} from './basket.mjs';
import {referencePay} from './pl-household.mjs';
import {add,cents,requireInt,prorate} from './money.mjs';
import source from '../fixtures/poland.json' with {type:'json'};

const pensionReference=cents(source.householdSurvey.averageSpendPerPersonMonthly);
const needReference=referencePay(minimum).net;
export const scale=(size,young)=>10+5*(size-1)-2*young;

// Cent-exact allocation with a running remainder. It pays only the
// available envelope. A zero denominator cannot absorb a positive amount.
export function portions(amount,total){
  requireInt(amount);requireInt(total);
  check(!amount||total>0,'unallocated money');
  let weight=0,previous=0;
  return {take(n){
    if(!n)return 0;
    weight+=n;
    const next=prorate(amount,weight,total);
    const share=next-previous;
    previous=next;return share;
  },close(){check(weight===total&&previous===amount,'unbalanced shares')}};
}

// Same person weighting and modified OECD scale as the original C38
// distributionStats. A typed sample avoids millions of JS records.
export function distribution(values){
  const m=values.length;
  check(m>0,'missing income');
  if(Array.isArray(values))values.sort((a,b)=>a-b);
  else values.sort();
  const median=values[Math.ceil(m/2)-1];
  let low=0,high=0,sum=0,numerator=0,below=0;
  for(let i=0;i<m;i++){
    const v=values[i];
    check(Number.isFinite(v)&&v>=0,'invalid equivalent income');
    sum+=v;numerator+=v*(2*i+1-m);
    if(v<.6*median)below++;
    if(i<m*.2)low+=v*Math.min(1,m*.2-i);
    if(i+1>m*.8)high+=v*Math.min(1,i+1-m*.8);
  }
  return {people:m,median,mean:sum/m,gini:sum?numerator/(m*sum):null,
    s80s20:low?high/low:null,below60Share:below/m};
}

const fields=['people','homes','children','adults','workers','retired','opening','gross','deductions','pension',
  'support','surplus','income','food','withoutRent','rent','foodShort','foodShortPeople','fixedShort','rentShort',
  'drawingForRent','noIncome','noAdultOpening','foodGap','rentGap'];
const empty=()=>Object.fromEntries(fields.map(k=>[k,0]));
export function householdQuotes(c){
  const q=c.quotes;
  // Same representative dwellings as the five profile report, with
  // full per-capita GUS food weights here to include every child.
  return Array.from({length:4},(_,k)=>{
    const size=k+1,food=foodBudget(q.food,size);
    const utilities=prorate(q.utilities,size<=2?45:75,85);
    return {food,rent:size<=2?q.rent:c.familyRent,pass:q.transport,
      fixed:add(food,utilities,2*q.goods,q.communications)};
  });
}

export function exposure({homes,cities},flow,prices,{withSurplus=true,inspect=null,carried=null}={}){
  const n=homes.size.length;
  const byId=new Map(prices.map(c=>[c.id,c]));
  const tables=cities.map(id=>householdQuotes(byId.get(id)));
  if(carried!==null)check(carried.length===n&&!withSurplus&&!flow.householdSurplus,'unverified opening balances');
  const rows=cities.map(id=>({id,...empty()}));
  const groups={children:empty(),retiredOnly:empty(),others:empty()};
  const values=new Float64Array(homes.size.reduce((n,v)=>n+v,0));
  let gross=0,retired=0,weight=0;
  for(let i=0;i<n;i++){
    gross+=homes.gross[i];retired+=homes.older[i];weight+=homes.cashWeight[i];
  }
  check(gross===flow.wages&&flow.deductions<=gross&&flow.returns<=flow.deductions&&
    add(gross,-flow.deductions,flow.returns,flow.householdSurplus)===flow.disposable,'unfunded income');
  const pensions=Math.min(flow.returns,retired*pensionReference);
  const retirement=portions(pensions,retired);
  const charges=portions(flow.deductions,gross);
  const afterCharge=new Uint32Array(n),annuity=new Uint32Array(n);
  let need=0;
  function short(i){
    const modelScale=scale(homes.size[i],homes.young[i]);
    return Math.max(0,Math.round(needReference*modelScale/10)-afterCharge[i]-annuity[i]);
  }
  for(let i=0;i<n;i++){
    afterCharge[i]=homes.gross[i]-charges.take(homes.gross[i]);
    annuity[i]=retirement.take(homes.older[i]);
    need+=short(i);
  }
  retirement.close();charges.close();
  const support=Math.min(flow.returns-pensions,need);
  const benefits=portions(support,need),surplus=portions(withSurplus?flow.householdSurplus:0,weight);
  const opening=carried===null?portions(flow.opening[0],weight):null;
  const retained=flow.returns-pensions-support+(withSurplus?0:flow.householdSurplus);
  let p=0,minOpening=Infinity;
  for(let i=0;i<n;i++){
    const size=homes.size[i],kids=homes.kids[i],adults=size-kids,working=homes.working[i];
    check(size>=1&&size<=4&&adults>=1&&working+homes.older[i]<=adults&&homes.young[i]<=kids,'home rows');
    const w=homes.cashWeight[i],start=opening?opening.take(w):requireInt(carried[i]);
    const cash=afterCharge[i]+annuity[i],support=benefits.take(short(i)),profit=surplus.take(w);
    const net=cash+support+profit;
    const equivalent=net*10/scale(size,homes.young[i]);
    for(let j=0;j<size;j++)values[p++]=equivalent;
    const index=homes.city[i],q=tables[index][size-1];
    const fixed=q.fixed+working*q.pass,full=fixed+q.rent;
    // Stream the same allocations to isolated timing tests. No second
    // estimate of tax, pensions, support, starting cash or family weights.
    if(inspect)inspect(i,start,afterCharge[i],annuity[i],support,q.food,fixed,q.rent);
    minOpening=Math.min(minOpening,Math.floor(start/adults));
    const group=kids?groups.children:size===homes.older[i]?groups.retiredOnly:groups.others;
    for(let j=0;j<2;j++){
      const a=j?group:rows[index];
      a.homes++;a.people+=size;a.children+=kids;a.adults+=adults;a.workers+=working;a.retired+=homes.older[i];
      a.opening+=start;a.gross+=homes.gross[i];a.deductions+=homes.gross[i]-afterCharge[i];
      a.pension+=annuity[i];a.support+=support;a.surplus+=profit;a.income+=net;
      a.food+=q.food;a.withoutRent+=fixed;a.rent+=q.rent;
      if(net<q.food){a.foodShort++;a.foodShortPeople+=size;a.foodGap+=q.food-net}
      if(net<fixed)a.fixedShort++;
      if(net<full){a.rentShort++;a.rentGap+=full-net}
      if(net<full&&net+start>=full)a.drawingForRent++;
      if(!net)a.noIncome++;
      if(start<adults)a.noAdultOpening++;
    }
  }
  check(p===values.length,'people');
  benefits.close();surplus.close();opening?.close();
  const all=empty();
  for(const k of fields){
    all[k]=rows.reduce((s,r)=>s+r[k],0);
    check(all[k]===Object.values(groups).reduce((s,r)=>s+r[k],0),'city groups');
  }
  check(all.income+retained===flow.disposable&&all.gross===gross&&all.opening===flow.opening[0]&&
    all.deductions===flow.deductions&&all.pension+all.support<=flow.returns,'cash allocation');
  return {withSurplus,kind:'isolated household exposure',unit:'cent-v2',pensionReference,needReference,
    gross,retained,minOpening,income:distribution(values),all,groups,cities:rows};
}
