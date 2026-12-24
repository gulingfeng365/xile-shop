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
import {regionalMotionPath} from './world63-regional-motion-owner.mjs';

const ddl=name=>readFileSync(new URL(name,import.meta.url),'utf8');
async function setup(t){
 const sim=sandbox(),other=sandbox();t.after(()=>{sim.db.close();other.db.close()});const {db}=sim;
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
test('real remote-style latency with advancing authoritative dual clock, full first scene',async t=>{
 const f=await setup(t),{db,player}=f;
 db.exec(`CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 const registration={op:'confirm',choice:{state:0,city:0,ward:5},members:[],stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const layout=fileURLToPath(new URL('../../tools/city2d-birth-layouts.mjs',import.meta.url));
 const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layout],{encoding:'utf8'}));
 const home=await(await enrollBirth(f.sim,player.id,registration,addresses.map(a=>a.slice(0,6)),{index:addresses.map(a=>a[6]),plans})).json();
 assert.deepEqual([home.home.x,home.home.y],[7948180,8328836]);
 const policy=apricotTiming[6],opens=policy.offset+policy.period+766901;
 f.time(opens-75000);
 assert.equal((await f.call(null)).status,409); // warm real owner, no physical frame
 const bump=ms=>f.time(f.clock.motionMs+ms);
 const delayMs=20;
 function delayDb(db,tag){
  const original=db.prepare.bind(db);
  db.prepare=(sql)=>{
   const wrap=st=>new Proxy(st,{get(target,key){
    if(key==='bind')return (...args)=>wrap(target.bind(...args));
    if(['first','all','run'].includes(key))return (...args)=>{bump(delayMs);return target[key](...args)};
    return Reflect.get(target,key);
   }});
   return wrap(original(sql));
  }
 }
 delayDb(f.outer.WORLD63_PRIVATE_SIM_DB,'SIM');
 delayDb(f.outer.WORLD63_ISOLATED_SCENE_DB,'REG');
 f.sim.WORLD_CLOCK.fetch=()=>{bump(10);return Response.json(f.clock)};
 const response=await f.call({op:'place'}),body=await response.json();
 assert.equal(response.status,200);assert.equal(body.ok,true);
 assert.deepEqual([f.foot().seq,f.foot().x,f.foot().y],[0,7948180,8328836]);
 assert.equal(f.record(),null);
 const duplicate=await f.call({op:'place'});assert.equal(duplicate.status,409);
 assert.equal(f.foot().seq,0);assert.equal(f.record(),null);
});
