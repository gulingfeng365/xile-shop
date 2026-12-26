import {registerTestLine} from '../tests/xl32-catalog.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {national,metresFor} from '../site/city2d-grid.js';
import {apricotBus,apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';

test('official 杏花北苑 6 路 uses two real northern curbs and a continuous full-size physical circuit',()=>{
 if(!national)return;
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const route=compileApricotBus(world);
 assert.ok(route);
 assert.deepEqual(route.stations.map(p=>[p.name,p.footX,p.footY]),[
  ['杏花北苑',7898820,8364449],['杏花北苑西南站',7895460,8367329]]);
 const model=transitSize['公交'].slice(0,2).map(v=>v/2);
 assert.deepEqual(model,[120,30]);
 for(const leg of route.legs){
  assert.ok(metresFor(leg.length)>400&&metresFor(leg.length)<500);
  assert.ok(leg.travel>59000&&leg.travel<66000);
  leg.poses.forEach((p,k)=>{
   assert.ok(clearDriveHull(world,model,p.x,p.y,p.angle));
   if(k)assert.ok(Math.hypot(p.x-leg.poses[k-1].x,p.y-leg.poses[k-1].y)<9);
  })
 }
 const second=9000+route.legs[0].travel;
 for(const [stamp,name] of [[0,apricotBus.stops[0].name],[second+.01,apricotBus.stops[1].name],[route.cycleMs+.01,apricotBus.stops[0].name]]){
  const bus=apricotBusAt(stamp,route);
  assert.equal(bus.route,apricotBus.key);assert.equal(bus.atStop,name);
  assert.equal(bus.stopped,true);assert.equal(Math.hypot(bus.doorX-bus.footX,bus.doorY-bus.footY),5);
  assert.equal(apricotBusAt(stamp+8999,route).atStop,name);
  const moving=apricotBusAt(stamp+9150,route);assert.equal(moving.stopped,false);
  assert.equal(moving.doorX,undefined);
  assert.ok(Math.hypot(moving.x-bus.x,moving.y-bus.y)<30)
 }
 assert.equal(apricotBusAt(null,route),null);
 for(const t of [9000,second,second+9000,route.cycleMs]){
  const a=apricotBusAt(t-.01,route),b=apricotBusAt(t+.01,route);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.01,'no position jump at schedule boundary');
  assert.ok(Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<.005)
 }
 // An absent curb or physically impassable long hull cannot publish a route.
 const at=world.at;
 world.at=(x,y)=>x>=7898500&&x<7899400&&y>=8364050&&y<8364800?null:at(x,y);
 assert.equal(compileApricotBus(world),null)
});

test('only verified physical lines surface in both directions; planner never invents transfer runs',async t=>{
 if(!national)return;
 const {officialTransitPresentation,lines}=await import('../site/city2d-transit.js');
 const {planPhysicalBusTrip}=await import('../site/city2d-traffic-clock.js');
 const line=lines.find(l=>l.name===apricotBus.name)??registerTestLine(t,apricotBus.name),[a,b]=line.path;
 const planned={from:b,to:'银杏路',line:{mode:'公交',name:'未接驳',path:[b,'银杏路']}};
 const outward={from:a,to:b,line},back={from:b,to:a,line},approved=[outward,back];
 const view=officialTransitPresentation([outward,planned],leg=>leg.line===line,[...approved,planned]);
 assert.deepEqual(view.operating,approved);
 assert.equal(view.wholeTrip,false);
 assert.deepEqual(view.itinerary.map(item=>item.operating),[true,false]);
 const floorPoint=n=>n===a?{x:7898820,y:8364449}:n===b?{x:7895460,y:8367329}:null;
 const context={from:floorPoint(a),destination:floorPoint(b),services:approved,floorPoint};
 assert.deepEqual(planPhysicalBusTrip({...context,modes:new Set(['公交'])}),{kind:'bus',...outward});
 assert.deepEqual(planPhysicalBusTrip({...context,modes:new Set(['出租车'])}),{kind:'unavailable'});
 assert.deepEqual(planPhysicalBusTrip({...context,services:[planned],modes:new Set(['公交'])}),{kind:'unavailable'});
});
