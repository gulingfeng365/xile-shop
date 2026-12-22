import test from 'node:test';
import assert from 'node:assert/strict';
import {originChoice,allocateOrigin,originSites} from '../development/society/origin-preview.mjs';
import {wards} from '../site/city2d-atlas.js';
import {seats} from '../site/city2d-nation-data.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {driveSurface} from '../site/city2d-drive-ground.js';
import {national} from '../site/city2d-grid.js';
function preview(){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 return w
}
const choice={state:seats[0].state,city:0,ward:0};
const fresh=()=>({points:3,newPlayer:true,seed:0});
test('costs are recomputed and mismatched regions rejected',()=>{
 assert.equal(originChoice().cost,0);
 assert.equal(originChoice({state:choice.state}).cost,1);
 assert.equal(originChoice({state:choice.state,city:0}).cost,2);
 assert.equal(originChoice(choice).cost,3);
 for(const invalid of [{...choice,cost:0},{...choice,ward:30},{city:0},{ward:0},{state:'bad'},{...choice,city:-1}])
  assert.throws(()=>originChoice(invalid))
});
test('no reset, second charge or partial write on failure',()=>{
 if(!national)return;
 const w=preview(),scenario={actors:{a:fresh(),old:{points:8,position:{x:32,y:8}},b:{...fresh(),points:2}}};
 const before=JSON.stringify(scenario);
 assert.throws(()=>allocateOrigin(w,scenario,'a',choice,()=>false));
 assert.throws(()=>allocateOrigin(w,scenario,'old',{},()=>true));
 assert.throws(()=>allocateOrigin(w,scenario,'b',choice,()=>true));
 assert.equal(JSON.stringify(scenario),before);
 const a=allocateOrigin(w,scenario,'a',choice,()=>true);
 assert.equal(scenario.actors.a.points,0);
 const saved=structuredClone(scenario);
 assert.deepEqual(allocateOrigin(w,saved,'a',{},()=>false),a);
 assert.equal(saved.actors.a.points,0)
});
test('occupied live point is skipped before allocation',()=>{
 if(!national)return;
 const w=preview(),s={actors:{a:fresh()}},first=originSites(w,0).next().value;
 const a=allocateOrigin(w,s,'a',choice,q=>Math.hypot(q.x-first.x,q.y-first.y)>=32);
 assert.ok(Math.hypot(a.x-first.x,a.y-first.y)>=32)
});
test('three simultaneous choices per district remain distinct and on walkable sidewalks',()=>{
 if(!national)return;
 const w=preview(),points=new Set(),homes=new Set();
 for(let ward=0;ward<wards.length;ward++){
  const city=wards[ward].city,state=seats[city].state,s={actors:{}};
  for(let i=0;i<3;i++){
   const id='actor'+i;
   s.actors[id]={...fresh(),seed:ward*97};
   const p=allocateOrigin(w,s,id,{state,city,ward},()=>true);
   const key=p.x+':'+p.y;
   assert.equal(p.ward,ward);assert.equal(p.city,city);
   assert.equal(s.actors[id].points,0);
   assert.equal(points.has(key),false);
   points.add(key);
   assert.equal(homes.has(p.home),false);homes.add(p.home);
   const lot=w.at(p.x,p.y).lots.find(l=>l.plotId===p.door);
   assert.equal(lot.use,"residential");assert.ok(!lot.closed&&!lot.site);
   assert.equal(driveSurface(w.at(p.x,p.y),p.x,p.y),'sidewalk');
   assert.ok(!blocker('street',p.x,p.y,w,true))
  }
 }
 assert.equal(points.size,wards.length*3)
});

import {residentialUnits,residentialCapacity} from '../site/city2d-residential-units.js';
test('capacity uses the building ledger and never creates a missing top-floor unit',()=>{
 const lot={plotId:'a',use:'residential',levels:3,units:10};
 assert.deepEqual([...residentialUnits(lot)].map(p=>p.room),['101','102','103','104','201','202','203','204','301','302']);
 for(const invalid of [{units:13},{units:0},{site:'building'},{closed:true},{use:'office'}])
  assert.equal(residentialCapacity({...lot,...invalid}),0);
 const city=simulate(0),world=region(city);
 let count=0;
 for(const b of city.buildings.filter(b=>b.use==='residential')){
  const mapped=world.venues.get(b.plotId);
  if(!mapped)continue;
  assert.equal(residentialCapacity(mapped),b.units);count++
 }
 assert.ok(count>0)
});
test('elevator levels supersede base geometry without assigning the lobby, office, gardens or roof',()=>{
 const lot={plotId:'t',use:'residential',levels:2,units:8,tower:{floors:15}};
 const rooms=[...residentialUnits(lot)];
 assert.equal(rooms.length,36);
 assert.deepEqual([...new Set(rooms.map(r=>r.floor))],[4,5,6,8,9,10,12,13,14]);
 assert.equal(rooms.at(-1).room,'1404')
});
