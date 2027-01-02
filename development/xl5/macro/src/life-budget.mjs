// Separate the candidate's original receipts from all PLN simulations.
// The meal component of the Polish survey excludes restaurant services.
// It is a household expense reference, not a calorie or poverty threshold.
import {visitMonth,lifePin,monthEnd} from '../fixtures/life-sample.mjs';
import reference from '../fixtures/poland.json' with {type:'json'};
import {check,sum} from './calibration.mjs';
import {median,minimum,foodPrice,oldFood} from './basket.mjs';
import {add,prorate,cents,shiftPay} from './money.mjs';

const survey=reference.householdSurvey;
export function foodBudget(foodQuote,people=1){
  check(Number.isSafeInteger(people)&&people>=1&&people<=4&&Number.isSafeInteger(foodQuote)&&foodQuote>0,'invalid food quote');
  return prorate(cents(survey.averageSpendPerPersonMonthly)*survey.weightsPerThousand.food*people,foodQuote,1000*foodPrice);
}
const empty=()=>({people:0,homes:0,children:0,retired:0,employedAtOpening:0,opening:0,income:0,expense:0,
  closing:0,drawingHomes:0,drawingPeople:0,emptyHomes:0,emptyPeople:0,drawn:0,saved:0,deficitAtZero:0});
function record(r,people,children,retired,workers,opening,income,closing){
  const expense=opening+income-closing;
  check(people>=1&&people<=4&&workers+children+retired<=people&&opening>=people-children&&
    Number.isSafeInteger(income)&&income>=0&&Number.isSafeInteger(closing)&&closing>=0&&
    Number.isSafeInteger(expense)&&expense>=0,'monthly budget');
  r.people+=people;r.homes++;r.children+=children;r.retired+=retired;r.employedAtOpening+=workers;
  r.opening+=opening;r.income+=income;r.expense+=expense;r.closing+=closing;
  if(opening>closing){r.drawingHomes++;r.drawingPeople+=people;r.drawn+=opening-closing}
  else r.saved+=closing-opening;
  if(!closing){r.emptyHomes++;r.emptyPeople+=people;r.deficitAtZero+=expense-income}
}
export function validateLife(report){
  const {cities,all,groups,daily}=report;
  check(report.formal===false&&report.reference===lifePin&&report.closingDigest===monthEnd&&report.legacyUnit==='major-v1'&&
    cities.length===63&&new Set(cities.map(q=>q.id)).size===63,'unverified month');
  for(const k of Object.keys(empty())){
    check(sum(cities,r=>r[k])===all[k]&&sum(Object.values(groups),r=>r[k])===all[k],'life coverage '+k);
  }
  for(const q of [...cities,all,...Object.values(groups)]){
    for(const key of Object.keys(empty()))check(Number.isSafeInteger(q[key])&&q[key]>=0,'invalid budget value');
    check(q.opening+q.income===q.closing+q.expense&&q.drawn-q.saved===q.expense-q.income&&
      q.homes>=q.drawingHomes&&q.drawingHomes>=q.emptyHomes&&q.drawingPeople>=q.emptyPeople&&
      q.drawn>=q.deficitAtZero&&q.drawingPeople<=q.people,'life flows');
  }
  check(all.people===25000000&&all.homes===13227834&&all.employedAtOpening===11791445&&
    all.children===5823567&&all.retired===2761857&&daily.services+daily.packs-daily.discount===daily.expense&&
    ['opening','income','expense','closing'].every(k=>all[k]===daily[k]),'life controls');
  return report;
}
export function budgets({totals,verified,weights}){
  const cities=new Map(),codes=new Map(),all=empty();
  function district(d){
    const code=d.places[0].cityId;
    check(typeof code==='string'&&d.places.every(p=>p.cityId===code)&&
      (!codes.has(d.city)||codes.get(d.city)===code),'city mismatch');
    codes.set(d.city,code);
  }
  const groups={withChildren:empty(),retiredOnly:empty(),other:empty()};
  function home(city,n,kids,retired,workers,young,opening,income,cash){
    let q=cities.get(city);
    if(!q){q={id:codes.get(city),...empty()};cities.set(city,q)}
    record(q,n,kids,retired,workers,opening,income,cash);
    record(all,n,kids,retired,workers,opening,income,cash);
    record(kids?groups.withChildren:n===retired?groups.retiredOnly:groups.other,
      n,kids,retired,workers,opening,income,cash);
  }
  function finish(){
    for(const [id,c] of cities)check(c.income===weights.get(id),'mismatched city');
    const {earned,residentReturn,pensions,incomeSupport,contributions}=verified.flows;
    check(earned+residentReturn===all.income&&pensions+incomeSupport===contributions,'legacy transfer');
    return validateLife({formal:false,reference:lifePin,closingDigest:monthEnd,legacyUnit:'major-v1',
      daily:totals,legacyFlows:verified.flows,all,groups,cities:[...cities.values()],
      survey:{year:survey.for,unit:'PLN cents',foodPerPerson:foodBudget(foodPrice),minimumMonthly:minimum,
        medianMonthly:median,foodPrice,oldBasketMajor:oldFood/100,
        grossAtFloorPooled:shiftPay(minimum,totals.shifts),
        grossAtMedianPooled:shiftPay(median,totals.shifts)},
      cashChange:add(all.closing,-all.opening)});
  }
  return {home,finish,district};
}
if(import.meta.main)console.log(JSON.stringify(await visitMonth(process.argv[2],process.argv[3],budgets),null,2));
