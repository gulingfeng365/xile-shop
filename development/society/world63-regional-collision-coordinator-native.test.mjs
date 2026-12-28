import {regionalWriterDDL} from './world63-regional-writers.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {DatabaseSync} from 'node:sqlite';
import {region,simulate,width,column,row,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet} from '../../site/city2d-fleet.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {createRegionalCollisionCoordinator,regionalCollisionOwner as A,regionalSourceCategories as categories,regionalCellsForRect} from './world63-regional-collision-coordinator.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const split=f=>{const s=readFileSync(new URL(f,import.meta.url),'utf8').replace(/^\s*--.*$/gm,'');const starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(m=>m.index);return starts.map((a,i)=>s.slice(a,starts[i+1]??s.length).trim())};
test('native D1: actual formal receipt and registered park partial proof; complete fixture source CAS, concurrent cross-cell lease, exact source fence and stale denial',{timeout:90000},async t=>{
 let raw;
 if(process.env.REGIONAL_LOCAL_SQLITE==='1'){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');t.after(()=>sqlite.close());
  const prep=(q,args=[])=>({q,args,bind:(...a)=>prep(q,a),first:async()=>sqlite.prepare(q).get(...args)??null,all:async()=>({success:true,results:sqlite.prepare(q).all(...args)}),run:async()=>({success:true,meta:sqlite.prepare(q).run(...args)})});
  raw={prepare:q=>prep(q),async batch(stmts){sqlite.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/^\s*(?:SELECT|WITH|EXPLAIN|PRAGMA)\b/i.test(s.q)?{success:true,results:sqlite.prepare(s.q).all(...s.args)}:{success:true,meta:sqlite.prepare(s.q).run(...s.args),results:[]});sqlite.exec('COMMIT');return out}catch(e){sqlite.exec('ROLLBACK');throw e}}};
 }else{
  const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare'),dir=mkdtempSync(join(tmpdir(),'regional-collision-native-')),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated')}}",d1Databases:{D:'fixture-region'},d1Persist:dir});
  t.after(async()=>{await mf.dispose();rmSync(dir,{recursive:true,force:true})});raw=await mf.getD1Database('D');
 }
 const sql=(q,...a)=>raw.prepare(q).bind(...a),run=(q,...a)=>sql(q,...a).run(),first=(q,...a)=>sql(q,...a).first(),all=async(q,...a)=>(await sql(q,...a).all()).results;
 let queries=0,batches=0;const db={prepare(q){const s=raw.prepare(q);return {bind(...a){const b=s.bind(...a);return wrap(b)},...wrap(s)}},batch(stmts){batches++;queries+=stmts.length;return raw.batch(stmts.map(s=>s.native??s))}};
 function wrap(s){return {native:s,first:()=>{queries++;return s.first()},all:()=>{queries++;return s.all()},run:()=>{queries++;return s.run()}}}
 await raw.batch([
 "CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)",
 "CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)",
 "CREATE TABLE users(id TEXT PRIMARY KEY)",
 "CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))",
 "CREATE TABLE society_presence(actor TEXT PRIMARY KEY,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER)",
 "CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER)",
 "CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER)",
 "CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY)",
 "CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)",
 "CREATE TABLE fixture_sources(id TEXT PRIMARY KEY,owner TEXT,revision INTEGER,digest TEXT)",
 "CREATE TABLE fixture_writer_event(id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,touched TEXT)"
 ].map(q=>raw.prepare(q)));
 const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=7,worldMs=epochAt+3600000,topologyHash='a'.repeat(64),scope={epochId,epochAt,worldVersion,worldMs,city:0,topologyHash,clockRevision:4},map=expand(region(simulate(0)),0,()=>{}),model=fleet.findIndex(v=>v[4]==='v-bean'),bay=chooseRegisteredDepotBay(map,{city:0,model});
 assert.ok(bay.ok);const park={x:Math.round(bay.pickup.x),y:Math.round(bay.pickup.y),angle:bay.pickup.heading},holder='fixture-registered-holder',npc='fixture-generated-cid',player='fixture-player-cid',uid='fixture-observer';
 // Actual mapped region, fixture source identities. No production rows.
 const x=park.x+80,y=park.y,rect=[x-320,y-320,x+320,y+320],tiles=regionalCellsForRect(map,rect);assert.ok(tiles?.length>=1);
 const car={city:0,model,vehicleParking:{status:'parked',revision:1,pose:park}};
 await raw.batch([sql('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs})),sql("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",epochId,epochAt),sql('INSERT INTO users VALUES(?)',uid),sql('INSERT INTO users VALUES(?)',holder),sql("INSERT INTO society_entities VALUES('people',?,1,?)",uid,JSON.stringify({cid:player,generation:1})),sql("INSERT INTO society_entities VALUES('people',?,3,?)",holder,JSON.stringify({caravan:car})),sql('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)','fixture-manifest',epochId,epochAt),sql('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)',epochId,epochAt,JSON.stringify([[1,4]]))]);
 await raw.batch(split('./world63-formal-motion-encounter-candidate.sql').map(q=>raw.prepare(q)));
 const ins='INSERT INTO world63_formal_motion_receipts VALUES('+Array(19).fill('?').join(',')+')';
 const originalAt=Date.now()-100,receipt=(kind,key,cid,req,seq,op,real,x0,y0,x1,y1)=>[epochId,epochAt,kind,key,cid,1,req,seq,op,worldVersion,worldMs,real,topologyHash,x0,y0,x1,y1,'fixture-authority',digest([req,x1,y1])];
 await raw.batch([sql(ins,...receipt('generated-npc','1',npc,'npc-anchor',-1,'generated-scene-anchor',originalAt,x,y,x,y)),sql(ins,...receipt('player',uid,player,'player-anchor',-1,'approved-test-anchor',originalAt,x+20,y+40,x+20,y+40)),sql("INSERT INTO society_presence VALUES(?,'street',?,?,0,?)",uid,x+20,y+40,Date.now())]);
 await raw.batch([...split('./world63-regional-collision-coordinator-candidate.sql'),...split('./world63-regional-parked-fence-candidate.sql')].map(q=>raw.prepare(q)));
 const busDDL=readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8');
 const tables=['world63_confirmed_bus_rides','world63_bus_motion','world63_bus_vehicle_frames'].map(name=>{
  const start=busDDL.indexOf('CREATE TABLE IF NOT EXISTS '+name);
  assert.ok(start>=0);
  return busDDL.slice(start,busDDL.indexOf(';',start)+1);
 });
 await raw.batch(['CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT NOT NULL CHECK(json_valid(detail)))',
  ...tables,...regionalWriterDDL()].map(q=>raw.prepare(q)));
 // Explicitly synthetic fixture other-category writers. Demonstrates same-D1
 // fencing mechanics, never asserts real bus/ambient source completeness.
 await raw.batch([raw.prepare(`CREATE TRIGGER fixture_writer_fence BEFORE INSERT ON fixture_writer_event BEGIN SELECT RAISE(ABORT,'fixture source leased') WHERE EXISTS(SELECT 1 FROM json_each(NEW.touched) j JOIN world63_region_lease_cell_v1 c ON c.cell_key=j.value AND c.epoch_id=NEW.epoch_id AND c.epoch_at=NEW.epoch_at JOIN world63_region_lease_v1 l USING(lease_id) LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id) WHERE o.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)); END`),raw.prepare(`CREATE TRIGGER fixture_writer_invalidate AFTER INSERT ON fixture_writer_event BEGIN UPDATE world63_region_frame_head_v1 SET valid=0 WHERE epoch_id=NEW.epoch_id AND epoch_at=NEW.epoch_at AND cell_key IN (SELECT value FROM json_each(NEW.touched)); END`)]);
 let race=false;
 let installed=false,sourceChecks=0,contextChanges=false,receiptProof=true;
 const coordinator=createRegionalCollisionCoordinator({
  collectSourceFrames:async()=>{
   const collected=refreshFrames(await makeFrames(claim));
   if(race)await run("UPDATE society_presence SET x=x+1 WHERE actor=?",uid);
   return collected;
  },readMotionContext:async(_,u)=>({source:'formal-motion-context-v1',uid:u,epochId,epochAt,worldVersion,processedMs:worldMs,topologyHash:contextChanges?'b'.repeat(64):topologyHash,clockRunning:true,map,resolveCity:()=>0}),readProcessedClock:async()=>({source:'formal-committed-processed-clock-v1',ok:true,paused:false,readyForActualActivities:true,epochId,epochAt,worldVersion,processedWorldMs:worldMs,clockRevision:4}),
 readInstalledFenceProof:async()=>installed?{verified:true,sameTransactionalDatabase:true,allWritersFenced:true,sourceCategories:categories,proofHash:'b'.repeat(64)}:null,
 verifyFrameSources:async(_,frames)=>{sourceChecks++;const expected=frames.flatMap(f=>f.sources),ids=expected.map(s=>s.receiptId),rows=await all('SELECT * FROM fixture_sources WHERE id IN (SELECT value FROM json_each(?))',JSON.stringify(ids));return rows.length===expected.length&&expected.every(s=>rows.some(r=>r.id===s.receiptId&&r.owner===s.sourceOwner&&r.revision===s.sourceRevision&&r.digest===s.sourceDigest))},
 verifyMotionOwner:async()=>receiptProof,projectRegisteredParkedHull:async(r,ctx,rect)=>{const c=JSON.parse(r.car),p=c.vehicleParking.pose;return legalRegisteredPark(ctx.map,c,p)&&p.x>=rect[0]&&p.x<=rect[2]&&p.y>=rect[1]&&p.y<=rect[3]?{...roadVehicleFootprint({...p,style:fleet[c.model][4]}),level:'surface'}:null}});
 const env={XILE_DB:db},claimAt=()=>{const n=Date.now();return {...scope,fromRealMs:n-100,throughRealMs:n,subjectKey:'1',cid:npc,generation:1,priorMotionReceipt:'npc-anchor'}};
 let claim=claimAt(),q={claim,rect,cells:tiles.map(v=>v.cellKey),observerUid:uid};
 await run('UPDATE society_presence SET seen=? WHERE actor=?',Date.now(),uid);claim=claimAt();q={...q,claim};const before=queries,partial=await coordinator.observedPartial(env,{claim,rect,observerUid:uid,parkedOwnerKeys:[holder]},A);assert.ok(partial);assert.equal(partial.complete,false);assert.equal(partial.lease,null);assert.equal(partial.canonicalHeadCount,2);assert.equal(partial.verifiedParkedSubsetCount,1);assert.equal(partial.ordinaryPresenceHintCount,1);assert.equal(queries-before,5);assert.equal(await coordinator.readRegionalCoverage(env,q),null);
 assert.equal((await first('SELECT count(*) n FROM world63_region_lease_v1')).n,0);
 async function makeFrames(c,selected=tiles){const result=[],sourceRows=[];for(const t of selected){const h=await first('SELECT revision FROM world63_region_frame_head_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=?',epochId,epochAt,t.cellKey),revision=(h?.revision??0)+1,sources=[],prior=await all('SELECT category,source_revision FROM world63_region_source_watermark_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=?',epochId,epochAt,t.cellKey);
  for(const category of categories){const sourceRevision=(prior.find(x=>x.category===category)?.source_revision??0)+1,id=digest([t.cellKey,sourceRevision,category]),sourceOwner='fixture-owner:'+category,payload=category==='formal-motion'?{stationaryHeadReceipts:['npc-anchor','player-anchor'],overlayOwnerCids:[]}:category==='ordinary-street'?{accountedPresenceActors:[uid],sweptBodies:[]}:category==='registered-parked'?{parkedOwnerKeys:[holder]}:{sweptBodies:[]};const sourceDigest=digest([t.cellKey,category,sourceRevision,payload]);sourceRows.push(sql('INSERT OR IGNORE INTO fixture_sources VALUES(?,?,?,?)',id,sourceOwner,sourceRevision,sourceDigest));sources.push({category,sourceOwner,receiptId:id,sourceRevision,sourceDigest,complete:true,payload})}
  result.push({cellKey:t.cellKey,bounds:t.bounds,scope,expectedRevision:revision-1,fromRealMs:c.fromRealMs,throughRealMs:c.throughRealMs,fromMotionMs:6000,motionMs:6100,sources});
 }await raw.batch(sourceRows);return result}
 function refreshFrames(fs){claim=claimAt();q={...q,claim};return fs.map(f=>({...f,fromRealMs:claim.fromRealMs,throughRealMs:claim.throughRealMs}))}
 async function writeWatermarks(fs){const stmts=[];for(const f of fs)for(const s of f.sources)stmts.push(sql(`INSERT INTO world63_region_source_watermark_v1 VALUES(${Array(22).fill('?').join(',')}) ON CONFLICT(epoch_id,epoch_at,cell_key,category) DO UPDATE SET source_revision=excluded.source_revision,receipt_id=excluded.receipt_id,source_digest=excluded.source_digest,valid=1,world_version=excluded.world_version,world_ms=excluded.world_ms,clock_revision=excluded.clock_revision,from_real_ms=excluded.from_real_ms,through_real_ms=excluded.through_real_ms,from_motion_ms=excluded.from_motion_ms,motion_ms=excluded.motion_ms`,epochId,epochAt,f.cellKey,s.category,s.sourceOwner,s.sourceRevision,s.receiptId,s.sourceDigest,1,f.bounds[0],f.bounds[2],f.bounds[1],f.bounds[3],scope.city,scope.topologyHash,scope.worldVersion,scope.worldMs,scope.clockRevision,f.fromRealMs,f.throughRealMs,f.fromMotionMs,f.motionMs));await raw.batch(stmts)}

 let frames=await makeFrames(claim);assert.equal((await coordinator.publishFrames(env,{frames,rect,observerUid:uid},A)).ok,false);
 installed=true;assert.equal((await coordinator.publishFrames(env,{frames:frames.map(f=>({...f,sources:f.sources.slice(0,5)})),rect,observerUid:uid},A)).ok,false);
 race=true;
 assert.equal((await coordinator.observeAndPublish(env,{scope,rect,observerUid:uid},A)).ok,false);
 assert.equal((await first('SELECT count(*) n FROM world63_region_source_watermark_v1')).n,0);
 race=false;
 frames=refreshFrames(frames);await writeWatermarks(frames);
 // Even if the stale external proof callback still says yes, an intervening
 // actual source watermark invalidation must deny the frame in SQL.
 await run("UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE epoch_id=? AND epoch_at=? AND cell_key=? AND category='ordinary-street'",epochId,epochAt,frames[0].cellKey);
 assert.equal((await coordinator.publishFrames(env,{frames,rect,observerUid:uid},A)).ok,false);assert.equal((await first('SELECT count(*) n FROM world63_region_frame_head_v1')).n,0);
 const published=await coordinator.observeAndPublish(env,{scope,rect,observerUid:uid},A);
 assert.equal(published.ok,true,JSON.stringify(published));
 frames=(await all('SELECT frame_json FROM world63_region_frame_event_v1 ORDER BY cell_key')).map(r=>JSON.parse(r.frame_json));
 if(process.env.REGIONAL_NATIVE_ATOMIC_ONLY==='1'){
  const rs=await all('SELECT cell_key,revision,frame_hash FROM world63_region_frame_head_v1 ORDER BY cell_key'),refs=rs.map(x=>[x.cell_key,x.revision,x.frame_hash]),at=Date.now();
  const a=(id,f)=>sql('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,epochId,epochAt,digest(claim),f,JSON.stringify(claim),JSON.stringify(refs),JSON.stringify(rect),'b'.repeat(64),at,at+2000);
  // Both writes inside one atomic native D1 transaction: conflict rolls back
  // even if cloud scheduling would otherwise let a real two-second lease expire.
  await assert.rejects(raw.batch([a('native-lock-a','c'.repeat(64)),a('native-lock-b','d'.repeat(64))]),/regional lease/);
  assert.equal((await first('SELECT count(*) n FROM world63_region_lease_v1')).n,0);assert.equal((await first('SELECT count(*) n FROM world63_region_lease_cell_v1')).n,0);
  t.diagnostic(JSON.stringify({actualNativeD1:true,actualMap:true,partial:{canonical:2,parked:1,hints:1,dbStatements:5,complete:false},actualNativeD1AtomicCrossCellConflict:true,rollbackBoth:true,cellKeys:q.cells,productionWrites:0}));return;
 }
 assert.equal(await coordinator.readRegionalCoverage(env,{...q,cells:q.cells.slice(0,1)}),null);assert.equal(await coordinator.readRegionalCoverage(env,{...q,claim:{...q.claim,throughRealMs:q.claim.throughRealMs-3000,fromRealMs:q.claim.fromRealMs-3000}}),null);const beforeLease=queries;const pair=await Promise.all([coordinator.readRegionalCoverage(env,q),coordinator.readRegionalCoverage(env,q)]),evidence=pair.find(Boolean);assert.ok(evidence);assert.equal(pair.filter(Boolean).length,1);assert.equal((await first('SELECT count(*) n FROM world63_region_lease_v1')).n,1);
 assert.equal(evidence.complete,true);assert.equal(await coordinator.verifyRegionalCoverage(env,evidence,q),true);assert.equal(await coordinator.verifyRegionalLease(env,{...evidence.lease,fence:'c'.repeat(64)},q),false);
 assert.equal(await coordinator.verifyRegionalCoverage(env,structuredClone(evidence),q),false);
 contextChanges=true;assert.equal(await coordinator.readRegionalCoverage(env,q),null);contextChanges=false;
 // Concurrent physical/player and parked source changes cannot enter locked
 // cells. Source frame publication also must be atomic across every cell.
 await assert.rejects(run(ins,...receipt('player',uid,player,'competing-player',0,'walk',originalAt+200,x+20,y+40,x+22,y+40)),/regional occupied cells leased/);
 await assert.rejects(run("UPDATE society_entities SET revision=4,body=? WHERE kind='people' AND entity_id=?",JSON.stringify({caravan:{...car,vehicleParking:{...car.vehicleParking,revision:2,pose:{...park,x:park.x+5}}}}),holder),/regional parked source leased|regional source revision or owner changed/);
 await assert.rejects(run("UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE epoch_id=? AND epoch_at=? AND cell_key=? AND category='ordinary-street'",epochId,epochAt,q.cells[0]),/regional source revision or owner changed/);
 await assert.rejects(run('INSERT INTO fixture_writer_event VALUES(?,?,?,?)','competing-two-cell',epochId,epochAt,JSON.stringify(q.cells)),/fixture source leased/);
 const conflict=/regional source revision or owner changed|regional parked source leased/;
 const drive=JSON.stringify({registeredMotion:{pose:park,seen:Date.now()}});
 const depart=JSON.stringify({caravan:{...car,vehicleParking:{status:'driving',revision:2,pose:{...park,x:x+50000}}}});
 const replace="INSERT OR REPLACE INTO society_entities VALUES('people',?,4,?)";
 const busBody=JSON.stringify({source:'committed-vehicle-frame',x,y,angle:0});
 const moves=[
  ["UPDATE society_presence SET x=x+5 WHERE actor=?",uid],
  ["INSERT INTO society_outfits VALUES(?,?)",uid,drive],
  [replace,holder,depart],
  ["INSERT INTO world63_bus_motion VALUES(?,?,1,?,'v1',1,0,'foot',?,?,?, ?,NULL)",uid,player,epochId+':'+epochAt,worldMs,6100,x,y],
  ["INSERT INTO world63_bus_vehicle_frames VALUES(?,'bus',4,?,?,6100,1,1,'capture',?)",epochId+':'+epochAt,worldVersion,worldMs,busBody],
  ["INSERT OR REPLACE INTO society_world SELECT singleton,version,json_set(body,'$.trafficOrders',json('[1]')) FROM society_world"]
 ];
 for(const args of moves)await assert.rejects(run(...args),conflict);
 await assert.rejects(raw.batch([sql("INSERT INTO society_presence VALUES('far','street',?,?,0,1)",x+50000,y),sql(...moves[1])]),conflict);
 assert.equal(await first("SELECT * FROM society_presence WHERE actor='far'"),null);
 assert.equal((await first("SELECT revision FROM society_entities WHERE entity_id=?",holder)).revision!==4,true);
 const current=frames[0],next={...current,expectedRevision:current.expectedRevision+1},f=next.scope;await assert.rejects(run('INSERT INTO world63_region_frame_event_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',f.epochId,f.epochAt,next.cellKey,f.city,f.topologyHash,next.bounds[0],next.bounds[2],next.bounds[1],next.bounds[3],f.worldVersion,f.worldMs,f.clockRevision,next.fromRealMs,next.throughRealMs,next.fromMotionMs,next.motionMs,next.expectedRevision,next.expectedRevision+1,digest(next),JSON.stringify(next)),/regional frame stale/);
 assert.equal(await coordinator.cancelLease(env,evidence,A),true);
 assert.equal(await coordinator.verifyRegionalLease(env,evidence.lease,q),false);
 for(const args of moves)await run(...args);
 assert.equal((await first("SELECT count(*) n FROM world63_region_source_watermark_v1 WHERE category<>'formal-motion' AND valid=1")).n,0);
 await run(replace,holder,JSON.stringify({caravan:car}));
 // Once unlocked the actual formal player movement commits through existing
 // immutable source guard and automatically invalidates the active frame.
 await run(ins,...receipt('player',uid,player,'normal-player',0,'walk',originalAt+400,x+20,y+40,x+22,y+40));
 assert.equal((await first("SELECT seq FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?",uid)).seq,1);
 assert.equal(await coordinator.readRegionalCoverage(env,q),null);
 // No new frame is inferred from a movement write; a fresh complete source
 // attestation is required. A replayed stale frame fails CAS.
 assert.equal((await coordinator.publishFrames(env,{frames,rect,observerUid:uid},A)).ok,false);
 // A current lease cannot authorize generated motion under the existing source
 // guard. Candidate intent + source + outcome roll back together.
 claim=claimAt();q={...q,claim};frames=refreshFrames(await makeFrames(claim));await writeWatermarks(frames);assert.equal((await coordinator.publishFrames(env,{frames,rect,observerUid:uid},A)).ok,true);
 const g=await coordinator.readRegionalCoverage(env,q);assert.ok(g);
 const r={epochId,epochAt,subjectKind:'generated-npc',subjectKey:'1',cid:npc,generation:1,requestId:'fixture-unenabled-npc',expectedSeq:0,kind:'hold',worldVersion,worldMs,realMs:claim.throughRealMs,topologyHash,x0:x,y0:y,x,y,sourceReceipt:'fixture-guard-authority',payloadHash:digest('fixture-unenabled-npc')};
 assert.equal((await coordinator.commitFormalMotion(env,g,r,A)).ok,false);assert.equal((await first('SELECT count(*) n FROM world63_region_lease_intent_v1')).n,0);assert.equal((await first("SELECT count(*) n FROM world63_formal_motion_receipts WHERE request_id='fixture-unenabled-npc'")).n,0);await coordinator.cancelLease(env,g,A);
 // Exact synthetic future source authorization fixture replaces ONLY the old
 // guard in this isolated DB; this is not a proposed production guard change.
 await run('DROP TRIGGER world63_formal_motion_guard');
 await run(`CREATE TRIGGER world63_formal_motion_guard BEFORE INSERT ON world63_formal_motion_receipts BEGIN SELECT RAISE(ABORT,'fixture motion source not authorized') WHERE NEW.subject_kind<>'generated-npc' OR NOT EXISTS(SELECT 1 FROM world63_region_lease_intent_v1 i WHERE i.request_id=NEW.request_id AND i.payload_hash=NEW.payload_hash); END`);
 claim=claimAt();q={...q,claim};frames=refreshFrames(await makeFrames(claim));await writeWatermarks(frames);assert.equal((await coordinator.publishFrames(env,{frames,rect,observerUid:uid},A)).ok,true);
 const ready=await coordinator.readRegionalCoverage(env,q);assert.ok(ready);const rr={...r,requestId:'fixture-authorized-one',payloadHash:digest('fixture-authorized-one'),realMs:claim.throughRealMs};
 const result=await coordinator.commitFormalMotion(env,ready,rr,A);assert.equal(result.ok,true,JSON.stringify(result));assert.equal((await first("SELECT seq FROM world63_formal_motion_heads WHERE subject_kind='generated-npc' AND subject_key='1'")).seq,1);
 assert.equal((await first("SELECT count(*) n FROM world63_region_lease_outcome_v1 WHERE kind='committed'")).n,1);assert.equal((await coordinator.commitFormalMotion(env,ready,rr,A)).ok,false);
 assert.equal(await coordinator.verifyRegionalLease(env,ready.lease,q),false);
 const plan=await all('EXPLAIN QUERY PLAN SELECT * FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ?',epochId,epochAt,'player',rect[0],rect[2],rect[1],rect[3]);assert.ok(plan.some(p=>String(p.detail).includes('world63_formal_motion_scene_index')));
 t.diagnostic(JSON.stringify({actualMap:true,cellKeys:q.cells,actualNativeD1:process.env.REGIONAL_LOCAL_SQLITE!=='1',actualSQLite:true,partial:{canonical:2,parked:1,visualHints:1,dbStatements:5,complete:false},concurrentLeaseWinner:1,formalPlayerAndRegisteredParkBlocked:true,syntheticOtherSourceBlocked:true,oldGuardRejectedGenerated:true,atomicFutureSyntheticReceipt:true,sourceChecks,queryCount:queries,batches,sourceIndex:true,productionWrites:0,allSourceProofIsSyntheticFixture:true}));
});
