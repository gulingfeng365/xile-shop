import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {destinationDistanceLabel,destinationSurveyCells,searchDestinations} from '../site/city2d-destination-search.js';

process.env.CITY_NATIONAL='1';
const {streetStops}=await import('../site/city2d-geometry.js');
const {coreX,coreY,metresFor}=await import('../site/city2d-grid.js');
const {silverRightBus}=await import('../site/city2d-physical-bus.js');
const client=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const reads=client.match(/function finderReadOrigin\([\s\S]*?^\}\nconst finderWorldPoint[\s\S]*?^\};/m)?.[0];
assert.ok(reads);
const compile=(inside,x,y,street,here)=>Function('indoor','x','y','street','here','destinationDistanceLabel','metresFor',
 reads+';return {finderWorldPoint,mapDistanceTo}')(inside,x,y,street,here,destinationDistanceLabel,metresFor);

test('origin inside the real Yuandan Bank is its registered exterior door, not the desk',()=>{
 const room=[420,490],bank=streetStops.bank;
 assert.deepEqual(bank.slice(0,2),[7843720,8347480]);
 const stop=silverRightBus.stops.find(p=>p.name==='银杏路'),pole=[coreX+stop.surveyedFoot[0],coreY-720+stop.surveyedFoot[1]];
 assert.deepEqual(pole,[7843625,8346762]);
 const {finderWorldPoint,mapDistanceTo}=compile(()=>true,...room,streetStops,()=>'bank');
 const origin=finderWorldPoint();
 assert.deepEqual(origin,bank.slice(0,2));
 assert.ok(metresFor(Math.hypot(pole[0]-room[0],pole[1]-room[1]))>400_000);
 assert.equal(mapDistanceTo(pole),'30 米');
 const canary={key:'test:wrong-room-reference',name:'银杏路站牌',near:room},actual={key:'bus:银杏路',name:'银杏路站牌',near:pole};
 assert.equal(searchDestinations([canary,actual],'银杏路站牌',origin)[0],actual);
 assert.equal(searchDestinations([canary,actual],'银杏路站牌',room)[0],canary);
});

test('missing door hides distance and avoids an implicit local map survey',()=>{
 const {finderWorldPoint,mapDistanceTo}=compile(()=>true,420,490,{},()=>'unregistered');
 assert.equal(finderWorldPoint(),null);
 assert.equal(mapDistanceTo(streetStops.bank),'');
 assert.deepEqual([...destinationSurveyCells(null,[])],[]);
 assert.ok([...destinationSurveyCells(null,[{i:5,j:6}])].length>0); // explicit text-matched area still searchable
 assert.ok(client.includes("未使用附近搜索"));
});

test('outdoor Finder continues to use the real player position',()=>{
 const {finderWorldPoint,mapDistanceTo}=compile(()=>false,7843625,8346762,streetStops,()=>'bank');
 assert.deepEqual(finderWorldPoint(),[7843625,8346762]);
 assert.equal(mapDistanceTo(streetStops.bank),'30 米');
});
