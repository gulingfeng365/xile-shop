import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {onRoad} from '../site/city2d-streets.js';
import {interlinedCityBus,qingheSpecs} from '../site/city2d-interlined-bus.js';

const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const {cityBusBook,continueCityBus}=Function(js.slice(js.indexOf('function cityBusBook'),js.indexOf('if(world63OwnerPlay)for(const line of apricotLines)'))+
 ';return {cityBusBook,continueCityBus}')();
const national=process.env.CITY_NATIONAL==='1';
const map=()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 return world;
};
test('the same digits in two cities must resolve to distinct services',()=>{
 const line=(key,city)=>({key,stops:[{name:'West',city},{name:'East',city}]});
 const b=cityBusBook([line('a',0),line('b',1),line('c',0)]);
 assert.deepEqual(b.list.map(l=>l.name),['1 路','1 路','2 路']);
 assert.equal(b.numbers.get('1|1'),b.byKey.get('b'));
 assert.equal(b.numbers.get('0|1'),b.byKey.get('a'));
});
test('stay seated through a full turn and a new cycle only with continuous identity',{skip:!national},()=>{
 const w=map(),b=cityBusBook([{runs:qingheSpecs}]),api=interlinedCityBus();
 const pose=(key,t)=>api.at(w,t,key);
 for(const [i,s] of qingheSpecs.entries()){
  const x=s.bounds.west+250,y=s.bounds.north+250;
  for(let j=0;j<100&&api.state(w,x,y)==='validating';j++)api.pump(w,{x,y,maxSteps:100000,budgetMs:500});
  const from=s.stops[1].name,to=s.stops[0].name;
  const bus=pose(s.key,api.nextArrival(w,0,s.key,from)+1);
  const line={throughVehicle:bus.vehicleId,throughTo:qingheSpecs[(i+7)%8].stops[1].name};
  const ride={key:s.key,from,to,line,arrivalPhase:bus.arrivalPhase,serviceRevision:bus.groundRevision};
  for(const mismatch of [{vehicleId:'other'},{groundRevision:-1},{atStop:'other'},{stopped:false}]){
   continueCityBus(ride,ride.arrivalPhase,b,(key,t)=>({...pose(key,t),...mismatch}));
   assert.equal(ride.key,s.key);
  }
  continueCityBus(ride,ride.arrivalPhase,b,pose);
  assert.equal(ride.key,qingheSpecs[(i+1)%8].key);
  continueCityBus(ride,Infinity,b,pose);
  assert.equal(ride.to,line.throughTo);
  assert.equal(ride.line.route,ride.key);
  assert.ok(api.arrived(w,ride.arrivalPhase+1,ride));
 }
});
test('collector parcels, entrances, collisions and lanes move together',{skip:!national},()=>{
 const w=map();
 const src=readFileSync(new URL('../site/city2d-network.js',import.meta.url),'utf8');
 const rows=JSON.parse(src.match(/of (\[\[\d+.*?\]\])\)\{/)[1]);
 for(const [city,i,top,end,kind] of rows)for(let j=top;j<=end;j++){
  const t=w.at(i*840,originY(j));
  assert.equal(t.network.spine.kind,kind);
  assert.equal(t.network.spine.city,city);
  assert.deepEqual(t.lots.map(q=>q.u),[126,714,126,714]);
  for(const s of [-1,1])for(const lane of [36,108])assert.ok(onRoad(t,t.x+420+s*lane,t.y+t.dy+280));
  for(const lot of t.lots)if(lot.use){
   assert.ok(Math.abs(t.stops[lot.plotId][0]-t.x-420)>144);
   assert.ok(t.boxes.some(b=>Math.abs(b[0]+b[2]/2-lot.u)<.1));
  }
 }
});
