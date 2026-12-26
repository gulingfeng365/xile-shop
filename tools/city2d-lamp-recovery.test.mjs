import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreI,coreJ} from '../site/city2d-grid.js';
import {address} from '../site/city2d-jobs.js';
import {models} from '../site/city2d-vehicles.js';
import {installation,cameraAt,cameraGroundFixtures} from '../site/city2d-junction.js';
import {clearDriveHull,easingDriveHull,streetDriveBoxes,approachDriveFixture} from '../site/city2d-drive-ground.js';
import {roadVehicleContact,roadVehicleFootprint} from '../site/city2d-traffic.js';
const w=region(simulate(0));expand(w,0,()=>{});
const compact=models.compact;
const pose=(tile,x,y,heading=0)=>({x:tile.x+x,y:tile.y+y,heading});
const clear=(p)=>clearDriveHull(w,compact,p.x,p.y,p.heading);

const lightCases=[[coreI+2,coreJ-1],...[0,1,2,7,19,30,43].map(city=>{
 const a=address(city,8);return [a.i,a.j]
})];
test('real lit camera intersections use only the actual lamp feet; camera positions are unchanged',()=>{
 let seen=0;
 for(const [i,j] of lightCases){
  const tile=w.at(i*width,originY(j)),node=installation(tile);
  assert.equal(node.signal,true);
  const old=[tile.network?.spine?583:522,tile.dy+169,9,20];
  assert.ok(!tile.boxes.some(v=>String(v)===String(old)),JSON.stringify({i,j}));
  const before=[0,1,2,3].map(d=>cameraAt(node,d));
  for(const lamp of tile.streetLights){
   assert.ok(streetDriveBoxes(tile).some(v=>String(v)===String(lamp.base)));
   assert.equal(clear(pose(tile,lamp.x,lamp.y)),false);seen++;
  }
  assert.deepEqual([0,1,2,3].map(d=>cameraAt(installation(tile),d)),before);
 }
 assert.ok(seen>=8);
});
test('vehicle already intersecting an actual generated lamp foot backs off only in checked steps',()=>{
 let found=false;
 for(const [i,j] of lightCases){
  const tile=w.at(i*width,originY(j));
  for(const l of tile.streetLights){
   const at=pose(tile,l.x+3-compact[0],l.y),shift=(p,n)=>({...p,x:p.x+n});
   if(clear(at)||clear(shift(at,-4))||!clear(shift(at,-8)))continue;
   if(!easingDriveHull(w,compact,at,shift(at,-4)))continue;
   assert.equal(easingDriveHull(w,compact,at,shift(at,1)),false);
   assert.equal(easingDriveHull(w,compact,at,shift(at,-80)),false);
   assert.equal(easingDriveHull(w,compact,at,at),false);
   found=true; break;
  }
  if(found)break;
 }
 assert.ok(found,'a generated clearable lamp-near overlap exists');
});
test('no visible standard lamp means no standard lamp collision on avenue or omitted furniture',()=>{
 const t={key:123,x:0,y:0,dy:160,boxes:[[522,329,9,20],[100,300,60,80]]};
 for(const sample of [t,{...t,avenue:{tram:true}},{...t,omitted:{lamp:true}}]){
  const lamp=sample===t?[[519,342,15,9]]:[];
  assert.deepEqual(streetDriveBoxes(sample),[...lamp,[100,300,60,80],...cameraGroundFixtures(sample)]);
 }
});
test('only the driver ignores its own stale parked body, never another vehicle or pedestrian',()=>{
 const p=x=>roadVehicleFootprint({x,y:0,angle:0,shape:'compact'});
 const parked={...p(170),selfParked:true},other=p(170);
 assert.equal(roadVehicleContact([parked],p(90),p(220)),parked);
 assert.equal(roadVehicleContact([parked],p(90),p(220),{ignoreSelfParked:true}),null);
 assert.equal(roadVehicleContact([parked,other],p(90),p(220),{ignoreSelfParked:true}),other);
});
test('new lamp contact settles inside the current step only, without moving through a second blocker',()=>{
 let demo;
 for(const [i,j] of lightCases){
  const tile=w.at(i*width,originY(j));
  for(const l of tile.streetLights){
   const contact=pose(tile,l.base[0]-compact[0],l.y),shift=(p,n)=>({...p,x:p.x+n});
   const from=shift(contact,-3.5),to=shift(contact,.5);
   if(!clear(from)||clear(to))continue;
   const result=approachDriveFixture(w,compact,from,to,()=>true);
   if(!result||result.x===from.x)continue;
   demo={from,to,result};
   assert.equal(result.heading,from.heading);assert.equal(result.y,from.y);
   assert.ok(result.x>from.x&&result.x<contact.x);
   assert.equal(clear(result),true);
   assert.deepEqual(approachDriveFixture(w,compact,from,to,()=>false),from);
   assert.equal(approachDriveFixture(w,compact,from,shift(to,50),()=>true),null);
   assert.equal(approachDriveFixture(w,compact,to,from,()=>true),null);
   break
  }
  if(demo)break
 }
 assert.ok(demo,'found actual generated lamp for short-approach contact');
 const {from,to}=demo;
 const outside={...from,x:w.w+50};
 assert.equal(approachDriveFixture(w,compact,outside,{...outside,x:outside.x+1},()=>true),null);
 assert.equal(approachDriveFixture(w,compact,from,{...to,heading:.5},()=>true),null);
});
