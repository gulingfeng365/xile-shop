// Run: CITY_NATIONAL=1 node --test tools/city2d-depot-counter.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {freightPickupCounter,chooseRegisteredDepotBay,freightCounterQuotes} from '../site/city2d-depot-bays.js';
import {activeCounterTitle} from '../site/city2d-depot-title.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {blocker} from '../site/city2d-geometry.js';
import {create,view} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));expand(world,0,()=>{});
const model=fleet.findIndex(item=>item[4]==='sedan');
const me={caravan:{city:0,model,purchased:100,plate:'首·00003',insuredUntil:200}};
const valid={me,now:150};
const allowed=i=>i===model;
const first=()=>freightPickupCounter(world,'district-0-8');
test('all 63 formal search points are real walkable freight-station thresholds with surveyed aprons',()=>{
 for(let city=0;city<63;city++){
  const q=address(city,8),site=freightPickupCounter(world,q.id),tile=world.at(q.i*width,originY(q.j));
  assert.ok(site, String(city));
  assert.deepEqual(site.point,tile.stops[q.id].slice(0,2));
  assert.equal(blocker('street',...site.point,world,true),undefined);
  assert.notDeepEqual(site.point,[site.apron.x,site.apron.y]);
  const car=chooseRegisteredDepotBay(world,{city,model});
  assert.equal(car.ok,true);
  assert.equal(car.pickup.source,'freight-apron');
  assert.ok(car.pickup.door);
 }
 for(const id of ['district-0-0','district-63-8','district-001-8','4s','district-1-8<script>'])
  assert.equal(freightPickupCounter(world,id),null);
 assert.equal(freightPickupCounter({at:()=>null},'district-0-8'),null);
});
test('same-city eligibility delegates to the original registered title and never grants a vehicle',()=>{
 const got=activeCounterTitle(first(),valid,allowed);
 assert.equal(got.model,model);
 assert.equal(got.city,0);
 const rental={...me.caravan,rentedUntil:157,insuredUntil:undefined};
 assert.ok(activeCounterTitle(first(),{now:156,me:{caravan:rental}},allowed));
 for(const [counter,snapshot,check] of [
  [first(),{me:{},now:150},allowed],
  [first(),{...valid,now:200},allowed],
  [first(),{now:157,me:{caravan:rental}},allowed],
  [first(),{...valid,me:{...me,ride:{}}},allowed],
  [first(),valid,()=>false],
  [freightPickupCounter(world,'district-1-8'),valid,allowed],
  [null,valid,allowed],
 ]) assert.equal(activeCounterTitle(counter,snapshot,check),null);
});
test('production location action requires the actual threshold, live same actor and current same title',async()=>{
 const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const panel=source.slice(source.indexOf('function showFreightPickupCounter'),source.indexOf('function nearbyAssembly'));
 assert.match(panel,/near\(\)===id\?freightPickupCounter\(world,id\)/);
 assert.match(panel,/scope===society\?\.visualReturnScope\(\)/);
 assert.match(panel,/verified.key!==vehicle.key/);
 assert.match(panel,/markRegisteredPickup\(verified.model\)/);
 assert.match(panel,/const live=current\(\),board=live&&freightCounterQuotes/);
 assert.match(panel,/这里只查价，不代表有现车，也不会预订或扣款/);
 assert.doesNotMatch(panel,/society\.open|\b(buyUsed|registerCar|rentCar)\b/);
 assert.match(source,/point:\(\)=>freightPickupCounter\(world,q.id\)\?\.point/);
 assert.doesNotMatch(panel,/setCar\(|compete\(|\[x,y\]\s*=|\b(x|y)\s*=/);
});


test('verified counter reads that city’s real trading projection for vehicle owners and nonowners without a transaction',()=>{
 const now=1802479753842,state=create(now),actor='local-counter-test';
 state.people[actor]=newBlankPlayer();
 const local=first(),other=freightPickupCounter(world,'district-1-8');
 state.firms[8].open=true;
 state.firms[20].open=true;
 state.firms[8].sealed=false;
 state.firms[20].sealed=false;
 const check=i=>i===model,candidate=()=>view(state,actor,[0,1]);
 const q=quoteCar(model);
 const expected=[{name:fleet[model][0],index:model,total:q.total,daily:q.daily}];
 assert.deepEqual(freightCounterQuotes(local,candidate(),check),{name:state.firms[8].name,open:true,models:expected});
 state.people[actor].caravan={...me.caravan,purchased:now-1,rentedUntil:now+86400000};
 const snapshot=candidate(),prior=JSON.stringify(snapshot);
 assert.deepEqual(freightCounterQuotes(local,snapshot,check).models,expected);
 assert.deepEqual(freightCounterQuotes(other,snapshot,check),{name:state.firms[20].name,open:true,models:expected});
 assert.equal(JSON.stringify(snapshot),prior);
 state.firms[8].sealed=true;
 assert.deepEqual(freightCounterQuotes(local,candidate(),check),{name:state.firms[8].name,open:false,models:[]});
 assert.equal(freightCounterQuotes({...local,city:1},snapshot,check),null);
});
