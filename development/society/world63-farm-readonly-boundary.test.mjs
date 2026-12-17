// CITY_NATIONAL=1 node --test development/society/world63-farm-readonly-boundary.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import worker,{processWorld} from './worker.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {world63AuthEntry} from './world63-auth-entry.mjs';
import {farmTrialConfig} from './farm-trial.mjs';
import {outdoorFarmTrial} from '../../site/city2d-farm-sites.js';
import {farmCropStage} from '../../site/city2d-farm-visual.js';

test('formal farm snapshot is separately readable while mature harvest and new planting both refuse without transactions',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(),a=await guest(env.db),now=1000000,site=outdoorFarmTrial.id;
 const s=create(now);act(s,a.id,{type:'stride',run:false});s.people[a.id].bag['10']=1;
 s.people[a.id].farmTrial={startedAt:now-farmTrialConfig.cropMs,readyAt:now,site};
 env.db.prepare('INSERT INTO society_world VALUES(1,5,?)').run(JSON.stringify(s));
 env.SOCIETY='enabled';env.SOCIETY_FARM='isolated'; // mismatched test flag cannot unlock formal mode
 env[existingWorld63]=true;env.WORLD63_DUAL_PHASE='cutover-v1';
 env.WORLD_CLOCK.fetch=()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:now,motionMs:now,revision:3,rate:1.5,paused:false});
 const origin='https://xn--fjqs1p.shop',route='/api/world/world63/society';
 const read=world63AuthEntry({},{api:route,ownerFarmRead:true});
 const request=(path,body)=>new Request(origin+path,{method:body?'POST':'GET',
  headers:{origin,cookie:'__Host-xile_session='+a.token,'content-type':'application/json','X-Xile-Map-Mode':'national-63'},
  ...(body?{body:JSON.stringify(body)}:{})});
 const audit=()=>({world:env.db.prepare('SELECT version,body FROM society_world').get(),
  receipt:env.db.prepare('SELECT count(*) AS n FROM society_receipts').get().n,
  bank:env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit});
 try{
  const before=audit();
  const formal=await read.fetch(request(route),env);
  assert.equal(formal.status,200);
  const r=await formal.json();
  assert.equal(r.worldVersion,5);assert.equal(r.officialFarm.site,site);
  assert.equal(farmCropStage(r.officialFarm),'ripe');assert.equal(r.farmTrial,undefined);
  // Direct test of the Worker which the formal owner wrapper forwards to
  // after checking the signed owner, shared clock and an initialized world.
  for(const op of ['sow','harvest']){
   const res=await worker.fetch(request('/api/world/society',{type:'farmTrial',op,site,request:'audit-farm-'+op}),env);
   assert.equal(res.status,409);assert.match((await res.json()).error,/未开放农业示范/);
   assert.deepEqual(audit(),before);
  }
  delete env[existingWorld63];env.SOCIETY='sandbox';env.WORLD63_DUAL_PHASE='isolated-v1';
  delete env.SOCIETY_FARM;
  assert.equal((await processWorld(env,a.id)).farmTrial,undefined);
  // Legacy trial read exists only with the explicit isolated flag.
  env.SOCIETY_FARM='isolated';
  const trial=await processWorld(env,a.id);
  assert.equal(trial.farmTrial.plotSite,site);assert.equal(trial.farmTrial.plot.readyAt,now);
  assert.deepEqual(audit(),before);
 }finally{env.db.close()}
});
