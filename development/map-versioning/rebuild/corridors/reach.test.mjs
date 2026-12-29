// CITY_NATIONAL=1 node corridors/reach.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assess} from './journey.mjs';
import {nearbyRail,possiblyWalk,surfaceBounds} from './catchment.mjs';

const d={entry:{id:'a',point:[0,0]},exit:{id:'b',point:[7200,0]},shop:{id:'shop',point:[7200,24]},
  row:{district:'d',line:'old',source:'p',fleet:1,units:2,homes:2,headwayMs:180000},
  homes:[{id:'u',point:[24,0],units:1},{id:'v',point:[-24,0],units:1}]};
const places=new Map([['p',{housingUnits:2,passengerTrips:100}]]);
const ride=(delay=0,fare=1)=>({expectedMs:100000+delay,entryM:10,exitM:20,changeM:0,fare});
const prior=()=>[ride(),ride()];

test('an acceptable gate trip cannot hide an inaccessible flat after the first time failure',()=>{
  assert(possiblyWalk(d));
  const route=(a,b)=>a.id==='u'?ride(300000):b.id==='v'?null:ride();
  assert.equal(assess(d,places,prior,route).reason,'isolated-delay');
  assert.equal(assess(d,places,prior,route,{checkResidents:true}).reason,'unserved');
  const rows=[...d.homes,{id:'far',point:[-50000,0]}];
  assert(!possiblyWalk({...d,homes:rows}));
  assert.equal(surfaceBounds({...d,homes:rows},[d.entry,d.exit]).atEntry.length,0);
});
test('existing access, additional delays and ticket impact remain separate',()=>{
  const route=(a,b)=>a.id==='a'||b.id==='a'?ride(250000):ride(-1000);
  const r=assess(d,places,prior,route,{checkResidents:true});
  assert.equal(r.reason,'street-isolated-delay');assert.equal(r.residents,null);
  assert.equal(r.cost.meanDelayMs,-1000);assert.equal(r.cost.passengerMinutes,0);
  assert.deepEqual(r.streetMs,[250000,250000]);
  const f=assess(d,places,prior,(a,b)=>ride(0,b.id==='shop'?2:1),{checkResidents:true});
  assert.equal(f.reason,'fare-increase');assert.equal(f.maxFare,2);
  const slow=assess(d,places,prior,()=>ride(50000),{checkResidents:true});
  assert.equal(slow.reason,'demand');assert.equal(slow.cost.passengerMinutes,83.334);
});
test('only reciprocal physical transfers to distinct boarding and alighting stops may form a chain',()=>{
  const map=new Map();
  for(const name of ['l','m','n'])map.set(name,{district:'d',stations:[{id:name+'a'},{id:name+'b'}]});
  function join(x,y){
    map.get(x).stations[1].transfers=[{lineId:y,stationId:y+'a'}];
    map.get(y).stations[0].transfers=[{lineId:x,stationId:x+'b'}];
  }
  join('l','m');join('m','n');
  const gate=(line,station,point)=>({line,station,point,entry:station,accessM:700});
  const starts=[gate('l','la',d.entry.point),gate('n','nb',d.exit.point)];
  const options=nearbyRail({lines:map},d,starts);
  assert.deepEqual(options,[{mode:'metro',entry:'la',exit:'nb',lines:['l','m','n']}]);
  assert.equal(nearbyRail({lines:map},d,[starts[0],gate('n','na',d.exit.point)]).length,0);
  delete map.get('n').stations[0].transfers;
  assert.throws(()=>nearbyRail({lines:map},d,starts));
});
