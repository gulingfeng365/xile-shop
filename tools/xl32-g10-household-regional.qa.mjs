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
import {homeMarketView} from '../development/society/home-market.mjs';
import {workplaceDoorApproach} from '../development/society/world63-workplace-door.mjs';
import {createD1OccupationEconomy} from '../development/society/world63-occupation-market-economy-d1.mjs';
import {catalogFixtures,catalogBootstrapConfig} from '../development/society/world63-pop-catalog-staffing-gateway.mjs';
import {projectNationalCatalogDemand,approvedDemandProjection} from '../development/society/world63-pop-catalog-demand.mjs';
import {planAnonymousNationalMarket} from '../development/society/world63-pop-national-market.mjs';
import {initializeNationalD1,openNationalD1,ownerPermit,bootstrapPermit,nationalPilot,epoch} from '../development/society/world63-pop-national-d1.mjs';
import {openHouseholdDemand} from '../development/society/world63-household-demand-owner.mjs';
import {openRegionalHouseholdDemand} from '../development/society/world63-household-demand-regional.mjs';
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
 const compiled=catalogFixtures().compiled,economy=createD1OccupationEconomy(connect(quotes),catalogBootstrapConfig);
 const snapshot=await economy.careerSnapshot();
 const inputs={settlements,nationalDB,readNational:()=>api.read(ownerPermit),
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
