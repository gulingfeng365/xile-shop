// Run: CITY_NATIONAL=1 node --test tools/city2d-signed-civil-bumper-contacts.test.mjs
// Existing signed map, existing street fleet and time samples, isolated subject.
// No formal character, movement or injury writes.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {flows,roadVehicleFootprint,replayRoadLevel} from '../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createStreetImpactContinuity,vehiclePersonOverlap,impactNormal} from '../site/city2d-vehicle-impact.js';

const dir=process.env.XILE_REAL_WINDOW_MAP??fileURLToPath(new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url));
const read=p=>fs.readFileSync(path.join(dir,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const pin=JSON.parse(read('pin.json')),manifest=JSON.parse(read('manifest.json')),bytes=read('districts/YD-XL-XLC-YX.json');
assert.equal(hash(bytes),manifest.districts.find(x=>x.id==='YD-XL-XLC-YX').digest);
const snapshot=await openMapSnapshot({pin,read,acceptCandidate:true});
const area=combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),base=nativeProjection(snapshot).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,base);
const world=Object.assign(Object.create(base),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile;}});
const tile=world.at(streetX(9406),streetY(11562)),placeAt=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const view=(v)=>({...roadVehicleFootprint(v),route:v.route,kind:v.bus?'bus':'car',level:replayRoadLevel(world,v),ordinary:!v.bus});
const fleet=t=>new Map(flows(tile,t,null,null,world).map(v=>[v.route,view(v)]));
const early=fleet(580),late=fleet(596);
const routes=['h11562/9406/-1','h11562/9406/1','v9406/11562/-1','v9406/11562/1'];
for(const route of routes){
 const a=early.get(route),b=late.get(route);assert.ok(a&&b);assert.equal(snapshot.districtAt(a.x,a.y),'YD-XL-XLC-YX');
 assert.equal(a.level,'surface');assert.equal(a.c,b.c);assert.equal(a.s,b.s);
 const travel=(b.x-a.x)*a.c+(b.y-a.y)*a.s;assert.ok(travel>1&&travel<3);
 const person=(along,across)=>({id:'player',identity:'player:isolated',x:a.x+a.c*along-a.s*across,y:a.y+a.s*along+a.c*across});
 function observe(p,q=p,A=a,B=b,classification=placeAt,time=596){
  const tracker=createStreetImpactContinuity();
  const step=(body,subject,now)=>tracker.sample({scope:world,topology:pin.revision,now,bodies:[body],people:[subject],placeAt:classification});
  return [step(A,p,580),step(B,q,time),step(B,q,time+16)];
 }
 test(route+' – both lateral ends of the advancing bumper produce one real approach, at its first contact',()=>{
  for(const side of [-1,1])for(const inset of [.04,2.5,5]){
   const p=person(a.halfLength+8+travel/2,side*(a.halfWidth+8-inset));
   assert.equal(placeAt(p.x,p.y),'road');assert.equal(vehiclePersonOverlap(a,p),false);assert.equal(vehiclePersonOverlap(b,p),true);
   const [first,hits,last]=observe(p);assert.equal(first.length,0);assert.equal(hits.length,1);assert.equal(last.length,0);
   assert.ok(Math.abs(hits[0].atFraction-.5)<.003);assert.ok(Math.abs(hits[0].speed-travel/.016)<1e-4);
   const n=impactNormal(hits[0].body,hits[0].person);assert.ok(n.x*a.c+n.y*a.s>.999);
  }
 });
 test(route+' – pass outside either edge, tangent, receding tail and an already overlapping foot stay harmless',()=>{
  for(const side of [-1,1])for(const out of [0,.1,4]){
   const p=person(a.halfLength+8+travel/2,side*(a.halfWidth+8+out));
   assert.equal(observe(p)[1].length,0);
  }
  assert.equal(observe(person(-a.halfLength-8-1,0))[1].length,0);
  assert.equal(observe(person(a.halfLength,0))[1].length,0);
 });
 test(route+' – no feedback for a pedestrian walking into the side of a moving-away car, parallel motion, a protected crossing, stale sample or model-only subject',()=>{
  const side1=person(0,a.halfWidth+9),side2=person(0,a.halfWidth+7);
  assert.equal(observe(side1,side2)[1].length,0);
  const p=person(a.halfLength+8+travel/2,a.halfWidth+4);
  assert.equal(observe(p,{...p,x:p.x+b.x-a.x,y:p.y+b.y-a.y})[1].length,0);
  for(const surface of ['zebra','sidewalk'])assert.equal(observe(p,p,a,b,()=>surface)[1].length,0);
  assert.equal(observe(p,p,a,b,placeAt,900)[1].length,0);
  assert.equal(observe({...p,modelOnly:true})[1].length,0);
 });
}
