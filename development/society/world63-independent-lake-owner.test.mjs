import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {IndependentLakeOwner} from './world63-independent-lake-owner.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {lakeFooting} from '../../site/city2d-geometry.js';

const pause=ms=>new Promise(r=>setTimeout(r,ms));
const config={domain:'qa-isolated-lake-domain',uid:'qa-isolated-lake-user',cid:'qa-isolated-lake-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const url='https://isolated-motion.internal/api/world/world63/lake';
const motionPath='https://isolated-motion.internal/api/world/world63/society/private-motion-pilot';

test('isolated lake real map and SQLite: nonfatal verified timed water ticks, stale/late rejection, persistent restart and rescue',async t=>{
 const seed=await buildIsolatedBootstrap(config),db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()});db.exec(seed.simulation);reg.exec(seed.registry);
 for(const f of ['./world63-exclusive-latency-step.sql','./world63-isolated-independent-clock.sql'])
  db.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 const token=crypto.randomUUID(),session=await hash(token);db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(session,config.uid,'2099-01-01','');
 const base=fixtureDB(db),registry=fixtureDB(reg);let delayCommit=false;
 const sim={prepare:q=>base.prepare(q),batch:async items=>{if(delayCommit)await pause(140);return base.batch(items)}};
 let calls=0,refDisabled=false;
 const reference={fetch:()=>{calls++;if(refDisabled)throw Error('no public time after anchor');return Response.json({
  protocol:'world63-dual-phase-v1',worldMs:config.worldMs+5000,motionMs:100,serverMs:Date.now()+377,paused:false,rate:50,revision:3})}};
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_EXCLUSIVE_FAST_WALK:'latency-fenced-v1',
  WORLD63_PRIVATE_SIM_DB:sim,WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,
  WORLD_CLOCK:reference,WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1'};
 const jobs=[],ctx={storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}},
  waitUntil:p=>jobs.push(p)};
 let env=independentIsolatedClockEnv(raw),owner=new IndependentLakeOwner(ctx,env);
 const request=(msg=null,path=url,credential=token)=>owner.fetch(new Request(path,{
  headers:{cookie:'__Host-xile_session='+credential,'content-type':'application/json',origin:'https://isolated-motion.internal','X-Xile-Map-Mode':'national-63'},
  ...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}));
 const cursor=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 assert.equal((await request()).status,409);assert.equal(cursor(),undefined,'missing foot never created by lake');
 const roads=await readMunicipalRoadGround(sim),g=declaredIsolatedRoster(roads),digest=await hash(JSON.stringify(
  ['apricot-city-v2/verified-frame/1',g.world.busGroundRevision(),apricotLines,apricotTiming]));
 const c=await env[isolatedD1ClockAuthority].samplePhysical();assert.ok(c);
 // Explicit isolated fixture of a *previously committed* authoritative
 // foot. Not an API teleport and never an official QA player's position.
 const epoch=roads.epoch;db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(
  config.uid,config.cid,1,epoch,digest,3,0,'fixture:prior-authoritative-birth',c.worldMs,c.motionMs,seed.summary?.x??7948180,seed.summary?.y??8328836);
 assert.equal((await (await request()).json()).code,'outside-park');
 const x=(coreI+1)*width+420,y=streetTop(coreJ+1)+343;
 assert.equal(lakeFooting(g.world.at(x,y),x,y).kind,'deep');
 // Offline prior park-foot fixture only; all subsequent steps/condition
 // changes use the actual production-shaped request handler and SQL fence.
 db.prepare('UPDATE world63_bus_motion SET x=?,y=?,receipt=?').run(x,y,'fixture:prior-verified-park-foot');
 db.exec("UPDATE society_entities SET body=json_set(body,'$.health',6,'$.vitals.natural',4) WHERE kind='people'");
 let status=await (await request()).json();assert.equal(status.zone,'deep');assert.equal(status.condition.health.value,6);
 assert.equal((await request({op:'steer',direction:'hold',sequence:0},url,crypto.randomUUID())).status,409);
 assert.equal((await request({op:'steer',direction:'hold',sequence:99})).status,409);
 assert.equal((await request({op:'steer',direction:'hold',sequence:0,x:0})).status,400);
 // 140ms artificial writer delay must abort full transaction (foot and life).
 delayCommit=true;const saved=cursor(),body=()=>db.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body,initial=body();
 assert.equal((await request({op:'steer',direction:'hold',sequence:0})).status,202);
 await jobs.at(-1);
 assert.deepEqual(cursor(),saved);assert.equal(body(),initial);
 delayCommit=false;
 assert.equal((await request({op:'steer',direction:'hold',sequence:0})).status,202);
 assert.equal((await request(null,motionPath)).status,409);
 let min=6,observed=false,restarts=0;
 // A real execution delay may close a run. Only a new explicit request
 // after durable readback resumes it; no stale interval is charged.
 for(let run=0;run<4;run++){
  for(let i=0;i<180;i++){
   await pause(120);const r=await request();if(r.status!==200)continue;
   status=await r.json();min=Math.min(min,status.condition.health.value);
   assert.ok(status.condition.health.value>=1);
   if(status.sequence>0)observed=true;
   if(!status.running)break
  }
  await jobs.at(-1);status=await(await request()).json();
  min=Math.min(min,status.condition.health.value);
  if(status.zone==='dry')break;
  assert.ok(['unconfirmed','window-ended'].includes(status.reason),JSON.stringify(status));
  const keep=cursor(),condition=body();
  refDisabled=true;raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP='';
  env=independentIsolatedClockEnv(raw);owner=new IndependentLakeOwner(ctx,env);
  assert.deepEqual(cursor(),keep);assert.equal(body(),condition);
  status=await(await request()).json();assert.equal(status.sequence,keep.seq);
  assert.equal((await request({op:status.assisting?'help':'steer',...(status.assisting?{}:{direction:'hold'}),sequence:keep.seq})).status,202);
  restarts++;
 }
 assert.ok(observed,'actual clock-driven water ticks');
 assert.equal(min,1,'nonfatal shield then health settlement '+JSON.stringify({status,seq:cursor().seq,person:JSON.parse(body()).lakeExposure}));
 assert.equal(status.reason,'ashore',JSON.stringify({status,restarts}));
 assert.equal(status.zone,'dry');assert.ok(status.condition.health.value>=1);assert.equal(calls,1);
 const final=cursor(),after=body();refDisabled=true;raw.WORLD63_ISOLATED_CLOCK_BOOTSTRAP='';
 env=independentIsolatedClockEnv(raw);owner=new IndependentLakeOwner(ctx,env);
 status=await(await request()).json();assert.equal(status.sequence,final.seq);assert.equal(status.zone,'dry');
 assert.deepEqual(cursor(),final);assert.equal(body(),after);assert.equal(calls,1);
 assert.equal((await request({op:'help',sequence:final.seq-1})).status,409);
 assert.equal((await request({op:'help',sequence:final.seq})).status,409);
 assert.deepEqual(cursor(),final);assert.equal(body(),after);
 // The private domain must stop admission if another user or admin appears.
 db.prepare('INSERT INTO shop_admins VALUES(?)').run(config.uid);
 assert.equal((await request()).status,409);
});
