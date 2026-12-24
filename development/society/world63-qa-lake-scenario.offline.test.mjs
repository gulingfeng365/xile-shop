// OFFLINE PROOF ONLY. This file exports neither a migration, runtime route,
// credential, nor deployable provisioning utility. It initializes fresh
// in-memory SQLite via the existing actual isolated role registrar, preserves
// the registered home, and experimentally tests separate scenario provenance.
// No network, Cloudflare, or live player data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {isolatedFirstGroundClear} from './world63-isolated-first-placement.mjs';
import {independentIsolatedClockEnv,isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {IndependentLakeOwner} from './world63-independent-lake-owner.mjs';
import {hash} from './worker.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {fleet} from '../../site/city2d-apricot-network.js';
import {flows,roadVehicleFootprint,occupiedLanding,createRoadClearance,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';

const cfg={domain:'qa-isolated-lake-scenario-proof',uid:'qa-isolated-lake-scenario-user',cid:'qa-isolated-lake-scenario-life',
 worldMs:1802480205842,revision:3,createdAt:'2026-12-23T00:00:00Z'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const wall="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
const type='OFFLINE_QA_SCENARIO_START_NOT_BIRTH_NOT_TRAVEL';
const bodyOf=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',level:'surface'});
function nearbyBodies(g,p,frame){
 const tiles=new Map();
 for(const dx of [-320,0,320])for(const dy of [-320,0,320]){
  const z=g.world.at(p.x+dx,p.y+dy);if(!z)return null;tiles.set(z.key,z)
 }
 const buses=fleet(g.table,frame.motionMs,g.world.busGroundRevision()).map(bodyOf);
 if(buses.length!==g.ids.length)return null;
 const ambient=[...tiles.values()].flatMap(t=>flows(t,frame.motionMs));
 const lanes=createRoadClearance()(ambient,buses,frame.motionMs,bodyOf,null,g.world);
 const bodies=buses.concat(ambient.map(bodyOf),lanes.map(bodyOf));
 return bodies.every(b=>[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>0&&b.halfWidth>0)?bodies:null
}
function candidate(g){
 const [cx,cy,rx,ry]=parkLakeSurface,x=(coreI+1)*width+cx,y=streetTop(coreJ+1)+cy,park=g.world.at(x,y);
 assert.equal(park.lake,true);
 // Find a dry cardinal shoreline start 2..8 units from the actual painted
 // water, with an obstacle-free cardinal segment into the shallows.
 for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
  for(let offset=2;offset<=8;offset++){
   const r=dx?rx:ry,p={x:x+dx*(r+offset),y:y+dy*(r+offset)},d={x:p.x-dx*(offset+4),y:p.y-dy*(offset+4)};
   if(g.world.at(p.x,p.y)!==park||lakeFooting(park,p.x,p.y)||blocker('street',p.x,p.y,g.world,true)||
      pedestrianRoadPlace(park,p.x,p.y)||lakeFooting(park,d.x,d.y)?.kind!=='shore')continue;
   if(Array.from({length:offset+5},(_,i)=>!blocker('street',p.x-dx*i,p.y-dy*i,g.world,true,true)).every(Boolean))
    return {p,d,direction:dy===1?'north':dy===-1?'south':dx===1?'west':'east'};
  }
 }
 return null
}
test('explicit fresh isolated QA scene, not ordinary birth or travel: real registered role + verified dry shoreline + same D1 clock first-foot atomic gate',async t=>{
 const seed=await buildIsolatedBootstrap(cfg),db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');
 t.after(()=>{db.close();reg.close()});db.exec(seed.simulation);reg.exec(seed.registry);
 db.exec(readFileSync(new URL('./world63-isolated-independent-clock.sql',import.meta.url),'utf8'));
 const sim=fixtureDB(db),g=declaredIsolatedRoster(await readMunicipalRoadGround(sim));
 const chosen=candidate(g);assert.ok(chosen,'actual dry lake scenario origin');
 const {p,d,direction}=chosen;
 assert.equal(isolatedFirstGroundClear(g.world,g.table,p),false,'ordinary birth gate must remain closed here');
 const origin=()=>db.prepare('SELECT * FROM world63_birth_motion_origin').get(),before=origin();
 assert.deepEqual([before.x,before.y],[7948180,8328836]);
 assert.ok(before.registration);
 const foot=()=>db.prepare('SELECT * FROM world63_bus_motion').get();assert.equal(foot(),undefined);
 const person=()=>db.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body,priorBody=person();
 assert.deepEqual([JSON.parse(priorBody).health,JSON.parse(priorBody).vitals.natural],[100,30]);
 const digest=await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',g.world.busGroundRevision(),apricotLines,apricotTiming]));
 const registry=fixtureDB(reg);
 const raw={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,WORLD63_ISOLATED_SCENE_DB:registry,
  WORLD63_ISOLATED_SCENE_DOMAIN:cfg.domain,WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:cfg.worldMs+15000,motionMs:10000,serverMs:Date.now()+377,paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',
  WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1'};
 const env=independentIsolatedClockEnv(raw),clock=env[isolatedD1ClockAuthority];
 // Proof-only relation deliberately impossible to confuse with birth origin.
 // Deployment would need independent operator approval, reviewed migration,
 // immutable manifest with exact scope and first-use audit, no public route.
 db.exec(`CREATE TABLE offline_qa_scenario_receipt(
  id TEXT PRIMARY KEY CHECK(id LIKE 'offline-proof-scenario:%'), provenance TEXT NOT NULL,
  domain TEXT NOT NULL,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
  epoch TEXT NOT NULL,topology TEXT NOT NULL,revision INTEGER NOT NULL,world_version INTEGER NOT NULL,registration TEXT NOT NULL,
  x INTEGER NOT NULL,y INTEGER NOT NULL,sample_id TEXT NOT NULL,motion_ms INTEGER NOT NULL,world_ms INTEGER NOT NULL,
  sampled_wall INTEGER NOT NULL,committed_wall INTEGER NOT NULL CHECK(committed_wall BETWEEN sampled_wall AND sampled_wall+100),
  UNIQUE(uid,cid,generation,epoch)) STRICT;
 CREATE TRIGGER offline_qa_scenario_immutable_update BEFORE UPDATE ON offline_qa_scenario_receipt
 BEGIN SELECT RAISE(ABORT,'immutable proof');END;
 CREATE TRIGGER offline_qa_scenario_immutable_delete BEFORE DELETE ON offline_qa_scenario_receipt
 BEGIN SELECT RAISE(ABORT,'immutable proof');END;
 CREATE TRIGGER offline_qa_scenario_first_foot AFTER INSERT ON offline_qa_scenario_receipt BEGIN
 INSERT INTO world63_bus_motion VALUES(NEW.uid,NEW.cid,NEW.generation,NEW.epoch,NEW.topology,NEW.revision,
  0,NEW.id,NEW.world_ms,NEW.motion_ms,NEW.x,NEW.y,NULL);
 END;`);
 const head=db.prepare("SELECT version,json_extract(body,'$.works') works FROM society_world WHERE singleton=1").get();
 function commit(frame){
  const proof=frame.d1Proof;
  return db.prepare(`WITH writer AS MATERIALIZED(SELECT ${wall} AS at)
   INSERT INTO offline_qa_scenario_receipt SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,writer.at FROM writer
   JOIN isolated_clock_physical_sample s ON s.singleton=1 AND s.sample_id=? AND s.wall_ms=? AND s.motion_ms=? AND s.world_ms=?
   JOIN isolated_clock_anchor a ON a.singleton=1 AND s.domain=a.domain AND s.epoch=a.epoch AND s.revision=a.revision
   JOIN isolated_motion_identity i ON i.singleton=1 AND i.domain=a.domain AND i.uid=? AND i.cid=? AND i.generation=1
   JOIN world63_birth_motion_origin b ON b.uid=i.uid AND b.cid=i.cid AND b.world_epoch=a.epoch AND b.registration=?
   JOIN society_world w ON w.singleton=1 AND w.version=? AND json_extract(w.body,'$.works') IS ?
   JOIN society_entities person ON person.kind='people' AND person.entity_id=i.uid AND person.body=? AND person.revision<=w.version
   WHERE s.domain=? AND s.epoch=? AND s.revision=? AND writer.at BETWEEN s.wall_ms AND s.wall_ms+100
   AND s.motion_ms=a.anchor_motion_ms+s.wall_ms-a.anchor_wall_ms
   AND s.world_ms=a.anchor_world_ms+CAST((s.wall_ms-a.anchor_wall_ms)*a.rate AS INTEGER)
   AND (SELECT count(*) FROM users)=1 AND (SELECT count(*) FROM society_entities WHERE kind='people')=1
   AND NOT EXISTS(SELECT 1 FROM shop_admins) AND NOT EXISTS(SELECT 1 FROM world63_bus_motion)
   AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides)
   AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=i.uid)
   AND NOT EXISTS(SELECT 1 FROM sessions) AND NOT EXISTS(SELECT 1 FROM isolated_login_grants)
   AND NOT EXISTS(SELECT 1 FROM users WHERE balance<>0)
   AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE deposit<>0 OR frozen<>0)
   AND NOT EXISTS(SELECT 1 FROM wallet_ledger) AND NOT EXISTS(SELECT 1 FROM bank_events)
   AND NOT EXISTS(SELECT 1 FROM orders)
   AND NOT EXISTS(SELECT 1 FROM offline_qa_scenario_receipt)
   AND COALESCE(json_type(w.body,'$.assemblies'),'array')='array'
   AND COALESCE(json_array_length(w.body,'$.assemblies'),0)=0
   AND COALESCE(json_type(w.body,'$.couriers'),'array')='array'
   AND COALESCE(json_array_length(w.body,'$.couriers'),0)=0
   RETURNING id,committed_wall-sampled_wall AS elapsed`).get(
   'offline-proof-scenario:'+crypto.randomUUID(),type,cfg.domain,cfg.uid,cfg.cid,1,before.world_epoch,digest,frame.revision,
   head.version,before.registration,p.x,p.y,proof.sampleId,frame.motionMs,frame.worldMs,frame.serverMs,
   proof.sampleId,frame.serverMs,frame.motionMs,frame.worldMs,cfg.uid,cfg.cid,before.registration,head.version,head.works,priorBody,
   cfg.domain,before.world_epoch,frame.revision)
 }
 let frame=await clock.samplePhysical();assert.ok(frame?.d1Proof);
 let bodies=nearbyBodies(g,p,frame);assert.ok(bodies&&!occupiedLanding(bodies,p.x,p.y)&&!pedestrianVehicleBlocked(bodies,p.x,p.y,d.x,d.y));
 await pause(140);assert.equal(commit(frame),undefined,'late scenario start rejected atomically');assert.equal(foot(),undefined);
 frame=await clock.samplePhysical();assert.ok(frame?.d1Proof);
 db.prepare('UPDATE users SET balance=1 WHERE id=?').run(cfg.uid);
 assert.equal(commit(frame),undefined,'nonempty wallet disallowed even on new role');assert.equal(foot(),undefined);
 db.prepare('UPDATE users SET balance=0 WHERE id=?').run(cfg.uid);
 frame=await clock.samplePhysical();assert.ok(frame?.d1Proof);
 bodies=nearbyBodies(g,p,frame);assert.ok(bodies&&!occupiedLanding(bodies,p.x,p.y)&&!pedestrianVehicleBlocked(bodies,p.x,p.y,d.x,d.y));
 const accepted=commit(frame);assert.ok(accepted,'timely physical scenario start');
 assert.ok(accepted.elapsed>=0&&accepted.elapsed<=100);
 assert.equal(foot().receipt,accepted.id);assert.deepEqual([foot().seq,foot().x,foot().y],[0,p.x,p.y]);
 assert.equal(commit(await clock.samplePhysical()),undefined,'not reusable for an existing foot');
 assert.deepEqual(origin(),before,'actual birth home and enrollment remain unchanged');
 assert.equal(person(),priorBody,'no life/asset modification at scene start');
 assert.equal(db.prepare('SELECT provenance FROM offline_qa_scenario_receipt').get().provenance,type);
 // Prove that the ordinary existing lake handler reads the server-confirmed
 // scenario foot and can naturally move into its shallows, not a public save.
 const token=crypto.randomUUID();
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hash(token),cfg.uid,'2099-01-01','');
 const jobs=[],ctx={storage:{async getAlarm(){return null},async setAlarm(){},async deleteAlarm(){}},waitUntil:p=>jobs.push(p)};
 const owner=new IndependentLakeOwner(ctx,env),url='https://isolated-motion.internal/api/world/world63/lake';
 const call=(msg=null)=>owner.fetch(new Request(url,{headers:{cookie:'__Host-xile_session='+token,'content-type':'application/json',
  origin:'https://isolated-motion.internal','X-Xile-Map-Mode':'national-63'},...(msg?{method:'POST',body:JSON.stringify(msg)}:{})}));
 const status=await(await call()).json();assert.equal(status.zone,'dry');assert.equal(status.sequence,0);
 let entered=false;
 for(let run=0;run<3&&!entered;run++){
  const start=await call({op:'steer',direction,sequence:foot().seq});assert.equal(start.status,202);
  for(let n=0;n<30;n++){
   await pause(140);
   const z=foot();if(lakeFooting(g.world.at(z.x,z.y),z.x,z.y)?.kind==='shore'){entered=true;break}
   if(!owner.lakeRun)break
  }
  for(let n=0;n<20&&owner.lakeRun;n++){if((await call({op:'disconnect',sequence:foot().seq})).status===200)break;await pause(60)}
  await jobs.at(-1)
 }
 assert.equal(entered,true);assert.deepEqual(origin(),before);assert.equal(person(),priorBody);
 t.diagnostic(JSON.stringify({provenance:type,actualBirth:[before.x,before.y],separateDryScenario:[p.x,p.y],shoreDirection:direction,
  localPhysicalCommitMs:accepted.elapsed,actualLocalShoreFoot:[foot().x,foot().y]}));
});
