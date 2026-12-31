import test from 'node:test';
import assert from 'node:assert/strict';
import {airQualifications,airRoles,crewProgress,mayServe} from './crew.mjs';
import {airPin as pin} from '../../../../site/city2d-rebuild-air-sites.js';

const record=crew=>({format:'xl-air-v1',seq:1,pin,log:{crew}});
test('qualifications are per role, tied to the signed owner revision and never read from request labels',()=>{
  for(const bad of [null,{},{log:{}},{qualified:true},record({captain:{qualified:true}})])
    for(const role of airRoles)assert.equal(mayServe(bad,role),false);
  const crew=crewProgress();
  assert.equal(mayServe(record(crew),'constructor'),false);
  crew.cabin.lessons=1;
  assert.deepEqual(airQualifications(record(crew)).cabin,{role:'cabin',label:'空乘',lessons:1,duties:0,qualified:true});
  assert.equal(mayServe(record(crew),'ground'),false);
  assert.equal(mayServe({...record(crew),pin:{...pin,revision:'old'}},'cabin'),false);
  crew.captain.lessons=1;
  assert.equal(mayServe(record(crew),'captain'),false);
  crew['first-officer'].lessons=1;
  assert.equal(mayServe(record(crew),'captain'),true);
  assert.equal(mayServe(record(crew),'first-officer'),true);
  crew.ground.duties=3;
  assert.equal(mayServe(record(crew),'ground'),false);
});
