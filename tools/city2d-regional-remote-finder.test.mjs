import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';
import {planVerifiedPublicTrip} from '../site/city2d-traffic-clock.js';
import {busFinderIdentity,searchDestinations} from '../site/city2d-destination-search.js';
test('cold Finder in Joy finds both real Matsuze deer-lake stops, but no remote ride or actor',()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const actual=southwestCityBusSpecs.find(s=>s.name==='鹿鸣湖畔 5 路');
 assert.equal(actual.stops[0].city,2);
 let constructed=0;
 const reg=regionalCityBuses({specs:southwestCityBusSpecs,cityName:id=>id===2?'松泽市':null,
  make:opts=>{constructed++;return interlinedCityBus({...opts,now:()=>0})}});
 const joy=streetStops.home;
 const query='松泽市 鹿鸣湖畔5路';
 assert.equal(reg.state(world,...joy.slice(0,2)),'out-of-area');
 assert.equal(reg.requestFinder(world,'喜乐城 鹿鸣湖畔5路'),null);
 assert.equal(reg.requestFinder(world,'松泽市 鹿鸣湖畔'), 'validating');
 assert.equal(reg.requestFinder(world,query),'validating');
 assert.deepEqual(reg.finderServices(world),[]);
 for(let i=0;i<1500&&reg.finderStatus(world)==='validating';i++)reg.pumpFinder(world);
 assert.equal(reg.finderStatus(world),'ready');
 assert.equal(constructed,1);
 const services=reg.finderServices(world);
 assert.equal(services.length,2);
 const rows=services.map(({from,line})=>({name:from,key:'bus:'+from,near:[
  reg.platform(world,from,line.route).x,reg.platform(world,from,line.route).y],
  ...busFinderIdentity(from,'松泽市',services)}));
 assert.deepEqual(new Set(searchDestinations(rows,query,joy).map(r=>r.name)),new Set(['鹿鸣湖畔','鹿鸣湖畔东站']));
 for(const r of rows)assert.ok(!blocker('street',...r.near,world,true));
 assert.deepEqual(reg.services(world),[]);
 assert.equal(reg.at(world,1,actual.key),null);
 assert.deepEqual(reg.nearby(world,1,rows[0].near[0],rows[0].near[1]),[]);
 // The shortlist now includes either end of a transfer corridor. It
 // never proves that a traveller in Joy can board the remote vehicle.
 const from={x:joy[0],y:joy[1]},to={x:rows[0].near[0],y:rows[0].near[1]};
 const shortlist=reg.planningServices(world,{from,to,accessUnits:12000});
 assert.deepEqual(shortlist,services);
 const plan=planVerifiedPublicTrip({from,destination:to,modes:new Set(['公交']),services:shortlist,
  floorPoint:name=>reg.platform(world,name,actual.key),verifiedWalking:()=>null,verifiedLongWalking:()=>null});
 assert.equal(plan.kind,'unavailable');
 assert.deepEqual(reg.services(world),[]);
 assert.equal(reg.at(world,1,actual.key),null);
 assert.deepEqual(reg.planningServices(world,{from,to:from,accessUnits:12000}),[]);
 reg.requestFinder(world,'');
 assert.deepEqual(reg.finderServices(world),[]);
 assert.equal(reg.requestFinder(world,query),'ready','existing certificate reused');
 world.busGroundRevision=()=>123;
 assert.equal(reg.finderStatus(world),'validating','stale physical doors cannot be published');
 assert.equal(reg.platform(world,'鹿鸣湖畔',actual.key),null);
 assert.deepEqual(reg.finderServices(world),[]);
});
