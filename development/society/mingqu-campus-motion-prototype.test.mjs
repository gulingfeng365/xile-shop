// CITY_NATIONAL=1 node --test development/society/mingqu-campus-motion-prototype.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from './model.mjs';
import {campusInMotionPrototype} from './mingqu-campus-motion-prototype.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,routinePhase,day,second} from '../../site/city2d-routine.js';

test('local scene can hold last observed street position but cannot restore it after scene restart',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const map=expand(region(simulate(0)),0,()=>{}),companies=view(create(0),'audit').firms;
 const person=identity('civic-269'),at=k=>day+Math.round((k-routinePhase(person,0).time+1728)*second);
 const school=locate(map,person,at(63.1),companies,{},true),tile=map.at(...school.door);
 const [x,y]=school.door,bar=[x-tile.x-6,y-tile.y-6,12,12];
 const local=campusInMotionPrototype(map,companies);
 const home=local.sample(at(1200)-day);
 assert.equal(home.pose.room,'road-1094352278:1');
 tile.boxes.push(bar);
 assert.deepEqual(local.sample(at(.1)),{...home,phase:'blocked-before-leaving'});
 tile.boxes.pop();
 const before=local.sample(at(50));
 assert.equal(before.pose.room,'street');assert.equal(before.pose.walking,true);
 tile.boxes.push(bar);
 const held=local.sample(at(50.001));
 assert.deepEqual(held,{...before,phase:'blocked-in-motion',pose:{...before.pose,walking:false}});
 assert.deepEqual(local.sample(at(63.1)),held);
 const restarted=campusInMotionPrototype(map,companies);
 assert.equal(restarted.sample(at(63.1)).pose,null,'no false durable recovery or fake home pose');
 tile.boxes.pop();
 assert.deepEqual(local.sample(at(65)),held,'unblocking is not proof of a completed route');
 assert.deepEqual(local.sample(at(65)+day),held,'tomorrow cannot relocate a held scene position');
 assert.equal(local.sample(at(49)).phase,'out-of-order');
});
