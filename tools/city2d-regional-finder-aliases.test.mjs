import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';
import {busFinderIdentity,searchDestinations} from '../site/city2d-destination-search.js';
test('exact cross-city aliases never substitute the other Matsuze lakeside line',()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const matches=southwestCityBusSpecs.filter(s=>/^(鹿鸣|松溪)湖畔/u.test(s.name)),built=[];
 assert.equal(matches.length,2);
 const reg=regionalCityBuses({specs:matches,cityName:id=>id===2?'松泽市':undefined,
  make:opts=>{built.push(opts.specs[0].key);return interlinedCityBus({...opts,now:()=>0})}});
 const deer=matches.find(s=>s.name.startsWith('鹿鸣')),pine=matches.find(s=>s.name.startsWith('松溪'));
 const drive=()=>{for(let n=0;n<1500&&reg.finderStatus(world)==='validating';n++)reg.pumpFinder(world);
  assert.equal(reg.finderStatus(world),'ready')};
 function entries(){
  const services=reg.finderServices(world);
  return services.map(l=>({key:'bus:'+l.from,name:l.from,...busFinderIdentity(l.from,'松泽市',services)}));
 }
 const queries=['松泽市 · 鹿鸣湖畔５路 鹿鸣湖畔东站','松泽市 · 松溪湖畔５路 松溪湖畔东站'];
 for(const term of ['松泽市 5路','松泽市 湖畔5路','松泽市 鹿鸣湖畔5路 松溪湖畔东站','松泽市 松溪湖畔５路 鹿鸣湖畔东站']){
  assert.equal(reg.requestFinder(world,term),null);
  assert.equal(reg.pumpFinder(world),false);
 }
 assert.deepEqual(built,[]);
 assert.equal(reg.requestFinder(world,queries[0]),'validating');drive();
 assert.deepEqual(searchDestinations(entries(),queries[0],streetStops.home).map(r=>r.name),['鹿鸣湖畔东站']);
 assert.deepEqual(searchDestinations(entries(),queries[1],streetStops.home),[]);
 assert.deepEqual(built,[deer.key]);
 assert.equal(reg.requestFinder(world,queries[1]),'validating');
 assert.deepEqual(entries(),[],'matching new query never displays prior route');
 drive();
 assert.deepEqual(searchDestinations(entries(),queries[1],streetStops.home).map(r=>r.name),['松溪湖畔东站']);
 assert.deepEqual(searchDestinations(entries(),queries[0],streetStops.home),[]);
 assert.deepEqual(built,[deer.key,pine.key]);
 assert.equal(reg.requestFinder(world,queries[0]),'ready');
 assert.deepEqual(built,[deer.key,pine.key],'already verified alias reuses its route proof');
});
