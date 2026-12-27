// CITY_NATIONAL=1 node --test tools/city2d-crosstown-lazy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown,lazyCrosstown} from '../site/city2d-crosstown.js';
import {national} from '../site/city2d-grid.js';

const routes=Object.keys(survey).map(key=>{
 const [city,number]=key.split('|').map(Number);
 return {city,number,name:number+' 路',hub:key+'站'};
});
const retained=[5,7,8,9,10,11,12,13].map(number=>({
 city:0,number,name:number+' 路',hub:'local '+number,legs:[{key:'local-'+number}]
}));
const list=[...retained,...routes];
const nationalOnly={skip:!national};

test('initial route directory, retained keys and terrain do not construct every city',nationalOnly,()=>{
 const mark={name:'registered'},stations=new Map([[mark.name,mark]]);
 const net=lazyCrosstown({list},stations);
 assert.equal(net.cities.length,63);
 assert.equal(net.materializedCount(),0);
 assert.equal(net.station(mark.name),mark);
 assert.equal(net.station('unknown'),undefined);
 assert.equal(net.entry('ct329/999|1/1/0'),undefined);
 assert.equal(net.service('unrelated'),null);
 for(const line of retained){
  assert.equal(net.entry(line.legs[0].key),line);
  assert.equal(net.hub(line.hub),true);
 }
 const [row,column]=survey[routes[0].city+'|'+routes[0].number];
 for(let j=row-2;j<=row+2;j++)net.fringe(column,j);
 assert.equal(net.materializedCount(),0);
 assert.equal(stations.size,1);
 const city=net.cities.at(-1);
 const remote=net.forCity(city);
 assert.equal(remote.length,list.filter(line=>line.city===city).length);
 assert.equal(net.materializedCount(),1);
 const target=remote[0];
 assert.equal(net.number(city,String(target.number)),target);
 assert.equal(net.station(target.hub),target.stops[0]);
 assert.equal(net.materializedCount(),1);
 assert.equal(net.forCity(city),remote);
 assert.equal(net.station(mark.name),mark);
});

test('lazy and complete timetables preserve every route, platform, leg and boarding order',nationalOnly,()=>{
 const fullStations=new Map(),sparseStations=new Map();
 const full=crosstown({list},fullStations),lazy=lazyCrosstown({list},sparseStations);
 assert.equal(full.book.list.length,1821);
 let keys=0,stops=0;
 // Reverse the city order to expose any dependency on Map insertion order.
 for(const city of [...lazy.cities].reverse()){
  const expected=full.book.list.filter(row=>row.city===city);
  const actual=lazy.forCity(city);
  assert.deepEqual(actual,expected);
  for(const entry of actual){
   assert.equal(lazy.number(city,entry.number),entry);
   assert.equal(lazy.hub(entry.hub),true);
   for(const leg of entry.legs){
    assert.equal(lazy.entry(leg.key),entry);
    assert.equal(lazy.owns(leg.key),full.owns(leg.key));
    if(!entry.id)continue;
    keys++;
    assert.deepEqual(lazy.service(leg.key),full.service(leg.key));
    assert.equal(lazy.next(1800000000000,leg.key,leg.from),full.next(1800000000000,leg.key,leg.from));
   }
   for(const stop of entry.stops??[]){
    stops++;
    assert.equal(lazy.station(stop.name),stop);
    assert.equal(lazy.lookup(stop.name),entry);
    assert.deepEqual(stop,fullStations.get(stop.name));
   }
  }
  const sample=actual.find(line=>line.id),{x,y}=full.point(sample.stops[0]);
  assert.deepEqual(lazy.services(x,y),full.services(x,y));
  for(const plan of [false,true])assert.deepEqual(lazy.boardingStops(x,y,plan),full.boardingStops(x,y,plan));
  assert.deepEqual(lazy.nearby({},1800000000000,x,y),full.nearby({},1800000000000,x,y));
 }
 assert.equal(keys,Object.values(survey).reduce((n,[,,steps])=>n+2*steps.length,0));
 assert.equal(stops,keys+2*routes.length);
 assert.equal(lazy.materializedCount(),63);
 assert.equal(sparseStations.size,fullStations.size);
});

test('a conflicting platform cannot leave a partially published city',nationalOnly,()=>{
 const {city,number}=routes[0],sample=crosstown({list:[routes[0]]},new Map()).book.list[0];
 const reserved=sample.stops.at(-1).name,existing={name:reserved};
 const stations=new Map([[reserved,existing]]);
 const net=lazyCrosstown({list},stations);
 assert.throws(()=>net.number(city,number),/duplicate platform/);
 assert.equal(net.materializedCount(),0);
 assert.deepEqual([...stations],[[reserved,existing]]);
 assert.throws(()=>lazyCrosstown({list:[routes[0],routes[0]]},new Map()),/duplicate city bus number/);
});
