// Internal reader. Only the existing authenticated household/economic owners
// supply the committed inputs. No new route, actor search, market or ledger.
import {readIncomeAggregate} from './world63-c38-income-read-runtime.mjs';
import {pickIncomeProjection,summarizeIncomeRows,TARGET} from './world63-c38-income-distribution.mjs';
import {verifiedEconomicCohorts} from './world63-formal-economic-cohorts.mjs';
import {homeQuote,homeTerm} from './home-market.mjs';
import {wards} from '../../site/city2d-atlas.js';
import {readFormalEconomicCapacity,economyPressureAuthority} from './world63-formal-pop-economic-pressure.mjs';

const {pins,distribution}=verifiedEconomicCohorts;
const units=Array.from({length:63},(_,city)=>wards.flatMap((w,i)=>w.city===city?[i]:[]));
const count=(x,low=0,high=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=low&&x<=high;
const same=(x,y,fields)=>fields.every(k=>x?.[k]===y?.[k]);
const keys=['people','households','singleHouseholds','multiHouseholds'];
const sum=(rows,k)=>rows.reduce((v,r)=>v+r[k],0);
const check=(ok,reason)=>{if(!ok)throw new Error(reason)};
const fixed=x=>Math.round(1000*x);
const freeze=x=>{
 if(x&&typeof x==='object'&&!Object.isFrozen(x)){
  for(const v of Object.values(x))freeze(v);
  Object.freeze(x);
 }
 return x;
};
const counts=r=>Object.fromEntries(keys.map(k=>[k,r[k]]));
const snapshots=new WeakSet();
// Called by the world owner with the already loaded, committed public
// model.view firm projection. Never take these values from a client.
export function captureHouseholdMealQuotes({version,worldMs,tick,firms}={}){
 check(count(version,1)&&count(worldMs)&&count(tick)&&Array.isArray(firms),'invalid-market-source');
 // New firms have append-only indexes outside the original 63 x 12.
 // One enterprise can have several branches sharing the same inventory.
 const bakeries=units.map((_,city)=>({city,units:0,openUnits:0,stock:0,prices:[]}));
 for(const {city} of bakeries){
  const primary=firms[city*12+6];
  check(primary?.city===city&&primary.sector===6,'invalid-primary-unit');
 }
 for(const f of firms){
  if(f?.sector!==6)continue;
  check(count(f.city,0,62)&&typeof f.open==='boolean'&&count(f.stock)&&count(f.price,1),'invalid-food-unit');
  const row=bakeries[f.city];row.units++;
  if(!f.open||f.sealed)continue;
  row.openUnits++;row.stock+=f.stock;
  check(count(row.stock),'unsafe-city-stock');
  row.prices.push({stock:f.stock,price:f.price});
 }
 const result=freeze({version,worldMs,tick,bakeries});snapshots.add(result);return result;
}

function mealPrices(market,id,housing,capacity,f){
 if(!market)return null;
 const row=market.bakeries?.[id];
 check(snapshots.has(market)&&market.version===housing.version&&market.tick===housing.tick&&market.worldMs===capacity.worldMs&&
  row?.city===id&&same(row,f,['units','openUnits'])&&row.stock===f.openStock,'stale-or-foreign-food-quote');
 if(!row.openUnits)return null;
 // When all shops are sold out we can still compare posted prices,
 // but must never present them as a way to serve the missing meals.
 const prices=row.stock?row.prices.filter(q=>q.stock>0):row.prices;
 let lower=Infinity,upper=0,stockValue=0;
 for(const q of prices){
  lower=Math.min(lower,q.price);upper=Math.max(upper,q.price);
  stockValue+=q.price*q.stock;
 }
 check(count(stockValue),'unsafe-stock-value');
 return {lower,upper,stockValue};
}

// The archive supplies exact integer counts at all these levels, including
// empty bands. No household size, urban share or income rank is inferred
// from the old candidate settlement layer.
function verifyIncome(q){
 check(q&&q.writes===0&&q.actualIncomeCoverage===null&&q.groups.length===6&&
  keys.every(k=>count(q[k])&&sum(q.groups,k)===q[k])&&
  q.groups.every(g=>keys.every(k=>count(g[k]))&&g.singleHouseholds+g.multiHouseholds===g.households&&
   g.people>=g.singleHouseholds+2*g.multiHouseholds&&count(g.rentBudgetTotal)&&
   Number.isFinite(g.householdTotal)&&g.householdTotal>=g.rentBudgetTotal&&count(fixed(g.householdTotal)))&&
  sum(q.groups,'rentBudgetTotal')===q.rentBudgetTotal,'invalid-income-aggregate');
 return q;
}
function indexArchive(data){
 check(data&&data.districts.length===296&&distribution.rows.length===296,'missing-income-archive');
 const national=verifyIncome(pickIncomeProjection(data));
 const byId=new Map(distribution.rows.map(d=>[d.originDistrict,d]));
 const cities=units.map((_,city)=>({city,profile:verifyIncome(pickIncomeProjection(data,{city})),districts:[]}));
 for(const record of data.districts){
  const {city,district}=record;
  const row=byId.get(district);
  check(row?.city===city&&cities[city]&&byId.delete(district),'duplicate-or-foreign-district');
  const [all,urban,rural]=['all','urban','rural'].map(area=>verifyIncome(summarizeIncomeRows(record[area])));
  check(row.all.persons===all.people&&row.all.households===all.households&&
   keys.every(k=>all[k]===urban[k]+rural[k]&&all.groups.every((g,i)=>g[k]===urban.groups[i][k]+rural.groups[i][k])),
   'conflicting-historical-district');
  const first={people:row.admitted.persons,historicalHouseholds:row.admitted.households};
  cities[city].districts.push({district,...counts(all),urban:counts(urban),rural:counts(rural),first,
   append:{people:all.people-first.people,historicalHouseholds:all.households-first.historicalHouseholds}});
 }
 const profiles=cities.map(c=>c.profile);
 check(byId.size===0&&cities.every(c=>c.districts.length&&keys.every(k=>sum(c.districts,k)===c.profile[k]))&&
  keys.every(k=>sum(profiles,k)===national[k]),'households-not-conserved');
 return {cities,national:counts(national)};
}
// Full-scope basis pinned by the published housing-supply catalogue.
const housingProof='c3c55fb914870b20445bd41330947842284da22d69fc43c30a0d588ce53aa05b';
function approvedHousing(h){
 return h?.ok===true&&h.readOnly===true&&h.formal===true&&h.source==='native-world63-city-housing-stock'&&
  h.planningStatus==='verified-active-full-source-scope'&&h.planning?.sourceAggregateProof===housingProof&&
  ['mutations','transactions','personDetails','allocation'].every(key=>h.permissions?.[key]===false);
}
// Capture an immutable comparison before awaiting other source owners. Never
// include the private viewer object in the anonymous inputs or in this key.
const housingState=h=>JSON.stringify([h.version,h.tick,h.city?.city,h.stock,h.planning]);
function reconcileHousing(housing,profile,districts,national){
 const p=housing.planning,s=housing.stock;
 check(approvedHousing(housing)&&p?.national?.people===national.people&&
  p.national.historicalHouseholds===national.households&&p.people===profile.people&&
  p.historicalHouseholds===profile.households&&p.currentHouseholdRelationshipsVerified===null&&
  p.currentResidentsVerified===null&&p.actualLegalDeficit===null&&p.formalHousingAssignedByPlan===0&&
  p.districts?.length===districts.length,'unverified-full-housing-scope');
 const rows=new Map(p.districts.map(d=>[d.district,d]));
 for(const d of districts){
  const other=rows.get(d.district);
  check(other?.people===d.people&&other.historicalHouseholds===d.households&&
    same(other.first,d.first,['people','historicalHouseholds'])&&
    other.append?.people===d.people-d.first.people&&
    other.append.historicalHouseholds===d.households-d.first.historicalHouseholds,'conflicting-source-households');
 }
 const occupied=s.heldByRent+s.heldByTitle;
 const available=s.offerableToEligibleUnhousedRole,city=housing.city.city;
 check(s.listed===units[city].length&&[s.heldByRent,s.heldByTitle,s.independentlyReservedBirthAddress,
  s.closedProviderUnavailable,available].every(v=>count(v))&&
  occupied+s.independentlyReservedBirthAddress+s.closedProviderUnavailable+available===s.listed&&
  (s.providerOpen===true||available===0)&&
  p.minimumNewHomesIfEveryOfferLawfullyAllocated===Math.max(0,profile.households-available),'conflicting-housing-stock');
 // Formal public stock suppresses the occupied door numbers. Derive
 // bounds using the actual home-market function for every legal listing.
 // A withheld listing might be the cheapest or the most expensive one.
 const demand=new Map([[city,occupied]]);
 const rents=units[city].map(i=>homeQuote(i,demand).rent).sort((a,b)=>a-b);
 const withheld=rents.length-available;
 const publicStock={listed:s.listed,occupied,offerable:available,reserved:s.independentlyReservedBirthAddress,
  unavailable:s.closedProviderUnavailable,termShifts:homeTerm,minimumScenarioGap:p.minimumNewHomesIfEveryOfferLawfullyAllocated,
  cheapestRent:available?{lower:rents[0],upper:rents[withheld]}:null,actualHousingDeficit:null};
 return {publicStock,within(ceiling,terms){
  if(ceiling===null)return null;
  const possible=rents.filter(v=>v*terms<=ceiling).length;
  return {lower:Math.max(0,possible-withheld),upper:Math.min(available,possible)};
 }};
}

// Each row is a price comparison, not an allocation. In particular the
// same 30 listings never become 6 x 30 placements across the income bands.
function compareBand(g,prices,mealsPerPerson,rentTerms,rent){
 const monthly=fixed(g.householdTotal),protectedRent=g.rentBudgetTotal;
 const remaining=monthly-1000*protectedRent;
 const meanRentCeiling=g.households?Math.floor(protectedRent/g.households):null;
 const needed=g.people*mealsPerPerson;
 const range=needed&&prices?{lower:needed*prices.lower,upper:needed*prices.upper}:null;
 check(!range||count(1000*range.upper),'unsafe-meal-cost');
 const cost=range&&range.lower===range.upper?range.lower:null;
 const fraction=range&&remaining>0?{lower:1000*range.lower/remaining,upper:1000*range.upper/remaining}:null;
 return {name:g.name,...counts(g),meanMonthlyHouseholdIncome:g.households?monthly/(1000*g.households):null,
  meanMonthlyRentCeiling:meanRentCeiling,offersWithinMeanCeiling:rent.within(meanRentCeiling,rentTerms),
  costAtPostedPrice:cost,postedCostRange:range,nonRentBudgetShareRange:fraction,
  shareOfNonRentBudget:cost!==null&&fraction?fraction.lower:null,
  // Even perfect pooling could not cover the shortfall. This lower bound
  // never authorizes pooling or guesses who is unable to pay.
  minimumBudgetGap:range?Math.max(0,range.lower-Math.floor(remaining/1000)):null,
  affordableHouseholds:null,actualIncome:null};
}
const neutral={planningOnly:true,readOnly:true,actualHouseholds:null,actualConsumption:null,
 actualIncome:null,newPeople:0,writes:0,stockReserved:0,payments:0};

export async function compileAnonymousHouseholdDemand(encoded){
 const {national,cities}=indexArchive(await readIncomeAggregate(encoded));
 const issued=new WeakSet();
 function city({housing,capacity,market=null,mealsPerPerson=1,rentTerms=1}={}){
  const id=housing?.city?.city;
  check(count(id,0,62)&&count(mealsPerPerson,1,3)&&count(rentTerms,1,5),'invalid-comparison');
  const {profile,districts}=cities[id],rent=reconcileHousing(housing,profile,districts,national);
  check(capacity?.verified===true&&capacity.source==='existing-formal-society-entities'&&
   capacity.scope==='world63-economic-pressure-v1'&&capacity.epochId===pins.epoch_id&&capacity.epochAt===pins.epoch_at&&
   count(housing.version,1)&&capacity.worldVersion===housing.version&&count(housing.tick)&&capacity.window===housing.tick&&
   count(capacity.worldMs,pins.epoch_at)&&capacity.rows?.length===756&&capacity.writes===0&&capacity.formalChange===false,
   'unverified-capacity-snapshot');
  const index=id*12+6,f=capacity.rows[index];
  check(f?.city===id&&f.sector===6&&f.version===housing.version&&count(f.units,1)&&
   count(f.openUnits,0,f.units)&&count(f.openStock)&&(f.openUnits||f.openStock===0),'invalid-food-stock');
  const prices=mealPrices(market,id,housing,capacity,f);
  const price=prices&&prices.lower===prices.upper?prices.lower:null;
  const needed=profile.people*mealsPerPerson,stock=f.openStock;
  const report=freeze({...neutral,city:id,version:housing.version,worldMs:capacity.worldMs,tick:housing.tick,
   basis:'verified-historical-C38-source-households',currency:TARGET.currency,...counts(profile),districts,
   scenario:{mealsPerPerson,rentTerms,incomePeriod:TARGET.incomeBasis,monthlyShifts:TARGET.monthShifts,
    mealUnit:'whole-nutrition-meal',staticPostedPrices:true,comparisonsNotAdditive:true},
   food:{needed,stock,price,openUnits:f.openUnits,maximumService:Math.min(stock,needed),
    postedPriceRange:prices?{lower:prices.lower,upper:prices.upper}:null,stockAtPostedPrices:prices?.stockValue??null,
    minimumStockGap:Math.max(0,needed-stock),actualAffordability:null},
   housing:rent.publicStock,groups:profile.groups.map(g=>compareBand(g,prices,mealsPerPerson,rentTerms,rent))});
  issued.add(report);return report;
 }
 function country(rows){
  check(Array.isArray(rows)&&rows.length===63&&new Set(rows.map(r=>r?.city)).size===63&&
   rows.every(r=>issued.has(r)&&same(r,rows[0],['version','worldMs','tick'])&&
    same(r.scenario,rows[0].scenario,['mealsPerPerson','rentTerms'])),'mixed-or-incomplete-country');
  check(keys.every(k=>sum(rows,k)===national[k]),'unbalanced-national-households');
  const food=rows.map(r=>r.food),housing=rows.map(r=>r.housing);
  const totals=(rows,fields)=>Object.fromEntries(fields.map(k=>{
   const value=sum(rows,k);check(count(value),'unsafe-country-total');return [k,value];
  }));
  return freeze({...neutral,...national,cities:63,districts:296,version:rows[0].version,worldMs:rows[0].worldMs,
   tick:rows[0].tick,basis:rows[0].basis,scenario:rows[0].scenario,
   food:totals(food,['needed','stock','maximumService','minimumStockGap']),
   housing:totals(housing,['listed','occupied','reserved','unavailable','offerable','minimumScenarioGap'])});
 }
 return {city,country};
}

// Optional composition at the existing server-side housing read, inside
// its original authorization checks. No account, request or header enters
// the projection. The original reader still owns the viewer-specific fields.
export function withAnonymousHouseholdDemand({encoded,readCommittedQuotes}={}){
 let ready;
 return async function read(db,readHousing){
  const h=await readHousing();
  if(!approvedHousing(h))return h;
  const initial=housingState(h);
  let anonymousDemand=null;
  try{
   const scope={scope:'world63-economic-pressure-v1',epochId:pins.epoch_id,epochAt:pins.epoch_at,
    worldVersion:h.version,window:h.tick};
   const capacity=await readFormalEconomicCapacity(db,scope,economyPressureAuthority);
   check(capacity,'supply-not-verified');
   const market=await readCommittedQuotes?.({version:h.version,tick:h.tick,worldMs:capacity.worldMs});
   ready??=compileAnonymousHouseholdDemand(encoded).catch(e=>{ready=undefined;throw e});
   anonymousDemand=(await ready).city({housing:h,capacity,market});
  }catch{
   // The previously working household view remains usable. A missing
   // projection cannot restore a planning estimate or report zero demand.
  }
  const latest=await readHousing();
  if(!approvedHousing(latest)||housingState(latest)!==initial)return latest;
  return {...latest,anonymousDemand};
 };
}
