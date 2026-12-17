// Read-only audit. Uses a freshly seeded formal-model fixture, never a production DB.
import assert from 'node:assert/strict';
import {create} from '../development/society/model.mjs';
import {territories} from '../site/city2d-territories.js';
import {identity} from '../site/city2d-routine.js';
import {quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const state=create(Date.UTC(1995,0,1)-8*3600_000);
const worker=identity('civic-19');
assert.equal(worker.name,'宋子涵');
assert.equal(worker.city,0);
assert.equal(state.npcs.length,3780); // detailed workers, not the national census
assert.equal(territories.filter(x=>x.tier==='city').length,63);
const npc=state.npcs[worker.index];
assert.equal(npc.funds,720);
assert.equal(npc.caravan,undefined);
assert.equal(identity('NPC-148'),undefined); // never bridge on nickname or number
const retailer=state.firms[worker.city*12+8];
assert.ok(retailer.open&&!retailer.sealed);
const world=region(simulate(0));expand(world,0,()=>{});
const choices=[1,0].map(model=>{
 const quote=quoteCar(model);
 assert.equal(quote.total,quote.retail+quote.tax+quote.insurance+quote.registration);
 const geometry=chooseRegisteredDepotBay(world,{city:worker.city,model});
 return {model,total:quote.total,fixtureBudgetEnough:npc.funds>=quote.total,
  fitTestPassed:geometry.ok,geometrySource:geometry.pickup?.source??null,
  verifiedNpcUseRight:false}; // intentionally no synthetic private right or coordinates
});
assert.deepEqual(choices.map(q=>q.total),[67422,122897]);
assert.ok(choices.every(q=>q.fitTestPassed&&!q.fixtureBudgetEnough&&!q.verifiedNpcUseRight));
console.log(JSON.stringify({
 scope:'isolated seeded model, no official balance or ownership queried',
 existingSimulationSample:{role:worker.job,id:worker.id,source:'society_entities/npcs/19',fixtureFunds:npc.funds},
 formalLifetimeCidBridge:false,
 choices,
 outcome:'not purchase-ready; no asset issued'
},null,2));
