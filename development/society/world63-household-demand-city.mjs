// City comparison, never a second allocation of the same stock. The
// original market knows a city for every listing. A city alone does not
// authorize assigning a storefront or apartment to a particular district.
import {address} from '../../site/city2d-jobs.js';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {homeQuote,homeTerm} from './home-market.mjs';
import {natural,planHouseholdBaskets} from './world63-household-demand-plan.mjs';
import {approvedHouseholdOwner,householdOutlet,requireHousehold as check} from './world63-household-demand-family.mjs';

function benchmark(grant){
 const {districtId,bandIndex}=grant.cityComparison;
 const ref=grant.districts.find(d=>d.districtId===districtId);
 const b=ref?.bands[bandIndex],w=b?.wallet;
 check(w&&natural(bandIndex,0,31)&&natural(b.rentReserve,0,Math.min(w.protected,w.available)),
  'unapproved-city-benchmark');
 const allowed=new Map();
 return {rent:b.rentReserve,canPay(meal){
  if(!allowed.has(meal.price)){
   // Evaluate one meal at this price against the very same budget rule,
   // including individual limits. No stock in a city can be reserved here.
   const quote=planHouseholdBaskets({claims:[{key:'comparison',needs:{food:1},wallet:w,count:1}],offers:[meal]});
   allowed.set(meal.price,quote.totals.food.allocated===1);
  }
  return allowed.get(meal.price);
 }};
}
const make=city=>({city,districts:0,approvedDistricts:0,residents:0,modeledHouseholds:0,modeledWorkers:0,
 food:{stores:0,open:0,stock:0,withinBudget:0,coveredStock:0,outsideCoverage:0,priceFrom:null},
 housing:{units:0,occupied:0,notOffered:0,vacantOffers:0,withinBudget:0,coveredOffers:0,
  outsideCoverage:0,rentFrom:null,term:homeTerm}});

// Only the regional reader supplies these validated snapshots. The owner
// must explicitly approve a city survey in addition to the district scope.
export function compareHouseholdCities({state,version,grant,districts,inventory,quotes,reader,workplaceDoorApproach},authority){
 check(authority===approvedHouseholdOwner&&reader?.m.consent.allowCitySurvey===true&&
  reader.m.actor===grant.observer&&grant.synthetic===true&&grant.formal===false&&
  grant.version===version&&grant.worldMs===state.now&&districts.length===296,'city-survey-not-approved');
 const budget=benchmark(grant),rows=Array.from({length:63},(_,i)=>make(i));
 const assigned=new Map(grant.districts.map(d=>[d.districtId,d]));
 const units=new Set(),stores=new Map();
 for(const d of districts){
  const r=rows[d.city],area=assigned.get(d.districtId);
  r.districts++;r.residents+=d.residents;
  r.modeledHouseholds+=d.modeledHouseholds;r.modeledWorkers+=d.modeledWorkers;
  if(!area)continue;
  r.approvedDistricts++;r.food.coveredStock+=d.stock;
  for(const unit of area.units){
   check(!units.has(unit)&&apartment(unit).city===r.city,'duplicate-or-foreign-home');
   units.add(unit);
  }
  for(const door of area.doors){
   check(!stores.has(door),'duplicate-city-store');
   stores.set(door,{city:r.city,districtId:d.districtId});
  }
 }
 for(const {city} of rows){
  const door=address(city,6).id;
  if(!stores.has(door))stores.set(door,{city,districtId:null});
  else check(stores.get(door).city===city,'cross-city-store');
 }
 const map=expand(region(simulate(0)),0,()=>{});
 map.syncFronts(state.firms);map.syncSites(state.development??{});map.syncWorks(state.works??{});
 for(const [door,area] of stores){
  const meal=householdOutlet(map,state,area,{...area,door},grant.epoch,version,workplaceDoorApproach);
  const food=rows[area.city].food;
  food.stores++;
  if(!meal.open)continue;
  food.open++;food.stock+=meal.stock;
  if(area.districtId===null)food.outsideCoverage+=meal.stock;
  if(!meal.stock)continue;
  if(budget.canPay(meal))food.withinBudget+=meal.stock;
  food.priceFrom=Math.min(food.priceFrom??Infinity,meal.price);
 }
 // The market advertises one unit per building. Owner-occupied, rented,
 // registered or unavailable listings never become artificial vacancies.
 for(let unit=0;unit<wards.length;unit++){
  const {city}=apartment(unit),h=rows[city].housing;
  h.units++;
  if(inventory.occupied.has(unit)){h.occupied++;continue}
  if(!quotes.has(unit)){h.notOffered++;continue}
  const price=quotes.get(unit);
  check(homeQuote(unit,inventory.demand).rent===price,'unverified-city-rent');
  h.vacantOffers++;
  if(units.has(unit))h.coveredOffers++;else h.outsideCoverage++;
  if(price<=budget.rent)h.withinBudget++;
  h.rentFrom=Math.min(h.rentFrom??Infinity,price);
 }
 const total=make(null);
 for(const row of rows){
  const {food,housing:h}=row;
  check(row.residents>0&&row.districts>0&&food.stores>0&&food.coveredStock+food.outsideCoverage===food.stock&&
   h.coveredOffers+h.outsideCoverage===h.vacantOffers&&h.vacantOffers+h.occupied+h.notOffered===h.units,
   'duplicate-city-supply');
  for(const k of ['districts','approvedDistricts','residents','modeledHouseholds','modeledWorkers'])total[k]+=row[k];
  for(const kind of ['food','housing'])for(const [k,v] of Object.entries(row[kind])){
   if(k==='term')continue;
   if(k==='priceFrom'||k==='rentFrom'){
    if(v!==null)total[kind][k]=Math.min(total[kind][k]??Infinity,v);
   }else{
    total[kind][k]+=v;check(natural(total[kind][k]),'unsafe-city-total');
   }
  }
 }
 check(total.residents===25000000&&total.approvedDistricts===assigned.size&&
  total.housing.vacantOffers===quotes.size&&total.housing.occupied===inventory.occupied.size,'city-market-mismatch');
 return {formal:false,projectionOnly:true,additive:false,source:'primary-bakeries-approved-merchants-and-market-quotes',
  worldVersion:version,allocations:0,charges:0,rows,total};
}
