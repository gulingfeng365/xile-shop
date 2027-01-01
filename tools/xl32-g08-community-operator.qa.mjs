import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {healthFixture} from './xl32-g08-health-fixture.mjs';
import {newCounter} from './xl32-g08-community-counter.qa.mjs';
import {reviewCommunityOwner} from './xl32-g08-community-shadow.mjs';
import {clinicOwnerCandidate} from './xl32-g08-clinic-shadow.mjs';
import {communityScope} from '../development/society/world63-health-service-community.mjs';
import {clinicMap} from '../development/society/world63-health-community-map.mjs';
import {communityClinic} from '../development/society/world63-health-service-community-route.mjs';
import {seedCommunity} from '../development/society/world63-health-community-bootstrap.mjs';
import {createCommunityOperator} from '../development/society/world63-health-community-operator.mjs';
import * as workplaces from '../development/society/world63-workplace-space.mjs';

test('protected operator performs actual mapped intake and dual payroll through refreshable commands',async t=>{
 const f=healthFixture(t,communityScope,newCounter().template);
 f.sql.exec(readFileSync(new URL('../development/society/world63-health-community-operator.sql',import.meta.url),'utf8'));
 const map=clinicMap(workplaces),site=communityClinic(map,workplaces,5,'road-1041035586');
 await seedCommunity(f.db,site);
 f.sql.prepare('INSERT INTO pop_pilot_community_operator VALUES(?,?,0,?)').run(communityScope.pilotId,communityScope.epoch,'{"journey":null,"start":null}');
 const sceneFactory=await reviewCommunityOwner(),clinicFactory=await clinicOwnerCandidate();
 const open=()=>createCommunityOperator(f.db,{sceneFactory,clinicFactory});
 let op=open(),v=await op.view();
 assert.equal(v.next,'guide-start',JSON.stringify(v));
 let count=0;
 const stages=new Set();
 for(let n=0;n<400&&v.next;n++){
  const action=v.next,requestId='g08-flow-'+String(++count).padStart(10,'0');
  const before=f.sql.prepare("SELECT world_ms FROM pop_pilot_duty_head").get().world_ms;
  const r=await op.act({action,requestId});
  if(!r.ok)console.warn({action,requestId,r,v,stage:JSON.stringify(f.sql.prepare("SELECT * FROM pop_pilot_duty_head").get())});
  assert.equal(r.ok,true,JSON.stringify(r));
  if(!stages.has(action))console.log(action,JSON.stringify(r));
  stages.add(action);
  if(n%27===0){f.open();op=open();assert.deepEqual(await op.view(),r)}
  v=r;
  if(n===3){
   const replay=await op.act({action,requestId});
   assert.ok(replay.ok||replay.code==='stale-action');
   assert.equal((await op.view()).worldMs,v.worldMs);
  }
  assert.ok(v.worldMs>=before);
 }
 assert.equal(v.next,null,JSON.stringify(v));assert.equal(v.guidePaid,12);assert.equal(v.doctorPaid,12);
 assert.deepEqual([v.appointments,v.patientBalance,v.clinicStock,v.clinicCash],[3,88,1,12]);
 console.log(JSON.stringify({actions:count,unique:stages.size,final:v}));
});
