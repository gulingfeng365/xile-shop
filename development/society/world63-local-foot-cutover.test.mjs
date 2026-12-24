import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {ExclusiveIsolatedMotionOwner,declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {createExclusiveLocalFootAdapter,withRetiredLocalFootGate} from './world63-local-foot-cutover.mjs';
import {localFootScopeKey} from './world63-local-foot-journal.mjs';
import {regionalMotionPath} from './world63-regional-motion-owner.mjs';

const ddl=name=>readFileSync(new URL(name,import.meta.url),'utf8');
async function setup(t){
 const simDir=mkdtempSync(join(tmpdir(),'isolated-cutover-sim-'));
 const sim=sandbox(join(simDir,'simulation.sqlite')),other=sandbox();t.after(()=>{sim.db.close();other.db.close();rmSync(simDir,{recursive:true,force:true})});const {db}=sim;
 const player=await guest(db),outsider=await guest(other.db),cid='single-pilot',domain='owned-qa-domain';
 const start=1802480205842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(sim,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec('CREATE TABLE shop_admins(uid)');db.exec(ddl('./world63-bus-motion.sql'));db.exec(ddl('./world63-exclusive-isolated-motion.sql'));
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(player.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(sim,{worldMs:start,revision:1})).ok);
 const {state,version,previous}=await readState(sim.XILE_DB);Object.assign(state.people[player.id],{cid,generation:1,health:6,vitals:{natural:4}});
 await sim.XILE_DB.batch(writeState(sim.XILE_DB,state,version,previous));
 db.prepare('INSERT INTO isolated_motion_identity VALUES(1,?,?,?,1)').run(domain,player.id,cid);
 const dir=mkdtempSync(join(tmpdir(),'owned-motion-')),path=join(dir,'registry.sqlite');let reg=new DatabaseSync(path);
 t.after(()=>{reg.close();rmSync(dir,{recursive:true,force:true})});
 reg.exec(ddl('./world63-isolated-scene-registry.sql'));
 const roster=declaredIsolatedRoster(await readMunicipalRoadGround(sim.XILE_DB));
 reg.prepare('INSERT INTO isolated_scene_manifest VALUES(1,?,?,?)').run(domain,'apricot-north-exclusive-v1',JSON.stringify(roster.roster));
 reg.exec('INSERT INTO isolated_scene_head VALUES(1,0,NULL)');
 const registry={prepare(q){const st=reg.prepare(q);return {first:()=>st.get(),bind(...a){return {first:()=>st.get(...a)}}}}};
 const outer={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim.XILE_DB,
  WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCENE_DOMAIN:domain,WORLD_CLOCK:sim.WORLD_CLOCK};
 const jobs=[],storage={at:null,async getAlarm(){return this.at},async setAlarm(v){this.at=v},async deleteAlarm(){this.at=null}};
 const ctx={storage,waitUntil:p=>jobs.push(p)};
 let owner=new ExclusiveIsolatedMotionOwner(ctx,outer);
 const call=async(msg,p=player,path=regionalMotionPath)=>owner.fetch(new Request('https://isolated-motion.internal'+path,{
  method:msg?'POST':'GET',headers:{cookie:'__Host-xile_session='+p.token,'content-type':'application/json',
   origin:'https://isolated-motion.internal','X-Xile-Map-Mode':'national-63'},body:msg?JSON.stringify(msg):undefined}));
 const time=(ms,rate=1.5)=>Object.assign(clock,{motionMs:ms,worldMs:start+Math.floor(ms*rate),protocol:'world63-dual-phase-v1',paused:false,rate,revision:3});
 const record=()=>JSON.parse(reg.prepare('SELECT frame FROM isolated_scene_head').get().frame);
 const restart=()=>{reg.close();reg=new DatabaseSync(path);owner=new ExclusiveIsolatedMotionOwner(ctx,outer)};
 const foot=()=>db.prepare('SELECT * FROM world63_bus_motion WHERE uid=?').get(player.id);
 return {sim,db,player,outsider,clock,outer,call,time,record,restart,foot,jobs,storage,roster,cid,alarm:()=>owner.alarm()};
}

test('actual birth enrollment and #380 placement: seal legacy writes, restart interrupted activation, keep real local head and never reimport stale D1',async t=>{
 const f=await setup(t),{db,player}=f;
 db.exec(`CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 const registration={op:'confirm',choice:{state:0,city:0,ward:5},members:[],stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const layout=fileURLToPath(new URL('../../tools/city2d-birth-layouts.mjs',import.meta.url));
 const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layout],{encoding:'utf8'}));
 const home=await(await enrollBirth(f.sim,player.id,registration,addresses.map(a=>a.slice(0,6)),{index:addresses.map(a=>a[6]),plans})).json();
 assert.deepEqual([home.home.x,home.home.y],[7948180,8328836]);
 const policy=apricotTiming[6],opens=policy.offset+policy.period+766901;f.time(opens-75000);
 const placed=await f.call({op:'place'});assert.equal(placed.status,200);
 const prior=f.foot();assert.deepEqual([prior.seq,prior.x,prior.y],[0,7948180,8328836]);
 db.exec(ddl('./world63-local-foot-cutover.sql'));
 const scope={domain:f.outer.WORLD63_ISOLATED_SCENE_DOMAIN,owner:'actual-named-fixture-object',uid:prior.uid,
 cid:prior.cid,generation:prior.generation,worldEpoch:prior.world_epoch,topologyVersion:prior.topology,fence:'private-cutover-1'};
 const dir=mkdtempSync(join(tmpdir(),'isolated-local-do-')),path=join(dir,'durable.sqlite');
 let local=new DatabaseSync(path);const replica=new DatabaseSync(join(dir,'checkpoint.sqlite'));
 t.after(()=>{local.close();replica.close();rmSync(dir,{recursive:true,force:true})});
 replica.exec(ddl('./world63-local-foot-checkpoint.sql'));
 replica.prepare('INSERT INTO local_motion_checkpoint_scope VALUES(1,?)').run(localFootScopeKey(scope));
 const storage={sql:{exec(sql,...args){const st=local.prepare(sql);return st.columns().length?st.all(...args):(st.run(...args),[])}},
  transactionSync(fn){local.exec('BEGIN IMMEDIATE');try{const r=fn();local.exec('COMMIT');return r}catch(e){local.exec('ROLLBACK');throw e}}};
 let simCalls=0,offline=false,loseActivate=false,replicaCalls=0;
 const binding=(conn,isSim)=>({prepare(sql){
  if(isSim){simCalls++;if(offline)throw Error('D1 unavailable')}else replicaCalls++;
  const st=conn.prepare(sql);
  return {bind(...args){return {async first(){return st.get(...args)},async run(){st.run(...args);
    if(isSim&&loseActivate&&sql.startsWith('UPDATE isolated_local_foot_cutover')){loseActivate=false;throw Error('lost activate ack')}}}},
   async first(){return st.get()},async run(){return st.run()}};
 }});
 const env={WORLD63_PRIVATE_SIM_DB:binding(db,true),WORLD63_LOCAL_FOOT_CHECKPOINT_DB:binding(replica,false),
  WORLD63_ISOLATED_SCENE_DOMAIN:scope.domain,WORLD63_LOCAL_FOOT_FENCE:scope.fence,
  WORLD63_LOCAL_FOOT_ROLLOUT:'exclusive-local-foot-v1',WORLD63_LOCAL_FOOT_LEGACY_ROUTES:'closed-v1'};
 const world=f.roster.world,ctx={id:{toString:()=>scope.owner},storage};let wall=10000,motion=prior.motion_ms;
 const observe=({foot})=>({source:'local-owner-scene-v1',scope:localFootScopeKey(scope),actor:{uid:scope.uid,cid:scope.cid,generation:1,worldEpoch:scope.worldEpoch},
  actorActive:true,fence:scope.fence,sequence:foot.sequence,receipt:foot.receipt,worldVersion:foot.worldVersion,groundRevision:world.busGroundRevision(),
  sampledWallMs:wall,clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:prior.revision,
    motionMs:motion,worldMs:prior.world_ms+Math.floor((motion-prior.motion_ms)*1.5)},
  coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},bodies:[]});
 const create=()=>createExclusiveLocalFootAdapter(ctx,env,{scope,world,observe,now:()=>wall});
 let owner=create();assert.ok(owner);
 assert.equal(createExclusiveLocalFootAdapter(ctx,{...env,XILE_DB:{}},{scope,world,observe}),null);
 // Gate denies old reads/alarms as soon as remote seal is durable.
 let oldReads=0,oldAlarms=0;
 const gate=withRetiredLocalFootGate({fetch(){oldReads++;return Response.json({ok:true})},alarm(){oldAlarms++}},env.WORLD63_PRIVATE_SIM_DB);
 assert.equal((await gate.fetch(new Request('https://isolated-motion.internal/old'))).status,200);
 // A partially installed fence cannot seal any old state.
 const trigger='local_cutover_world63_bus_motion_update';
 const savedTrigger=db.prepare('SELECT sql FROM sqlite_master WHERE type=\'trigger\' AND name=?').get(trigger).sql;
 db.exec('DROP TRIGGER '+trigger);
 assert.equal((await owner.activate()).code,'legacy-fence-schema-incomplete');
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_local_foot_cutover').get().n,0);db.exec(savedTrigger);
 // An advanced old position must not be imported when there is no seal.
 db.prepare('UPDATE world63_bus_motion SET seq=1').run();
 assert.equal((await owner.activate()).code,'legacy-cutover-unproven');
 db.prepare('UPDATE world63_bus_motion SET seq=0').run();
 // A committed remote activation whose response is lost must be recoverable
 // without another placement or any step before the local ready bit.
 loseActivate=true;assert.equal((await owner.activate()).code,'cutover-unavailable');
 assert.equal(db.prepare('SELECT phase FROM isolated_local_foot_cutover').get().phase,'active');
 assert.equal(owner.read().code,'owner-not-active');
 assert.throws(()=>db.prepare('UPDATE world63_bus_motion SET x=x+12').run(),/local-foot-authority/);
 assert.throws(()=>db.prepare("UPDATE society_entities SET body=json_set(body,'$.health',1) WHERE kind='people'").run(),/local-foot-authority/);
 assert.throws(()=>db.prepare('UPDATE society_world SET version=version+1').run(),/local-foot-authority/);
 assert.equal((await gate.fetch(new Request('https://isolated-motion.internal/old'))).status,409);await gate.alarm();
 assert.deepEqual([oldReads,oldAlarms],[1,0]);
 local.close();local=new DatabaseSync(path);owner=create();const activated=await owner.activate();assert.ok(activated.ok,JSON.stringify(activated));
 assert.deepEqual([activated.foot.receipt,activated.foot.sequence,activated.foot.x,activated.foot.y],[prior.receipt,0,prior.x,prior.y]);
 const actor={uid:scope.uid,cid:scope.cid,generation:1,worldEpoch:scope.worldEpoch},calls=simCalls,oldReplicaCalls=replicaCalls;
 offline=true;wall+=400;motion+=400;
 const one=owner.step(actor,{sequence:1,direction:'east',requestId:'request-1'});assert.ok(one.ok,JSON.stringify(one));
 assert.equal(one.foot.x,prior.x+12);
 local.close();local=new DatabaseSync(path);owner=create();
 assert.deepEqual(owner.read().foot,one.foot);assert.equal((await owner.activate()).foot.sequence,1);
 assert.equal(owner.step(actor,{sequence:1,direction:'east',requestId:'request-1'}).replayed,true);
 assert.equal(simCalls,calls);assert.equal(replicaCalls,oldReplicaCalls);
 assert.deepEqual(await owner.flush(),{ok:true,sent:2,pending:false});
 assert.equal(db.prepare('SELECT seq FROM world63_bus_motion').get().seq,0);
 assert.equal(replica.prepare('SELECT max(sequence) n FROM local_motion_checkpoint').get().n,1);
 // Missing/lost local database must not restore the immutable D1 birth
 // entry. Preserve the previous file as the only valid recovery source.
 offline=false;local.close();local=new DatabaseSync(join(dir,'lost-local.sqlite'));owner=create();
 assert.equal((await owner.activate()).code,'local-authority-lost');
 assert.equal(owner.read().code,'owner-not-active');
 local.close();local=new DatabaseSync(path);owner=create();assert.equal(owner.read().foot.sequence,1);
});
