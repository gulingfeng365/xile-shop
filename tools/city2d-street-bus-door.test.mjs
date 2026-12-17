import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand,districts} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {placeBlock} from '../site/city2d-grid.js';
import {silverBusAt} from '../site/city2d-traffic-clock.js';
import {apricotBus,apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';
import {drawTraffic} from '../site/city2d-traffic.js';
import {streetBusAccess,transitSize} from '../site/city2d-vehicles.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
function ginkgoStops(){
 return [districts.find(q=>q[0]==='银杏路'),['大学路',...placeBlock(0,1,0)]].map(([,i,j])=>{
  const t=world.at(i*width,originY(j)),[x,y]=t.key?t.stops['stop'+t.key]:streetStops.bus;
  const center=t.y+280+(t.dy||0);
  return {x,y:center+(y<center?-24:24),doorY:y}
 });
}
// Instrument the real traffic renderer, including its camera branch, without
// running another Chrome while the isolated long-journey fixture owns it.
function canvas(orbit){
 const fills=[],labels=[],groundTrails=[],calls=[];
 let path=[];const noop=()=>{};
 const c=new Proxy({orbit,fillStyle:null,strokeStyle:null,beginPath:()=>{path=[]},
  moveTo:(x,y)=>path.push([x,y]),lineTo:(x,y)=>path.push([x,y]),
  fill(){fills.push(this.fillStyle)},stroke(){if(this.strokeStyle==='#fbcd76')groundTrails.push(path)},
  translate:(x,y)=>calls.push([x,y]),fillText:s=>labels.push(s)},
  {get(o,key){return key in o?o[key]:noop}});
 return {c,fills,labels,groundTrails,calls}
}
for(const [t,expectedSide] of [[0,-1],[23000,1]]){
 test('official 银杏 1 路 '+t+'ms: only the physical passenger side opens, and reverse orbit preserves access',()=>{
  const bus=silverBusAt(t,ginkgoStops()),door=streetBusAccess(bus),label=['车门侧'];
  assert.equal(door.side,expectedSide);
  assert.equal(door.thresholdY,bus.y-30);
  assert.equal(door.thresholdX,bus.doorX);
  assert.equal(door.curbY,bus.doorY);assert.equal(door.curbX,bus.x);
  // The initial world sample exposes the same curb and branch on a reload;
  // moving the camera by 180° never moves the stop or changes phase.
  const a=canvas(0),b=canvas(Math.PI);
  drawTraffic(a.c,[bus],0);drawTraffic(b.c,[bus],0);
  assert.ok(!a.fills.includes('#1b322c'));
  assert.ok(b.fills.includes('#1b322c'));
  assert.deepEqual(a.labels,label);assert.deepEqual(b.labels,label);
  for(const r of [a,b]){
   assert.deepEqual(r.groundTrails,[[[door.thresholdX-bus.x,door.thresholdY-bus.y],[door.curbX-bus.x,door.curbY-bus.y]]]);
   assert.deepEqual(r.calls.at(-1),[door.curbX-bus.x,door.curbY-bus.y]);
  }
 });
}
test('actual 杏花 6 both termini use north sidewalk and retain distinct alight-only artwork',()=>{
 const route=compileApricotBus(world);
 assert.ok(route);
 for(const t of [0,9000+route.legs[0].travel+.01]){
  const bus=apricotBusAt(t,route),door=streetBusAccess(bus);
  assert.equal(door.side,1);
  assert.ok(Math.abs(door.u-36)<1e-7);
  assert.equal(door.curbX,bus.footX);assert.equal(door.curbY,bus.footY);
  assert.ok(Math.abs(door.thresholdY-bus.doorY)<1e-7);
  assert.ok(Math.hypot(door.curbX-door.thresholdX,door.curbY-door.thresholdY)<6);
  assert.ok(!blocker('street',door.curbX,door.curbY,world,true));
  const r=canvas(Math.PI);
  drawTraffic(r.c,[{...bus,alightOnly:true}],0);
  assert.deepEqual(r.labels,['下车侧']);
  assert.ok(r.fills.includes('#1b322c'));
 }
});
test('moving and unscheduled props do not impersonate an open physical boarding door',()=>{
 const bus=silverBusAt(9100,ginkgoStops());
 for(const sample of [bus,{...bus,stopped:true},{...bus,stopped:true,atStop:'坏侧',doorX:bus.x,doorY:bus.y}]){
  const r=canvas(Math.PI);
  assert.equal(streetBusAccess(sample),null);
  drawTraffic(r.c,[sample],0);
  assert.deepEqual(r.labels,[]);
  assert.ok(!r.fills.includes('#1b322c'));
 }
});
test('curb on opposite side is rejected; vertical coach sets near aperture by the actual yaw and width',()=>{
 const bus={bus:true,atStop:'竖街',stopped:true,x:0,y:0,angle:Math.PI/2,doorX:-30,doorY:40,footX:-40,footY:40,mode:'大巴',color:'#25836c'};
 assert.equal(transitSize['大巴'][1]/2,30);
 assert.equal(streetBusAccess({...bus,footX:40},'大巴'),null);
 const door=streetBusAccess(bus,'大巴');
 assert.equal(door.side,1);assert.ok(Math.abs(door.thresholdX+30)<1e-7);
 const a=canvas(Math.PI/2),b=canvas(-Math.PI/2);
 drawTraffic(a.c,[bus],0);drawTraffic(b.c,[bus],0);
 assert.notEqual(a.fills.includes('#1b322c'),b.fills.includes('#1b322c'));
 assert.deepEqual(a.labels,b.labels);
});
