import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {searchDestinations} from '../site/city2d-destination-search.js';

process.env.CITY_NATIONAL='1';
const {terminals,hasOrdinaryRail}=await import('../site/city2d-hubs.js');
const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const first=app.indexOf(' const existingRailStops=new Set(metro2Stops);');
const last=app.indexOf('\n if(coastScope()',first);
assert.ok(first>=0&&last>first);
const booth={
 '喜乐西站':[7893290,8346600],'松泽湖站':[7012126.5,7840760],
 '云埠东站':[8939910,7697160],'银杏路':[7896000,8349000]
};
const registry=new Map(terminals.map(t=>[t.name,t]));
registry.set('银杏路',{name:'银杏路',i:9400,j:11597,city:0});
const calls=[];
const rows=Function('transportStops','hasOrdinaryRail','transitPlatformPoint',`
 const metro2Stops=['银杏路'],rows=[],width=840,originY=j=>j*720-160;
 ${app.slice(first,last)}
 return rows;
`)(registry,hasOrdinaryRail,(station,mode)=>{
 calls.push([station.name,mode]);
 const point=booth[station.name];
 return point?{x:point[0],y:point[1]}:null;
});

test('K102 and ordinary rail searches return exactly the two real shared entrance rows',()=>{
 const expected=['喜乐西站','松泽湖站'];
 for(const term of ['K102','ｋ１０２','普铁','普通铁路','普通火车']){
  const found=searchDestinations(rows,term,booth['喜乐西站']);
  assert.deepEqual(found.map(r=>r.name).sort(),expected.slice().sort());
  for(const row of found){
   assert.equal(row.key,'station:高铁:'+row.name);
   assert.deepEqual(row.point(),booth[row.name]);
   assert.match(row.detail,/铁路入口 · 高铁／K102/);
  }
 }
 assert.equal(calls.length,10);
 for(const station of expected)assert.equal(calls.filter(([name,mode])=>name===station&&mode==='高铁').length,5);
 assert.deepEqual(searchDestinations(rows,'K102 松泽湖站',booth['喜乐西站']).map(r=>r.name),['松泽湖站']);
});

test('other stations, subway and the exclusion from automatic rail rides are unchanged',()=>{
 const look=name=>searchDestinations(rows,name,booth['喜乐西站'])[0];
 assert.equal(look('云埠东站').detail,'高铁入口 · 乘车条件另行核对');
 assert.deepEqual(look('云埠东站').point(),booth['云埠东站']);
 assert.equal(look('银杏路').detail,'地铁入口 · 乘车条件另行核对');
 assert.equal(look('喜乐银杏机场').detail,'航空入口 · 乘车条件另行核对');
 assert.match(app,/method==='高铁'\|\|method==='普通铁路'\)continue/);
});
