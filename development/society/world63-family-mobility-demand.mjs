// Private server-side planning; there is no asset, purchase, or loan authority here.
import {completeProjection} from './world63-family-mobility-projection.mjs';
import {GROUPS,TARGET,groupOf,equivalenceScale,observedHouseholdIncome} from './world63-c38-income-distribution.mjs';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {fleet,quoteCar,secondHand,specialPermit,parseFleetPlate} from '../../site/city2d-fleet.js';
import {catalog} from '../../site/city2d-catalog.js';

const natural=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=256&&x.trim()===x;
const compact=quoteCar(1).total;
const logistic=x=>1/(1+Math.exp(-x));

// [5] is passenger capacity, excluding the driver. Even a two-seater can be
// a private car. Fleet service bodies and vehicles with special permits cannot.
export function passenger(model){
 if(!natural(model)||!fleet[model]||specialPermit(model)||fleet[model][5]<1)return false;
 const style=fleet[model][4],spec=catalog[style];
 if(!spec)return ['sedan','compact','suv','wagon','van'].includes(style);
 return spec.group>=1&&spec.group<=5&&!['taxi','hail','ranger','flat'].includes(spec.kit);
}

// GUS 2024 household budget survey, chart 13 (households with a car).
// Eurostat ilc_enevt_03, PL 2025, TOTAL/TOTAL (persons in 2+ car households).
// See the handoff for the different denominators and private-use limitations.
export const benchmarks=Object.freeze({
 urban:Object.freeze({householdsWithCar:.694,peopleWithMultiple:.289,referenceTransit:.70}),
 rural:Object.freeze({householdsWithCar:.863,peopleWithMultiple:.595,referenceTransit:.25})
});

function utility(group,size,transit,income,price){
 return .20*(group-2)+.70*Math.min(3,size-1)-1.15*transit+
  .55*Math.log(Math.max(.001,income/TARGET.median)*compact/price);
}
const sum=(rows,f)=>rows.reduce((total,row)=>total+f(row),0);
function fit(target,expected){
 let low=-50,high=50;
 for(let i=0;i<55;i++){
  const mid=(low+high)/2;
  if(expected(mid)<target)low=mid;else high=mid;
 }
 if(!(Math.abs(expected(high)-target)<1e-5))throw Error('unreachable benchmark');
 return high;
}

function fitArea(source,reference){
 const cells=[];
 if(source.groups?.length!==GROUPS.length)throw Error('C38 groups');
 for(const [group,g] of source.groups.entries()){
  if(g.name!==GROUPS[group]||![g.singleHouseholds,g.multiHouseholds,g.people,g.households].every(natural)||
    g.singleHouseholds+g.multiHouseholds!==g.households||g.people<g.singleHouseholds+2*g.multiHouseholds||
    !Number.isFinite(g.meanHousehold)||g.meanHousehold<0)throw Error('C38 cells');
  for(const single of [true,false]){
   const households=single?g.singleHouseholds:g.multiHouseholds;
   if(!households)continue;
   const people=single?households:g.people-g.singleHouseholds;
   const score=utility(group,people/households,reference.referenceTransit,g.meanHousehold,compact);
   cells.push({group,single,households,people,score});
  }
 }
 if(sum(cells,c=>c.people)!==source.people||sum(cells,c=>c.households)!==source.households)
  throw Error('C38 totals');
 const first=fit(reference.householdsWithCar*source.households,
  x=>sum(cells,c=>c.households*logistic(c.score+x)));
 const multi=cells.filter(c=>!c.single);
 const multiple=(c,x)=>logistic(c.score+first)*logistic(c.score+x);
 const second=fit(reference.peopleWithMultiple*source.people,x=>sum(multi,c=>c.people*multiple(c,x)));
 const twoOrMore=sum(multi,c=>c.households*multiple(c,second));
 const any=sum(cells,c=>c.households*logistic(c.score+first));
 return {first,second,reference:{
  households:source.households,people:source.people,zero:source.households-any,one:any-twoOrMore,
  twoOrMore,peopleWithMultiple:sum(multi,c=>c.people*multiple(c,second))
 }};
}

// Fit once per projection, never once per family or per partition. The
// reference counts use group means, before actual driver and parking limits.
export function calibrateDemand(proof){
 const v=proof?.validation,c=proof?.calibration;
 if(v?.ok!==true||v.national?.people!==25000000||v.national.households!==13227834||
    v.urban?.people+v.rural?.people!==v.national.people||
    v.urban?.households+v.rural?.households!==v.national.households||
    !completeProjection(proof)||!Number.isFinite(c?.gini)||Math.abs(c.gini-TARGET.gini)>.002||
    !Number.isFinite(c.s80s20)||Math.abs(c.s80s20-TARGET.s80s20)>.025||c.median!==TARGET.median)
  throw Error('C38 coverage');
 const urban=fitArea(v.urban,benchmarks.urban),rural=fitArea(v.rural,benchmarks.rural);
 const scenarioExpected=sum([urban,rural],x=>x.reference.one+2*x.reference.twoOrMore);
 return {offset:{urban,rural},scenarioExpected,writes:0};
}

function quantile(id){
 let h=2166136261;
 for(const c of id)h=Math.imul(h^c.codePointAt(0),16777619);
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;
 return (h>>>0)/2**32;
}

// The depot chooser can assign a marked street pickup. It has no city
// component, so only the map owner can validate its actual location.
function pickupKey(value,city){
 if(!key(value))return false;
 const [kind,...parts]=value.split(':');
 if(kind==='depot')return parts.length===2&&parts[0]===String(city)&&/^[a-z0-9_-]{1,64}$/.test(parts[1]);
 return kind==='street'&&parts.length===4&&parts.every(v=>Number.isFinite(Number(v))&&String(Number(v))===v);
}
export function listingQuote(listing,model,now,city=parseFleetPlate(listing?.plate)?.city){
 if(!natural(city)||!natural(now)||!passenger(model)||listing?.model!==model||!vehicleInstanceId(listing.vehicleInstanceId)||
  registeredOwner(listing,city)?.role!=='stock'||
  listing.lien||listing.loan||listing.lease||listing.stolen||listing.impounded||
  listing.vehicleParking?.status!=='parked'||listing.vehicleParking.kind!=='depot'||!pickupKey(listing.vehicleParking.key,city)||
  !natural(listing.invoice?.retail)||listing.invoice.retail===0||
  !natural(listing.condition)||listing.condition<1||listing.condition>100||
  !natural(listing.purchased)||listing.purchased>now||!natural(listing.insuredUntil)||
  !natural(listing.deliveries)||!natural(listing.priorTrips??0)||
  (listing.basis!==undefined&&!natural(listing.basis)))return null;
 const total=secondHand(listing,now).total;
 return natural(total)&&total>0?total:null;
}

// Accept only an original GET /api/loan response obtained through the
// authenticated host. Do not post, move money to deposit, or open credit.
// Staged projections cannot be deserialised and resubmitted as quotes.
const quotes=new WeakMap();
export async function readVehicleLoanQuote({householdId,price,savings,cashReserve,weeks=12,now,readLoan}={}){
 if(!key(householdId)||![price,savings,cashReserve,now].every(natural)||price<=0||
   ![4,8,12].includes(weeks)||typeof readLoan!=='function')return null;
 const cash=Math.max(0,savings-cashReserve),shortfall=price-cash;
 if(shortfall<=0||shortfall>1000||price<=20)return null;
 const principal=Math.max(shortfall,20);
 let snapshot;
 try{snapshot=await readLoan({principal,weeks})}catch{return null}
 const q=snapshot?.quote,down=price-principal;
 if(!q||snapshot.active!==null||!natural(snapshot.deposit)||snapshot.deposit-cashReserve<down||
  !natural(q.maxPrincipal)||q.maxPrincipal!==snapshot.maxPrincipal||q.maxPrincipal>1000||
  principal>q.maxPrincipal||q.principal!==principal||q.termWeeks!==weeks||q.apr!==.12||
  !natural(q.periods)||q.periods<1||q.periods>weeks||!natural(q.installment)||!q.installment||
  !natural(q.lastInstallment)||!q.lastInstallment||!natural(q.totalDue)||q.totalDue<principal||
  q.totalDue!==(q.periods-1)*q.installment+q.lastInstallment||q.interest!==q.totalDue-principal||
  !Number.isFinite(Date.parse(q.firstDueAt)))return null;
 // At most five weekly payments in 31 days. Compare that reserve against
 // a single game's monthly budget as a stress test, without changing clocks.
 const peak=Math.min(q.totalDue,Math.max(5*q.installment,4*q.installment+q.lastInstallment));
 const result=Object.freeze({householdId,price,down,principal,peak,termWeeks:weeks,totalDue:q.totalDue,now,
  firstDueAt:q.firstDueAt,writes:0});
 quotes.set(result,{savings,cashReserve});
 return result;
}

export function familyDemand(input){return calculate(input,false)}
export function familyVehicleTarget(input){return calculate(input,true)}

// The same quantile follows an existing household when it moves or its real
// resources change. A smaller desired count never produces a sell command.
function calculate({householdId,members,area,transit,spaces,initial,period,authority,
 offset,model,listing,now,owned,savings,loan,monthlyEssentials,monthlyParking,cashReserve,monthlyFleetCost}={},targetOnly){
 if(!key(householdId)||!Array.isArray(members)||!members.length||
  members.some(m=>!key(m?.cid)||!natural(m.age)||m.age>130||m.age>=18&&typeof m.licensed!=='boolean')||new Set(members.map(m=>m.cid)).size!==members.length||
  typeof area!=='string'||!Object.hasOwn(benchmarks,area)||!Number.isFinite(offset?.[area]?.first)||!Number.isFinite(offset[area].second)||
  !Number.isFinite(transit)||transit<0||transit>1||
  ![spaces,now].every(natural)||!targetOnly&&!natural(owned)||!passenger(model)||
  [monthlyEssentials,monthlyParking,cashReserve,monthlyFleetCost].some(x=>x!==undefined&&!natural(x)))return null;
 const size=members.length,older=members.filter(m=>m.age>=14).length;
 const scale=equivalenceScale(older,size-older);
 const actual=observedHouseholdIncome({...period,size,scale},authority);
 if(!actual&&(initial?.model!==true||initial.source!=='initial-calibrated-income-model'||
  !GROUPS.includes(initial.group)||initial.currency!==TARGET.currency||
  initial.monthlyEquivalentIncome*scale!==initial.householdMonthlyIncome))return null;
 const income=actual?.disposableIncome??initial.householdMonthlyIncome;
 if(!Number.isFinite(income)||income<0||income>Number.MAX_SAFE_INTEGER)return null;
 const group=groupOf(actual?.equivalentIncome??initial.monthlyEquivalentIncome,TARGET.median);
 if(!actual&&GROUPS[group]!==initial.group)return null;
 const drivers=members.filter(m=>m.age>=18&&m.licensed===true&&m.lifeState==='active').length;
 const quote=quoteCar(model),used=listingQuote(listing,model,now);
 const price=Math.min(used??Infinity,quote.total);
 const score=utility(group,size,transit,income,price);
 const first=logistic(offset[area].first+score),second=first*logistic(offset[area].second+score);
 const u=quantile(householdId);
 const desired=Math.min(drivers,spaces,u<second?2:u<first?1:0);
 if(targetOnly)return {householdId,group:GROUPS[group],basis:actual?'observed':'initial',desired,
  gap:null,intent:null,price,writes:0};
 const gap=Math.max(0,desired-owned);
 // A provision for insurance and one service each game year, not a bill.
 const upkeep=natural(monthlyParking)?monthlyParking+Math.ceil((quote.insurance+quote.service)/12):null;
 // Unknown costs may still support a demographic forecast. Positive
 // intent needs an explicit zero for free parking and protected reserves.
 const existing=owned?monthlyFleetCost:monthlyFleetCost??0;
 const complete=[monthlyEssentials,existing,upkeep,cashReserve,savings].every(natural);
 const disposable=complete?Math.max(0,income-monthlyEssentials-existing-upkeep):null;
 const cash=complete?Math.max(0,savings-cashReserve):null;
 const terms=quotes.get(loan);
 const finance=cash!==null&&terms?.savings===savings&&terms.cashReserve===cashReserve&&
  loan.householdId===householdId&&loan.now===now&&
  loan.price===price&&cash>=loan.down&&loan.peak<=Math.min(income*.2,disposable);
 const canRent=drivers>0&&spaces>0&&!owned&&cash!==null&&cash>=quote.daily&&income-monthlyEssentials-existing>=quote.daily;
 let intent=null;
 if(gap){
  if(cash===null)intent='budget-unknown';
  else if(disposable>0&&cash>=price)intent=price===quote.total?'new':'used';
  else if(finance)intent='loan';
  else intent='save';
 }else if(canRent)intent='rent';
 return {householdId,group:GROUPS[group],basis:actual?'observed':'initial',desired,gap,intent,
  price,upkeep,rentalDaily:quote.daily,writes:0};
}
