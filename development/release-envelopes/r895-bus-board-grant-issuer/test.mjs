import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createIsolatedBoardGrantIssuer,isolatedBoardGrantIssuerAuthority as A} from './issuer.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const ddl=readFileSync(process.env.ATOMIC_CONSUMER_DDL??new URL('../r895-bus-atomic-grant-consumer/candidate.sql',import.meta.url),'utf8');
assert.equal(sha(ddl),'33ac5616861be160fca14310892275213a0df332e799ea5531844a98b2122f29','exact original #1624 grant schema');
const schema=[
'CREATE TABLE users(id TEXT PRIMARY KEY)',
'CREATE TABLE society_world(singleton INT,version INT,body TEXT)',
'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INT,body TEXT)',
'CREATE TABLE society_receipts(request_id TEXT,actor TEXT,command TEXT,delta INT,version INT,world_ms INT)',
'CREATE TABLE world63_bus_motion(uid TEXT,cid TEXT,generation INT,world_epoch TEXT,topology TEXT,revision INT,receipt TEXT,seq INT,lease TEXT,x INT,y INT,motion_ms INT)',
'CREATE TABLE world63_confirmed_bus_rides(uid TEXT,cid TEXT,generation INT,world_epoch TEXT,lease_id TEXT,boarding_receipt TEXT,route_key TEXT,vehicle_id TEXT,cycle INT,geometry_digest TEXT,boarded_world_ms INT,boarded_motion_ms INT,delivered_world_ms INT,delivered_motion_ms INT)',
'CREATE TABLE world63_bus_surfaces(world_epoch TEXT,vehicle_id TEXT,token TEXT,world_version INT,revision INT,surface_version INT,motion_ms INT,body TEXT)',
'CREATE TABLE world63_bus_vehicle_frames(world_epoch TEXT,vehicle_id TEXT,capture_id TEXT,world_version INT,revision INT,body TEXT)',
'CREATE TABLE world63_region_frame_head_v1(epoch_id TEXT,epoch_at INT,cell_key TEXT,revision INT,frame_hash TEXT,valid INT)',
'CREATE TABLE world63_region_frame_event_v1(epoch_id TEXT,epoch_at INT,cell_key TEXT,revision INT,frame_hash TEXT,city INT,topology_hash TEXT,world_version INT,world_ms INT,clock_revision INT,motion_ms INT,through_real_ms INT,from_real_ms INT,from_motion_ms INT,min_x INT,max_x INT,min_y INT,max_y INT,frame_json TEXT)',
'CREATE TABLE world63_region_source_watermark_v1(epoch_id TEXT,epoch_at INT,cell_key TEXT,category TEXT,source_owner TEXT,source_revision INT,receipt_id TEXT,source_digest TEXT,valid INT,topology_hash TEXT,world_version INT,world_ms INT,clock_revision INT,city INT,min_x INT,max_x INT,min_y INT,max_y INT,from_real_ms INT,through_real_ms INT,from_motion_ms INT,motion_ms INT)'
];
const epoch='national-initial-world.formal.v2',at=100,uid='fixture-player',cid='fixture-cid',vehicle='apricot-city-v2/2',route=vehicle+'/0',topology=sha('topology'),geometry=sha('geometry'),source=sha('source'),seatOwner=sha('seat-owner'),grantOwner=sha('grant-owner'),frameHash=sha('frame'),seatHash=sha('seat-proof'),categories=['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'];
async function fixture(change){
 const raw=new DatabaseSync(':memory:');for(const s of schema)raw.exec(s);raw.exec(ddl);
 const db={prepare:s=>({bind:(...a)=>({first:async()=>raw.prepare(s).get(...a)})})};
 const put=(table,row)=>raw.prepare('INSERT INTO '+table+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')').run(...Object.values(row));
 const now=Date.now(),key={epoch:epoch+':'+at,revision:3,worldVersion:7,motionMs:5000,worldMs:3000,vehicleId:vehicle},scope={epochId:epoch,epochAt:at,city:0,topologyHash:topology,worldVersion:7,worldMs:2999,clockRevision:3},seat={db,key,source:'isolated-exclusive-seat-owner-v1',sourceHash:seatOwner,proofHash:seatHash,externalSeatIds:['v-city:3']},context={db,key,scope,uid,cid,generation:1,source:'isolated-reviewed-board-context-v1',verified:true,geometryDigest:geometry,sourceDigest:source,frameId:'f',surfaceToken:'s',surfaceVersion:1,route,cycle:1,foot:{receipt:'foot',seq:3,x:100,y:100},rect:[0,0,200,200],frameRefs:[['cell',1,frameHash]],seat};
 put('users',{id:uid}); put('society_world',{singleton:1,version:7,body:JSON.stringify({format:2,now:2999})});put('society_entities',{kind:'people',entity_id:uid,revision:7,body:JSON.stringify({cid,generation:1})});put('society_receipts',{request_id:epoch,actor:'',command:'initial-national-world',delta:0,version:1,world_ms:at});
 put('world63_bus_motion',{uid,cid,generation:1,world_epoch:key.epoch,topology:geometry,revision:3,receipt:'foot',seq:3,lease:null,x:100,y:100,motion_ms:5000});
 put('world63_bus_surfaces',{world_epoch:key.epoch,vehicle_id:vehicle,token:'s',world_version:7,revision:3,surface_version:1,motion_ms:5000,body:JSON.stringify({route,cycle:1,inventory:{external:seat.externalSeatIds}})});
 put('world63_bus_vehicle_frames',{world_epoch:key.epoch,vehicle_id:vehicle,capture_id:'f',world_version:7,revision:3,body:JSON.stringify({surfaceToken:'s',route,cycle:1,safe:true,doorOpen:true})});
 put('world63_region_frame_head_v1',{epoch_id:epoch,epoch_at:at,cell_key:'cell',revision:1,frame_hash:frameHash,valid:1});
 const f={epoch_id:epoch,epoch_at:at,cell_key:'cell',city:0,topology_hash:topology,world_version:7,world_ms:2999,clock_revision:3,min_x:0,max_x:200,min_y:0,max_y:200,from_real_ms:now-500,through_real_ms:now-1,from_motion_ms:4900,motion_ms:5000};
 const sources=categories.map(category=>({category,sourceOwner:'fixture-'+category,sourceRevision:1,receiptId:'r-'+category,sourceDigest:sha(category),complete:true}));
 put('world63_region_frame_event_v1',{...f,revision:1,frame_hash:frameHash,frame_json:JSON.stringify({sources})});
 for(const s of sources)put('world63_region_source_watermark_v1',{...f,category:s.category,source_owner:s.sourceOwner,source_revision:1,receipt_id:s.receiptId,source_digest:s.sourceDigest,valid:1});
 let n=0;const issuer=createIsolatedBoardGrantIssuer({db,fixture:'explicit-synthetic-six-source-bus-grant-v1',readReviewedBoardContext:async()=>{n++;return context},verifySeatOwner:async()=>true,expectedCells:async()=>[{cellKey:'cell',bounds:[0,0,200,200]}],grantOwnerHash:grantOwner,seatOwnerHash:seatOwner},A);
 try{await change({raw,db,issuer,key,context,seat,put,readCount:()=>n});}finally{raw.close()}
}
const count=raw=>raw.prepare('SELECT count(*) n FROM world63_bus_atomic_grant_candidate_v1').get().n;
test('candidate writes exactly one bounded grant to original #1624 schema, no seat or ledger mutation',async()=>fixture(async({raw,issuer,key})=>{
 const r=await issuer.issue(key,A);assert.ok(r);assert.equal(r.source,'isolated-bus-specific-region-grant-v1');assert.equal(r.authorizesBoard,false);assert.equal(count(raw),1);
 const g=raw.prepare('SELECT * FROM world63_bus_atomic_grant_candidate_v1').get();assert.equal(g.grant_id,r.grantId);assert.equal(g.seat_source_hash,seatOwner);assert.equal(g.op,'board');assert.equal(g.issued_real_ms+1500,g.expires_real_ms);assert.equal(g.external_seats,'["v-city:3"]');assert.equal(raw.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);assert.equal(await issuer.issue(key,A),null);assert.equal(count(raw),1)
}));
test('missing or stale canonical sources cannot issue a grant',async()=>{for(const [label,change] of [
 ['denial of caller',async({issuer,key})=>{assert.equal(await issuer.issue(key,Symbol()),null)}],
 ['stale head',async({raw,issuer,key})=>{raw.exec("UPDATE society_world SET version=8");assert.equal(await issuer.issue(key,A),null)}],
 ['wrong foot receipt',async({raw,issuer,key})=>{raw.exec("UPDATE world63_bus_motion SET receipt='other'");assert.equal(await issuer.issue(key,A),null)}],
 ['wrong region bounds',async({raw,issuer,key})=>{raw.exec("UPDATE world63_region_frame_event_v1 SET max_x=199");assert.equal(await issuer.issue(key,A),null)}],
 ['invalid watermark',async({raw,issuer,key})=>{raw.exec("UPDATE world63_region_source_watermark_v1 SET valid=0 WHERE category='formal-motion'");assert.equal(await issuer.issue(key,A),null)}],
 ['closed door',async({raw,issuer,key})=>{raw.exec("UPDATE world63_bus_vehicle_frames SET body=json_set(body,'$.doorOpen',0)");assert.equal(await issuer.issue(key,A),null)}],
 ['external mismatch',async({raw,issuer,key})=>{raw.exec("UPDATE world63_bus_surfaces SET body=json_set(body,'$.inventory.external',json('[]'))");assert.equal(await issuer.issue(key,A),null)}],
 ['production fixture rejected',async({db})=>assert.equal(createIsolatedBoardGrantIssuer({db,fixture:'production'},A),null)]
 ])await fixture(async f=>{await change(f);assert.equal(count(f.raw),0,label)})});
