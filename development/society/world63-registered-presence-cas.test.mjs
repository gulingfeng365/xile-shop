import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRegisteredParkingRegionCAS} from './world63-registered-presence-cas.mjs';
const schema=JSON.parse(readFileSync(new URL('./fixtures/world63-regional-r850-native-schema.json',import.meta.url),'utf8')),source=JSON.parse(readFileSync(new URL('./fixtures/world63-r857-registered-owner-evidence.json',import.meta.url),'utf8')),core=readFileSync(new URL('./fixtures/r860-registered-original-region-core.sql',import.meta.url),'utf8'),parkFence=readFileSync(new URL('./fixtures/r860-registered-original-parked-fence.sql',import.meta.url),'utf8');
const api=createRegisteredParkingRegionCAS(),uid='fixture-player',cid='fixture-cid',epoch='national-initial-world.formal.v1',at=1000,top='a'.repeat(64),sum='b'.repeat(64),position=source.title.vehicleParking.pose;
const scope={epochId:epoch,epochAt:at,topologyHash:top},categories=['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'];
function setup({lease=false,frame=false}={}){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const type of ['table','index','trigger'])for(const row of schema.rows.filter(x=>x.type===type))db.exec(row.sql);db.exec(core);db.exec(parkFence);
 db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(uid,uid,'fixture','fixture',0,'2000-01-01');
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,at);
 db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,1,JSON.stringify({format:2,now:2000,tick:0}));
 const person={cid,generation:1,caravan:structuredClone(source.title)};
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,1,JSON.stringify(person));
 // Replay actual owner output with a fresh wall-clock base, preserving every relative interval.
 const delta=Date.now()-2000,marker=k=>({...source[k],seen:source[k].seen+delta,stationarySince:source[k].stationarySince+delta});
 const detail=k=>({style:'sedan',angle:position.angle,registeredMotion:marker(k)});
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(uid,'fixture-alias','street',position.x,position.y,1,marker('first').seen);
 db.prepare('INSERT INTO society_outfits VALUES(?,?)').run(uid,JSON.stringify(detail('first')));
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async()=>db.prepare(q).get(...args)??null,all:async()=>({results:db.prepare(q).all(...args)}),run:async()=>{let meta=db.prepare(q).run(...args);return {success:true,meta,results:[]}}});
 const d1={prepare:q=>stmt(q),async batch(stmts){db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:{success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(err){db.exec('ROLLBACK');throw err}}};
 const before=()=>JSON.stringify(Object.fromEntries(['society_entities','society_presence','society_outfits','society_world','society_receipts','world63_region_source_watermark_v1','world63_region_frame_head_v1','world63_region_lease_v1'].map(n=>[n,db.prepare('SELECT * FROM '+n).all()])));
 const read=()=>d1.prepare(api.snapshotSelect).bind(uid).first(),near=()=>({minX:position.x-300,maxX:position.x+300,minY:position.y-300,maxY:position.y+300});
 const now=Date.now(),bounds=near(),from=now-100,through=now,cell='fixture-cell';
 const water=category=>db.prepare('INSERT INTO world63_region_source_watermark_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,cell,category,'fixture-owner',1,'fixture-'+category,sum,1,bounds.minX,bounds.maxX,bounds.minY,bounds.maxY,0,top,1,2000,1,from,through,1000,1100);
 if(frame||lease){for(const k of categories)water(k);
 const sources=categories.map(category=>({complete:true,category,sourceOwner:'fixture-owner',sourceRevision:1,receiptId:'fixture-'+category,sourceDigest:sum}));
 db.prepare('INSERT INTO world63_region_frame_event_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,cell,0,top,bounds.minX,bounds.maxX,bounds.minY,bounds.maxY,1,2000,1,from,through,1000,1100,0,1,'c'.repeat(64),JSON.stringify({sources}));
 if(lease){const claim={epochId:epoch,epochAt:at,worldVersion:1,worldMs:2000,clockRevision:1,topologyHash:top,city:0,fromRealMs:from,throughRealMs:through};db.prepare('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('fixture-lease',epoch,at,'d'.repeat(64),'e'.repeat(64),JSON.stringify(claim),JSON.stringify([[cell,1,'c'.repeat(64)]]),JSON.stringify([bounds.minX,bounds.minY,bounds.maxX,bounds.maxY]),'f'.repeat(64),now,now+1900)}
 }else water('private-commercial-moving');
 const write=async(k,c)=>api.write(d1,uid,c??await read(),{room:'street',x:marker(k).pose.x,y:marker(k).pose.y,vehicle:1,seen:marker(k).seen},detail(k),'new-fixture-alias');
 const spot=k=>({...marker(k).pose,room:'street',vehicle:1,style:'sedan',seen:marker(k).seen,registeredMotion:marker(k),serverNow:Date.now(),parkingContext:scope});
 const commit=async(plan)=>{
  const next={...person,caravan:{...person.caravan,vehicleParking:{...source.parked,footHead:{...source.parked.footHead,realMs:Date.now()}}}};
  return d1.batch([d1.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN '+plan.fence.sql+' THEN ? ELSE -1 END,?)').bind(uid,'fixture-park',JSON.stringify({type:'vehicleParking',op:'park'}),0,...plan.fence.bind,2,2000),...api.regionWrites(d1,plan.plan),d1.prepare("UPDATE society_entities SET revision=2,body=? WHERE kind='people' AND entity_id=?").bind(JSON.stringify(next),uid),d1.prepare("UPDATE society_world SET version=2 WHERE singleton=1")])
 };
 return {db,d1,person,read,before,write,spot,commit,marker,detail,water};
}
const leaveProof=c=>api.leaveReceipt(uid,c,c.registeredAlias,{room:c.registeredPriorRoom,
 x:c.registeredPriorX,y:c.registeredPriorY,vehicle:c.registeredPriorVehicle,seen:c.seen});
test('actual original registered motion output paired in one SQL transaction and moving region proof invalidated',async()=>{
 const w=setup({frame:true});try{const t=w.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body;
 const out=await w.write('move');assert.equal(out.alias,'fixture-alias');
 const r=await w.read();assert.equal(r.seen,w.marker('move').seen);assert.equal(r.registeredPriorX,source.move.pose.x);assert.deepEqual(JSON.parse(r.registeredMotion),w.marker('move'));assert.equal(w.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body,t);
 assert.equal(w.db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE category='private-commercial-moving'").get().valid,0);assert.equal(w.db.prepare("SELECT valid FROM world63_region_frame_head_v1").get().valid,0);assert.equal(w.db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE category='registered-parked'").get().valid,1);
 }finally{w.db.close()}
});
test('stale original title or exact old outfit/pose conflict atomically rolls back paired motion',async()=>{
 for(const what of ['title','pose','outfit']){
 const w=setup();try{const c=await w.read();
 if(what==='title')w.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.vehicleParking.revision',3) WHERE kind='people' AND entity_id=?").run(uid);
 if(what==='pose')w.db.prepare("UPDATE society_presence SET x=x+1 WHERE actor=?").run(uid);
 if(what==='outfit')w.db.prepare("UPDATE society_outfits SET detail=json_set(detail,'$.other',1) WHERE actor=?").run(uid);
 const before=w.before();await assert.rejects(()=>w.write('move',c),/NOT NULL constraint failed/);assert.equal(w.before(),before);
 }finally{w.db.close()}}
});
test('actual original regional lease guard blocks moving presence and leaving frame; full atomic rollback',async()=>{
 const w=setup({lease:true});try{const before=w.before();
 await assert.rejects(()=>w.write('move'),/NOT NULL constraint failed/);assert.equal(w.before(),before);
 await assert.rejects(async()=>api.leave(w.d1,uid,await leaveProof(await w.read())),/NOT NULL constraint failed/);assert.equal(w.before(),before);
 }finally{w.db.close()}
});
test('actual original parked title result and old ledger guard atomically accepted only with current parked motion fence',async()=>{
 const w=setup({frame:true});try{await w.write('second');const p=api.parkingCommit(uid,w.spot('second'),w.person,{op:'park'},JSON.stringify(w.marker('second')));assert.ok(p);
 await w.commit(p);const saved=JSON.parse(w.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body);assert.equal(saved.caravan.vehicleParking.status,'parked');assert.equal(saved.caravan.vehicleParking.revision,3);assert.equal(saved.caravan.vehicleParking.key,source.parked.key);assert.deepEqual(saved.caravan.vehicleParking.footHead.position,source.parked.footHead.position);
 assert.equal(w.db.prepare("SELECT version FROM society_world").get().version,2);assert.equal(w.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=?").get(uid).n,1);assert.equal(w.db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE category='registered-parked'").get().valid,0);
 }finally{w.db.close()}
});
test('stationary park snapshot followed by actual accepted move refuses stale save; no receipt/title/world change',async()=>{
 const w=setup();try{await w.write('second');const p=api.parkingCommit(uid,w.spot('second'),w.person,{op:'park'},JSON.stringify(w.marker('second')));assert.ok(p);await w.write('move');const before=w.before();await assert.rejects(()=>w.commit(p),/society_conflict/);assert.equal(w.before(),before);
 }finally{w.db.close()}
});
test('leave does not erase original driving marker, but invalidates moving observation',async()=>{
 const w=setup();try{const m=(await w.read()).registeredMotion;await api.leave(w.d1,uid,await leaveProof(await w.read()));const after=await w.read();assert.equal(after.seen,0);assert.equal(after.registeredMotion,m);assert.equal(w.db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE category='private-commercial-moving'").get().valid,0);
 }finally{w.db.close()}
});
test('a delayed leave cannot clear a newer heartbeat or invalidate its frame',async()=>{
 const w=setup({frame:true});
 try{
  const first=await w.read();
  const receipt=await leaveProof(first);
  assert.match(receipt,/^[0-9a-f]{64}$/);
  for(const patch of [{cid:'other'},{generation:2},{registeredPriorRoom:'other:1'},
   {registeredAlias:'other'},{registeredPriorVehicle:0},{registeredPriorX:first.registeredPriorX+1},
   {deskEpoch:{id:epoch,worldMs:at+1}}]){
   const stale=await leaveProof({...first,...patch});
   assert.notEqual(receipt,stale);
   const before=w.before();
   assert.equal(await api.leave(w.d1,uid,stale),null);
   assert.equal(w.before(),before);
  }
  for(const bad of [undefined,null,0,{},'other:'+first.seen,first.registeredAlias+':'+(first.seen-1)]){
   const before=w.before();
   assert.equal(await api.leave(w.d1,uid,bad),null);
   assert.equal(w.before(),before);
  }
  await w.write('move');
  const before=w.before();
  assert.equal(await api.leave(w.d1,uid,receipt),null);
  assert.equal(w.before(),before);
  const current=await w.read();
  const fresh=await leaveProof(current);
  assert.equal((await api.leave(w.d1,uid,fresh)).meta.changes,1);
  assert.equal((await w.read()).seen,0);
  assert.equal(await api.leave(w.d1,uid,fresh),null);
 }finally{w.db.close()}
});
test('an ordinary leave pins the complete pre-read through the update',async()=>{
 for(const change of ['none','heartbeat','outfit','role','alias','title']){
  const w=setup();
  try{
   w.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan') WHERE entity_id=?").run(uid);
   w.db.prepare("UPDATE society_outfits SET detail='{}' WHERE actor=?").run(uid);
   w.db.prepare("UPDATE society_presence SET vehicle=0 WHERE actor=?").run(uid);
   const c=await w.read();
   assert.equal(api.engaged(c),false);
   const d1={...w.d1,prepare:q=>q===api.snapshotSelect?{bind:()=>({first:async()=>c})}:w.d1.prepare(q)};
   if(change==='heartbeat')w.db.prepare('UPDATE society_presence SET seen=seen+1 WHERE actor=?').run(uid);
   if(change==='outfit')w.db.prepare('UPDATE society_outfits SET detail=? WHERE actor=?').run(JSON.stringify(w.detail('first')),uid);
   if(change==='role')w.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE entity_id=?").run(uid);
   if(change==='alias')w.db.prepare("UPDATE society_presence SET alias='replacement' WHERE actor=?").run(uid);
   if(change==='title')w.db.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify(w.person),uid);
   const before=w.before(),out=await api.leave(d1,uid,await leaveProof(c));
   assert.equal(out.meta.changes,change==='none'?1:0,change);
   if(change==='none')assert.equal((await w.read()).seen,0);
   else assert.equal(w.before(),before,change);
  }finally{w.db.close()}
 }
});
