import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {streetStops}=await import('../site/city2d-geometry.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {apricotNetwork}=await import('../site/city2d-apricot-network.js');
const {apricotLines}=await import('../site/city2d-apricot-lines.js');
const {streetBusAccess,nearestTransitDoorSlot}=await import('../site/city2d-vehicles.js');
const {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint}=await import('../site/city2d-traffic.js');

test('apricot services board at a right-hand door and alight only at the scheduled curb in both directions',()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const network=apricotNetwork({now:()=>0});
 for(const line of apricotLines){
  const priority=line.runs[0].key;
  for(let i=0;i<500&&network.pendingRoute(world,priority);i++)network.pump(world,{priority,maxSteps:65536});
  assert.ok(!network.pendingRoute(world,priority));
 }
 const services=network.services(world);
 const expected=apricotLines.flatMap(line=>line.runs.flatMap(r=>[r.key,r.reverseKey]));
 assert.ok(expected.length>=324);
 assert.deepEqual(services.map(s=>s.line.route).sort(),expected.sort());
 for(const {from,to,line:{route,name}} of services){
  const label=name+from+'→'+to;
  const time=network.nextArrival(world,1800000000000,route,from);
  assert.ok(Number.isFinite(time),label);
  const b=network.at(world,time+.001,route);
  assert.equal(b?.atStop,from,label);
  assert.equal(b.nextStop,to,label);
  const door=streetBusAccess(b),p=streetBusStandingPoint(b);
  assert.equal(door?.side,1,label);
  assert.ok(Math.abs(nearestTransitDoorSlot('公交',door.u).u-door.u)<.01,label);
  assert.deepEqual(p,network.finderPlatform(world,from),label);
  const options={walkable:(x,y)=>!blocker('street',x,y,world,true),bodies:[{...roadVehicleFootprint(b),kind:'bus',route}]};
  assert.ok(visibleStreetBusBoarding(b,b,p.x,p.y,options),label);
  // Reflect the foot across the travel axis. Even clear pavement cannot permit cross-body entry.
  const c=Math.cos(b.angle),s=Math.sin(b.angle),right=(p.y-b.y)*c-(p.x-b.x)*s;
  assert.ok(right>0,label);
  assert.equal(visibleStreetBusBoarding(b,b,p.x+2*right*s,p.y-2*right*c,{walkable:()=>true}),false,label);
  const ride={key:route,from,to,arrivalPhase:b.arrivalPhase,serviceRevision:b.groundRevision};
  assert.equal(network.arrived(world,b.arrivalPhase-1,ride),null,label);
  assert.ok(network.finderPlatform(world,to),label);
  assert.deepEqual(network.arrived(world,b.arrivalPhase,ride),network.finderPlatform(world,to),label);
 }
});
