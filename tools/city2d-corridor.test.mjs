import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {linkDistrict,interlinedCityBus,qingheSpecs} from '../site/city2d-interlined-bus.js';

test('R296 terminal entrances and Qinghe round trip',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const src=readFileSync(new URL('../site/city2d-roam.js',import.meta.url),'utf8');
 const ids=JSON.parse(src.match(/busCourts=new Set\((\[[\d, ]+\])\)/)[1]);
 assert.equal(new Set(ids).size,393);
 for(const id of ids){
  const k=id-10000,t=world.at(k%20829*840,originY(Math.floor(k/20829)));
  assert.ok(t.busCourt,id);
  for(const [x,y] of Object.values(t.stops))assert.ok(!blocker('street',x,y,world,true),id);
 }
 const {runs,bounds}=linkDistrict({runs:qingheSpecs});
 assert.equal(new Set([runs[0].stops[0],...runs.map(s=>s.stops[1])].map(p=>p.name)).size,9);
 const api=interlinedCityBus({specs:runs});
 for(let i=0;i<100;i++)api.pump(world,{x:bounds.west+500,y:bounds.north+500,budgetMs:500,maxSteps:50000});
 let t=0,vehicle;
 for(const idx of [0,1])for(const s of idx?[...runs].reverse():runs){
  const from=s.stops[idx].name;
  assert.ok(Math.abs(api.nextArrival(world,0,s.key,from)-t)<.001,from);
  const bus=api.at(world,t+1,s.key);
  vehicle??=bus.vehicleId;
  assert.equal(bus.vehicleId,vehicle);
  assert.equal(bus.atStop,from);
  assert.equal(bus.nextStop,s.stops[1-idx].name);
  t=bus.arrivalPhase;
 }
 assert.equal(api.at(world,t+1,runs[0].key).atStop,runs[0].stops[0].name);
});
