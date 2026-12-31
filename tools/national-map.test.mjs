// CITY_NATIONAL=1 node --test tools/national-map.test.mjs
import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national,blockCoords,blockKey,across,deep,streetRow,coreX,coreY} from '../site/city2d-grid.js';
import {seats} from '../site/city2d-nation-data.js';
import {project,travelKm,inland} from '../site/city2d-nation.js';
import {capitals} from '../site/city2d-cities.js';
import {wards,villages,areaAt,apartment} from '../site/city2d-atlas.js';
import {posting,campusAt} from '../site/city2d-life.js';
import {identity} from '../site/city2d-routine.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {terminals,terminalFor} from '../site/city2d-hubs.js';
import {itinerary} from '../site/city2d-transit.js';
import {fleet,permitted} from '../site/city2d-fleet.js';
import {flightPlan,flightGate,pilot} from '../site/city2d-aviation.js';
import {create,act} from '../development/society/model.mjs';
const test=national?run:run.skip;
test('one national NW origin and a continuous, reversible address space',()=>{
 for(const [i,j] of [[0,0],[1,1],[10079,7829],[10080,7830],[across-1,deep-1]]){
  const key=10000+i+j*across;
  assert.equal(blockKey(i,j),key);assert.deepEqual(blockCoords(key),{i,j});
  assert.deepEqual(project(i*840,j*720),[i*840/24000,j*720/24000])
 }
 for(let j=0;j<deep;j++){
  assert.equal(streetRow(originY(j)),j);assert.equal(streetRow(originY(j+1)-1),j)
 }
 const map=expand(region(simulate(0)),0,()=>{});
 assert.equal(map.at(coreX+160,coreY+200).key,0);
 assert.notEqual(map.at(160,200).key,0)
});
test('all seats, campuses, apartments, travellers and stops resolve',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 assert.equal(capitals.length,63);assert.equal(wards.length,1890);assert.equal(villages.length,2520);
 const tile=(i,j)=>world.at(i*840,originY(j));
 for(const {city,i,j,name,campus} of capitals){
  const [x,y]=project(i*840+300,j*720+200);
  assert(inland(x,y),name);
  assert(Math.hypot(x-seats[city].center[0],y-seats[city].center[1])<.05);
  assert(Number.isFinite(travelKm(coreX+160,coreY+200,{i,j})));
  if(city)assert(itinerary(capitals[0].name,name)?.length,name);
  assert.deepEqual(blockCoords(blockKey(i,j)),{i,j});
  const b=tile(i,j);
  if(city>=3){
   assert(b.stops[campus],name);assert(campusAt({room:campus+':1'}));
   assert.equal(b.place.area.city,city);
   assert.equal(identity('local-'+i+'-'+j+'-0').city,city);
   assert.equal(identity('walk-'+city+'-'+i+'-'+j+'-1').city,city)
  }
  for(let k=0;k<3;k++)assert(posting(city,k,1).task)
 }
 for(const t of terminals)assert.equal(tile(t.i,t.j).terminal.name,t.name);
 for(const q of [...wards,...villages])assert.equal(areaAt(q.i,q.j).city,q.city);
 for(const n of wards.keys()){
  const {i,j,id}=apartment(n);
  assert(tile(i,j).stops[id],id)
 }
});
test('civilian fare, military duty, flight dynamics and fleet permits',()=>{
 const s=create(0),id='guest',send=(a,spot)=>act(s,id,a,null,spot);
 const a={type:'flight',origin:0,destination:1,model:3},plan=flightPlan(0,1,3),gate={room:plan.gate,x:flightGate.x,y:flightGate.y};
 assert.throws(()=>send(a,gate));
 send({type:'enlist',city:0,branch:1,role:2});
 assert.throws(()=>send(a,gate));
 send({type:'reportIn'});
 assert.throws(()=>send(a,{...gate,room:'street'}));
 assert.throws(()=>send(a,{room:plan.gate}));
 assert.throws(()=>send(a,{...gate,x:gate.x+flightGate.radius+1}));
 assert.throws(()=>send(a,{...gate,x:gate.x+flightGate.radius}));
 send(a,gate);
 assert.throws(()=>send(a,gate));
 assert.equal(act(s,'visitor',{...a,model:0},null,gate),-45);
 const ctrl=pilot(plan);
 ctrl.control('left');ctrl.control('slow');ctrl.control('up');ctrl.step(1);
 assert.equal(ctrl.state.altitude,400);assert.equal(ctrl.state.throttle,.9);
 assert(!ctrl.state.auto);ctrl.control('auto');assert(ctrl.step(100));
 for(const style of ['v-fieldclinic','v-signal','v-shelter','v-fieldbus']){
  const i=fleet.findIndex(q=>q[4]===style);
  assert.ok(i>=0);assert(!permitted(i,{}));assert(permitted(i,s.people[id]))
 }
 assert.equal(terminals.filter(q=>q.mode==='航空').length,20);
 for(const {city} of capitals)if(terminalFor(city,'航空')&&city)
  assert(itinerary(terminalFor(0,'航空').name,terminalFor(city,'航空').name)?.length)
});
import {localDay} from '../site/city2d-leisure.js';
import {view} from '../development/society/model.mjs';
test('family visits, suppliers, freight, construction and school meals are shared',()=>{
 const s=create(0),q=capitals[62],day=localDay(0),home=apartment(62*30);
 const center={room:'street',x:q.i*840+300,y:originY(q.j)+330};
 const school={room:q.campus+':1',x:350,y:340};
 const play=(id,op,spot=school)=>act(s,id,{type:'daylife',day,index:0,op},null,spot);
 for(const id of ['a','b']){
  play(id,'collectMeals',center);
  assert.throws(()=>play(id,'unloadMeals',{room:capitals[61].campus+':1'}));
  assert.equal(play(id,'unloadMeals'),6);
  assert.throws(()=>play(id,'unloadMeals'))
 }
 assert.equal(s.firms[62*12+6].stock,6);assert.equal(s.firms[6].stock,8);
 assert.equal(view(s,'builder').schoolProjects[62].meals,2);
 act(s,'builder',{type:'lease',unit:62*30});
 play('builder','call',center);play('builder','visit',{room:home.id+':1',x:340,y:350});
 const before=s.people.builder.energy;
 assert.equal(play('builder','buildKitchen'),8);
 assert.equal(s.people.builder.energy,before-1);
 assert.throws(()=>play('a','buildKitchen'));
 play('student','class');assert.equal(s.people.student.energy,76);
 assert.equal(s.schoolProjects[62].meals,1)
});
import {directory,landmarks} from '../site/city2d-institutions.js';
import {territories} from '../site/city2d-territories.js';
import {districtSites} from '../site/city2d-development.js';
import {advance} from '../development/society/model.mjs';
import {roadTier} from '../site/city2d-nation.js';
import {routes} from '../site/city2d-nation-data.js';
test('four tiers, three federal offices and every coordination target resolve',()=>{
 const rows=territories.flatMap(t=>directory(t.id)),keys=new Set(rows.map(q=>q.id));
 assert.equal(territories.length,372);
 assert.equal(keys.size,rows.length);
 for(const q of rows){
  if(q.parent)assert(keys.has(q.parent));
  if(q.coordination)assert(keys.has(q.coordination))
 }
 const world=expand(region(simulate(12)),12,()=>{});
 for(const q of landmarks){
  const b=world.at(q.i*840,originY(q.j));
  assert.equal(b.stops[q.id][2],q.name);
  assert(!b.rural);assert(keys.has('YD/'+q.code))
 }
});
test('reserve vacant and derelict parcels clear of existing sites, charge once, reopen at same address',()=>{
 const world=expand(region(simulate(12)),12,()=>{});
 assert.equal(districtSites.length,252);
 for(const q of districtSites){
  const tile=world.at(q.i*840,originY(q.j));
  assert.equal(tile.lots[q.slot].site,q.phase,q.id);
  assert(tile.stops[q.id]);
 }
 const q=districtSites[3],tile=world.at(q.i*840,originY(q.j));
 const [x,y]=tile.stops[q.id],spot={room:'street',x,y},s=create(0);
 const work=(kind,place=spot)=>act(s,'resident',{type:'develop',id:q.id,kind},null,place);
 assert.throws(()=>work(1));assert.throws(()=>work(-1,{...spot,x:x+1000}));
 assert.equal(work(-1),-60);assert.throws(()=>work(-1));
 advance(s,599999);assert.throws(()=>work(1));
 advance(s,600000);assert.equal(work(1),-240);
 world.syncSites(view(s,'neighbor').development);
 assert.equal(world.at(tile.x,tile.y).lots[q.slot].site,'building');
 advance(s,2400000);world.syncSites(view(s,'neighbor').development);
 assert.equal(world.venues.get(q.id).use,'retail');assert(!world.venues.get(q.id).site);
 assert.throws(()=>work(-1))
});
test('archived road points have a surface tier, runways clear roads',()=>{
 for(const [level,,path] of routes)for(const [x,y] of path)assert(roadTier(x,y)>=level);
 for(const seat of seats)if(seat.air){
  assert(inland(...seat.air));
  for(let k=-2;k<=2;k+=.05)assert.equal(roadTier(seat.air[0]+k,seat.air[1]),-1)
 }
});

import {streetPoint} from '../site/city2d-nation.js';
import {airPoint} from '../site/city2d-aviation.js';
test('all helicopter gates resolve to their live block, hover and rejoin without skipping time',()=>{
 for(const terminal of terminals.filter(t=>t.mode==='航空')){
  const {city,i,j}=terminal;
  const [x,y]=streetPoint(...airPoint(city,0));
  assert.equal(Math.floor(x/840),i);
  assert.equal(streetRow(y),j);
  assert.deepEqual(airPoint(city,3),seats[city].air);
  const plan=flightPlan(city,city?0:1,0);
  const c=pilot(plan);
  c.control('hover');assert(!c.step(60));
  assert.equal(c.state.remaining,plan.line.km);
  assert(c.state.local);
  c.control('fast');c.step(1);
  assert.equal(c.state.speed,.2);
  assert.ok(Math.abs(plan.line.km-c.state.remaining-.2*50/3600)<1e-6);
  c.control('auto');assert(c.step(plan.line.seconds));
  const direct=pilot(plan);
  assert(!direct.step(plan.line.seconds-1));
  assert.equal(direct.state.remaining,0);
  assert(direct.state.local);
  assert(direct.step(1))
 }
});
test('Ginkgo Road is surrounded on all sides by paved, occupied neighbourhoods',async()=>{
 const {urbanFootprint}=await import('../site/city2d-nation.js');
 const {layout}=await import('../site/city2d-streets.js');
 const map=expand(region(simulate(0)),0,()=>{});
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
  const x=coreX+i*840,y=coreY+j*720;
  assert.equal(urbanFootprint(x/840,y/720)?.city,0);
  const tile=map.at(x,y);
  assert.equal(layout(tile).rural,false);
  if((i<0||j<0)&&tile.urbanCity!=null){
   assert(!tile.wilderness);
   for(const lot of tile.lots.filter(q=>q.use))assert.equal(lot.city,0)
  }
 }
 for(const {i,j,city} of capitals)assert.equal(urbanFootprint(i,j)?.city,city);
 const farmland=map.at(24000*180,24000*333);
 assert(farmland.rural&&farmland.wilderness)
});
