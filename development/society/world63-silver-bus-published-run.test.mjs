import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from './preview.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {national} from '../../site/city2d-grid.js';
import {silverBusSchedule} from '../../site/city2d-traffic-clock.js';
import {inspectSilverBusPublishedGeometry,readSilverBusPublishedRun} from './world63-silver-bus-published-run.mjs';

const base=1802479753842,at=silverBusSchedule.cycleMs*720000;
async function fixture(t){
 const env=sandbox(),rider=await guest(env.db,123);
 t.after(()=>env.db.close());
 const clock={worldMs:base,motionMs:at,paused:true,rate:0,revision:1,protocol:dualPhaseV1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(rider.id,JSON.stringify(newBlankPlayer()));
 const initialized=await initializePausedNationalWorld(env,{worldMs:base,revision:1});assert.equal(initialized.ok,true,JSON.stringify(initialized));
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?")
  .run(JSON.stringify({...newBlankPlayer(),cid:'test-silver-rider',generation:2}),rider.id);
 Object.assign(clock,{paused:false,revision:3,rate:1.5});
 const phase=ms=>{clock.motionMs=at+ms;clock.worldMs=base+Math.floor(ms*1.5)};
 const snapshot=()=>({
  version:env.db.prepare('SELECT version FROM society_world').get().version,
  person:env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(rider.id).body,
  receipts:env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,
  presence:env.db.prepare('SELECT count(*) n FROM society_presence').get().n,
  deposit:env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit
 });
 return {env,rider,clock,phase,snapshot};
}
test('银杏 1 路 trusts existing nationwide terrain, actual body-local side and both directional phases',{skip:!national},async t=>{
 const {env,phase,snapshot}=await fixture(t),before=snapshot();
 const map=inspectSilverBusPublishedGeometry();
 assert.deepEqual(map.curbs,[{stop:'银杏路',x:7843370,y:8347130},{stop:'大学路',x:7844220,y:8347169}]);
 assert.deepEqual(map.legs.map(q=>q.side),[-1,1]);
 phase(8999);
 const east=await readSilverBusPublishedRun(env);
 assert.equal(east.ok,true);assert.equal(east.route,'silver-bus:01');
 assert.equal(east.geometryKey,map.geometryKey);
 assert.equal(east.source,'published-schedule-only');assert.equal(east.liveVehicleVerified,false);assert.equal(east.occupancyVerified,false);
 assert.equal(east.from,'银杏路');assert.equal(east.to,'大学路');assert.equal(east.departMotion,at+9000);assert.equal(east.arrivalMotion,at+23000);
 assert.equal(east.scheduledDwell,true);assert.equal(east.surveyedAccess.status,'wrong-vehicle-side');
 phase(9000);
 const moving=await readSilverBusPublishedRun(env);
 assert.equal(moving.scheduledDwell,false);assert.equal(moving.surveyedAccess,undefined);assert.deepEqual(moving.run,east.run);
 phase(23500);
 const west=await readSilverBusPublishedRun(env);
 assert.equal(west.from,'大学路');assert.equal(west.to,'银杏路');assert.equal(west.cycle,east.cycle);
 assert.notDeepEqual(west.run,east.run);assert.equal(west.surveyedAccess.side,1);
 phase(46000*3+100);
 const next=await readSilverBusPublishedRun(env);
 assert.equal(next.cycle,east.cycle+3);assert.notDeepEqual(next.run,east.run);assert.equal(next.occupancyVerified,false);
 assert.deepEqual(snapshot(),before);
});
test('no nominal read may imply boarding through clock downgrade, time rollback or unsupported browser command',{skip:!national},async t=>{
 const {env,clock,rider,phase,snapshot}=await fixture(t),before=snapshot();
 clock.paused=true;clock.rate=0;
 assert.deepEqual(await readSilverBusPublishedRun(env),{ok:false,code:'dual-clock-required'});
 Object.assign(clock,{paused:false,rate:1.5,revision:4});phase(2000);
 const saved=env.WORLD_CLOCK;
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:clock.worldMs,paused:false,rate:50,revision:4})};
 assert.deepEqual(await readSilverBusPublishedRun(env),{ok:false,code:'dual-clock-required'});
 let reads=0;
 env.WORLD_CLOCK={fetch:()=>Response.json({...clock,motionMs:clock.motionMs-(reads++===0?0:1)})};
 assert.deepEqual(await readSilverBusPublishedRun(env),{ok:false,code:'context-changed'});
 reads=0;env.WORLD_CLOCK={fetch:()=>Response.json({...clock,revision:clock.revision+reads++})};
 assert.deepEqual(await readSilverBusPublishedRun(env),{ok:false,code:'context-changed'});
 env.WORLD_CLOCK=saved;
 const origin='https://silver-bus.invalid',app=world63OwnerEntry({});
 const r=await app.fetch(new Request(origin+'/api/world/world63/society',{method:'POST',headers:{Origin:origin,
  Cookie:'__Host-xile_session='+rider.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  body:JSON.stringify({type:'busBoard',op:'board',route:'silver-bus:01',from:'银杏路',to:'大学路',request:'test-nominal-only'})}),env);
 assert.equal(r.status,409);
 assert.deepEqual(snapshot(),before);
});
