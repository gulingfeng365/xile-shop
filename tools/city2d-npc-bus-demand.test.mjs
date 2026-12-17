import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {existingCommuteDemandLeg,screenExistingCurbDemand} from '../development/society/npc-bus-demand.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {apricotBus,compilePhysicalBus,apricotBusAt} from '../site/city2d-physical-bus.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const midnight=86400000-28800000;
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const crew=view(create(midnight),'guest').firms;
const point=([x,y])=>({x,y});
const walk=(a,b)=>walkingConnectionDistance(point(a),point(b),{width:w.w,walkable:(x,y)=>!blocker('street',x,y,w,true)});

test('existing physical Apricot route has real stops, but this local roster does not gain a fake AM/PM queue',()=>{
 const route=compilePhysicalBus(w,apricotBus);
 assert.ok(route);
 const unit=apricotBusAt(20,route);
 assert.equal(unit.route,route.key);
 assert.equal(unit.atStop,'杏花北苑');
 assert.equal(unit.stopped,true);
 const outcomes={};
 for(const period of ['morning','evening']){
  const legs=Array.from({length:60},(_,i)=>existingCommuteDemandLeg(w,crew,i,midnight,period)).filter(Boolean);
  assert.ok(legs.length>0);
  const audit=legs.map(leg=>screenExistingCurbDemand({leg,route,operating:true,walk,rate:1.5,
   departure(){assert.fail('a worker who cannot walk to both curbs must not be assigned a departure')}}));
  assert.ok(audit.every(row=>row.reason==='outside-catchment'));
  outcomes[period]={realRosterLegs:legs.length,eligible:audit.filter(row=>row.ok).length};
 }
 console.log(JSON.stringify({line:route.name,stops:route.stations.map(p=>p.name),outcomes}));
});

test('Yunbu nearby workers do not become riders on a line whose physical surveyed runtime rejects it',()=>{
 const spec=regionalGapCityBusSpecs.find(q=>q.name==='潮生渔市社区接驳');
 assert.ok(spec);
 assert.equal(compilePhysicalBus(w,spec),null);
 const service=regionalCityBuses({specs:[spec]});
 const {west,east,north,south}=spec.bounds,x=(west+east)/2,y=(north+south)/2;
 for(let i=0;i<1000&&service.state(w,x,y)==='validating';i++)service.pump(w,{x,y,maxSteps:96,budgetMs:10});
 assert.equal(service.state(w,x,y),'unavailable');
 assert.deepEqual(service.services(w),[]);
 for(const index of [116,117,118,119]){
  assert.equal(crew[Math.floor(index/5)].crew[index%5].id,'civic-'+index);
  assert.deepEqual(screenExistingCurbDemand({operating:false,
   route:null,rate:1.5,walk(){assert.fail('unavailable service must not spend a walking search')}}),
  {ok:false,reason:'unverified-service'});
 }
});
