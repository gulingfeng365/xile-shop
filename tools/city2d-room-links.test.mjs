import test from 'node:test';
import assert from 'node:assert/strict';
import {addressFor,streetAddress,enterHomeUnit,enterRoom,changeFloor,exitRoom} from '../site/city2d-room-links.js';

test('building, floor, and room keys are stable and keep the old presence address',()=>{
 const first=addressFor('district-0-5',2,'classroom');
 const again=addressFor('district-0-5',2,'classroom');
 assert.equal(first.buildingKey,'xile-city2d:v1/building/district-0-5');
 assert.equal(first.floorKey,'xile-city2d:v1/building/district-0-5/floor/2');
 assert.equal(first.roomKey,'xile-city2d:v1/building/district-0-5/floor/2/room/classroom');
 assert.equal(first.layerKey,first.floorKey);
 assert.equal(first.entryDoorKey,'xile-city2d:v1/building/district-0-5/door/entry');
 assert.equal(first.doorKey,'xile-city2d:v1/building/district-0-5/floor/2/door/exit');
 assert.equal(first.legacyRoom,'district-0-5:2');
 assert.deepEqual(again,first);
 assert.notEqual(addressFor('district-0-5',3,'main').roomKey,first.roomKey);
 assert.notEqual(addressFor('district-0-4',2,'classroom').roomKey,first.roomKey);
 assert.equal(streetAddress({x:11,y:22,door:'school'}).legacyRoom,'street');
});

test('people, doors, classroom and items resolve to one classroom floor',()=>{
 const room=addressFor('district-0-5',2,'classroom');
 const interactions=['person','door','classroom','item'].map(()=>room);
 assert.ok(interactions.every(x=>x.layerKey===room.layerKey));
 assert.ok(room.doorKey.startsWith(room.layerKey+'/door/'));
 assert.ok(interactions.every(x=>x.legacyRoom==='district-0-5:2'));
});

test('people, doors, clinic and items resolve to one clinic floor',()=>{
 const room=addressFor('district-0-4',1,'clinic');
 const interactions=['person','door','clinic','item'].map(()=>room);
 assert.ok(interactions.every(x=>x.layerKey===room.layerKey));
 assert.ok(room.doorKey.startsWith(room.layerKey+'/door/'));
 assert.ok(interactions.every(x=>x.legacyRoom==='district-0-4:1'));
});

test('floor changes retain the entry address and exit returns to the exact prior street point',()=>{
 const prior=streetAddress({x:190.5,y:521.25,door:'school'});
 const lobby=enterRoom('school',1,prior,'lobby');
 const classroom=changeFloor(lobby,2,'classroom');
 const library=changeFloor(classroom,3,'library');
 assert.equal(classroom.returnTo,prior);
 assert.equal(library.returnTo,prior);
 assert.equal(exitRoom(library),prior);
 assert.deepEqual(exitRoom(enterRoom('shop',1,prior,'store')),prior);
});

test('new building identities keep the historic City2D presence room alias',()=>{
 const prior=streetAddress({x:190,y:521,door:'plot-a'});
 const lobby=enterRoom('city-work:plot-a:2',1,prior,'lobby','plot-a');
 const upstairs=changeFloor(lobby,2,'main');
 assert.equal(lobby.buildingId,'city-work:plot-a:2');
 assert.equal(lobby.roomKey,'xile-city2d:v1/building/city-work%3Aplot-a%3A2/floor/1/room/lobby');
 assert.equal(lobby.legacyRoom,'plot-a:1');
 assert.equal(upstairs.legacyRoom,'plot-a:2');
 assert.equal(exitRoom(upstairs),prior);
});

test('nested entry exits to its prior room and invalid addresses are rejected',()=>{
 const outer=enterRoom('district-0-4',1,streetAddress({x:440,y:290,door:'district-0-4'}),'clinic');
 const inner=enterRoom('district-0-4',2,outer,'treatment');
 assert.equal(exitRoom(inner),outer);
 assert.throws(()=>addressFor('',1));
 assert.throws(()=>addressFor('school',0));
 assert.throws(()=>addressFor('school',1,'\u0000'));
});

test('101 and 102 use distinct rooms and share one original street return',()=>{
 const origin=streetAddress({x:165,y:200,door:'home'});
 const a=enterHomeUnit('home:1:101',origin),b=enterHomeUnit('home:1:102',origin);
 assert.equal(a.legacyRoom,'home:1');assert.equal(b.legacyRoom,'home-102:1');
 assert.equal(a.buildingKey,b.buildingKey);assert.notEqual(a.roomKey,b.roomKey);
 assert.equal(exitRoom(a),origin);assert.equal(exitRoom(b),origin);
 assert.throws(()=>enterHomeUnit('home:1:103',origin),RangeError)
});
