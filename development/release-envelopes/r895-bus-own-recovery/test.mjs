import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';
import {createOriginalBusRecovery,originalBusRecoveryAuthority as B} from './recovery.mjs';
import {pathToFileURL} from 'node:url';
const {createIsolatedBoardGrantIssuer,isolatedBoardGrantIssuerAuthority:I}=await import(process.env.ISSUER_SOURCE?pathToFileURL(process.env.ISSUER_SOURCE).href:new URL('../r895-bus-board-grant-issuer/issuer.mjs',import.meta.url).href);
const {createIsolatedAtomicGrantConsumer,isolatedAtomicGrantAuthority:C}=await import(process.env.CONSUMER_SOURCE?pathToFileURL(process.env.CONSUMER_SOURCE).href:new URL('../r895-bus-atomic-grant-consumer/atomic-consumer.mjs',import.meta.url).href);
import {readFileSync} from 'node:fs';
const source=(name,path)=>readFileSync(process.env[name]??new URL(path,import.meta.url),'utf8');
const busDDL=source('BUS_DDL','../../society/world63-bus-motion.sql');
const grantDDL=source('GRANT_DDL','../r895-bus-atomic-grant-consumer/candidate.sql');
const formalRaw=source('FORMAL_DDL','../../society/world63-formal-motion-encounter-candidate.sql');
const formalDDL=formalRaw.split('\n').filter((x,i)=>i<13||i>=23&&i<29||i>=45&&i<48).join('\n');
const handoffRaw=source('HANDOFF_DDL','../../society/fixtures/r864-formal-bus-handoff-candidate.sql');
const handoffDDL=handoffRaw.slice(0,handoffRaw.indexOf('DROP TRIGGER world63_formal_motion_guard'));
const fleet=source('FLEET_SOURCE','../../society/world63-bus-fleet.mjs');
const boardSQL=fleet.match(/db\.prepare\(`(INSERT INTO world63_confirmed_bus_rides[\s\S]+?RETURNING lease_id)`\)/)[1],releaseQueries=[...fleet.matchAll(/db\.prepare\(`(UPDATE world63_confirmed_bus_rides SET delivered_world_ms=[\s\S]+?RETURNING lease_id)`\)/g)],recoverSQL=releaseQueries[0][1],releaseSQL=releaseQueries[1][1];
const sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(sha(busDDL),'6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a');assert.equal(sha(formalDDL+'\n'),'81a60394c05a0c240a4b6435426d6b6262c2b9a4e9ce6c5f127fe52f9c1a0c1e');
assert.equal(sha(boardSQL),'dfdcc4ccbf1e6bc8f90533b8394b830b489b14fbcecea10bd4cacaffcec4d67f');assert.equal(sha(releaseSQL),'0a1049af6ebe360dc2c7686adfdfc3834930560f7c006d98489bde91ee8333f2');assert.equal(sha(recoverSQL),'ba91bc98500549f515b6043b30560eaf803961e8c3536a5d62adab99c479d928');assert.equal(sha(grantDDL),'33ac5616861be160fca14310892275213a0df332e799ea5531844a98b2122f29');
const categories=['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'];
// Native isolated synthetic fixture. Real original SQL and original
// trigger handoff/seat/exit; upstream timetable/geometry and authority are
// separately tested in the original owner fixture, not claimed as live data.
test('original SQL atomically issued board, durable own recovery, verified arrival and exit receipt',async()=>{
 const raw=new DatabaseSync(':memory:');try{
 raw.exec(`PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INT,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER);
 CREATE TABLE society_presence(actor TEXT,vehicle INT,seen INT);
 CREATE TABLE world63_region_frame_head_v1(epoch_id TEXT,epoch_at INT,cell_key TEXT,revision INT,frame_hash TEXT,valid INT);
 CREATE TABLE world63_region_frame_event_v1(epoch_id TEXT,epoch_at INT,cell_key TEXT,revision INT,frame_hash TEXT,city INT,topology_hash TEXT,world_version INT,world_ms INT,clock_revision INT,motion_ms INT,through_real_ms INT,from_real_ms INT,from_motion_ms INT,min_x INT,max_x INT,min_y INT,max_y INT,frame_json TEXT);
 CREATE TABLE world63_region_source_watermark_v1(epoch_id TEXT,epoch_at INT,cell_key TEXT,category TEXT,source_owner TEXT,source_revision INT,receipt_id TEXT,source_digest TEXT,valid INT,topology_hash TEXT,world_version INT,world_ms INT,clock_revision INT,city INT,min_x INT,max_x INT,min_y INT,max_y INT,from_real_ms INT,through_real_ms INT,from_motion_ms INT,motion_ms INT);`);
 raw.exec(busDDL);raw.exec(formalDDL);raw.exec(handoffDDL);raw.exec(grantDDL);
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async()=>raw.prepare(q).get(...args)??null,all:async()=>({results:raw.prepare(q).all(...args)}),run:async()=>raw.prepare(q).run(...args)});
 const db={prepare:q=>stmt(q),async batch(stmts){raw.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{results:raw.prepare(s.q).all(...s.args)}:{meta:raw.prepare(s.q).run(...s.args),results:[]});raw.exec('COMMIT');return out}catch(e){raw.exec('ROLLBACK');throw e}}};
 const put=(table,row)=>raw.prepare('INSERT INTO '+table+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')').run(...Object.values(row));
 const epochId='national-initial-world.formal.v2',epochAt=100,epoch=epochId+':'+epochAt,uid='fixture',cid='fixture-cid',vehicle='apricot-city-v2/2',route=vehicle+'/0',next=vehicle+'/1',geometry=sha('fixture-geometry'),topology=sha('fixture-topology'),grantOwner=sha('fixture-grant-owner'),seatOwner=sha('fixture-seat-owner'),sourceDigest=sha('fixture-source'),seatHash=sha('fixture-seat-proof'),now=Date.now();
 const clock={paused:false,revision:3,worldMs:3000,motionMs:5000},a={ok:true,uid,cid,generation:1,epoch:{id:epochId,at:epochAt},worldEpoch:epoch,expectedVersion:7,clock};
 let fence=null;if(process.env.FENCE_SOURCE){const {isolatedExclusiveLine2SeatFenceDDL,isolatedExclusiveLine2SeatAuthority:F,inspectIsolatedLine2SeatFence}=await import(pathToFileURL(process.env.FENCE_SOURCE).href),options={grantOwnerHash:grantOwner,seatOwnerHash:seatOwner,fixture:'explicit-synthetic-six-source-bus-grant-v1'};for(const sql of isolatedExclusiveLine2SeatFenceDDL(options,F))raw.exec(sql);fence=await inspectIsolatedLine2SeatFence(db,options,F);assert.equal(fence.sameDatabaseSeatWritesFenced,true);assert.equal(fence.externalCoverageVerified,false)}
 const env={XILE_DB:db},request={},bridge=()=>createOriginalBusRecovery({sessionActor:async()=>a},B),read=()=>bridge().read(request,env,B);
 put('users',{id:uid});put('society_world',{singleton:1,version:7,body:JSON.stringify({format:2,now:2999})});
 put('society_entities',{kind:'people',entity_id:uid,revision:7,body:JSON.stringify({cid,generation:1})});put('society_receipts',{actor:'',command:'initial-national-world',delta:0,request_id:epochId,world_ms:epochAt,version:1});
 put('world63_formal_motion_receipts',{epoch_id:epochId,epoch_at:epochAt,subject_kind:'player',subject_key:uid,cid,generation:1,request_id:'head-origin',expected_seq:0,kind:'hold',world_version:7,world_ms:2999,real_ms:now-50,topology_hash:topology,x0:100,y0:100,x:100,y:100,source_receipt:'fixture-origin',payload_hash:sha('fixture-head')});
 put('world63_bus_formal_handoff_v1',{handoff_id:'handoff',uid,cid,generation:1,epoch_id:epochId,epoch_at:epochAt,topology_hash:topology,head_seq:1,head_receipt:'head-origin',origin_x:100,origin_y:100,world_version:7,world_ms:2999,motion_ms:4900,clock_revision:3,bus_geometry:geometry,created_real_ms:Date.now(),closed_receipt:null});
 put('world63_bus_wait',{prior:'formal-foot:handoff',receipt:'wait',route,x:100,y:100,motion_ms:5000,world_ms:3000});
 assert.equal((await read()).state,'waiting');
 const fbody=(r,x,y,m,w,token,stop,nextStop)=>JSON.stringify({source:'committed-vehicle-frame',vehicleId:vehicle,route:r,cycle:1,safe:true,doorOpen:true,surfaceToken:token,x,y,angle:0,doorX:x,doorY:y,motionMs:m,worldMs:w,atStop:stop,nextStop});
 const inventory=(r)=>JSON.stringify({route:r,cycle:1,inventory:{model:'v-city',capacity:40,reserved:1,seats:['v-city:2'],external:['v-city:3']}});
 function frame(phase,r,stop,nextStop,x,y){
 const rtime=Date.now(),motion=clock.motionMs,world=clock.worldMs,token='surface-'+phase,capture='frame-'+phase;
 if(phase===1){
 put('world63_bus_surfaces',{world_epoch:epoch,vehicle_id:vehicle,revision:3,world_version:7,motion_ms:motion,surface_version:1,token,body:inventory(r)});
 put('world63_bus_vehicle_frames',{world_epoch:epoch,vehicle_id:vehicle,revision:3,world_version:7,world_ms:world,motion_ms:motion,surface_version:1,ground_revision:1,capture_id:capture,body:fbody(r,x,y,motion,world,token,stop,nextStop)});
 }else{
 raw.prepare('UPDATE world63_bus_surfaces SET motion_ms=?,surface_version=?,token=?,body=?').run(motion,phase,token,inventory(r));
 raw.prepare('UPDATE world63_bus_vehicle_frames SET world_ms=?,motion_ms=?,surface_version=?,capture_id=?,body=?').run(world,motion,phase,capture,fbody(r,x,y,motion,world,token,stop,nextStop));
 }
 raw.exec('DELETE FROM world63_region_frame_head_v1;DELETE FROM world63_region_frame_event_v1;DELETE FROM world63_region_source_watermark_v1;');
 const frameHash=sha('frame-'+phase),bounds=[0,0,400,400],scope={epochId,epochAt,city:0,topologyHash:topology,worldVersion:7,worldMs:2999,clockRevision:3};
 put('world63_region_frame_head_v1',{epoch_id:epochId,epoch_at:epochAt,cell_key:'cell',revision:phase,frame_hash:frameHash,valid:1});
 const rr={epoch_id:epochId,epoch_at:epochAt,cell_key:'cell',city:0,topology_hash:topology,world_version:7,world_ms:2999,clock_revision:3,min_x:0,max_x:400,min_y:0,max_y:400,from_real_ms:rtime-500,through_real_ms:rtime-1,from_motion_ms:motion-100,motion_ms:motion};
 const sources=categories.map(category=>({category,sourceOwner:'fixture-'+category,sourceRevision:phase,receiptId:'r-'+phase+category,sourceDigest:sha(phase+category),complete:true}));
 put('world63_region_frame_event_v1',{...rr,revision:phase,frame_hash:frameHash,frame_json:JSON.stringify({sources})});
 for(const s of sources)put('world63_region_source_watermark_v1',{...rr,category:s.category,source_owner:s.sourceOwner,source_revision:phase,receipt_id:s.receiptId,source_digest:s.sourceDigest,valid:1});
 const key={epoch,revision:3,worldVersion:7,motionMs:motion,worldMs:world,vehicleId:vehicle},seat={db,key,source:'isolated-exclusive-seat-owner-v1',sourceHash:seatOwner,proofHash:seatHash,externalSeatIds:['v-city:3']};
 return {key,scope,seat,token,capture,phase,frameRefs:[['cell',phase,frameHash]],rect:bounds}
 }
 const f=frame(1,route,'stop1','stop2',100,100);
 const context={db,...f,source:'isolated-reviewed-board-context-v1',verified:true,uid,cid,generation:1,geometryDigest:geometry,sourceDigest,route,cycle:1,frameId:f.capture,surfaceToken:f.token,surfaceVersion:1,foot:{receipt:'wait',seq:2,x:100,y:100}};
 const cells=async()=>[{cellKey:'cell',bounds:[0,0,400,400]}];
 const issuer=createIsolatedBoardGrantIssuer({db,fixture:'explicit-synthetic-six-source-bus-grant-v1',readReviewedBoardContext:async()=>context,verifySeatOwner:async()=>true,expectedCells:cells,grantOwnerHash:grantOwner,seatOwnerHash:seatOwner},I);
 const consumer=createIsolatedAtomicGrantConsumer({db,fixture:'explicit-synthetic-six-source-bus-grant-v1',topologyHash:topology,expectedGrantOwnerHash:grantOwner,expectedSeatOwnerHash:seatOwner,expectedCells:cells},C);
 const grant=await issuer.issue(f.key,I);assert.ok(grant,'real issuer did not write grant');
 const lease='fixture-lease',receipt='fixture-board',version='apricot-city-v2/verified-frame/1',intent={actor:a,op:'board',surface:{privateGrant:grant.grantId,version:1},leaseId:lease,receiptId:receipt,vehicleId:vehicle,route,cycle:1,surfaceRoute:route,surfaceCycle:1,surfaceToken:f.token,frameId:f.capture,writeWorldMs:clock.worldMs,writeMotionMs:clock.motionMs,geometryDigest:geometry};
 // exact original board statement and canonical original trigger mutation
 const args=[lease,receipt,uid,cid,1,epoch,version,geometry,route,vehicle,1,'stop1','stop2',clock.worldMs,clock.motionMs,6000,200,200,'wait',3,f.token,7,f.capture,epoch,vehicle];
 if(fence)assert.throws(()=>raw.prepare(boardSQL).get(...args),/line2 requires atomic seat grant/);
 const board=await consumer.write(intent,boardSQL,args);assert.equal(board?.lease_id,lease);
 let r=await read();assert.equal(r.state,'riding');assert.equal(r.leaseId,lease);assert.equal(r.seatId,'v-city:2');
 assert.equal((await consumer.write(intent,boardSQL,args)),null);
 if(fence){assert.throws(()=>raw.prepare("UPDATE world63_confirmed_bus_rides SET seat_id='v-city:4' WHERE lease_id=?").run(lease),/line2 seat identity immutable/);assert.throws(()=>raw.prepare('DELETE FROM world63_confirmed_bus_rides WHERE lease_id=?').run(lease),/line2 seat history immutable/);
 const old=raw.prepare('SELECT * FROM world63_confirmed_bus_rides WHERE lease_id=?').get(lease),alias={...old,route_key:'apricot-city-v2/3/0',vehicle_id:'apricot-city-v2/3',topology_version:'legacy',foot_receipt:null};const fields=Object.keys(alias);assert.throws(()=>raw.prepare('INSERT OR REPLACE INTO world63_confirmed_bus_rides('+fields.join(',')+') VALUES('+fields.map(()=>'?').join(',')+')').run(...Object.values(alias)),/line2 seat history cannot be replaced/);put('users',{id:'fixture-other'});put('world63_confirmed_bus_rides',{...alias,lease_id:'unrelated',boarding_receipt:'other-board',uid:'fixture-other',cid:'other-cid'});assert.throws(()=>raw.prepare('UPDATE OR REPLACE world63_confirmed_bus_rides SET lease_id=? WHERE lease_id=?').run(lease,'unrelated'),/line2 seat history cannot be replaced/);}
 clock.motionMs=5300;clock.worldMs=3100;r=await read();assert.equal(r.state,'riding-awaiting-frame');assert.equal(r.leaseId,lease);assert.equal(r.position,undefined);
 const f2=frame(2,route,'stop1','stop2',150,150);r=await read();assert.equal(r.state,'riding');assert.deepEqual(r.position,{x:150,y:150,angle:0});
 clock.motionMs=6010;clock.worldMs=3200;r=await read();assert.equal(r.state,'awaiting-verified-arrival');
 const f3=frame(3,next,'stop2','stop3',200,200);r=await read();assert.equal(r.state,'awaiting-exit');
 // Exact arrival owner input is explicit synthetic fixture, not generated by
 // the recovery read. Original handoff guard applies canonical exit receipt.
 const arrived='fixture-arrival';if(process.env.RECOVER_ISSUER_SOURCE){const {createIsolatedRecoveryGrantIssuer,isolatedRecoveryGrantIssuerAuthority:R}=await import(pathToFileURL(process.env.RECOVER_ISSUER_SOURCE).href);
 clock.motionMs=6400;clock.worldMs=3300;const f4=frame(4,next,'stop3','stop4',300,300),landingToken='landing-surface';
 put('world63_bus_surfaces',{world_epoch:epoch,vehicle_id:'landing:'+lease,revision:3,world_version:7,motion_ms:clock.motionMs,surface_version:4,token:landingToken,body:JSON.stringify({route,cycle:1})});
 const time=Date.now(),key={...f4.key,vehicleId:null},seat={...f4.seat,key,externalSeatIds:[]};
 const releaseContext={db,...f4,key,seat,vehicleId:vehicle,source:'isolated-reviewed-recovery-context-v1',verified:true,uid,cid,generation:1,geometryDigest:geometry,sourceDigest,route,cycle:1,surfaceRoute:route,surfaceCycle:1,frameId:f3.capture,surfaceToken:landingToken,surfaceVersion:4,leaseId:lease,boardingReceipt:receipt,arrivalReceipt:arrived};
 const releaseIssuer=createIsolatedRecoveryGrantIssuer({db,fixture:'explicit-synthetic-six-source-bus-grant-v1',readReviewedRecoveryContext:async()=>releaseContext,verifySeatOwner:async()=>true,expectedCells:cells,grantOwnerHash:grantOwner,seatOwnerHash:seatOwner},R);
 assert.equal(await releaseIssuer.issue(key,R),null,'no actual landing arrival intent');
 put('world63_bus_formal_arrival_v1',{handoff_id:'handoff',lease_id:lease,frame_id:f3.capture,surface_token:landingToken,mode:'recovered',ground_revision:1,world_version:7,world_ms:clock.worldMs,motion_ms:clock.motionMs,clock_revision:3,x:200,y:200,arrival_receipt:arrived,payload_hash:sha('fixture-arrival'),created_real_ms:time-1,expires_real_ms:time+1000});
 const win=raw.prepare('SELECT * FROM world63_bus_arrival_windows WHERE lease_id=?').get(lease);assert.equal(win.frame,f3.capture);
 raw.prepare('DELETE FROM world63_bus_arrival_windows WHERE lease_id=?').run(lease);assert.equal(await releaseIssuer.issue(key,R),null,'missing actual prior arrival window');put('world63_bus_arrival_windows',win);
 releaseContext.arrivalReceipt='wrong';assert.equal(await releaseIssuer.issue(key,R),null);releaseContext.arrivalReceipt=arrived;
 raw.exec("UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE category='public-transit'");assert.equal(await releaseIssuer.issue(key,R),null);raw.exec("UPDATE world63_region_source_watermark_v1 SET valid=1 WHERE category='public-transit'");
 raw.prepare("UPDATE world63_bus_surfaces SET motion_ms=motion_ms-1 WHERE token=?").run(landingToken);assert.equal(await releaseIssuer.issue(key,R),null);raw.prepare("UPDATE world63_bus_surfaces SET motion_ms=? WHERE token=?").run(clock.motionMs,landingToken);
 const rg=await releaseIssuer.issue(key,R);assert.ok(rg,'recover issuer requires real prior window and current landing source');const releaseGrant=rg.grantId;assert.equal(await releaseIssuer.issue(key,R),null);
 const releaseIntent={...intent,op:'recover',surface:{privateGrant:releaseGrant,version:4},surfaceRoute:route,surfaceCycle:1,surfaceToken:landingToken,frameId:f3.capture,writeWorldMs:clock.worldMs,writeMotionMs:clock.motionMs};
 if(fence)assert.throws(()=>raw.prepare(recoverSQL).get(clock.worldMs,clock.motionMs,lease,lease,f3.capture,landingToken,7,epoch,200,200),/line2 requires atomic release grant/);
 const release=await consumer.write(releaseIntent,recoverSQL,[clock.worldMs,clock.motionMs,lease,lease,f3.capture,landingToken,7,epoch,200,200]);assert.equal(release?.lease_id,lease);
 
 }else{
 const time=Date.now();let releaseGrant='fixture-release-grant',releaseIssuer=null,releaseAuthority,releaseContext;
 if(process.env.RELEASE_ISSUER_SOURCE){const {createIsolatedDoorReleaseGrantIssuer,isolatedDoorReleaseGrantIssuerAuthority:R}=await import(pathToFileURL(process.env.RELEASE_ISSUER_SOURCE).href);releaseAuthority=R;releaseContext={db,...f3,source:'isolated-reviewed-release-context-v1',verified:true,uid,cid,generation:1,geometryDigest:geometry,sourceDigest,route,cycle:1,surfaceRoute:next,surfaceCycle:1,frameId:f3.capture,surfaceToken:f3.token,surfaceVersion:3,leaseId:lease,boardingReceipt:receipt,arrivalReceipt:arrived};releaseIssuer=createIsolatedDoorReleaseGrantIssuer({db,fixture:'explicit-synthetic-six-source-bus-grant-v1',readReviewedReleaseContext:async()=>releaseContext,verifySeatOwner:async()=>true,expectedCells:cells,grantOwnerHash:grantOwner,seatOwnerHash:seatOwner},R);assert.equal(await releaseIssuer.issue(f3.key,R),null,'no arrival intent must deny')}
 put('world63_bus_formal_arrival_v1',{handoff_id:'handoff',lease_id:lease,frame_id:f3.capture,surface_token:f3.token,mode:'door',ground_revision:1,world_version:7,world_ms:clock.worldMs,motion_ms:clock.motionMs,clock_revision:3,x:200,y:200,arrival_receipt:arrived,payload_hash:sha('fixture-arrival'),created_real_ms:time-1,expires_real_ms:time+1000});
if(releaseIssuer){releaseContext.arrivalReceipt='wrong';assert.equal(await releaseIssuer.issue(f3.key,releaseAuthority),null);releaseContext.arrivalReceipt=arrived;
 raw.prepare("UPDATE world63_bus_formal_arrival_v1 SET created_real_ms=?,expires_real_ms=?").run(time-1000,time-1);assert.equal(await releaseIssuer.issue(f3.key,releaseAuthority),null);raw.prepare("UPDATE world63_bus_formal_arrival_v1 SET created_real_ms=?,expires_real_ms=?").run(time-1,Date.now()+1000);
 raw.exec("UPDATE world63_bus_vehicle_frames SET body=json_set(body,'$.doorOpen',0)");assert.equal(await releaseIssuer.issue(f3.key,releaseAuthority),null);raw.exec("UPDATE world63_bus_vehicle_frames SET body=json_set(body,'$.doorOpen',1)");
 raw.exec("UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE category='public-transit'");assert.equal(await releaseIssuer.issue(f3.key,releaseAuthority),null);raw.exec("UPDATE world63_region_source_watermark_v1 SET valid=1 WHERE category='public-transit'");
 const rg=await releaseIssuer.issue(f3.key,releaseAuthority);assert.ok(rg,'normal door release issuer must commit exact grant');releaseGrant=rg.grantId;assert.equal(await releaseIssuer.issue(f3.key,releaseAuthority),null)
 }else put('world63_bus_atomic_grant_candidate_v1',{grant_id:releaseGrant,uid,cid,generation:1,epoch_id:epochId,epoch_at:epochAt,topology_hash:topology,geometry_digest:geometry,world_version:7,committed_world_ms:2999,world_ms:clock.worldMs,motion_ms:clock.motionMs,clock_revision:3,surface_version:3,op:'release',vehicle_id:vehicle,route_key:route,cycle:1,scope_vehicle:vehicle,surface_route:next,surface_cycle:1,city:0,min_x:0,max_x:400,min_y:0,max_y:400,source_hash:grantOwner,proof_hash:sha('fixture-release-proof'),source_digest:sourceDigest,seat_source_hash:seatOwner,seat_proof_hash:seatHash,external_seats:'["v-city:3"]',frame_refs:JSON.stringify(f3.frameRefs),issued_real_ms:time-1,expires_real_ms:time+1500});
 const releaseIntent={...intent,op:'release',surface:{privateGrant:releaseGrant,version:3},surfaceRoute:next,surfaceCycle:1,surfaceToken:f3.token,frameId:f3.capture,writeWorldMs:clock.worldMs,writeMotionMs:clock.motionMs};
 if(fence)assert.throws(()=>raw.prepare(releaseSQL).get(clock.worldMs,clock.motionMs,lease,7,f3.token,f3.capture,epoch,200,200),/line2 requires atomic release grant/);
 const release=await consumer.write(releaseIntent,releaseSQL,[clock.worldMs,clock.motionMs,lease,7,f3.token,f3.capture,epoch,200,200]);assert.equal(release?.lease_id,lease);}
 r=await read();assert.equal(r.state,'arrived');assert.equal(r.leaseId,lease);assert.deepEqual(r.position,{x:200,y:200});
 assert.equal(raw.prepare('SELECT closed_receipt FROM world63_bus_formal_handoff_v1').get().closed_receipt,arrived);
 // Canonical walking after release: refresh must not snap to the old bus curb.
 put('world63_formal_motion_receipts',{epoch_id:epochId,epoch_at:epochAt,subject_kind:'player',subject_key:uid,cid,generation:1,request_id:'fixture-walk-after-exit',expected_seq:2,kind:'walk',world_version:7,world_ms:clock.worldMs,real_ms:Date.now()+10,topology_hash:topology,x0:200,y0:200,x:201,y:200,source_receipt:'fixture-walk',payload_hash:sha('fixture-walk')});
 r=await read();assert.equal(r.state,'walking');assert.deepEqual(r.position,{x:201,y:200});
 assert.equal(raw.prepare('SELECT count(*) n FROM world63_bus_atomic_grant_use_candidate_v1 WHERE state=\'consumed\'').get().n,2);
 assert.equal(raw.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
 }finally{raw.close()}
});
