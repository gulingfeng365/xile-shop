import test from 'node:test';
import assert from 'node:assert/strict';
import {searchDestinations,usableDestination} from '../site/city2d-destination-search.js';
import {blocker,southFronts,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {stops, lines} from '../site/city2d-transit.js';
import {silverBusStops,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

test('search ranks official names and aliases, dedups stable doors and cannot invent mall or station names',()=>{
 const bank=southFronts.find(q=>q.plotId==='bank'),near=streetStops.bank;
 const records=[{key:'door:bank',name:bank.name,near,aliases:['银行']},
  {key:'door:central-bank',name:'中央银行',near:[near[0]+200,near[1]]},
  {key:'door:bank',name:bank.name,near},
  ...Array.from({length:40},(_,i)=>({key:'city:'+i,name:'测试市'+i}))];
 assert.deepEqual(searchDestinations(records,'原 耽 银 行',near).map(p=>p.key),['door:bank']);
 assert.deepEqual(searchDestinations(records,'银行',near).map(p=>p.key),['door:bank','door:central-bank']);
 assert.deepEqual(searchDestinations(records,'原耽商场',near),[]);
 assert.equal(stops.has('原耽商场'),false);
 assert.equal(lines.some(l=>l.path.includes('原耽商场')),false);
 assert.equal(searchDestinations(records,'测试市',near).length,12);
});

test('bank search resolves the original physical doorway; nearby live stops have actual measured walking distances',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const open=(x,y)=>!blocker('street',x,y,w,true),bank=usableDestination(streetStops.bank,open);
 assert.deepEqual(bank,[7843720,8347480]);assert.notEqual(bank,streetStops.bank);
 assert.equal(usableDestination(streetStops.bank[4],open),null);
 const egress=silverBusStops.map(name=>{
  const q=stops.get(name),t=w.at(q.i*width,originY(q.j)),[x,y]=t.stops[t.key?'stop'+t.key:'bus'];
  return [name,walkingConnectionDistance({x,y},{x:bank[0],y:bank[1]},{width:w.w,walkable:open})];
 });
 assert.deepEqual(egress,[['银杏路',700],['大学路',811]]);
});
