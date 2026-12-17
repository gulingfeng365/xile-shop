import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {cityNames} from '../site/city2d-cities.js';
import {busFinderIdentity,searchDestinations} from '../site/city2d-destination-search.js';
import {regionalCityBuses,regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';

assert.equal(process.env.CITY_NATIONAL,'1');
test('松泽市区分鹿鸣与松溪两条实际线路，并能按城市和线路查找原站牌',()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const specs=southwestCityBusSpecs.slice(0,2);
 const {primary}=regionalSeparatedRelease(regionalFirstRelease(specs));
 assert.equal(primary.length,2);
 const r=regionalCityBuses({specs:primary}),rows=[];
 for(const spec of primary){
  const city=cityNames[spec.stops[0].city],x=(spec.bounds.west+spec.bounds.east)/2,y=(spec.bounds.north+spec.bounds.south)/2;
  for(let n=0;n<400&&r.state(w,x,y)==='validating';n++)r.pump(w,{x,y,maxSteps:256,budgetMs:10});
  const operating=r.services(w);
  assert.equal(operating.length,2);
  for(const stop of spec.stops){
   const label=busFinderIdentity(stop.name,city,operating);
   const p=r.platform(w,stop.name,spec.key);
   assert.ok(p);
   assert.equal(label.detail,city+' · '+spec.name+' · 运营中');
   rows.push({key:'bus:'+stop.name,name:stop.name+(stop.name.endsWith('站')?'牌':'站牌'),near:[p.x,p.y],...label,route:spec.key});
  }
 }
 const before=rows.map(({key,name,near})=>({key,name,near,aliases:[key.slice(4)]}));
 assert.equal(searchDestinations(before,'松泽市 鹿鸣湖畔5路',[6998800,7822400]).length,0);
 const matching=searchDestinations(rows,'松泽市 鹿鸣湖畔5路',[6998800,7822400]);
 assert.deepEqual(new Set(matching.map(e=>e.key)),new Set(['bus:鹿鸣湖畔','bus:鹿鸣湖畔东站']));
 assert.ok(matching.every(e=>e.route===specs[0].key));
 assert.equal(searchDestinations(rows,'喜乐城 鹿鸣湖畔5路',[6998800,7822400]).length,0);
 assert.equal(busFinderIdentity('鹿鸣湖畔','松泽市',[]),null);
});
