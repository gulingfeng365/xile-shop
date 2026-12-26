import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {address} from '../../site/city2d-jobs.js';
import {create} from './model.mjs';
import {prepareD1PopulationBatchSeed,approvedPopulationLifecycleD1Bootstrap} from './world63-occupation-lifecycle-d1.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {compileHouseholdDemand} from './world63-household-demand-pop.mjs';
import {projectHouseholdStock} from './world63-household-demand-stock.mjs';

test('one approved catchment per real bakery samples all 63 cities once, never spending for modeled households',async ctx=>{
 const {seed:lifecycle}=await prepareD1PopulationBatchSeed(approvedPopulationLifecycleD1Bootstrap);
 const state=create(0),project=compileHouseholdDemand(JSON.parse(readFileSync(new URL('../../design/world/settlements.json',import.meta.url))));
 // The assignment below is test-only, not a claim about a formal service area.
 const bands=[{shareBps:10000,wallet:{currency:'联邦币',available:20,protected:0,paidIncome:0,limit:20}}];
 const districts=Array.from({length:63},(_,city)=>({city,districtId:lifecycle.career.groups.find(g=>g.city===city).districtId,
  bands,doors:[address(city,6).id]}));
 const grant={source:'approved-synthetic-household-catchments',formal:false,synthetic:true,epoch:lifecycle.epoch,
  revision:lifecycle.revision,worldMs:0,worldVersion:1,districts};
 const input={state,lifecycle,project,version:1,grant};
 const run=()=>projectHouseholdStock(input,approvedHouseholdOwner);
 const before=JSON.stringify(state),q=run();
 assert.equal(q.population,25000000);assert.equal(q.observedStores,63);assert.equal(q.observedFood,504);
 assert.equal(q.totals.food.allocated,504);assert.equal(q.totals.food.priceTotal,504*18);
 assert.equal(q.districts.filter(d=>d.totals.food.unverified>0).length,296-63);
 assert.equal(q.bookings,0);assert.equal(JSON.stringify(state),before);
 assert.throws(()=>projectHouseholdStock(input),/unapproved/);
 input.version++;assert.throws(run,/unapproved/);grant.worldVersion++;
 state.firms[6].stock=0;
 const reduced=run();assert.equal(reduced.observedFood,496);assert.equal(reduced.totals.food.allocated,496);
 state.firms[6].stock=2;input.version++;grant.worldVersion++;
 const dear=run(),served=dear.districts.find(d=>d.districtId===districts[0].districtId);
 assert.equal(dear.observedFood,498);assert.equal(dear.totals.food.allocated,496);
 assert.equal(served.totals.food.budgetGap,served.population);assert.equal(served.supply[0].remaining,2);
 districts[0].doors.push(districts[0].doors[0]);assert.throws(run,/duplicate/);
 ctx.diagnostic(JSON.stringify({formal:false,stores:q.observedStores,initial:q.observedFood,afterShortage:reduced.observedFood,
  unknownDistricts:296-63,bookings:q.bookings}));
});
