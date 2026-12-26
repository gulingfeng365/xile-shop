import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campusEntry,campusLaneTarget,reserveCampusTurn} from '../site/city2d-bus-berth.js';

const northwest={x:1000,y:2000,campusNorthwest:true,merge:true};
const truck=Object.freeze({x:1455.36,y:2040,route:'h11586/80117/-1',axis:0,d:-1});
const hull=Object.freeze({...truck,level:'surface',halfWidth:30,halfLength:132});

test('align wide westbound truck only on admission at the northwest stop bar',()=>{
 const aligned=campusEntry([northwest],truck,hull);
 assert.deepEqual(aligned,{...truck,y:2043});
 assert.equal(campusEntry([],truck,hull),truck);
 for(const diff of [{halfWidth:24},{level:'underpass'},{x:hull.x+80}]){
  assert.equal(campusEntry([northwest],truck,{...hull,...diff}),truck);
 }
 for(const diff of [{route:'campus-federal:02'},{axis:1},{d:1},{y:2072}]){
  const car={...truck,...diff};
  assert.equal(campusEntry([northwest],car,hull),car);
 }
});
test('rendered truck follows a bounded lateral approach and stays still at red',()=>{
 assert.equal(campusLaneTarget([northwest],truck,truck).y,truck.y);
 assert.equal(campusLaneTarget([northwest],truck,{...truck,x:truck.x-4}).y,truck.y+0.6);
 assert.equal(campusLaneTarget([northwest],truck,{...truck,x:truck.x-40}).y,truck.y+3);
});
test('reserve the merge before entering, leave a committed vehicle free to exit',()=>{
 const boxes=[];
 reserveCampusTurn(boxes,[northwest],truck,hull,{...hull,x:2500});
 assert.equal(boxes.length,1);
 reserveCampusTurn(boxes,[northwest],truck,hull,{...hull,x:2100});
 reserveCampusTurn(boxes,[{...northwest,merge:false}],truck,hull,{...hull,x:2500});
 assert.equal(boxes.length,1);
});
test('north and south queues wait outside the east-station crossing, leaving the exit open',()=>{
 const east={x:1000,y:2000,campusEast:true,crossGuard:true};
 for(const [d,x,y] of [[1,764,1600],[-1,836,2400]]){
  const boxes=[],car={route:'v9339/1/'+d,axis:1,d};
  const body={x,y,halfLength:55,level:'surface'};
  reserveCampusTurn(boxes,[east],car,body,body);
  assert.equal(boxes.length,1);
  const [box]=boxes;
  assert.equal(box.y-d*box.halfWidth-east.y,d===1?-220:260);
  reserveCampusTurn(boxes,[east],car,body,{...body,y:east.y});
  assert.equal(boxes.length,1);
 }
});
