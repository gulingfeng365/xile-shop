import assert from 'node:assert/strict';
import test from 'node:test';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {signalPhase} from '../site/city2d-streets.js';
import {metre,national} from '../site/city2d-grid.js';
import {roadVehicleFootprint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 return {city,number,name:number+' 路',hub:id}
});
test('跨区线双向里程、车门、全程同车、时钟恢复和到站凭据',{skip:!national},()=>{
 const stations=new Map(),net=crosstown({list},stations),w={};
 assert.equal(net.book.list.length,1813);
 assert.equal(new Set(list.map(e=>e.city)).size,63);
 const streets=new Map();
 let edges=0,shortest=Infinity,longest=0,min=Infinity,max=0,fast=Infinity,slow=0;
 for(const entry of net.book.list){
  const half=entry.legs.length/2;
  const a=entry.stops[0].i,b=entry.stops[half].i;
  for(const [left,right] of streets.get(entry.j)??[])assert.ok(a>right||b<left,entry.id);
  if(!streets.has(entry.j))streets.set(entry.j,[]);
  streets.get(entry.j).push([a,b]);
  for(const start of [0,half]){
   const first=entry.legs[start],last=entry.legs[start+half-1];
   const meta=net.journey(first.key,last.to);
   assert.equal(meta.count,half);
   let time=net.next(1800000000000,first.key,first.from),vehicle,metres=0;
   time-=net.at(w,time,first.key).legElapsed;const initial=time;
   for(const leg of entry.legs.slice(start,start+half)){
    const {key,from,to}=leg,bus=net.at(w,time+1,key),p=net.point(stations.get(from)),q=net.point(stations.get(to));
    assert.equal(bus.atStop,from);assert.equal(bus.nextStop,to);
    if(leg===first)assert.ok(net.nearby(w,time+1,p.x,p.y).some(b=>b.route===key));
    vehicle??=bus.vehicleId;assert.equal(vehicle,bus.vehicleId);
    assert.ok(visibleStreetBusBoarding(bus,bus,p.x,p.y,{walkable:()=>true,bodies:[{...roadVehicleFootprint(bus),kind:'bus',route:key}]}));
    assert.ok(bus.segmentMetres>=400&&bus.segmentMetres<1100);
    assert.ok(Math.abs(bus.segmentMetres-Math.abs(p.x-q.x)/metre)<1);
    min=Math.min(min,bus.segmentMetres);max=Math.max(max,bus.segmentMetres);
    const ride={key,from,to,arrivalPhase:bus.arrivalPhase,serviceRevision:0};
    assert.equal(net.arrived(w,bus.arrivalPhase-1,ride),null);
    assert.deepEqual(net.arrived(w,bus.arrivalPhase+500,ride),q);
    const end=net.at(w,bus.arrivalPhase-1,key);
    assert.ok(Math.abs(end.x+36*stations.get(to).d-q.x)<.001);
    metres+=bus.segmentMetres;time=bus.arrivalPhase;edges++
   }
   const seconds=(time-initial-18000)/1000;
   assert.ok(Math.abs(seconds-meta.seconds)<.001);
   assert.ok(Math.abs(metres-entry.metres)<.001&&metres>=12000&&metres<=20000);
   shortest=Math.min(shortest,metres);longest=Math.max(longest,metres);
   fast=Math.min(fast,seconds);slow=Math.max(slow,seconds)
  }
 }
 console.log({edges,shortest,longest,min,max,fast,slow})
});
test('起步时前缘及车身中心经过停车线均为绿灯',{skip:!national},()=>{
 const net=crosstown({list:list.slice(0,1)},new Map());
 for(const leg of net.book.list[0].legs){
  let base=net.next(1800000000000,leg.key,leg.from),w={};
  base-=net.at(w,base,leg.key).legElapsed;const orig=net.at(w,base+1,leg.key);
  let prev=0,crossings=0;
  for(let t=base+18000;t<orig.arrivalPhase;t+=10){
   const b=net.at(w,t,leg.key),d=Math.abs(b.x-orig.x);
   for(const bar of [16,136]){
    if(Math.floor((prev-bar)/840)<Math.floor((d-bar)/840)){
     assert.equal(signalPhase(t)[0],2,JSON.stringify({t:t%4000,base:base%4000,bar,d,prev}));crossings++
    }
   }
   prev=d
  }
  assert.equal(crossings,2*Math.round(orig.segmentMetres/35))
 }
});
