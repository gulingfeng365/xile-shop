import test from 'node:test';
import assert from 'node:assert/strict';
import {residentProfile,npcAgeElapsed,playerProfile,profileLine} from '../site/city2d-avatar.js';
const origin=1802479753842,year=365*86400000;
test('a nearby procedural resident reported as 123 is projected as its authored 66 at formal start',()=>{
 const resident='local-9334-11594-11';
 assert.match(profileLine(residentProfile(resident,origin)),/123 岁/);
 assert.match(profileLine(residentProfile(resident,npcAgeElapsed(origin,origin))),/66 岁/);
 assert.equal(residentProfile(resident,npcAgeElapsed(origin+year,origin)).age,67);
});
test('school group keeps young appearance and unresolved world origin never adds epoch years',()=>{
 assert.equal(npcAgeElapsed(origin,null),0);
 assert.equal(npcAgeElapsed(origin,origin+1),0);
 assert.equal(npcAgeElapsed(NaN,origin),0);
 const age=residentProfile('classmate',npcAgeElapsed(origin,origin),true,0).age;
 assert.ok(age>=6&&age<=11);
});
test('persisted player birthdays stay absolute; placeholder has no recorded elapsed years',()=>{
 const record={age:19,height:171,gender:'女',build:1,hair:1,since:origin};
 assert.equal(playerProfile('person',record,1,origin+year).age,20);
 assert.deepEqual(playerProfile('person',null,1,origin),playerProfile('person',null,1,0));
});

import {createTrafficClock} from '../site/city2d-traffic-clock.js';
test('50x road phase projects the exact NPC birthday, independent of pause and calendar labels',()=>{
 const clock=createTrafficClock(),elapsed=n=>npcAgeElapsed(clock.phase(n)*50,origin);
 for(const paused of [false,true])for(const label of [1995,2000]){
  clock.observe({worldMs:origin,paused,calendar:{year:label}},10);
  assert.equal(elapsed(10),0);
  const base=residentProfile('local-285').age;
  assert.equal(residentProfile('local-285',elapsed(10+year/50-1)).age,base);
  assert.equal(residentProfile('local-285',elapsed(10+year/50)).age,base+(paused?0:1));
 }
});
