// node --experimental-vm-modules --test tools/r134-metro2-silver-transfer.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8'),mods=new Map();
const sourceAt=n=>read(n.replace(/^\/project\//,''));
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(sourceAt(n),{identifier:n}));return mods.get(n)}
const resolve=(ref,p)=>new URL(p,'file://'+ref).pathname.split('?')[0];
async function load(n){
 const m=module(n);if(m.status==='unlinked')await m.link((p,owner)=>module(resolve(owner.identifier,p.split('?')[0])));
 if(m.status==='linked')await m.evaluate();return m.namespace
}
const site=n=>load('/project/site/'+n);
const {isolateMetro2ToSilver,isolateSilverDoor}=await load('/project/tools/lib/r134-metro2-silver-transfer.mjs');
const {region,simulate}=await site('city2d-region.js');
const {expand}=await site('city2d-roam.js');
const {blocker}=await site('city2d-geometry.js');
const {walkingConnectionDistance}=await site('city2d-traffic-clock.js');
const {roadVehicleFootprint}=await site('city2d-traffic.js');
const {silverRightBus,compilePhysicalBus,silverRightRunAt,silverRightArrival}=await site('city2d-physical-bus.js');
const {metro2Stops,installSilverMetro2Entrance,metro2SampleAtMotion}=await site('city2d-corridors.js');

test('one true Metro 2 arrival can connect by foot to the same rendered Silver bus without early boarding',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const clear=(x,y)=>!blocker('street',x,y,world,true);
 const entry=installSilverMetro2Entrance(world,{name:metro2Stops[0]},clear);
 assert.ok(entry);
 const door={id:'metro-0',x:entry[0],y:entry[1]};
 assert.deepEqual([door.x,door.y],[7843645,8347164]);
 const busGeometry=compilePhysicalBus(world,silverRightBus);assert.ok(busGeometry,'the original physical Silver right-hand route is required');
 const boardedMotion=10000,metro=metro2SampleAtMotion(boardedMotion);
 assert.equal(metro.from,'喜乐市政厅');assert.equal(metro.to,'银杏路');
 const trip={scope:'synthetic-one-tab',state:'metro-exit',boardedMotion,service:metro.id};
 const role={scope:trip.scope,metro2History:{id:metro.id,to:metro.to,at:metro.until}};
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable:clear});
 const args={trip,role,here:door,outside:true,door,busGeometry,walk};
 assert.equal(isolateMetro2ToSilver({...args,outside:false}),null);
 assert.equal(isolateMetro2ToSilver({...args,role:{...role,metro2History:{...role.metro2History,id:'other'}}}),null);
 assert.equal(isolateMetro2ToSilver({...args,role:{...role,scope:'other'}}),null);
 assert.equal(isolateMetro2ToSilver({...args,here:{x:door.x,y:door.y+1}}),null);
 assert.equal(isolateMetro2ToSilver({...args,walk:()=>null}),null);
 const proof=isolateMetro2ToSilver(args);assert.ok(proof);
 assert.deepEqual(proof.connector,{name:'银杏路',x:7843625,y:8346762});
 assert.equal(proof.leg.to,'大学路');
 assert.ok(Math.abs(walk(door,proof.connector)-591.7882890445674)<.01);
 const approach={role,here:proof.connector,clear};
 const now=Math.ceil(busGeometry.cycleMs)+1000;
 const rendered=silverRightRunAt(now,busGeometry,proof.leg.line.route);
 const body={...roadVehicleFootprint(rendered),kind:'bus',route:rendered.route};
 const options={...approach,phase:now,painted:rendered,bodies:[body]};
 assert.equal(isolateSilverDoor(proof,{...options,here:door}),null,'the metro exit is not the bus door');
 assert.equal(isolateSilverDoor(proof,{...options,painted:{...rendered,cycle:rendered.cycle-1}}),null,'old frame of the same bus');
 assert.equal(isolateSilverDoor(proof,{...options,painted:{...rendered,vehicleId:'wrong'}}),null);
 assert.equal(isolateSilverDoor(proof,{...options,phase:16000,painted:silverRightRunAt(16000,busGeometry)}),null,'moving coach does not board');
 assert.equal(isolateSilverDoor(proof,{...options,clear:()=>false}),null,'a temporarily blocked walkway cannot board');
 const coach=isolateSilverDoor(proof,options);
 assert.equal(coach.route,silverRightBus.key);assert.equal(coach.nextStop,'大学路');assert.equal(coach.vehicleId,rendered.vehicleId);
 const stamp={silverStop:true,silverGeometry:busGeometry,boardedPhase:now,to:coach.nextStop,from:coach.atStop,
  arrivalPhase:coach.arrivalPhase,serviceRevision:coach.groundRevision};
 assert.equal(silverRightArrival(stamp,busGeometry,coach.arrivalPhase-1),null);
 const actual=silverRightArrival(stamp,busGeometry,coach.arrivalPhase+1);
 assert.deepEqual(actual,{x:busGeometry.stations[1].footX,y:busGeometry.stations[1].footY});
});
