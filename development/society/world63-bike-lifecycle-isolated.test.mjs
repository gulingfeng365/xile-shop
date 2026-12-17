import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hash} from './worker.mjs';
import {isolatedBicycleLifecycle,bicycleLeaseMs} from './world63-bike-lifecycle-isolated.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {cycleCanDismount} from '../../site/city2d-two-wheel.js';
import {blocker} from '../../site/city2d-geometry.js';

const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const world=expand(region(simulate(0)),0,()=>{});
const start={x:7843350,y:8347489,heading:0},end={...start,x:start.x+22};
const walker=(x,y)=>({x,y,room:'street',floor:0});
const player={uid:'fixture-uid',cid:'fixture-cid',generation:2};
const secondPlayer={uid:'fixture-other-uid',cid:'fixture-other-cid',generation:1};
const epoch={id:'national-initial-world.formal.v1',at:1802479753842};
const unit='fixture-bike-45';
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const stockPath='development/society/WORLD63_BIKE_STOCK_ISOLATED.sql';
const lifePath='development/society/WORLD63_BIKE_LIFECYCLE_ISOLATED.sql';

async function setup(t){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON');
 for(const file of ['database/schema.sql','database/migrations/youdan-bank.sql','database/migrations/city2d-society.sql',stockPath,lifePath])db.exec(read(file));
 const q=(sql,...args)=>db.prepare(sql).get(...args);
 const insert=(sql,...args)=>db.prepare(sql).run(...args);
 const now={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,realMs:1810000000000,motionMs:1000,revision:7};
 insert("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('',?,'initial-national-world',0,1,?)",epoch.id,epoch.at);
 insert("INSERT INTO society_world VALUES(1,1,'{}')");
 const save=(actor)=>insert("INSERT INTO society_entities VALUES('people',?,1,?) ON CONFLICT(kind,entity_id) DO UPDATE SET body=excluded.body",
  actor.uid,JSON.stringify({cid:actor.cid,generation:actor.generation}));
 for(const who of [player,secondPlayer]){
  insert("INSERT INTO users VALUES(?,?,'','',1000,'')",who.uid,who.uid);
  save(who);
 }
 const a=crypto.randomUUID(),b=crypto.randomUUID(),stranger=crypto.randomUUID(),aHash=await hash(a);
 for(const [token,uid] of [[a,player.uid],[b,player.uid],[stranger,secondPlayer.uid]])
  insert("INSERT INTO sessions VALUES(?,?,'2099-01-01','')",await hash(token),uid);
 insert('INSERT INTO world63_bike_fixture_catalog VALUES(?,101)','world-standard-bicycle-v1');
 insert("INSERT INTO world63_bike_fixture_stock VALUES(?,'pickup-bay',?,?)",unit,start.x,start.y);
 insert("INSERT INTO world63_bike_fixture_bays VALUES('end-bay',?,?,?)",end.x,end.y,end.heading);
 insert("INSERT INTO orders VALUES('paid',?,'receipt',101,'')",player.uid);
 insert("INSERT INTO order_items VALUES('item','paid','world-standard-bicycle-v1','bike',101,1,101)");
 let producer=null;
 const controller=isolatedBicycleLifecycle({db,world,clock:()=>({...now}),observe:request=>producer?.(request)});
 const fabricateServerSample=(overrides={})=>request=>({
  ...request,complete:true,motion:now.motionMs,vehicle:start,rider:null,walker:walker(start.x,start.y-19),
  obstacles:[],obstaclesFrom:now.motionMs,obstaclesThrough:now.motionMs,...overrides
 });
 const useSample=f=>{producer=f};
 const act=(token,op,eventId,body={},unitId=unit)=>controller.apply(new Request('https://example.invalid/private',{
  method:'POST',headers:token?{Cookie:'else=no; __Host-xile_session='+token}:{},
  body:JSON.stringify(body)
 }),{op,eventId,unit:unitId});
 const readStatus=(token,unitId=unit)=>controller.readParking(new Request('https://example.invalid/private',{
  headers:token?{Cookie:'__Host-xile_session='+token}:{}
 }),unitId);
 const visible=()=>q('SELECT rev,status,bay_id,x,y,session_hash FROM world63_bike_fixture_usage WHERE unit_id=?',unit);
 const exitAt=([x,y])=>walker(x,y);
 const ontoBay=request=>{
  const motion=now.motionMs,hold=motion-150,first=motion-250;
  const exit={...end,motion,speed:0,rider:null};
  const approach={...end,x:end.x-6,speed:60,motion:first,rider:request.actor};
  return {...request,complete:true,motion,bayId:'end-bay',obstacles:[],obstaclesFrom:first,obstaclesThrough:motion,
   approach,halt:{...end,motion:hold,speed:0,rider:request.actor},exit,
   walker:exitAt(cycleCanDismount({...exit,id:'bike'},{walkable}))};
 };
 return {db,a,b,stranger,aHash,now,save,controller,act,fabricateServerSample,useSample,visible,readStatus,ontoBay};
}

test('nearby authoritative evidence admits one of two same-CID sessions; stale or foreign authority cannot acquire',async t=>{
 const f=await setup(t);
 assert.equal((await f.act(null,'mount','unauth')).reason,'sign-in-required');
 assert.equal((await f.act(f.stranger,'mount','foreign')).reason,'vehicle-unavailable');
 assert.equal((await f.act(f.a,'mount','client-pose',{actor:player,complete:true,x:start.x,y:start.y})).reason,'no-verified-scene');
 assert.equal(f.visible(),undefined);
 assert.equal((await f.readStatus(f.b)).status,'awaiting-pickup');
 assert.equal(await f.readStatus(f.stranger),null);
 f.useSample(f.fabricateServerSample({walker:walker(start.x+160,start.y)}));
 assert.equal((await f.act(f.a,'mount','far')).reason,'not-at-clear-bicycle');
 f.useSample(f.fabricateServerSample({revision:f.now.revision-1}));
 assert.equal((await f.act(f.a,'mount','stale-clock')).reason,'no-verified-scene');
 f.useSample(f.fabricateServerSample({epoch:{...epoch,at:epoch.at+1}}));
 assert.equal((await f.act(f.a,'mount','stale-epoch')).reason,'no-verified-scene');
 f.useSample(f.fabricateServerSample({obstaclesThrough:f.now.motionMs-1}));
 assert.equal((await f.act(f.a,'mount','incomplete-dynamic')).reason,'incomplete-obstacles');
 f.useSample(f.fabricateServerSample());
 const attempts=await Promise.all([f.act(f.a,'mount','first'),f.act(f.b,'mount','second')]);
 assert.equal(attempts.filter(o=>o.ok).length,1);
 assert.equal(attempts.filter(o=>o.reason==='already-controlled').length,1);
 assert.equal(f.visible().rev,1);
 assert.equal(f.visible().bay_id,null);
 assert.deepEqual(await f.readStatus(f.b),{unit,status:'riding',rev:1});
});

test('only the held lease and fully observed stop and dismount can persist real parking; re-entry uses the new bay',async t=>{
 const f=await setup(t);
 f.useSample(f.fabricateServerSample());assert.equal((await f.act(f.a,'mount','m')).ok,true);
 f.now.motionMs+=700;
 f.useSample(f.ontoBay);
 assert.equal((await f.act(f.b,'park','different-session')).reason,'not-lease-holder');
 f.useSample(q=>({...f.ontoBay(q),obstaclesThrough:f.now.motionMs-1}));
 assert.equal((await f.act(f.a,'park','partial-sweep')).reason,'incomplete-obstacles');
 f.useSample(q=>({...f.ontoBay(q),obstacles:[{...end,halfLength:2,halfWidth:2,level:'surface'}]}));
 assert.equal((await f.act(f.a,'park','blocked-bay')).reason,'no-verified-parking');
 f.useSample(q=>({...f.ontoBay(q),exit:{...f.ontoBay(q).exit,speed:1}}));
 assert.equal((await f.act(f.a,'park','rolling')).reason,'no-verified-parking');
 f.useSample(f.ontoBay);
 assert.deepEqual(await f.act(f.a,'park','parked'),{ok:true,status:'parked',rev:2});
 assert.deepEqual({...f.visible()},{rev:2,status:'parked',bay_id:'end-bay',x:end.x,y:end.y,session_hash:null});
 assert.deepEqual(await f.readStatus(f.b),{unit,status:'parked',rev:2,bayId:'end-bay',...end});
 assert.equal((await f.act(f.a,'park','parked')).reason,'not-lease-holder');
 f.now.motionMs+=10;
 f.useSample(f.fabricateServerSample());
 assert.equal((await f.act(f.b,'mount','old-pickup')).reason,'not-at-clear-bicycle');
 f.useSample(f.fabricateServerSample({vehicle:end,walker:walker(end.x,end.y-19)}));
 assert.equal((await f.act(f.b,'mount','parked')).reason,'frame-replayed');
 assert.deepEqual(await f.act(f.b,'mount','new-pickup'),{ok:true,status:'riding',rev:3});
});

test('different paid units cannot occupy the same approved bay',async t=>{
 const f=await setup(t);
 const other='fixture-bike-46',otherPoint={...start,x:start.x+100};
 f.db.prepare("INSERT INTO world63_bike_fixture_stock VALUES(?,'pickup-2',?,?)").run(other,otherPoint.x,otherPoint.y);
 f.db.prepare("INSERT INTO orders VALUES('paid-2',?,'receipt-2',101,'')").run(secondPlayer.uid);
 f.db.prepare("INSERT INTO order_items VALUES('item-2','paid-2','world-standard-bicycle-v1','bike',101,1,101)").run();
 f.useSample(f.fabricateServerSample());assert.equal((await f.act(f.a,'mount','m1')).ok,true);
 f.useSample(f.fabricateServerSample({vehicle:otherPoint,walker:walker(otherPoint.x,otherPoint.y-19)}));
 assert.equal((await f.act(f.stranger,'mount','m2',{},other)).ok,true);
 f.useSample(f.ontoBay);f.now.motionMs+=700;
 assert.equal((await f.act(f.a,'park','p1')).ok,true);
 assert.equal((await f.act(f.stranger,'park','p2',{},other)).reason,'no-verified-parking');
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM world63_bike_fixture_usage WHERE bay_id='end-bay' AND status='parked'").get().n,1);
 assert.equal(f.db.prepare("SELECT status FROM world63_bike_fixture_usage WHERE unit_id=?").get(other).status,'riding');
});

test('logout, timeout, character replacement or world epoch change retires a lease without generating a parked vehicle',async t=>{
 for(const revoke of ['logout','timeout','character','epoch','pause'])await t.test(revoke,async t=>{
  const f=await setup(t);
  f.useSample(f.fabricateServerSample());
  assert.equal((await f.act(f.a,'mount','m')).ok,true);
  const cutoff=f.now.realMs+bicycleLeaseMs;
  f.now.realMs=cutoff-10;f.now.motionMs+=125;
  f.useSample(f.fabricateServerSample({rider:player}));
  if(revoke==='timeout'){
   assert.equal((await f.act(f.b,'renew','rival')).reason,'not-lease-holder');
   assert.equal(f.db.prepare('SELECT expires_ms FROM world63_bike_fixture_usage').get().expires_ms,cutoff);
   assert.deepEqual(await f.act(f.a,'renew','renew'),{ok:true,status:'riding',rev:2});
   assert.ok(f.db.prepare('SELECT expires_ms FROM world63_bike_fixture_usage').get().expires_ms>cutoff);
   f.now.realMs+=bicycleLeaseMs;
  }
  if(revoke==='logout')f.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(f.aHash);
  if(revoke==='character')f.save({...player,cid:'fixture-next-cid',generation:3});
  if(revoke==='epoch')f.db.prepare("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,?)").run(epoch.at+1);
  if(revoke==='pause'){
   Object.assign(f.now,{paused:true,rate:0});
   assert.equal((await f.act(f.a,'renew','while-paused')).reason,'world-paused');
   assert.equal(f.visible().status,'riding');
   f.now.realMs=cutoff+1;
  }
  assert.equal((await f.readStatus(f.b)).status,'awaiting-scene');
  assert.equal(f.visible().status,'riding','status refresh has no writes');
  assert.equal(f.controller.expire(),true);
  assert.equal(f.visible().status,'awaiting-scene');
  assert.equal(f.visible().x,null);
  assert.equal(f.visible().bay_id,null);
  assert.equal(f.visible().session_hash,null);
  Object.assign(f.now,{paused:false,rate:1.5});
  f.useSample(f.fabricateServerSample());
  assert.equal((await f.act(f.b,'mount','no-respawn')).reason,'awaiting-scene');
 });
});
