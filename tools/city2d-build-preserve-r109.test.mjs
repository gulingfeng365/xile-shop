import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {regionalCityBuses} from '../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';
import {busFinderIdentity,searchDestinations} from '../site/city2d-destination-search.js';

const file=p=>new URL('../site/'+p,import.meta.url);
const buildModel=file('city2d-build-model.js');
const oldFinder=file('city2d.js');
const oldPage=file('open-world.html');

test('production shell keeps Finder and excludes opt-in preview and trial buildings',()=>{
 const page=readFileSync(oldPage,'utf8'), source=readFileSync(oldFinder,'utf8');
 assert.match(source,/installDestinationSearch\(\)/);
 assert.match(source,/id='findMapDestination'/);
 // City-qualified lines use their exact city. Ordinary searches keep the normalized input.
 assert.match(source,/const lookup=line\?destinationSearchTerm\(cityNames\[line\.city\]\+line\.query\):normalized;\s*regionalBus\.requestFinder\(world,lookup\);requestCampusFinder\(lookup\);/);
 assert.match(source,/findOwnedVehicle/);
 assert.doesNotMatch(page,/data-build\s*=\s*["']sandbox["']/i);
 assert.doesNotMatch(page,/trial_id|TRIAL_DEPOSIT/);
});

test('valid interior-only residential edit leaves existing physical stops, clocks and exact Finder results unchanged',async t=>{
 if(!existsSync(buildModel)){
  assert.notEqual(process.env.XILE_EXPECT_BUILD,'1','candidate is missing the BUILD interior model');
  t.skip('R109 without optional BUILD assets; integration must use XILE_EXPECT_BUILD=1');return;
 }
 assert.equal(process.env.CITY_NATIONAL,'1','run this acceptance against the national map');
 const {generate,validate,delta,restore}=await import(buildModel);
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const specs=southwestCityBusSpecs.filter(q=>/^(鹿鸣|松溪)湖畔/u.test(q.name));
 assert.equal(specs.length,2);
 const r=regionalCityBuses({specs,cityName:id=>id===2?'松泽市':null,
  make:opts=>interlinedCityBus({...opts,now:()=>0})});
 const active=(spec,{west,east,north,south}=spec.bounds)=>{
  const at={x:(east+west)/2,y:(north+south)/2};
  for(let i=0;i<1500&&r.state(world,at.x,at.y)==='validating';i++)r.pump(world,at);
  assert.equal(r.state(world,at.x,at.y),'operating');
  const services=r.services(world);
  const rows=services.map(l=>({key:'bus:'+l.from,name:l.from,...busFinderIdentity(l.from,'松泽市',services)}));
  const phase=36789;
  const bus=r.at(world,phase,spec.key);
  return {doors:spec.stops.map(p=>r.platform(world,p.name,spec.key)),
   phase,pose:[bus.vehicleId,bus.x,bus.y,bus.cycle],
   matches:searchDestinations(rows,'松泽市 '+spec.name,[streetStops.home[0],streetStops.home[1]]).map(q=>q.name)};
 };
 const before=specs.map(s=>active(s));
 assert.deepEqual(before.map(s=>s.doors.map(p=>[p.x,p.y])),[
  [[6998340,7822445],[7001646,7822445]],
  [[6988208,7822445],[6991620,7822445]],
 ]);
 assert.deepEqual(before.map(s=>s.matches.length),[2,2]);
 const homeDoor=structuredClone(streetStops.home);
 const unit='home:1:101', base=generate(unit), edited=structuredClone(base);
 edited.items[0].stored=true;edited.floor=1;
 assert.equal(validate(edited),'');
 assert.deepEqual(restore(unit,JSON.parse(JSON.stringify(delta(unit,edited)))),edited);
 assert.deepEqual(generate(unit),base);
 assert.deepEqual(streetStops.home,homeDoor);
 assert.deepEqual(specs.map(s=>active(s)),before);
});
