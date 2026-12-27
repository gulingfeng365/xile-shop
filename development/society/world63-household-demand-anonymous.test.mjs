import assert from 'node:assert/strict';
import test from 'node:test';
import {quote} from './model.mjs';
import {homeMarketView} from './home-market.mjs';
import {fetchFormalHouseholdEconomy,formalHouseholdPath} from './world63-formal-household-economy.mjs';
import {readFormalEconomicCapacity} from './world63-formal-pop-economic-pressure.mjs';
import {withAnonymousHouseholdDemand,captureHouseholdMealQuotes} from './world63-household-demand-anonymous.mjs';
import {setup,tradingTrial,planner,privateFields,encoded,epochId,epochAt} from './world63-household-demand-anonymous.fixture.mjs';

test('C38 covers all cities and districts, exact archived households replace the earlier settlement estimate',async ctx=>{
 const f=setup(ctx),before=f.changes();
 const request=f.request(formalHouseholdPath,{headers:{'X-Xile-Housing-View':'supply-v1','X-Xile-Housing-City':'0'}});
 assert.equal((await fetchFormalHouseholdEconomy(request,f.env,async()=>null)).status,404);
 const response=await fetchFormalHouseholdEconomy(request,f.env,async()=> 'self');
 assert.equal(response.status,200);
 const first=await response.json(),capacity=await f.capacity(),market=f.market(),rows=[];
 assert.equal(capacity?.rows.length,756);
 for(let city=0;city<63;city++){
  const housing=city===0?first:await f.housing(city);
  const r=planner.city({housing,capacity,market});
  assert.equal(r.city,city);assert.equal(r.households,housing.planning.historicalHouseholds);
  assert.equal(r.households,r.singleHouseholds+r.multiHouseholds);
  assert.equal(r.people,r.groups.reduce((n,g)=>n+g.people,0));
  assert.equal(r.groups.length,6);assert.equal(r.writes,0);assert.equal(r.actualIncome,null);
  assert.equal(r.actualHouseholds,null);assert.equal(r.food.price,quote(f.s.firms[city*12+6]));
  assert.doesNotMatch(JSON.stringify(r),privateFields);rows.push(r);
 }
 const national=planner.country(rows),all=rows.flatMap(r=>r.districts);
 assert.equal(new Set(all.map(d=>d.district)).size,296);
 assert.deepEqual([national.people,national.households,national.singleHouseholds,national.multiHouseholds],
  [25000000,13227834,5463382,7764452]);
 assert.equal(national.households-9985763,3242071);
 assert.equal(all.reduce((n,d)=>n+d.urban.households,0),10206376);
 assert.equal(all.reduce((n,d)=>n+d.rural.households,0),3021458);
 assert.equal(all.reduce((n,d)=>n+d.first.historicalHouseholds,0),317487);
 assert.equal(all.reduce((n,d)=>n+d.append.historicalHouseholds,0),12910347);
 assert.deepEqual(national.food,{needed:25000000,stock:504,maximumService:504,minimumStockGap:24999496});
 assert.deepEqual(national.housing,{listed:1890,occupied:2,reserved:1,unavailable:30,offerable:1857,minimumScenarioGap:13225977});
 assert.equal(rows[1].housing.cheapestRent,null);assert.equal(rows[1].housing.offerable,0);
 assert.throws(()=>planner.country([...rows.slice(1),rows[1]]),/mixed-or-incomplete/);
 assert.throws(()=>planner.country([...rows.slice(1),structuredClone(rows[0])]),/mixed-or-incomplete/);
 assert.throws(()=>planner.country([...rows.slice(1),planner.city({housing:first,capacity,market,rentTerms:4})]),/mixed-or-incomplete/);
 assert.equal(f.changes(),before);
 ctx.diagnostic(JSON.stringify({historicalHouseholds:national.households,sourcePeople:national.people,
  earlierEstimate:9985763,change:3242071,officialWrites:0,cities:rows.length,districts:all.length,
  fixtureStock:national.food.stock,fixtureEligibleListings:national.housing.offerable}));
});

test('native paid sales, rent and consumption change the anonymous outlook only through committed supply',async ctx=>{
 const {run,snapshot,id,poor}=await tradingTrial(ctx);
 const read=()=>snapshot({rentTerms:4,mealsPerPerson:2});
 const {summary:initial,own,market:oldMarket,capacity:oldSupply,housing:oldHouse,state:start}=await read();
 const order=(n,price=18)=>({type:'shop',firm:6,price,request:'order-'+n});
 assert.equal(own.own.deposit,210);
 await assert.rejects(run(order(0),poor),/余额/);
 assert.deepEqual((await read()).summary,initial);
 assert.deepEqual(initial.housing.cheapestRent,{lower:54,upper:54});
 assert.equal(initial.groups[0].offersWithinMeanCeiling.upper,0);
 assert.equal(initial.groups.at(-1).offersWithinMeanCeiling.lower,27);
 for(let i=0;i<6;i++)assert.equal((await run(order(i))).replay,false);
 assert.equal((await run(order(5))).replay,true);
 const {summary:short,state:s,own:buyer}=await read();
 assert.equal(s.firms[6].cash-start.firms[6].cash,108);
 assert.equal(buyer.own.nutritionMeals,7);assert.equal(buyer.own.deposit,102);
 assert.equal(buyer.receipts.recentStorePayments,108);
 assert.deepEqual([initial.food.stock,initial.food.price,short.food.stock,short.food.price],[8,18,2,24]);
 assert.equal(short.food.minimumStockGap-initial.food.minimumStockGap,6);
 assert.ok(short.groups[0].shareOfNonRentBudget>initial.groups[0].shareOfNonRentBudget);
 assert.ok(short.groups[0].shareOfNonRentBudget>short.groups.at(-1).shareOfNonRentBudget);
 assert.equal(short.groups[0].affordableHouseholds,null);
 const offer=homeMarketView(s,id),[unit,price]=offer.quotes.find(([unit,rent])=>unit<30&&rent===54);
 const action={type:'homeMarket',op:'rent',unit,price,revision:offer.revision,request:'lease'};
 assert.equal((await run(action)).replay,false);
 assert.equal((await run(action)).replay,true);
 await assert.rejects(run({...action,request:'duplicate-lease'}));
 const {summary:leased,housing:now,capacity:cap,market,own:renter}=await read();
 assert.equal(renter.own.deposit,48);assert.equal(renter.receipts.recentHousingPayments,54);
 assert.equal(renter.residence.kind,'rented');
 assert.equal(leased.housing.occupied,3);assert.equal(leased.housing.offerable,26);
 assert.equal(leased.housing.cheapestRent.lower,56);assert.equal(leased.households,initial.households);
 assert.equal(leased.housing.actualHousingDeficit,null);assert.equal(leased.payments,0);
 assert.throws(()=>planner.city({housing:now,capacity:oldSupply,market}),/unverified-capacity/);
 assert.throws(()=>planner.city({housing:oldHouse,capacity:cap,market}),/unverified-capacity/);
 assert.throws(()=>planner.city({housing:now,capacity:cap,market:oldMarket}),/stale-or-foreign/);
 assert.throws(()=>planner.city({housing:now,capacity:cap,market:structuredClone(market)}),/stale-or-foreign/);
 const noPrice=planner.city({housing:now,capacity:cap});
 assert.equal(noPrice.food.price,null);assert.ok(noPrice.groups.every(g=>g.costAtPostedPrice===null));
 await assert.rejects(run(order(6)),/报价/);
 await run(order(6,24));await run(order(7,24));
 await assert.rejects(run(order(8,24)),/库存不足/);
 await run({type:'eat',request:'consume'});
 const {summary:empty,own:final,state:end,trades}=await read();
 assert.equal(empty.food.maximumService,0);assert.equal(empty.food.price,24);
 assert.equal(final.own.deposit,0);assert.equal(final.own.nutritionMeals,8);assert.equal(final.own.energy,100);
 assert.equal(final.receipts.recentStorePayments,156);assert.equal(final.receipts.recentHousingPayments,54);
 assert.equal(final.membership.coResidentCount,null);assert.equal(empty.actualConsumption,null);
 assert.equal((end.firms[6].cash-start.firms[6].cash)+(end.firms[9].cash-start.firms[9].cash),
  own.own.deposit-final.own.deposit);
 assert.deepEqual(trades.cities[0]['shop-purchase'],{receipts:8,units:8,amount:156});
 assert.equal(trades.actualNationalConsumption,null);assert.doesNotMatch(JSON.stringify(empty),privateFields);
 ctx.diagnostic(JSON.stringify({stock:[8,2,0],price:[18,24],occupied:[2,3],minimumRent:[54,56],
  fixturePurchases:156,fixtureRent:54,transferred:210,actualEligibleHouseholds:null}));
});

test('the original production shift opens a local bakery with a second price and shared city demand',async ctx=>{
 const {run,snapshot,nextShift}=await tradingTrial(ctx);
 const initial=await snapshot();
 await nextShift();
 const {summary:r,capacity,state}=await snapshot();
 const units=state.firms.filter(f=>f.city===0&&f.sector===6&&f.open&&!f.sealed);
 assert.equal(units.length,2);
 assert.equal(r.households,initial.summary.households);assert.equal(r.tick,initial.summary.tick+1);
 assert.equal(r.food.stock,units.reduce((sum,f)=>sum+f.stock,0));
 assert.equal(r.food.stockAtPostedPrices,units.reduce((sum,f)=>sum+quote(f)*f.stock,0));
 assert.equal(r.food.stock,capacity.rows[6].openStock);
 const [lower,upper]=units.map(quote).sort((a,b)=>a-b);
 assert.ok(lower<upper);assert.equal(r.food.price,null);assert.deepEqual(r.food.postedPriceRange,{lower,upper});
 for(const g of r.groups.filter(g=>g.people)){
  assert.equal(g.costAtPostedPrice,null);
  assert.deepEqual(g.postedCostRange,{lower:g.people*lower,upper:g.people*upper});
  assert.ok(g.nonRentBudgetShareRange.lower<g.nonRentBudgetShareRange.upper);
 }
 const other=state.firms.indexOf(units[1]);assert.ok(other>=756);
 const buy={type:'shop',firm:other,price:quote(units[1]),request:'second-bakery'};
 assert.equal((await run(buy)).replay,false);assert.equal((await run(buy)).replay,true);
 const after=await snapshot();
 assert.equal(after.summary.food.stock,r.food.stock-1);
 assert.equal(after.own.receipts.recentStorePayments,buy.price);
 assert.equal(after.summary.food.minimumStockGap,r.food.minimumStockGap+1);
 ctx.diagnostic(JSON.stringify({city:r.city,open:r.food.openUnits,prices:[lower,upper],stock:r.food.stock,
  after:after.summary.food.stock,paid:buy.price}));
});

test('unavailable shops, depleted bargains and branch counts never increase the city stock',async ctx=>{
 const f=setup(ctx),primary=f.s.firms[6];
 primary.stock=0;primary.branches=3;
 const append={...primary,name:'试验面包房',owner:'local',staff:[],stock:2};
 f.s.firms.push(append);f.commit();
 const h=await f.housing(0),capacity=await f.capacity(),q=f.quotes();
 const report=planner.city({housing:h,capacity,market:captureHouseholdMealQuotes(q)});
 assert.equal(report.food.stock,2);assert.equal(report.food.price,quote(append));
 assert.equal(report.food.stockAtPostedPrices,2*quote(append));
 q.firms.pop();
 assert.throws(()=>planner.city({housing:h,capacity,market:captureHouseholdMealQuotes(q)}),/stale-or-foreign/);
 append.sealed=1;f.commit();
 const reduced=await f.observe();
 assert.equal(reduced.food.stock,0);assert.equal(reduced.food.maximumService,0);
 assert.equal(reduced.food.price,quote(primary));assert.equal(reduced.food.openUnits,1);
});

test('revocations, partial scope, stale versions and replaced district counts fail closed',async ctx=>{
 const f=setup(ctx),housing=await f.housing(0),capacity=await f.capacity(),market=f.market();
 const project=()=>planner.city({housing,capacity,market});
 housing.planning.districts[0].historicalHouseholds++;
 assert.throws(project,/conflicting-source/);housing.planning.districts[0].historicalHouseholds--;
 capacity.rows[6].openStock++;assert.throws(project,/stale-or-foreign/);capacity.rows[6].openStock--;
 capacity.window++;assert.throws(project,/unverified-capacity/);capacity.window--;
 f.s.firms[6].open=false;f.commit();const closed=await f.observe();
 assert.equal(closed.food.price,null);assert.equal(closed.food.openUnits,0);
 f.db.exec("INSERT INTO society_pop_append_tranche_revocations VALUES('fixture-approval')");
 await assert.rejects(f.observe(),/unverified-full-housing/);
 f.db.exec('INSERT INTO world63_c38_allocation_revocations SELECT manifest_id FROM world63_c38_allocation_manifest');
 await assert.rejects(f.observe(),/unverified-full-housing/);
 const scope={scope:'world63-economic-pressure-v1',worldVersion:20,epochId,epochAt,window:f.s.tick};
 assert.equal(await readFormalEconomicCapacity(f.binding,scope,null),null);
});

test('optional composition keeps the current housing response usable and discards a stale quote or revocation',async ctx=>{
 const f=setup(ctx),raw=()=>f.housing(0);
 const db={prepare(sql){
  assert.match(sql,/^WITH /);const q=f.db.prepare(sql);
  return {bind:(...args)=>({all:async()=>({results:q.all(...args)})})};
 }};
 const read=withAnonymousHouseholdDemand({encoded,readCommittedQuotes:f.market});
 const h=await read(db,raw);assert.equal(h.anonymousDemand.food.price,18);
 const {anonymousDemand,...rest}=h;assert.deepEqual(rest,await raw());
 const old=f.market();f.commit();
 const stale=withAnonymousHouseholdDemand({encoded,readCommittedQuotes:()=>old});
 assert.equal((await stale(db,raw)).anonymousDemand,null);
 const denied=withAnonymousHouseholdDemand({encoded,readCommittedQuotes:()=>{
  f.db.exec("INSERT INTO society_pop_append_tranche_revocations VALUES('fixture-approval')");return f.market();
 }});
 const revoked=await denied(db,raw);
 assert.equal(revoked.planningStatus,'verified-approved-original-scope');assert.equal(revoked.anonymousDemand,undefined);
 assert.deepEqual(await read(db,raw),revoked);
});

test('anonymous planning requires full read-only permissions and the approved housing source',async ctx=>{
 const f=setup(ctx),housing=await f.housing(0),capacity=await f.capacity(),market=f.market();
 const project=(h,c=capacity)=>planner.city({housing:h,capacity:c,market});
 assert.equal(project(housing).writes,0);
 for(const flag of ['allocation','transactions','mutations','personDetails']){
  const changed={...housing,permissions:{...housing.permissions,[flag]:true}};
  assert.throws(()=>project(changed),/unverified-full-housing/);
 }
 const planning={...housing.planning,sourceAggregateProof:'0'.repeat(64)};
 assert.throws(()=>project({...housing,planning}),/unverified-full-housing/);
 assert.throws(()=>project(housing,{...capacity,verified:'true'}),/unverified-capacity/);
});

test('a changed authorization or mutable stock snapshot at final read cannot inherit the previous projection',async ctx=>{
 const f=setup(ctx);
 const db={prepare(sql){
  assert.match(sql,/^WITH /);const q=f.db.prepare(sql);
  return {bind:(...args)=>({all:async()=>({results:q.all(...args)})})};
 }};
 const read=withAnonymousHouseholdDemand({encoded,readCommittedQuotes:f.market});
 for(const field of ['allocation','transactions','stock']){
  const latest=await f.housing(0);let calls=0;
  const result=await read(db,async()=>{
   if(++calls===2){
    if(field==='stock'){
     latest.stock.heldByRent++;latest.stock.offerableToEligibleUnhousedRole--;
     latest.planning.minimumNewHomesIfEveryOfferLawfullyAllocated++;
    }else latest.permissions[field]=true;
   }
   return latest;
  });
  assert.equal(calls,2);assert.ok(!Object.hasOwn(result,'anonymousDemand'));assert.deepEqual(result,latest);
 }
});
