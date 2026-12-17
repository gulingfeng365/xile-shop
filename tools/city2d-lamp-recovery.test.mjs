import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreI,coreJ} from '../site/city2d-grid.js';
import {address} from '../site/city2d-jobs.js';
import {models} from '../site/city2d-vehicles.js';
import {installation,cameraAt} from '../site/city2d-junction.js';
import {clearDriveHull,easingDriveHull,streetDriveBoxes} from '../site/city2d-drive-ground.js';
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
   const at=pose(tile,l.x+3-(compact[0]-5),l.y),shift=(p,n)=>({...p,x:p.x+n});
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
 assert.deepEqual(streetDriveBoxes(t),[[519,342,15,9],[100,300,60,80]]);
 assert.deepEqual(streetDriveBoxes({...t,avenue:{tram:true}}),[[100,300,60,80]]);
 assert.deepEqual(streetDriveBoxes({...t,omitted:{lamp:true}}),[[100,300,60,80]]);
});
test('only the driver ignores its own stale parked body, never another vehicle or pedestrian',()=>{
 const p=x=>roadVehicleFootprint({x,y:0,angle:0,shape:'compact'});
 const parked={...p(170),selfParked:true},other=p(170);
 assert.equal(roadVehicleContact([parked],p(90),p(220)),parked);
 assert.equal(roadVehicleContact([parked],p(90),p(220),{ignoreSelfParked:true}),null);
 assert.equal(roadVehicleContact([parked,other],p(90),p(220),{ignoreSelfParked:true}),other);
});
