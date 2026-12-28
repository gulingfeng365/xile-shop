import {inCents,legacyView,prorate,add,priceForDays,shiftPay} from './money.mjs';
import {foods,median,minimum,oldFood,foodPrice,compareBasket,basePrices} from './basket.mjs';
import {bps,sum,weightedMedian,payBands,check} from './calibration.mjs';
import inputs from '../fixtures/poland.json' with {type:'json'};

// Immutable synthetic examples in *old* whole units. No proposal for a
// deposit exchange rate can be inferred from a price or wage relative.
const examples={
  saver:{deposit:8500,wages:704},
  debtor:{deposit:560,debt:4600,instalment:220,wages:704},
  owner:{balance:600,homeValue:6480,debt:2400,instalment:160,wages:1056},
  renter:{balance:210,rent:240,wages:528},
  company:{cash:75000,inventoryValue:8400,receivable:2200,debt:60000,instalment:5000,costs:26000,wages:12600,contract:39000}
};
function measure(record){
  const r=record.fields;
  const assets=sum(['cash','balance','deposit','homeValue','inventoryValue','receivable'],k=>r[k]??0);
  const income=r.contract??r.wages;
  const net=assets-(r.debt??0);
  const liquid=add(r.balance??0,r.deposit??0,r.cash??0);
  return {net,liquid,repaymentShare:(r.instalment??0)/income,rentShare:(r.rent??0)/income,
    liquidFoodBaskets:liquid/r.price,monthlyFoodBaskets:income/r.price};
}
export function denominationImpacts(){
  return Object.entries(examples).map(([businessId,terms])=>{
    const source={businessId,unit:'major-v1',denomination:1,fields:{...terms,price:106}};
    return {businessId,before:measure(source),after:[1,10,100].map(factor=>{
      const output=inCents(source,factor);
      const restored=legacyView(output).fields;
      check(Object.entries(source.fields).every(([k,n])=>restored[k]===n),'impact reversal');
      return {unit:'cent-v2',factor,...measure(output)};
    })};
  });
}

// Food expenditure is a survey budget, not a diet of five repeated packs.
// We separately show the count of affordable five-item reference baskets.
const cases=[
  // case, adults, dependants, wage quantile, housing, per-month commute
  ['single',1,0,.5,'one',1],
  ['parents',2,1,.5,'family',2],
  ['rural',2,2,.25,'rural',0],
  ['low',1,1,0,'one',1],
  ['upper',1,0,.9,'one',1]
];
function quantile(rows,p){
  const n=sum(rows,r=>r.people);
  let a=0;
  for(const r of rows)if((a+=r.people)>=n*p&&r.people)return r.salary;
}
export function profiles(city,pay){
  const sorted=[...pay].sort((a,b)=>a.salary-b.salary);
  const q=city.quotes;
  return Object.fromEntries(cases.map(([name,workers,children,level,house,passes])=>{
    const gross=workers*(name==='low'?minimum:quantile(sorted,level));
    const net=bps(gross,8000);
    const rent=house==='rural'?bps(city.familyRent,6500):house==='one'?q.rent:city.familyRent;
    const area=house==='one'?45:house==='family'?75:85;
    const residents=workers+children;
    const utilities=prorate(q.utilities,area,85);
    const food=prorate(201500*251,workers*10+children*7,10000);
    const grocery=prorate(food,q.food,basePrices.food);
    const commute=passes?q.transport*passes:prorate(q.fuel??596,45,1);
    const essentials=add(rent,grocery,commute,utilities,2*q.goods,q.communications);
    return [name,{workers,children,gross,net,rent,utilities,food:grocery,commute,goods:2*q.goods,
      broadband:q.communications,essentials,remaining:net-essentials,essentialShare:essentials/net,
      rentShare:rent/net,netFoodBaskets:net/q.food}];
  }));
}

export function impactReport(params){
  const {scope,cities,rows,districts,medianSalary}=params;
  const byId=new Map(districts.map(d=>[d.id,d]));
  const comparisons=cities.map(c=>{
    const employers=rows.filter(r=>byId.get(r.district).city===c.id);
    const wages=employers.flatMap(r=>payBands(r,r.workers));
    const medianPay=weightedMedian(wages,p=>p.salary,p=>p.people);
    const burden=profiles(c,wages);
    const relative=c.quotes.rent/basePrices.rent;
    const deviating=compareBasket(c.quotes).lines.filter(q=>q.flag).map(q=>{
      check(q.id==='rent','unexplained non-housing deviation');
      return {category:q.id,ratio:relative,reason:c.tier==='federal'?'higher-capital-listing-gradient':
        c.tier==='regional'?'regional-listing-gradient':'smaller-locality-assumption'};
    });
    const price=c.quotes.food;
    return {...c,employees:sum(employers,r=>r.workers),medianPay,
      perShiftBaskets:(medianPay/44)/price,burden,deviating,
      homePriceToGrossYears:c.sale45/(12*medianPay),grossRentYield:12*c.quotes.rent/c.sale45};
  });
  const priceRatio=sum(cities,c=>c.ratio*c.population)/scope.population;
  return {kind:'isolated-base-estimate',partOf:'XL5-MACRO',currency:'cent-v2',monthShifts:44,
    wage:{minimum,median:medianSalary,relativeDeviation:medianSalary/median-1,
      firstMinimumShift:shiftPay(minimum,1),firstMedianShift:shiftPay(median,1)},
    householdEquivalenceOpening:scope.calibration,comparison:{foodPrice,oldFood,
      oldMedianGradeShift:1600,oldShiftBaskets:1600/oldFood,newShiftBaskets:median/44/foodPrice,
      oldGrossMonthly:70400,wageRelative:median/70400,foodRelative:foodPrice/oldFood,
      legacySevenDay:5400,legacyRentJanuary:priceForDays(5400,7,31),
      legacyRentShare:priceForDays(5400,7,31)/70400,
      legacyUnverified:['observed-rent','actual-transit-charge','tax-change','rice-quality-premium']},
    reference:inputs.recorded,items:foods.map(f=>({...f,legacyRelative:f.legacyCents/f.baseCents})),
    fixedQuantity:{nationalRatio:priceRatio,target:[.9,1.1],...compareBasket(basePrices)},
    cities:comparisons,denominations:denominationImpacts()};
}
