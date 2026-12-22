import {headway} from '../../site/city2d-apricot-network.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';



import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {serverCityFleet} from './world63-bus-fleet.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
for(const mode of ['present','away','missed','blocked'])test(mode+' R357 committed fleet door frames use actual right door, traffic, motion phase and database fences',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));

 const [player,other]=await Promise.all([guest(db),guest(db)]);
 const reopened={id:player.id,token:crypto.randomUUID()};
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopened.token),player.id);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const req=(p=player)=>new Request('https://fixture.invalid/open-world?cid=wrong&uid='+other.id,{headers:{Cookie:p?'__Host-xile_session='+p.token:''}});
 const line=apricotLines[5],key=line.runs[0].key;
 const policy=apricotTiming[5],base=policy.offset+policy.period;
 const time=motionMs=>Object.assign(clock,{motionMs,worldMs:start+Math.floor(motionMs*1.5),
  protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3});
 time(base+2000);
 const extra=Array.from({length:34},(_,i)=>'v-city:'+(i+3));
 let patch={occupiedSeats:extra},versionNo=1;
 let interrupt=null;
 const readSurface=f=>{
  if(interrupt)interrupt(f);
  return {complete:true,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true},occupiedSeats:[],epoch:f.epoch.id+':'+f.epoch.at,revision:f.clock.revision,
  worldVersion:f.expectedVersion,motionMs:f.clock.motionMs,version:versionNo,bodies:[],...patch}};
 const api=serverCityFleet({world:w,db:env.XILE_DB,numbers:[6],readSurface});
 db.exec(`CREATE TABLE shop_admins(uid);
 CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 const registration={op:'confirm',choice:{state:0,city:0,ward:0},members:[],
  stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const users=[player,other];
 time(base+1500);
 for(const [i,p] of users.entries()){
  const catalog=[[0,0,10+i,401,7898657+(i?12:-12),8364445]];
  assert.equal((await enrollBirth(env,p.id,registration,catalog)).status,200);
  if(mode==='blocked'&&i===0){
   interrupt=()=>{clock.paused=true;clock.rate=0};
   assert.equal((await api.place(req(p),env)).ok,false,'a paused world cannot commit placement');
   assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_motion').get().n,0);
   interrupt=null;time(base+1500)
  }
  assert.equal((await api.place(req(p),env)).ok,true);
 }
 time(base+1900);
 for(const [i,p] of users.entries()){
  if(mode==='blocked'&&i===0){
   const token=await hash(reopened.token);
   interrupt=()=>db.prepare('DELETE FROM sessions WHERE token_hash=?').run(token);
   assert.equal((await api.step(req(reopened),env,{sequence:1,direction:'east'})).ok,false);
   assert.equal(db.prepare('SELECT seq FROM world63_bus_motion WHERE uid=?').get(p.id).seq,0);
   interrupt=null;
   db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(token,p.id)
  }
  const step=await api.step(req(p),env,{sequence:1,direction:i?'west':'east'});
  assert.equal(step.ok,true,JSON.stringify(step));
 }
 time(base+2000);
 const capture=()=>api.capture(req(),env,key);
 const read=()=>api.read(req(reopened),env,key);
 assert.equal((await api.capture(req(),env,{...clock,key,atStop:'杏花北苑',doorOpen:true})).ok,false);
 assert.equal((await api.capture(req(),env,'apricot-north-bus:06')).ok,false);
 assert.equal((await api.capture(req(null),env,key)).ok,false);
 assert.equal((await read()).ok,false);
 const initial=await capture();
 assert.equal(initial.safe,true,JSON.stringify(initial));
 assert.equal(initial.doorOpen,false);
 assert.equal(initial.atStop,'杏花北苑');
 assert.equal(initial.nextStop,'朱雀北苑');
 assert.equal(initial.vehicleId,line.key);
 assert.equal(initial.cycle,1);
 assert.deepEqual(await read(),initial);
 time(base+2039);
 assert.equal((await capture()).doorOpen,false);
 time(base+2040);
 assert.equal((await read()).ok,false);
 const open=await capture();
 assert.equal(open.speed,0);
 assert.equal(open.doorOpen,true);
 assert.deepEqual(await read(),open);
 assert.deepEqual(await capture(),open);
 const layout=JSON.parse(db.prepare('SELECT body FROM world63_bus_surfaces').get().body).inventory;
 assert.deepEqual([layout.capacity,layout.reserved,layout.seats],[36,1,['v-city:2']]);
 db.exec(`CREATE TRIGGER race_surface BEFORE INSERT ON world63_confirmed_bus_rides
  BEGIN DELETE FROM world63_bus_surfaces; END`);
 assert.equal((await api.board(req(),env,key)).ok,false);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_motion WHERE lease IS NOT NULL').get().n,0);
 db.exec('DROP TRIGGER race_surface');
 if(mode==='blocked'){
  let reads=0;
  interrupt=()=>{if(++reads===2)clock.revision++};
  assert.equal((await api.board(req(),env,key)).ok,false);
  assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
  interrupt=null;time(base+2040)
 }
 const joined=await api.board(req(),env,key);
 assert.ok(joined.ok,JSON.stringify(joined));
 assert.equal((await api.board(req(other),env,key)).ok,false);
 assert.equal((await api.board(req(reopened),env,key)).replay,true);
 assert.equal((await api.release(req(),env)).ok,false);
 time(base+2055);assert.deepEqual(await read(),open);
 patch={bodies:[{x:open.doorX,y:open.doorY,c:1,s:0,halfLength:10,halfWidth:10,level:'surface'}]};
 assert.equal((await read()).ok,false);
 versionNo++;time(base+2090);
 assert.equal((await capture()).doorOpen,false);
 patch={};versionNo++;time(base+2140);
 assert.equal((await capture()).doorOpen,false);
 time(base+2190);assert.equal((await capture()).doorOpen,true);
 time(base+2590);assert.equal((await capture()).doorOpen,false);
 time(base+2640);assert.equal((await capture()).doorOpen,true);
 patch={coverage:{vehicles:true}};assert.equal((await read()).ok,false);
 patch={availableSeats:['client-seat']};assert.equal((await read()).ok,false);
 patch={complete:false};assert.equal((await read()).ok,false);patch={};
 assert.equal((await read()).ok,false);
 time(base+2600);assert.equal((await capture()).ok,false);
 time(base+8000);assert.equal((await capture()).doorOpen,false);
 time(base+10000);const moving=await capture();
 assert.equal(moving.doorOpen,false);assert.notEqual(moving.x,open.x);
 time(base+10040);assert.ok((await capture()).speed>0);
 clock.paused=true;clock.rate=0;assert.equal((await capture()).ok,false);
 time(base+10080);
 patch={motionMs:base+10000};assert.equal((await capture()).ok,false);
 patch={};time(base+13000);
 const ride=await api.resume(req(reopened),env);
 assert.equal(ride.state,'riding');assert.equal(ride.leaseId,joined.leaseId);
 assert.equal(ride.vehicleId,open.vehicleId);assert.notEqual(ride.x,open.x);
 assert.equal((await api.resume(req(other),env)).state,'none');
 const nextKey=line.runs[1].key;
 time(Math.ceil(open.arrivalPhase)+1);
 if(mode==='missed'){
  time(clock.motionMs+20000);
  assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:0,opened:0});
  assert.equal((await api.release(req(reopened),env)).ok,false);
  assert.equal((await api.resume(req(reopened),env)).state,'awaiting-exit');
  assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,0);
  assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_motion WHERE lease IS NOT NULL').get().n,1);
  assert.ok(policy.period>headway);
  time(Math.ceil(open.arrivalPhase)+headway+1);
  assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:0,opened:0});
  time(clock.motionMs+50);
  assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:0,opened:0});
  assert.equal((await api.release(req(reopened),env)).ok,false);
  const back=Math.ceil(open.arrivalPhase)+policy.period+1;
  time(back);
  assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:1,opened:0});
  assert.equal((await api.release(req(reopened),env)).ok,false);
  time(back+50);
  assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:1,opened:1});
  const evidence=db.prepare('SELECT opened_motion_ms FROM world63_bus_arrival_windows').get();
  assert.equal(evidence.opened_motion_ms,back+50);
  time(back+20000);
  interrupt=()=>{clock.paused=true;clock.rate=0};
  assert.equal((await api.release(req(reopened),env)).ok,false);
  assert.equal(db.prepare('SELECT lease FROM world63_bus_motion WHERE uid=?').get(player.id).lease,joined.leaseId);
  interrupt=null;time(clock.motionMs);
  const recovered=await api.release(req(reopened),env);
  assert.equal(recovered.recovered,true,JSON.stringify(recovered));
  assert.equal((await api.release(req(reopened),env)).ok,false);
  assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
  return;
 }
 if(mode==='present'||mode==='blocked'){
 assert.equal((await api.resume(req(),env)).state,'awaiting-exit');
 assert.equal((await api.release(req(),env)).ok,false);
 assert.equal((await api.capture(req(),env,nextKey)).doorOpen,false);
 time(clock.motionMs+50);
 const destination=await api.capture(req(),env,nextKey);
 assert.equal(destination.doorOpen,true,JSON.stringify(destination));
 if(mode==='blocked'){
  // Another person can step onto the curb between capture and delivery.
  const curb=db.prepare('SELECT curb_x x,curb_y y FROM world63_confirmed_bus_rides').get();
  const move=db.prepare('UPDATE world63_bus_motion SET x=?,y=? WHERE uid=? AND lease IS NULL');
  assert.equal(move.run(curb.x+16,curb.y,other.id).changes,1);
  assert.equal((await api.release(req(reopened),env)).ok,false);
  assert.equal((await api.resume(req(),env)).leaseId,joined.leaseId);
  assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides WHERE delivered_motion_ms IS NULL').get().n,1);
  assert.equal(move.run(curb.x+17,curb.y,other.id).changes,1);
  interrupt=()=>{clock.paused=true;clock.rate=0};
  assert.equal((await api.release(req(reopened),env)).ok,false);
  assert.equal(db.prepare('SELECT lease FROM world63_bus_motion WHERE uid=?').get(player.id).lease,joined.leaseId);
  interrupt=null;time(clock.motionMs);
  assert.equal((await api.release(req(),env)).state,'arrived');
  assert.equal((await api.release(req(reopened),env)).ok,false);
  const foot=db.prepare('SELECT x,y,lease FROM world63_bus_motion WHERE uid=?').get(player.id);
  assert.deepEqual([foot.x,foot.y,foot.lease],[curb.x,curb.y,null]);
  return;
 }
 }else{
 // No passenger request between approach and departure.
 assert.equal((await api.observeArrivals({})).ok,false);
 clock.paused=true;clock.rate=0;
 assert.equal((await api.observeArrivals(env)).ok,false);
 time(Math.ceil(open.arrivalPhase)+1);
 assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:1,opened:0});
 const active=api.observeArrivals(env);
 assert.equal((await api.observeArrivals(env)).ok,false);
 assert.equal((await active).opened,0);
 time(clock.motionMs+50);
 patch={complete:false};
 assert.equal((await api.observeArrivals(env)).ok,false);
 patch={};
 assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:1,opened:1});
 assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:0,opened:0});
 }
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_arrival_windows').get().n,1);
 const audit=db.prepare('SELECT capacity,npc,external_count FROM world63_bus_board_evidence').get();
 assert.deepEqual([audit.capacity,audit.npc,audit.external_count],[36,1,34]);
 // Advance far past the real destination window, retaining its original evidence.
 time(clock.motionMs+20000);
 if(mode==='present')assert.equal((await api.capture(req(),env,nextKey)).doorOpen,false);
 assert.deepEqual(await api.observeArrivals(env),{ok:true,sampled:0,opened:0});
 const curb=db.prepare('SELECT curb_x x,curb_y y FROM world63_confirmed_bus_rides').get();
 patch={bodies:[{...curb,c:1,s:0,halfLength:10,halfWidth:10}]};versionNo++;
 assert.equal((await api.release(req(reopened),env)).ok,false);
 patch={};versionNo++;time(clock.motionMs+100);
 const late=await api.release(req(reopened),env);
 assert.equal(late.state,'arrived',JSON.stringify(late));assert.equal(late.recovered,true);
 assert.equal((await api.release(req(),env)).ok,false);
 assert.equal((await api.resume(req(),env)).state,'none');
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,1);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_bus_motion WHERE lease IS NOT NULL').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});

test('all eight R357 dual-direction line surveys compile on the R361 national map',()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const api=serverCityFleet({world:w,db:{},numbers:apricotLines.map(a=>a.number),readSurface:()=>null});
 assert.ok(api);
 assert.equal(apricotLines.reduce((n,line)=>n+line.runs.length*2,0),324);
});
