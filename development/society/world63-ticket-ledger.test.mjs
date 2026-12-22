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
import {ticketLedger} from './world63-ticket-ledger.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
import {createManagedCompany} from './enterprise.mjs';

// Requires the isolated #305 fleet and motion schema. Never runs against D1.
test('confirmed fleet seats post a single reviewed fare and operator receipt atomically',async t=>{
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
 let patch={},versionNo=1;
 const readSurface=f=>({complete:true,epoch:f.epoch.id+':'+f.epoch.at,revision:f.clock.revision,
  worldVersion:f.expectedVersion,motionMs:f.clock.motionMs,version:versionNo,bodies:[],...patch});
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
  assert.equal((await api.place(req(p),env)).ok,true);
 }
 time(base+1900);
 for(const [i,p] of users.entries()){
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
 db.exec(readFileSync(new URL('./world63-ticket-ledger.sql',import.meta.url),'utf8'));
 const ledger=ticketLedger({sessionActor,fleet:api});
 const bank=await guest(db,0);
 const {state:s,version:v,previous:prev}=await readState(env.XILE_DB);
 s.enterprises={company:createManagedCompany({id:'company',owner:other.id,executives:[other.id],approvers:[player.id],
  requireSeparateApprover:true})};
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,v+1,prev));
 const a=await sessionActor(req(),env);
 assert.equal(a.ok,true);
 db.prepare("INSERT INTO bus_route_operators VALUES(?,?,?,?,?,1)").run(a.worldEpoch,line.key,'company',bank.id,'grant');
 const submit=(p,action)=>ledger.tariff(req(p),env,action);
 const offer={op:'propose',line:line.key,amount:1};
 assert.equal((await submit(player,offer)).ok,false);
 assert.equal((await submit(other,{...offer,uid:player.id})).ok,false);
 const pending=await submit(other,offer);assert.equal(pending.ok,true,JSON.stringify(pending));
 const approval={op:'approve',line:line.key,proposal:pending.proposal};
 assert.equal((await submit(other,approval)).ok,false);
 assert.equal((await submit(player,approval)).revision,1);
 assert.equal((await submit(player,approval)).ok,false);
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
 assert.equal((await api.board(req(),env,key)).ok,false);
 assert.equal((await api.board(req(),env,key)).code,'no-inventory');
 patch={availableSeats:['C-01']};
 const get=()=>ledger.quote(req(),env,{route:key});
 const q=await get();assert.equal(q.ok,true,JSON.stringify(q));assert.equal(q.amount,1);
 assert.equal((await get()).quote,q.quote);
 const buy=(p,q,extra={})=>ledger.accept(req(p),env,{route:key,quote:q.quote,...extra});
 assert.equal((await buy(other,q)).ok,false);
 assert.equal((await buy(player,q,{amount:0})).ok,false);
 assert.equal((await buy(player,q,{route:line.runs[1].key})).ok,false);
 const repriced=await submit(other,{...offer,amount:3});
 assert.equal((await submit(player,{...approval,proposal:repriced.proposal})).revision,2);
 assert.equal((await buy(player,q)).ok,false);
 assert.equal((await api.board(req(),env,key)).ok,false);
 const price=await get();assert.equal(price.amount,3);
 const account=p=>db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(p.id).deposit;
 const check=()=>[account(player),account(bank),...['bus_ticket','world63_confirmed_bus_rides',
  'society_receipts WHERE delta<>0','world63_bus_motion WHERE lease IS NOT NULL'].map(k=>db.prepare('SELECT count(*) n FROM '+k).get().n),
  db.prepare("SELECT version FROM society_world").get().version];
 const before=check();
 assert.throws(()=>db.exec("UPDATE bus_route_operators SET payee='wrong'"),/grant-change/);
 assert.throws(()=>db.exec("UPDATE bus_rate_proposals SET amount=1"),/immutable/);
 db.exec("UPDATE bus_route_operators SET enabled=0");
 assert.equal((await buy(player,price)).ok,false);assert.deepEqual(check(),before);
 db.exec("UPDATE bus_route_operators SET enabled=1");
 db.prepare("UPDATE bank_accounts SET deposit=2 WHERE user_id=?").run(player.id);
 assert.equal((await buy(player,price)).ok,false);
 db.prepare("UPDATE bank_accounts SET deposit=? WHERE user_id=?").run(before[0],player.id);
 assert.deepEqual(check(),before);
 for(const p of [bank,player]){
  db.prepare("UPDATE bank_accounts SET frozen=1 WHERE user_id=?").run(p.id);
  assert.equal((await buy(player,price)).ok,false);assert.deepEqual(check(),before);
  db.prepare("UPDATE bank_accounts SET frozen=0 WHERE user_id=?").run(p.id);
 }
 db.exec("CREATE TRIGGER lateFailure BEFORE UPDATE OF version ON society_world BEGIN SELECT RAISE(ABORT,'late'); END");
 assert.equal((await buy(player,price)).ok,false);assert.deepEqual(check(),before);
 db.exec('DROP TRIGGER lateFailure');
 const attempts=await Promise.all(Array.from({length:8},(_,i)=>buy(i%2?player:reopened,price)));
 const receipt=await buy(reopened,price);
 assert.equal(receipt.replay,true,JSON.stringify(attempts));
 assert.ok(attempts.some(x=>x.ok));
 assert.ok(attempts.every(x=>!x.ok||x.leaseId===receipt.leaseId));
 assert.deepEqual(check(),[before[0]-3,3,1,1,2,1,before[6]+1]);
 assert.equal(db.prepare('SELECT SUM(delta) d FROM society_receipts').get().d,0);
 assert.equal((await buy(other,price)).ok,false);
 time(base+13000);
 assert.equal((await api.resume(req(reopened),env)).state,'riding');
 assert.equal((await buy(player,price)).leaseId,receipt.leaseId);
 assert.deepEqual(check(),[before[0]-3,3,1,1,2,1,before[6]+1]);
 const next=line.runs[1].key;
 time(Math.ceil(open.arrivalPhase)+1);
 assert.equal((await api.resume(req(),env)).state,'awaiting-exit');
 assert.equal((await api.capture(req(),env,next)).doorOpen,false);
 time(clock.motionMs+50);
 assert.equal((await api.capture(req(),env,next)).doorOpen,true);
 assert.equal((await api.release(req(),env)).state,'arrived');
 assert.equal((await api.resume(req(),env)).state,'none');
 assert.equal((await buy(player,price)).leaseId,receipt.leaseId);
 assert.equal((await api.resume(req(),env)).state,'none');
 assert.deepEqual(check(),[before[0]-3,3,1,1,2,0,before[6]+1]);
});
