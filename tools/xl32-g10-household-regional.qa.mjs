// Local-only integration with #535, #528, #562 and #544 in one checkout.
// Fails if an owner module is absent. No fake catalog, fallback clock,
// account import, external request, persistent seed or production binding.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {address,shiftMs} from '../site/city2d-jobs.js';
import {day} from '../site/city2d-routine.js';
import {orderCost} from '../site/city2d-enterprise.js';
import {processWorld} from '../development/society/worker.mjs';
import {guest} from '../development/society/preview.mjs';
import {homeMarketView} from '../development/society/home-market.mjs';
import {workplaceDoorApproach} from '../development/society/world63-workplace-door.mjs';
import {createD1OccupationEconomy} from '../development/society/world63-occupation-market-economy-d1.mjs';
import {catalogFixtures,catalogBootstrapConfig} from '../development/society/world63-pop-catalog-staffing-gateway.mjs';
import {projectNationalCatalogDemand,approvedDemandProjection} from '../development/society/world63-pop-catalog-demand.mjs';
import {planAnonymousNationalMarket} from '../development/society/world63-pop-national-market.mjs';
import {initializeNationalD1,openNationalD1,ownerPermit,bootstrapPermit,nationalPilot,epoch} from '../development/society/world63-pop-national-d1.mjs';
import {openHouseholdDemand} from '../development/society/world63-household-demand-owner.mjs';
import {openRegionalHouseholdDemand} from '../development/society/world63-household-demand-regional.mjs';
import {createProtectedRegionalHousehold,regionalPath,regionalScope} from '../development/society/world63-household-demand-regional-gateway.mjs';
import {planHouseholdErrands} from '../development/society/world63-household-demand-errands.mjs';
import {approvedHouseholdOwner as owner,signedRoster} from '../development/society/world63-household-demand-family.mjs';
import {action,travel,householdTrial,stockFoodEnterprise,confirmMembers} from '../development/society/world63-household-demand-fixture.mjs';

const file=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const settlements=JSON.parse(file('design/world/settlements.json'));
const connect=(db,init=false)=>{
 const prepare=(query,values=[])=>{
  if(!init)assert.match(query,/^SELECT /i);
  return {bind:(...args)=>prepare(query,args),
   first:async()=>db.prepare(query).get(...values)??null,
   all:async()=>({results:db.prepare(query).all(...values)}),
   run:async()=>{assert.ok(init);return {meta:{changes:db.prepare(query).run(...values).changes}}}};
 };
 return {prepare,batch:async q=>{assert.ok(init);return Promise.all(q.map(s=>s.run()))}};
};
async function openSources(ctx){
 const nat=new DatabaseSync(':memory:'),quotes=new DatabaseSync(':memory:');
 ctx.after(()=>{nat.close();quotes.close()});
 nat.exec(file('development/society/world63-pop-national-d1.sql'));
 nat.exec('CREATE TABLE _cf_KV (key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID');
 const config={pilot:nationalPilot,epoch,enabled:'isolated-national-pop-v1'};
 const init=await initializeNationalD1(connect(nat,true),config,bootstrapPermit);
 assert.ok(init.ok,init.reason);
 const nationalDB=connect(nat),api=openNationalD1(nationalDB,config,ownerPermit);
 const fixture=JSON.parse(file('development/society/world63-pop-catalog-staffing-initial.json'));
 for(const sql of fixture.schema)quotes.exec(sql);
 for(const [table,rows] of Object.entries(fixture.rows))for(const r of rows)
  quotes.prepare('INSERT INTO '+table+'('+Object.keys(r).join(',')+') VALUES('+Object.keys(r).map(()=>'?').join(',')+')')
   .run(...Object.values(r));
 const catalogDB=connect(quotes),compiled=catalogFixtures().compiled,economy=createD1OccupationEconomy(catalogDB,catalogBootstrapConfig);
 const snapshot=await economy.careerSnapshot();
 const inputs={settlements,nationalDB,catalogDB,readNational:()=>api.read(ownerPermit),
  catalog:{compiled,economy,project:args=>projectNationalCatalogDemand({...args,
   permit:approvedDemandProjection,planMarket:planAnonymousNationalMarket})}};
 const changes=()=>[nat,quotes].map(d=>d.prepare('SELECT total_changes() n').get().n);
 return {inputs,changes,nat,quoteRevision:snapshot.revision,quoteEpoch:snapshot.marketEpoch};
}
const budget=(food,rentReserve,seekers,shareBps=10000)=>({shareBps,seekers,rentReserve,
 wallet:{currency:'联邦币',protected:rentReserve,available:food+rentReserve,limit:food,paidIncome:0}});
const district=(q,city)=>q.districts.find(d=>d.city===city);
const balance=(t,m)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(m.actor).deposit;
const privacy=q=>assert.doesNotMatch(JSON.stringify(q),/synthetic\.household|"(?:actor|cid|localId|deposit|session|roster|request|unit|proof|members)"/);

test('real annual shards, approved catalog, two housing markets and one producing merchant feed the same household replay',async ctx=>{
 const {inputs,nat,changes,quoteRevision,quoteEpoch}=await openSources(ctx),initial=changes();
 const t=await householdTrial({market:true,employed:false,deposit:200});ctx.after(t.close);
 t.workplaceDoorApproach=workplaceDoorApproach;
 const {id,store,shop}=await stockFoodEnterprise(t);
 const {city:to,districtId}=inputs.catalog.compiled.approval;
 const h=t.h,[holder,student,observer,leaver]=h.members,city=h.city;
 for(const m of [holder,observer,leaver])Object.assign(m.consent,{allowOwnFood:true,queueFoodDay:0});
 observer.consent.allowRentalSurvey=true;
 const origin={city,districtId:h.districtId,doors:[id],units:[h.unit,175],bands:[budget(18,60,2)]};
 const target={city:to,districtId,doors:[address(to,6).id],units:[60],bands:[budget(100,60,2,5000),budget(0,20,1,5000)]};
 let departure=null,scenario='food-18',read=0;
 const readGrant=at=>({source:'approved-synthetic-regional-scenario',synthetic:true,formal:false,...at,
  epoch:t.proof.epoch,nationalEpoch:epoch,nationalRevision:0,modelYear:0,quoteEpoch,quoteRevision,
  roster:signedRoster(h),scenario,districts:[origin,target],observer:observer.actor,departure});
 let transform=g=>g;
 const open=(extra={})=>openRegionalHouseholdDemand({...inputs,context:t,
  readGrant:at=>transform(structuredClone(readGrant(at))),...extra},owner);
 let app=await open();
 const observe=async()=>{
  const updates=()=>t.env.db.prepare('SELECT total_changes() n').get().n;
  const start=updates(),accounts=h.members.map(m=>balance(t,m));
  const q=await app.observe();read++;privacy(q);
  assert.equal(updates(),start);assert.deepEqual(h.members.map(m=>balance(t,m)),accounts);
  assert.deepEqual([q.cities,q.districtCount,q.totals.residents,q.totals.modeledHouseholds,q.totals.modeledWorkers],
   [63,296,25000000,9985763,11791445]);
  assert.deepEqual([q.charges,q.orders,q.populationWrites,q.expectedWagesIncluded],[0,0,0,0]);
  assert.equal(q.totals.unknown,25000000-district(q,city).residents-district(q,to).residents);
  const jobs=district(q,to).jobs;assert.equal(district(q,city).jobs,null);
  assert.deepEqual([jobs.approvedModelDemand,jobs.projectedPlacements,jobs.paid,jobs.confirmedFormalWorkers],[11,0,0,null]);
  return q;
 };
 const start=await observe(),src=district(start,city),dest=district(start,to);
 // Exercise the actual protected HTTP service using the same real SQLite
 // national catalogue and household inputs. A signed test principal is not
 // the household actor, and no GET can supply a different grant or budget.
 const webOrigin='https://household.invalid',principal='local-approved-regional-reader';
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_POP_HOUSEHOLD_REGIONAL_ACTIVE:regionalScope,WORLD63_POP_HOUSEHOLD_REGIONAL_UID:principal,
  WORLD63_POP_NATIONAL_ACTIVE:'isolated-national-pop-v1',WORLD63_POP_NATIONAL_UID:'local-national',
  WORLD63_POP_NATIONAL_DEMAND_ACTIVE:'isolated-readonly-catalog-projection-v1',WORLD63_POP_NATIONAL_DEMAND_UID:'local-national',
  WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',
  XILE_DB:{prepare(){throw Error('formal DB must never be queried by household resolver')}},
  POP_HOUSEHOLD_REGIONAL_DB:t.env.XILE_DB,POP_NATIONAL_DB:inputs.nationalDB,POP_CATALOG_STAFFING_DB:inputs.catalogDB};
 const authorize=req=>req.headers.get('X-QA-Identity')==='approved'?principal:'other';
 const resolve=()=>({...inputs,context:t,readGrant:at=>transform(structuredClone(readGrant(at)))});
 const serve=createProtectedRegionalHousehold({enabled:true,authorize,resolve});
 const req=(suffix='',overrides={})=>new Request(webOrigin+regionalPath+suffix,{...overrides,
  headers:{'X-QA-Identity':'approved','X-Xile-Map-Mode':'national-63','Sec-Fetch-Site':'same-origin',...overrides.headers}});
 const recordChanges=()=>[t.env.db.prepare('SELECT total_changes() n').get().n,...changes()];
 const noWrites=recordChanges();
 assert.equal((await serve(req('',{headers:{'X-QA-Identity':'other'}}),env)).status,404);
 assert.equal((await serve(req('?district=forged'),env)).status,404);
 assert.equal((await serve(req('',{method:'POST'}),env)).status,405);
 assert.equal((await serve(req('',{headers:{origin:'https://elsewhere.invalid'}}),env)).status,403);
 assert.equal((await serve(req('',{headers:{'X-Xile-Map-Mode':'legacy'}}),env)).status,404);
 assert.equal((await serve(req(),{...env,POP_NATIONAL_DB:env.POP_CATALOG_STAFFING_DB})).status,404);
 const page=await serve(req('/page'),env);assert.equal(page.status,200);
 assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(await page.text(),/household-regional-root/);
 const script=await serve(req('/panel.js'),env);assert.equal(script.status,200);assert.match(await script.text(),/globalThis.fetch/);
 const actual=await serve(req(),env);assert.equal(actual.status,200);assert.equal(actual.headers.get('cache-control'),'private, no-store');
 const projected=await actual.json();assert.equal(projected.ok,true);privacy(projected.projection);assert.deepEqual(projected.projection,start);
 assert.deepEqual(recordChanges(),noWrites);
 ctx.diagnostic('regional protected HTTP true; private projection; denied wrong UID/query/POST/origin/map/mixed DB; same projected data; zero writes');

 assert.deepEqual([src.priceFrom,src.stock,src.supplied],[18,6,6]);assert.ok(src.restock>0&&src.overBudget>0);
 assert.equal(src.housing.occupied,1);assert.equal(src.housing.vacantOffers,1);
 assert.equal(dest.housing.cheapest,54);assert.equal(dest.housing.affordableOffers,1);
 assert.equal(dest.housing.waitlisted,1);assert.equal(dest.housing.overBudget,1);
 assert.equal(start.sample.people,4);assert.equal(start.sample.mealsNeeded,4);
 await shop('proposePrice',20);await shop('approvePrice');
 const costly=await observe(),price=district(costly,city);
 assert.deepEqual([price.priceFrom,price.stock,price.overBudget,price.restock],[20,6,price.residents,0]);
 assert.equal(price.replenishment.action,'review-price');
 assert.deepEqual(district(costly,to),dest);
 origin.bands=[budget(100,60,2)];scenario='food-100';
 const raised=await observe(),affordable=district(raised,city);
 assert.equal(raised.worldVersion,costly.worldVersion);assert.equal(affordable.overBudget,0);
 assert.equal(affordable.restock,affordable.residents-6);
 assert.equal(raised.sample.paidIncomeToday,0);
 await shop('close');const closed=district(await observe(),city);
 assert.equal(closed.closed,closed.residents);assert.equal(closed.restock,0);await shop('open');
 ctx.diagnostic(JSON.stringify({formal:false,price:[src.priceFrom,price.priceFrom],approvedRoles:dest.jobs.approvedModelDemand,
  overBudget:[src.overBudget,price.overBudget,affordable.overBudget],restock:[src.restock,price.restock,affordable.restock]}));

 // Each actual customer walks from the existing residence and back. The
 // aggregate observer never orders, races these purchases or pays for them.
 let metres=0,served=0;
 const original=(await store()).cash;
 const slots=[];
 for(let i=0;i<3;i++){
   const queue=await planHouseholdErrands(t,owner);
   assert.equal(queue.slots.length,3-i);assert.equal(queue.waitForSpace.length,0);
   if(!i)assert.equal(queue.slots[0],3,'the longest return crosses two occupied resting points');
   slots.push(queue.slots[0]);
   const m=h.members[slots.at(-1)];
   const own=openHouseholdDemand({...t,actor:m.actor},owner),before=balance(t,m);
   const counter=await travel(t,own,'depart');assert.equal(counter.journey.phase,'at-counter');
   assert.equal(counter.journey.price,20);assert.equal(counter.journey.crossedDoors,2);
   if(!i){
    const pending=await planHouseholdErrands(t,owner);
    assert.deepEqual(pending.slots,[]);assert.deepEqual(pending.waitForReturn,[0,2]);
   }
   const sold=await action(own,'checkout',counter);assert.equal(sold.paidForFoodToday,20);
   assert.equal(balance(t,m),before-20);assert.equal((await store()).stock,6-(++served));
   const home=await travel(t,own,'return');assert.equal(home.journey.crossedDoors,4);
   metres+=home.journey.walkedMetres;
 }
 assert.deepEqual(slots.toSorted(),[0,2,3]);
 // Advance only the existing sandbox clock. The normal commerce tick may
 // purchase unclaimed stock for actual local customers from their own funds.
 for(let shift=1;shift<=10&&(await store()).stock;shift++){
  t.elapse(shift*shiftMs-t.clock.worldMs);await processWorld(t.env);
 }
 const sales=await store();
 assert.equal(sales.cash-original,6*18);assert.equal(balance(t,student),100);
 assert.equal(sales.sales,6);assert.equal(sales.localBookings,6-served);
 // Scheduled residents sleep after the evening market closes. Survey
 // the next active morning, with the same empty shelves.
 if(t.clock.worldMs<day){t.elapse(day-t.clock.worldMs);await processWorld(t.env)}
 const empty=await observe(),soldOut=district(empty,city);
 assert.deepEqual([soldOut.open,soldOut.stock,soldOut.restock],[1,0,soldOut.residents]);
 assert.equal(soldOut.replenishment.action,'review-replenishment');
 for(const m of [holder,observer,leaver])m.consent.queueFoodDay=empty.day;
 const paused=await planHouseholdErrands(t,owner);
 assert.deepEqual(paused.slots,[]);assert.deepEqual(paused.waitForSpace,[3]);
 assert.deepEqual(paused.waitForStock,[0,2]);
 const firmCash=s=>s.firms.reduce((n,f)=>n+f.cash,0);
 const opening=(await t.read()).state;
 await shop('order');const waiting=await store();assert.ok(waiting.delivery.due>t.clock.worldMs);
 const closing=(await t.read()).state;
 assert.equal(opening.enterprises[id].cash-waiting.cash,orderCost);
 assert.equal(firmCash(closing)-firmCash(opening),orderCost);
 const ordered=district(await observe(),city);
 assert.equal(ordered.stock,0);assert.equal(ordered.restock,soldOut.restock);
 assert.deepEqual(ordered.replenishment,{action:'await-delivery',inbound:1});
 t.elapse(Math.ceil((waiting.delivery.due-t.clock.worldMs)/3)*3);await processWorld(t.env);
 const stocked=district(await observe(),city);assert.equal(stocked.stock,6);assert.equal(stocked.restock,soldOut.restock-6);
 assert.deepEqual(stocked.replenishment,{action:'stock-available',inbound:0});
 assert.equal(balance(t,leaver),80);

 // The departing adult buys their own lease. Refuse the old roster and
 // withhold the departure signal until both sides have reauthorized it.
 const request='regional-new-rent',before=await t.read(),prior=signedRoster(h);
 const market=homeMarketView(before.state,leaver.actor),[unit,rent]=market.quotes.find(([u])=>u===60);
 const acquire={type:'homeMarket',op:'rent',unit,revision:market.revision,price:rent,request};
 await t.run(acquire,leaver.actor);assert.equal((await t.run(acquire,leaver.actor)).replay,true);
 assert.equal((await t.read()).state.firms[to*12+9].cash-before.state.firms[to*12+9].cash,rent);
 assert.equal(balance(t,leaver),26);await assert.rejects(app.observe(),/conflicting-residence/);
 h.members.pop();await assert.rejects(app.observe(),/missing-or-expired-consent/);
 h.revision++;confirmMembers(h);observer.consent.allowRentalSurvey=true;
 const {actor,cid,generation,localId,membershipRevision}=leaver;
 departure={source:'approved-synthetic-rental-departure',approved:true,confirmedByTenant:true,
  actor,cid,generation,localId,membershipRevision,epoch:t.proof.epoch,fromDistrict:h.districtId,fromRevision:h.revision-1,
  household:h.id,unit,districtId,until:8*day,request,previousRoster:prior,nextRoster:signedRoster(h),homeRevision:1};
 const moved=await observe(),used=district(moved,to);
 assert.deepEqual([moved.sample.people,moved.sample.departure.membersLeaving,moved.sample.departure.nationalMoves],[3,1,0]);
 assert.deepEqual([empty.sample.mealsNeeded,moved.sample.mealsNeeded],[4,3]);
 assert.deepEqual([used.housing.vacantOffers,used.housing.occupied,used.housing.unavailable],[0,1,3]);
 assert.equal(used.residents,dest.residents);
 t.reopen();app=await open();assert.deepEqual(await observe(),moved);
 const denied=async(override,msg)=>{
  transform=override;
  try{await assert.rejects(app.observe(),msg)}finally{transform=g=>g}
 };
 await denied(g=>{g.departure.request='unrelated';return g},/unconfirmed-rental-receipt/);
 await denied(g=>{g.departure.confirmedByTenant=false;return g},/unverified-departure/);
 await denied(g=>{g.districts[1].units.push(unit);return g},/duplicate-or-foreign-home/);
 await denied(g=>{g.districts[0].bands[0].rentReserve=61;return g},/unprotected-rent-budget/);
 await denied(g=>({...g,nationalRevision:1}),/unapproved-regional-scenario/);
 let n=0;await denied(g=>({...g,scenario:'revision-'+(++n)}),/regional-authority-changed/);
 assert.deepEqual(changes(),initial);assert.equal(nat.prepare('SELECT count(*) n FROM nb_event').get().n,0);
 nat.exec('UPDATE nb_meta SET cursor=295');
 await assert.rejects(app.observe(),/incomplete-national-year/);
 nat.exec('UPDATE nb_meta SET cursor=296,revision=1');
 await assert.rejects(app.observe(),/regional-sources-changed/);
 nat.exec('UPDATE nb_meta SET revision=0;DROP TABLE _cf_KV;CREATE TABLE _cf_KV(key TEXT,value TEXT)');
 await assert.rejects(open(),/incomplete-national-year/);
 nat.exec('DROP TABLE _cf_KV;CREATE TABLE users(id TEXT)');
 await assert.rejects(open(),/incomplete-national-year/);
 ctx.diagnostic(JSON.stringify({formal:false,read,served,slots,localBookings:sales.localBookings,metres,stock:[6,0,ordered.stock,stocked.stock],
  days:[start.day,moved.day],members:[4,3],rent,remaining:balance(t,leaver),units:[dest.housing.vacantOffers,used.housing.vacantOffers],
  modelResidents:moved.totals.residents,annualWrites:0,catalogWrites:0,orders:moved.orders}));
});

test('63-city comparison keeps unassigned supply separate while market rents respond to real occupancy',async ctx=>{
 const {inputs,changes,quoteRevision,quoteEpoch}=await openSources(ctx),initial=changes();
 const t=await householdTrial({market:true,employed:false,deposit:120});ctx.after(t.close);
 t.workplaceDoorApproach=workplaceDoorApproach;
 const {id,shop}=await stockFoodEnterprise(t),{city:to,districtId}=inputs.catalog.compiled.approval;
 const {h}=t,reader=h.members[2],city=h.city;
 reader.consent.allowRentalSurvey=true;
 let cityComparison={districtId:h.districtId,bandIndex:0};
 const origin={city,districtId:h.districtId,doors:[id],units:[h.unit,150],bands:[budget(18,54,1)]};
 const dest={city:to,districtId,doors:[address(to,6).id],units:[60],bands:[budget(100,60,1)]};
 const readGrant=at=>({source:'approved-synthetic-regional-scenario',synthetic:true,formal:false,...at,
  epoch:t.proof.epoch,nationalEpoch:epoch,nationalRevision:0,modelYear:0,quoteEpoch,quoteRevision,
  roster:signedRoster(h),scenario:'same-price-ceiling',districts:[origin,dest],observer:reader.actor,cityComparison});
 const sourceMarket=inputs.catalog.economy;
 let staleQuote=false;
 const catalog={...inputs.catalog,economy:{async careerSnapshot(){
  const s=await sourceMarket.careerSnapshot();return staleQuote?{...s,revision:s.revision+1}:s;
 }}};
 const api=await openRegionalHouseholdDemand({...inputs,catalog,context:t,readGrant},owner);
 await assert.rejects(api.observe(),/city-survey-not-approved/);
 reader.consent.allowCitySurvey=true;
 const sample=async()=>{
  const q=await api.observe(),{rows,total,charges,allocations,additive}=q.cityComparison;
  privacy(q);
  assert.deepEqual([rows.length,total.districts,total.residents,total.approvedDistricts,allocations,charges,additive],
   [63,296,25000000,2,0,0,false]);
  assert.equal(total.modeledHouseholds,q.totals.modeledHouseholds);assert.equal(total.modeledWorkers,q.totals.modeledWorkers);
  assert.equal(rows.filter(r=>r.approvedDistricts===0).length,61);
  assert.equal(total.food.stores,64);assert.equal(total.food.coveredStock,q.totals.stock);
  assert.equal(total.food.outsideCoverage+q.totals.stock,total.food.stock);
  assert.equal(total.housing.units,1890);
  assert.equal(total.housing.coveredOffers,q.districts.reduce((sum,d)=>sum+d.housing.vacantOffers,0));
  assert.equal(total.housing.outsideCoverage+total.housing.coveredOffers,total.housing.vacantOffers);
  assert.equal(total.housing.vacantOffers+total.housing.occupied+total.housing.notOffered,total.housing.units);
  assert.equal(q.totals.unknown,25000000-q.districts.reduce((n,d)=>n+d.residents,0));
  for(const [i,r] of rows.entries()){
   assert.equal(r.city,i);assert.equal(r.housing.units,30);assert.ok(r.food.stores>0&&r.residents>0);
  }
  return q;
 };
 const first=await sample(),source=first.cityComparison.rows[city],target=first.cityComparison.rows[to];
 assert.deepEqual([source.food.stores,source.food.coveredStock,target.food.stores,target.food.outsideCoverage],[2,6,1,0]);
 assert.equal(source.housing.occupied,1);assert.equal(source.housing.rentFrom,54);
 assert.ok(source.housing.withinBudget>0);
 await shop('proposePrice',20);await shop('approvePrice');
 const repriced=await sample(),now=repriced.cityComparison.rows[city];
 assert.equal(source.food.withinBudget-now.food.withinBudget,6);assert.equal(now.food.stock,source.food.stock);
 assert.deepEqual(repriced.cityComparison.rows[to],target);
 const moves=[];
 for(const unit of [150,155]){
  // Independent synthetic applicants already use the original market.
  // Neither is a member of the surveyed household or a new POP identity.
  const {id:actor}=await guest(t.env.db,100),before=(await t.read()).state;
  const market=homeMarketView(before,actor),[,price]=market.quotes.find(([u])=>u===unit);
  const a={type:'homeMarket',op:'rent',unit,price,revision:market.revision,request:'city-rent-'+unit};
  const v=await t.run(a,actor);assert.equal(v.account.deposit,100-price);moves.push(price);
  assert.equal((await t.read()).state.firms[city*12+9].cash-before.firms[city*12+9].cash,price);
 }
 const after=await sample(),changed=after.cityComparison.rows[city];
 assert.deepEqual(moves,[54,54]);assert.equal(changed.housing.occupied,3);
 assert.equal(changed.housing.vacantOffers,source.housing.vacantOffers-2);
 assert.equal(changed.housing.rentFrom,56);assert.equal(changed.housing.withinBudget,0);
 assert.equal(changed.residents,source.residents);assert.equal(after.sample.people,4);
 assert.deepEqual(after.cityComparison.rows[to],target);
 assert.equal(after.totals.unknown,first.totals.unknown);
 assert.equal(after.totals.stock,first.totals.stock);assert.equal(after.cityComparison.total.food.stock,first.cityComparison.total.food.stock);
 cityComparison.bandIndex=5;await assert.rejects(api.observe(),/unapproved-city-benchmark/);
 cityComparison=null;
 const off=await api.observe();assert.equal(off.cityComparison,undefined);assert.deepEqual(off.totals,after.totals);
 staleQuote=true;await assert.rejects(api.observe(),/regional-sources-changed/);
 assert.deepEqual(changes(),initial);
 const {food,housing}=first.cityComparison.total;
 ctx.diagnostic(JSON.stringify({formal:false,stores:food.stores,stock:food.stock,coveredStock:food.coveredStock,
  outsideCoverage:food.outsideCoverage,leaseUnits:housing.units,advertised:housing.vacantOffers,
  assigned:housing.coveredOffers,eligibleFood:[source.food.withinBudget,now.food.withinBudget],
  localOccupancy:[source.housing.occupied,changed.housing.occupied],rent:[source.housing.rentFrom,changed.housing.rentFrom],
  unobservedDistricts:294,additionalAllocation:0}));
});
