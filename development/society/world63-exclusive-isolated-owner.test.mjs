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
import {hash} from './worker.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {ExclusiveIsolatedMotionOwner,declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {regionalMotionPath} from './world63-regional-motion-owner.mjs';
import {lakePath} from './world63-regional-lake-owner.mjs';
import {openPrivateMotionPilot} from '../../site/city2d-confirmed-bus.js';

const delay=ms=>new Promise(r=>setTimeout(r,ms));
const ddl=name=>readFileSync(new URL(name,import.meta.url),'utf8');
async function setup(t,traffic=false){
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
 const roads=await readMunicipalRoadGround(sim.XILE_DB),roster=declaredIsolatedRoster(roads);
 if(traffic){
  const body={x:7947000,y:8328800,c:1,s:0,halfLength:30,halfWidth:14,level:'surface'};
  const {epoch,signature:groundSignature}=roads;
  const start=apricotTiming[6].offset+apricotTiming[6].period+766901-75000;
  const arrival=apricotTiming[6].offset+apricotTiming[6].period+919071;
  roster.roster.push({id:'alarm-car',kind:'vehicle',epoch,groundSignature,body:{...body,y:body.y+160},
    segment:{start:arrival-1000,end:arrival+9000,dx:60,dy:0}},
   {id:'qa-car',kind:'vehicle',epoch,groundSignature,body,segment:{start,end:start+1600,dx:80,dy:0}},
   {id:'qa-barrier',kind:'closure',epoch,groundSignature,body:{...body,x:body.x+200}});
 }
 reg.prepare('INSERT INTO isolated_scene_manifest VALUES(1,?,?,?)').run(domain,'apricot-north-exclusive-v1',JSON.stringify(roster.roster));
 reg.exec('INSERT INTO isolated_scene_head VALUES(1,0,NULL)');
 const registry={prepare(q){const st=reg.prepare(q);return {first:()=>st.get(),bind(...a){return {first:()=>st.get(...a)}}}}};
 const outer={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim.XILE_DB,
  WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCENE_DOMAIN:domain,WORLD_CLOCK:sim.WORLD_CLOCK};
 if(traffic)outer.WORLD63_ISOLATED_TRAFFIC='manifest-v1';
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
test('actual exclusive registry + existing owner: true birth, 172 steps, same seat, alarm alighting, repeat/restart',async t=>{
 const f=await setup(t,true),{db,player}=f;
 db.exec(`CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 db.exec('CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,current_json TEXT)');
 db.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8'));
 const registration={op:'confirm',choice:{state:0,city:0,ward:5},members:[],stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const layout=fileURLToPath(new URL('../../tools/city2d-birth-layouts.mjs',import.meta.url));
 const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layout],{encoding:'utf8'}));
 const home=await(await enrollBirth(f.sim,player.id,registration,addresses.map(a=>a.slice(0,6)),{index:addresses.map(a=>a[6]),plans})).json();
 assert.deepEqual([home.home.x,home.home.y],[7948180,8328836]);
 const policy=apricotTiming[6],route=apricotLines[6].runs[5].key,opens=policy.offset+policy.period+766901,arrival=policy.offset+policy.period+919071;
 const call=async m=>(await f.call(m)).json();
 f.time(opens-75000);assert.equal((await f.call(null,f.outsider)).status,403);
 assert.equal((await call({op:'place'})).ok,true);
 // No rider yet. A durable wake must move the registered car even if the
 // page closes and the original owner instance disappears.
 assert.ok(f.storage.at);
 f.restart();
 f.time(opens-74800);
 await f.alarm();
 const unattended=f.record();
 assert.equal(unattended.key.motionMs,opens-74800);
 assert.equal(unattended.states.find(s=>s.id==='qa-car').body.x,7947010);
 assert.equal(unattended.ownerEvidence.lease,null);
 assert.ok(f.storage.at);
 let seq=0;
 for(const [direction,n] of [['east',40],['south',92],['east',21],['south',5],['east',2],['south',3],['east',3],['south',1],['east',5]]){
  for(let i=0;i<n;i++){f.time(opens-75000+(seq+1)*400);const m={op:'step',direction,sequence:++seq},r=await call(m);
   assert.ok(r.ok,'step '+seq+' '+JSON.stringify(r));
   if(seq===1){
    const car=f.record().states.find(s=>s.id==='qa-car');
    assert.equal(car.state,'moving');assert.equal(car.body.x,7947020);
   }
   if(seq===30){const prev=f.foot();assert.equal((await call(m)).ok,false);f.restart();assert.deepEqual(f.foot(),prev)}
  }
 }
 assert.equal(seq,172);assert.equal(f.record().ownerEvidence.seq,171);
 assert.deepEqual(f.record().ownerEvidence.transit.map(b=>b.id).sort(),f.roster.ids);
 f.time(f.clock.motionMs+400);const standing=await call({op:'wait',route,sequence:seq+1});
 assert.equal(standing.state,'waiting',JSON.stringify(standing));
 const board={op:'board',route,sequence:standing.seq};
 f.time(opens+1500);const first=await call(board);assert.equal(first.doorOpen,false,JSON.stringify(first));
 f.time(f.clock.motionMs+60);const riding=await call(board);assert.equal(riding.state,'riding',JSON.stringify(riding));
 assert.equal((await call(board)).leaseId,riding.leaseId);const seat=f.foot();f.restart();
 const restored=await call(null);assert.equal(restored.leaseId,riding.leaseId);assert.deepEqual(f.foot(),seat);
 // The existing #351 client reads the same owner through its exact contract.
 let clientPose=null;
 const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),createElement:()=>({setAttribute(){}})});
 const container={ownerDocument:doc,replaceChildren(){}};
 const panel=openPrivateMotionPilot({enabled:true,scope:()=>'a'.repeat(64),container,onPosition:s=>clientPose=s,
  request:async(url,options)=>{assert.equal(url,regionalMotionPath);return f.call(options.body?JSON.parse(options.body):null)}});
 assert.ok(await panel.read());assert.equal(clientPose.leaseId,riding.leaseId);panel.close();
 assert.ok(f.storage.at);
 f.time(arrival+2);
 const began=performance.now(),original=f.sim.WORLD_CLOCK.fetch;
 f.sim.WORLD_CLOCK.fetch=()=>{f.time(arrival+2+Math.floor(performance.now()-began));return Response.json(f.clock)};
 await f.alarm();f.sim.WORLD_CLOCK.fetch=original;
 const background=f.record();
 assert.ok(background.key.motionMs>=arrival);
 assert.equal(background.ownerEvidence.lease,riding.leaseId);
 assert.equal(background.states.find(s=>s.id==='qa-car').state,'parked');
 const car=background.states.find(s=>s.id==='alarm-car');
 assert.equal(car.state,'moving');assert.ok(car.body.x>7947000);
 assert.equal(background.states.find(s=>s.id==='qa-barrier').state,'present');
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 await f.alarm();assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 f.time(arrival+3600000);assert.equal((await call(null)).state,'awaiting-exit');
 const end=await call({op:'advance'});assert.equal(end.state,'walking',JSON.stringify(end));assert.equal(f.foot().lease,null);
});
test('same exclusive owner lake rescue, source persists the actual lake receipt, second account closes admission',async t=>{
 const f=await setup(t),epoch=await readWorld63Epoch(f.sim.XILE_DB),digest=await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',f.roster.world.busGroundRevision(),apricotLines,apricotTiming]));
 const x=(coreI+1)*width+420,y=streetTop(coreJ+1)+343;
 f.db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(f.player.id,f.cid,1,
  epoch.request_id+':'+epoch.world_ms,digest,3,0,'fixture:verified-previous-park-foot',f.clock.worldMs,0,x,y);
 f.time(0,50);
 const get=async()=>await (await f.call(null,f.player,lakePath)).json();
 assert.equal((await get()).zone,'deep');
 assert.equal((await f.call({op:'steer',direction:'hold',sequence:0},f.player,lakePath)).status,202);
 let last=0,minimum=6,done=null;
 for(let n=0;n<98;n++){
  f.time(f.clock.motionMs+150,50);
  for(let i=0;i<100&&f.foot().seq===last;i++)await delay(20);
  const p=f.foot();assert.equal(p.seq,last+1);last=p.seq;
  const s=await get();assert.ok(s.condition.health.value>=1);minimum=Math.min(minimum,s.condition.health.value);
  if(!s.running){done=s;break}
 }
 await f.jobs.at(-1);assert.equal(minimum,1);assert.equal(done?.reason,'ashore');
 assert.ok(f.record().ownerEvidence.receipt.startsWith('lake:'));
 const foot=f.foot(),hp=done.condition.health.value;f.restart();
 assert.equal((await get()).condition.health.value,hp);assert.deepEqual(f.foot(),foot);
 f.time(f.clock.motionMs+150,50);assert.equal((await f.call({op:'help',sequence:foot.seq},f.player,lakePath)).status,409);
 // A second real account in a separate database cannot authenticate. An
 // accidentally enrolled additional account in the private world closes it.
 assert.equal((await f.call(null,f.outsider,lakePath)).status,403);
 f.db.prepare('INSERT INTO shop_admins VALUES(?)').run(f.player.id);
 assert.equal((await f.call(null,f.player,lakePath)).status,404);
 f.db.prepare('DELETE FROM shop_admins WHERE uid=?').run(f.player.id);
 await guest(f.db);
 assert.equal((await f.call(null,f.player,lakePath)).status,404);
});
