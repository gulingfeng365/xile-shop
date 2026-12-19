import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops,blocker}=await import('../site/city2d-geometry.js');
const {silverBusAt}=await import('../site/city2d-traffic-clock.js');
const {apricotBusAt,compileApricotBus,compilePhysicalBus,silverRightBus,silverRightRunAt}=await import('../site/city2d-physical-bus.js');
const {drawTraffic,streetBusStandingPoint}=await import('../site/city2d-traffic.js');
const {streetBusAccess,transitSize}=await import('../site/city2d-vehicles.js');

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const silverRoute=compilePhysicalBus(world,silverRightBus);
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
function headingRight(bus,px,py){
 const c=Math.cos(bus.angle),s=Math.sin(bus.angle);
 return -(px-bus.x)*s+(py-bus.y)*c;
}
assert.ok(silverRoute);
for(const [i,label] of [[0,'银杏路东向'],[1,'大学路西向']]){
 const t=i?9000+silverRoute.legs[0].travel+.5:.5;
 test('official 银杏 1 路 '+label+': only the physical passenger side opens, and reverse orbit preserves access',()=>{
  const bus=silverRightRunAt(t,silverRoute),door=streetBusAccess(bus),stand=streetBusStandingPoint(bus,door),mark=['车门侧'];
  assert.equal(bus.atStop,silverRoute.stations[i].name);
  assert.equal(door.side,1);
  assert.ok(headingRight(bus,door.thresholdX,door.thresholdY)>0);
  assert.ok(headingRight(bus,door.curbX,door.curbY)>0);
  assert.equal(door.curbX,bus.footX);assert.equal(door.curbY,bus.footY);
  // The initial world sample exposes the same curb and branch on a reload;
  // moving the camera by 180° never moves the stop or changes phase.
  const a=canvas(0),b=canvas(Math.PI);
  drawTraffic(a.c,[bus],0);drawTraffic(b.c,[bus],0);
  assert.equal(a.fills.includes('#1b322c')||a.fills.includes('#efbd68'),true);
  assert.equal(b.fills.includes('#1b322c')||b.fills.includes('#efbd68'),true);
  assert.deepEqual(a.labels,mark);assert.deepEqual(b.labels,mark);
  for(const r of [a,b]){
   assert.deepEqual(r.groundTrails,[[[door.thresholdX-bus.x,door.thresholdY-bus.y],[stand.x-bus.x,stand.y-bus.y]]]);
   assert.deepEqual(r.calls.at(-1),[stand.x-bus.x,stand.y-bus.y]);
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
 const bus=silverRightRunAt(9100,silverRoute);
 for(const sample of [bus,{...bus,stopped:true},{...bus,stopped:true,atStop:'坏侧',doorX:bus.x,doorY:bus.y}]){
  const r=canvas(Math.PI);
  assert.equal(streetBusAccess(sample),null);
  drawTraffic(r.c,[sample],0);
  assert.deepEqual(r.labels,[]);
  assert.ok(!r.fills.includes('#1b322c'));
 }
});
test('legacy eastbound left door is rejected; curb on opposite side is rejected; vertical coach sets near aperture by the actual yaw and width',()=>{
 const left={bus:true,atStop:'银杏路',stopped:true,x:0,y:0,angle:0,doorX:-35,doorY:-30,curbX:0,curbY:-30,color:'#317865'};
 assert.equal(streetBusAccess(left),null);
 const bus={bus:true,atStop:'竖街',stopped:true,x:0,y:0,angle:Math.PI/2,doorX:-30,doorY:40,footX:-40,footY:40,mode:'大巴',color:'#25836c'};
 assert.equal(transitSize['大巴'][1]/2,30);
 assert.equal(streetBusAccess({...bus,footX:40},'大巴'),null);
 assert.equal(streetBusAccess({...bus,doorX:30,footX:40},'大巴'),null);
 const door=streetBusAccess(bus,'大巴');
 assert.equal(door.side,1);assert.ok(Math.abs(door.thresholdX+30)<1e-7);
 const a=canvas(Math.PI/2),b=canvas(-Math.PI/2);
 drawTraffic(a.c,[bus],0);drawTraffic(b.c,[bus],0);
 assert.equal(a.fills.includes('#1b322c')||a.fills.includes('#efbd68'),true);
 assert.equal(b.fills.includes('#1b322c')||b.fills.includes('#efbd68'),true);
 assert.deepEqual(a.labels,b.labels);
 assert.equal(silverBusAt(0,[{x:100,y:200,doorY:150},{x:940,y:200,doorY:150}]).doorY,150);
});
