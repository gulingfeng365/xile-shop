import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {address} from '../../site/city2d-jobs.js';
import {advance,create} from './model.mjs';
import {approvedPopulationLifecycleD1Bootstrap,prepareD1PopulationBatchSeed} from './world63-occupation-lifecycle-d1.mjs';
import {createPopulationLifecycle,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';
import {planCareerTransition} from './world63-career-mobility.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {compileHouseholdSupply} from './world63-household-demand-supply.mjs';

const compute=compileHouseholdSupply(JSON.parse(readFileSync(new URL('../../design/world/settlements.json',import.meta.url))));
const compare=(previous,current,move)=>compute({previous,current,move},approvedHouseholdOwner);
const district=(q,city)=>q.districts.find(d=>d.city===city);
const wallet=(available,shareBps=10000)=>({shareBps,wallet:{currency:'联邦币',available,protected:0,paidIncome:0,limit:available}});
const key=city=>address(city,6).id;
function observation(state,version,lifecycle){
 const districts=[0,1,2,3].map(city=>({city,districtId:lifecycle.career.groups.find(g=>g.city===city).districtId,
  bands:city===2?[wallet(0)]:city===3?[wallet(0,4000),wallet(100,6000)]:[wallet(100)],doors:[key(city)]}));
 return {state,version,lifecycle,grant:{synthetic:true,formal:false,source:'approved-synthetic-household-catchments',
  worldMs:state.now,worldVersion:version,revision:lifecycle.revision,epoch:lifecycle.epoch,districts}};
}

test('same-day replacement separates known scarcity, inability to pay, closed and unobserved service',async ctx=>{
 const {seed}=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap);
 const state=create(0);state.firms[6].stock=0;state.firms[18].open=false;
 const current=observation(state,1,seed),q=compare(null,current);
 assert.equal(q.totals.residents,25000000);assert.equal(q.totals.change,0);
 assert.equal(q.totals.modeledHouseholds,9985763);
 assert.equal(q.totals.modeledWorkers,seed.career.groups.reduce((n,g)=>n+g.jobs.reduce((k,_,i)=>k+g.counts['employed:'+i],0),0));
 const [short,closed,poor,mixed,unknown]=[0,1,2,3,4].map(i=>district(q,i));
 assert.equal(short.restock,short.residents);assert.equal(short.overBudget,0);assert.equal(short.supplied,0);
 assert.equal(closed.closed,closed.residents);assert.equal(closed.restock,0);assert.equal(closed.overBudget,0);
 assert.equal(poor.overBudget,poor.residents);assert.equal(poor.supplied,0);assert.equal(poor.stock,8);
 assert.ok(mixed.overBudget>0&&mixed.restock>0);assert.equal(mixed.supplied,8);
 assert.equal(mixed.overBudget+mixed.restock+mixed.supplied,mixed.residents);
 assert.equal(unknown.unknown,unknown.residents);assert.equal(unknown.restock,0);
 assert.equal(compare(current,JSON.parse(JSON.stringify(current))).interval,'unchanged');
 const changed=structuredClone(current);changed.grant.districts[0].bands[0].wallet.limit--;
 assert.throws(()=>compare(current,changed),/conflicting/);
 const fresh=structuredClone(current);fresh.state.firms[6].stock=10;
 assert.throws(()=>compare(current,fresh),/conflicting/);
 fresh.version++;fresh.grant.worldVersion++;
 const replaced=compare(current,fresh),seen=district(replaced,0);
 assert.equal(replaced.interval,'same-day');assert.equal(seen.restockChange,-10);
 assert.equal(seen.supplied,10);assert.equal(seen.repeatedShortage,false);
 assert.throws(()=>compare(fresh,current),/stale/);
 assert.equal(replaced.charges,0);assert.equal(replaced.orders,0);
 ctx.diagnostic(JSON.stringify({formal:false,closed:closed.closed,unknownDistricts:292,priceGap:poor.overBudget,
  simultaneousBudgetAndStockGap:[mixed.overBudget,mixed.restock],projectedRefill:seen.supplied}));
});

test('approved cross-city migration and next-day production recompute intake at destination without moving supplies or debts',async ctx=>{
 const {seed}=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap);
 const [from,to]=[0,1].map(city=>seed.career.groups.find(g=>g.city===city));
 const people=40,districtId=to.districtId,city=to.city;
 from.counts.unemployed+=people;from.counts.unclassified-=people;from.pinned.unclassified-=people;
 from.housingVacancies=0;to.housingVacancies=people;
 const cohort={...seed.career.cohorts[1],id:'anonymous-households',count:people,city:from.city,districtId:from.districtId,
  age:37,status:'unemployed',relocation:{approved:true,city,districtId,revision:1}};
 seed.career.cohorts.push(cohort);
 seed.metadata.push({...seed.metadata[1],cohortId:cohort.id,membershipKey:'synthetic:food-households',count:people,ageAnchor:37});
 const intent={epoch:seed.epoch,eventId:'housing-grant',action:'relocate',expectedRevision:0,
  cohortId:cohort.id,cohortRevision:1,city,districtId};
 const approved=planCareerTransition(seed.career,intent);assert.ok(approved.ok,approved.reason);
 const metadata=structuredClone(seed.metadata),m=metadata.at(-1);
 m.lastWorldMs=86400000;m.membershipRevision++;m.cohortRevision++;
 const adopted=createPopulationLifecycle(approved.next,metadata,approvedLifecycleEvidence);assert.ok(adopted.ok);
 const start=create(0),end=structuredClone(start);advance(end,86400000);
 const a=observation(start,1,seed),b=observation(end,2,adopted.state),move={intent,receipt:approved.receipt};
 const untouched=JSON.stringify(end);
 const report=compare(a,b,move);
 assert.equal(report.interval,'next-day');assert.equal(report.totals.change,0);
 assert.equal(district(report,0).change,-people);assert.equal(district(report,1).change,people);
 assert.ok(district(report,0).repeatedShortage);assert.ok(district(report,2).repeatedBudgetGap);
 for(const i of [0,1]){
  const d=district(report,i),store=end.firms[i*12+6];
  assert.equal(d.stock,store.stock);assert.equal(d.restock,d.residents-store.stock);
 }
 assert.equal(untouched,JSON.stringify(end));assert.equal(report.charges,0);assert.equal(report.orders,0);
 assert.throws(()=>compare(a,b),/unverified-district-transfer/);
 assert.throws(()=>compare(a,b,{...move,receipt:{...move.receipt,count:1}}),/unconfirmed relocation/);
 assert.deepEqual(compare(a,JSON.parse(JSON.stringify(b)),move),report);
 ctx.diagnostic(JSON.stringify({formal:false,interval:report.interval,people,delta:report.totals.change,
  movedFood:[district(report,0).change,district(report,1).change],orders:report.orders}));
});
