import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
process.env.CITY_NATIONAL='1';
const {sampleNpcStreetMobility}=await import('../site/city2d-npc-street-mobility.js');
const {nativeProjection}=await import('../site/city2d-rebuild-native.js');
const {expand}=await import('../site/city2d-roam.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {streetX,streetY}=await import('../site/city2d-rebuild-block.js');
const {parkingBays,pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {streetGround}=await import('../site/city2d-rebuild-ground.js');
const {openDistrict}=await import('../site/city2d-rebuild-district.js');
const {combineRebuildDistricts}=await import('../site/city2d-rebuild-world.js');
const {roadVehicleFootprint,stationaryRoadOverlap}=await import('../site/city2d-traffic.js');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes)assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const signed=bytes?streetGround(combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),native):null,
 tile=native.at(streetX(9399),streetY(11573));
assert.equal(tile.key,241073416);assert.ok(parkingBays(tile).some(q=>q.dir===1&&tile.x+q.x===7895806&&tile.y+q.y===8333086));
assert.ok(parkingBays(tile).some(q=>q.dir===1&&tile.x+q.x===7895927.5&&tile.y+q.y===8333086));
if(signed){const q=signed.lookup(9399,11573);assert.equal(q.changed,false);assert.deepEqual(parkingBays(q.tile),parkingBays(tile))}
const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=host.indexOf('const feet=!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&'),end=host.indexOf(':null;',start);
assert.ok(start>=0&&end>start);
const flags=['car','cycleRide','cab','passage','bridgeRide','trainRide','silverRide','streetTramRide','coastRide'];
const actualFeet=Function('x','y','world','pedestrianRoadPlace','sports',...flags,host.slice(start,end+6)+';return feet;');
const feet=(x,y,travel=null,sports=false)=>actualFeet(x,y,native,pedestrianRoadPlace,{active:()=>sports},...flags.map(k=>travel===k));
const body=c=>({...roadVehicleFootprint({x:c.x,y:c.y,angle:c.heading,shape:c.shape}),level:'surface',route:c.route});
const pos=c=>[c.x,c.y,c.heading,c.selfParked];
function run(x,y,protect,contactStart=4500,contactEnd=9500,signature=false){
 const scope={},foot=feet(x,y),trace=[];let count=0,first=null,held=0,moved=0,prior=null,beforeClear=null,initial=null,priorDelta=0;
 for(let t=0;t<=20000;t+=100){
  const occupied=protect&&t>=contactStart&&t<contactEnd?[foot]:[];
  const m=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms:t,carClock:t,occupied,continuityScope:scope});
  assert.equal(m.cars.length,1);const c=m.cars[0];assert.equal(c.route,'npc-car-241073416');
  if(t===contactStart-100)initial=c;
  if(t>=contactStart&&t<contactEnd&&stationaryRoadOverlap(body(c),foot)){count++;first??={t,x:c.x,y:c.y}}
  if(c.yielding&&t>=contactStart&&t<contactEnd)held++;
  if(prior){const delta=Math.hypot(c.x-prior.x,c.y-prior.y);assert.ok(delta<=14.0001);if(t>=contactStart&&t<contactEnd)priorDelta=Math.max(priorDelta,delta);if(t>contactEnd&&delta>.01)moved++}
  if(t===contactEnd-100)beforeClear=c;
  prior=c;if(signature)trace.push(m)
 }
 return {count,first,held,moved,end:prior,beforeClear,initial,priorDelta,trace}
}
test('existing current own walking feet only, no extra mounted feet, and original ordinary obstacle source unchanged',()=>{
 assert.ok(/let npcPlayerFoot=null;/.test(host));
 assert.ok(/npcPlayerFoot=feet;\s*const obstacles=\[car\?driverBody\(\):cycleRide\?twoWheelProps\(cycleRide\):feet,parked\].filter\(Boolean\);/.test(host));
 assert.ok(/\.\.\.farNpcOccupiedBodies,\.\.\.\(npcPlayerFoot\?\[npcPlayerFoot\]:\[\]\)/.test(host));
 assert.equal(host.split('npcPlayerFoot').length-1,4);
 const f=feet(7895806,8333036);assert.deepEqual(f,{x:7895806,y:8333036,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:'road'});
 for(const k of flags)assert.equal(feet(7895806,8333036,k),null);assert.equal(feet(7895806,8333036,null,true),null);
});
for(const [x,y,oldCount] of [[7895806,8333036,40],[7895840,8333036,40],[7895885,8333036,21]])test('actual legal local car yields to the real own road foot at '+x,t=>{
 assert.equal(pedestrianRoadPlace(native.at(x,y),x,y),'road');
 const old=run(x,y,false),now=run(x,y,true);
 assert.equal(old.count,oldCount);assert.equal(now.count,0);assert.ok(now.held>20&&now.moved>50);
 assert.deepEqual(pos(now.end),[7895927.5,8333086,0,true]);assert.deepEqual(pos(now.end),pos(old.end));
 t.diagnostic(JSON.stringify({x,y,old:old.count,new:now.count,first:old.first,held:[old.held,now.held],moveAfter:now.moved,destination:[now.end.x,now.end.y]}))
});
test('an isolated preexisting overlapping standing foot does not teleport the already parked vehicle; it waits and then proceeds only when free',()=>{
 // The test deliberately starts foot contact with a stationary hull; a
 // preexisting overlap is not claimed as a newly prevented collision.
 const r=run(7895810,8333060,true,4500,9500);
 assert.ok(r.count>0&&r.held>40&&r.moved>50);assert.equal(r.priorDelta,0);
 assert.deepEqual(pos(r.initial),pos(r.beforeClear));assert.equal(r.end.route,r.initial.route);
});
test('far unrelated actual own foot and an ordinary scene without this occupancy input have exactly the old full field trace',()=>{
 const q=[7895100,8333036],old=run(...q,false,4500,9500,true),newer=run(...q,true,4500,9500,true);
 assert.deepEqual(newer.trace,old.trace)
});
