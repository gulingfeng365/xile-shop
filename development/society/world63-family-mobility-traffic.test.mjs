import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {sandbox} from './preview.mjs';
import {drivingScene,start,end,commuteSamples,world} from './world63-family-mobility-driving-fixture.mjs';
import {familyDriveAuthority as drive,recordFamilyMotion,resumeFamilyDrive} from './world63-family-mobility-driving.mjs';
import {familyTrafficSchema,familyReplacedParkSchema,createFamilyTraffic,familyTrafficAuthority as auth} from './world63-family-mobility-traffic.mjs';
import {initializeFamilyD1} from '../../tools/world63-family-mobility-d1-fixture.mjs';

const dir=process.env.FAMILY_REGION_ROOT?pathToFileURL(resolve(process.env.FAMILY_REGION_ROOT)+'/'):new URL('./',import.meta.url);
const path=new URL('world63-regional-collision-coordinator.mjs',dir);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const box=(x=start.x,y=start.y,d=200)=>[x-d,y-d,x+d,y+d];
const category='private-commercial-moving';
const point={...start,x:start.x+14};

async function scenario(t,install=false,beforeDepart){
 const fixture=sandbox();
 t.after(()=>fixture.db.close());
 const s=await drivingScene(fixture);
 if(install){
  for(const file of ['collision-coordinator','parked-fence'])
   fixture.db.exec(readFileSync(new URL('world63-regional-'+file+'-candidate.sql',dir),'utf8'));
  for(const sql of familyTrafficSchema)fixture.db.exec(sql);
  fixture.db.exec(familyReplacedParkSchema);
 }
 await s.command('grant');
 await s.anchor(1);
 await s.command('preparePickup');
 await s.drive(start);
 if(beforeDepart)await beforeDepart(fixture,s);
 await s.command('depart');
 return {s,fixture};
}

test('partial source only, same car, conservative swept corners and no raw account or plate',async t=>{
 const {s,fixture}=await scenario(t);
 const q=()=>({...s.frame(),rect:box()});
 const source={map:world,regionalCellsForRect:()=>[{cellKey:'1'}]};
 assert.equal(createFamilyTraffic(source),null);
 const read=createFamilyTraffic(source,auth);
 const a=await read(fixture,q());
 assert.equal(a.ok,true,a.reason);
 assert.equal(a.complete,false);
 assert.equal(a.authorizesMovement,false);
 assert.equal(a.writes,0);
 assert.equal(a.category,category);
 assert.equal(a.payload.sweptBodies.length,1);
 const [body]=a.payload.sweptBodies;
 assert.equal(body.x,start.x);
 assert.equal(body.y,start.y);
 assert.deepEqual(await read(fixture,q()),a);
 for(const secret of [...s.ids,s.vehicleId,q().grant,q().householdId])assert.ok(!JSON.stringify(a).includes(secret));
 await s.drive(point);
 await s.step(0);
 const b=await read(fixture,q());
 assert.equal(b.ok,true,b.reason);
 const [moved]=b.payload.sweptBodies;
 assert.equal(moved.id,body.id);
 assert.notEqual(moved.receiptId,body.receiptId);
 assert.equal(moved.x,start.x+7);
 assert.equal(moved.halfLength,body.halfLength+7);
 const edge=box(start.x-body.halfLength,start.y,1);
 assert.deepEqual((await read(fixture,{...q(),rect:edge})).payload.sweptBodies,[moved]);
 assert.deepEqual((await read(fixture,{...q(),rect:box(start.x+400)})).payload.sweptBodies,[]);
 for(const change of [{worldVersion:9999},{worldMs:0},{epochId:'wrong'},{topologyHash:'f'.repeat(64)},
  {nowMs:q().nowMs+2001},{nowMs:q().nowMs-1},{rect:[]}])assert.equal((await read(fixture,{...q(),...change})).ok,false);
 const dup=createFamilyTraffic({...source,regionalCellsForRect:()=>[{cellKey:'1'},{cellKey:'1'}]},auth);
 assert.equal((await dup(fixture,q())).ok,false);
});

async function database(t,fixture){
 if(!process.env.MINIFLARE_MODULE){
  // The preview already executes a real SQLite transaction but omits the
  // D1 success array required by the regional coordinator.
  return {prepare:sql=>fixture.XILE_DB.prepare(sql),async batch(stmts){
   await fixture.XILE_DB.batch(stmts);return stmts.map(()=>({success:true}));
  }};
 }
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{DB:'family-traffic'}});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 await initializeFamilyD1(db,fixture);
 return db;
}

// Run against the coordinator itself from the integrated tree or the
// specified source checkout. No substitute for the regional DDL.
if(process.env.FAMILY_REGION_ROOT||existsSync(path))test('real regional guards block a leased movement and expire intersecting cells on retry',async t=>{
 const {regionalCellsForRect,createRegionalCollisionCoordinator,regionalSourceCategories:categories,
  regionalCollisionOwner:owner}=await import(path);
 const {s,fixture}=await scenario(t,true);
 const db=await database(t,fixture),env={XILE_DB:db};
 const stmt=(sql,...params)=>db.prepare(sql).bind(...params);
 const all=async(sql,...params)=>(await stmt(sql,...params).all()).results;
 const read=createFamilyTraffic({regionalCellsForRect,map:world},auth);
 const rect=box(start.x,start.y,315);
 const q={...s.frame(),rect};
 const {epochId,epochAt,worldVersion,worldMs,topologyHash,uid:observerUid}=q;
 const scope={epochId,epochAt,worldVersion,worldMs,topologyHash,city:0,clockRevision:4};
 const tiles=regionalCellsForRect(world,rect);
 assert.ok(tiles?.length>1);
 const partial=await read(env,q);
 assert.ok(partial.ok,partial.reason);
 assert.deepEqual(partial.cells,tiles.map(t=>t.cellKey));
 assert.equal(partial.payload.sweptBodies.length,1);
 // Only the test constructs a full set of fixture receipts. The family
 // source cannot vouch for independent commercial/public traffic.
 const at=Date.now();
 const range={fromRealMs:at-100,throughRealMs:at};
 const claim={...scope,...range,subjectKey:'1',cid:'fixture-npc',generation:1,priorMotionReceipt:'fixture-prior'};
 const frames=tiles.map(({cellKey,bounds})=>({cellKey,bounds,scope,expectedRevision:0,...range,
  fromMotionMs:6000,motionMs:6100,sources:categories.map(kind=>{
   const payload=kind==='formal-motion'?{stationaryHeadReceipts:[],overlayOwnerCids:[]}:
    kind==='ordinary-street'?{accountedPresenceActors:[],sweptBodies:[]}:
    kind==='registered-parked'?{parkedOwnerKeys:[]}:kind===category?partial.payload:{sweptBodies:[]};
   return {category:kind,sourceOwner:'fixture-owner:'+kind,sourceRevision:1,receiptId:hash([cellKey,kind]),
    sourceDigest:hash([cellKey,kind,payload]),complete:true,payload};
  })}));
 const proofHash='b'.repeat(64);
 const coordinator=createRegionalCollisionCoordinator({
  readMotionContext:async(_,uid)=>({source:'formal-motion-context-v1',uid,...scope,processedMs:worldMs,
   clockRunning:true,map:world,resolveCity:()=>0}),
  readProcessedClock:async()=>({source:'formal-committed-processed-clock-v1',ok:true,paused:false,
   readyForActualActivities:true,...scope,processedWorldMs:worldMs}),
  readInstalledFenceProof:async()=>({verified:true,sameTransactionalDatabase:true,allWritersFenced:true,
   sourceCategories:categories,proofHash}),
  verifyFrameSources:async(_,actual)=>JSON.stringify(frames)===JSON.stringify(actual)
 });
 const insert=`INSERT INTO world63_region_source_watermark_v1 VALUES(${Array(22).fill('?').join(',')})`;
 await db.batch(frames.flatMap(f=>f.sources.map(source=>stmt(insert,epochId,epochAt,f.cellKey,
  source.category,source.sourceOwner,source.sourceRevision,source.receiptId,source.sourceDigest,1,
  f.bounds[0],f.bounds[2],f.bounds[1],f.bounds[3],0,topologyHash,worldVersion,worldMs,4,at-100,at,6000,6100))));
 const incomplete=structuredClone(frames);
 incomplete[0].sources.find(source=>source.category===category).complete=partial.complete;
 assert.equal((await coordinator.publishFrames(env,{frames:incomplete,rect,observerUid},owner)).ok,false);
 const publication=await coordinator.publishFrames(env,{frames,rect,observerUid},owner);
 assert.ok(publication.ok,publication.code);
 const heads='world63_region_frame_head_v1',watermarks='world63_region_source_watermark_v1';
 const refs=(await all('SELECT cell_key,revision,frame_hash FROM '+heads+' ORDER BY cell_key'))
  .map(x=>[x.cell_key,x.revision,x.frame_hash]);
 assert.equal(refs.length,tiles.length);
 const lease=crypto.randomUUID(),now=Date.now();
 await stmt('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)',
  lease,epochId,epochAt,hash(claim),'e'.repeat(64),JSON.stringify(claim),JSON.stringify(refs),
  JSON.stringify(rect),proofHash,now,now+2000).run();
 await s.drive(point,1,175,env);
 const next={...s.frame(),rect};
 await assert.rejects(recordFamilyMotion(db,next,0,drive),/regional source revision or owner changed/);
 assert.equal((await resumeFamilyDrive(db,next,drive)).sequence,0);
 assert.deepEqual(await read(env,next),partial);
 assert.equal((await all('SELECT cell_key FROM '+heads+' WHERE valid=0')).length,0);
 await stmt("INSERT INTO world63_region_lease_outcome_v1 VALUES(?,'cancelled',NULL,NULL,?)",lease,Date.now()).run();
 assert.equal((await recordFamilyMotion(db,next,0,drive)).sequence,1);
 const refreshed=await resumeFamilyDrive(db,next,drive);
 assert.equal(refreshed.pose.x,point.x);
 const changed=await read(env,next);
 assert.equal(changed.payload.sweptBodies[0].id,partial.payload.sweptBodies[0].id);
 const expired=await all('SELECT category,cell_key FROM '+watermarks+' WHERE valid=0 ORDER BY cell_key');
 assert.ok(expired.length>0&&expired.length<tiles.length);
 assert.ok(expired.every(v=>v.category===category));
 assert.deepEqual((await all('SELECT cell_key FROM '+heads+' WHERE valid=0 ORDER BY cell_key')).map(x=>x.cell_key),
  expired.map(v=>v.cell_key));
 const bad="UPDATE world63_family_vehicle_live_v1 SET seq=seq+1,detail=json_set(detail,'$.previousMotion.x',0) WHERE vehicle_id=?";
 await assert.rejects(async()=>stmt(bad,s.vehicleId).run(),/family traffic segment mismatch/);
 assert.deepEqual(await read(env,next),changed);
});

if(process.env.FAMILY_REGION_ROOT||existsSync(path))test('actual departure and park withdraw their respective moving and registered sources',async t=>{
 const {regionalCellsForRect}=await import(path);
 const marks='world63_region_source_watermark_v1';
 const read=createFamilyTraffic({regionalCellsForRect,map:world},auth);
 const {s,fixture}=await scenario(t,true,async({db},scene)=>{
  const {epochId,epochAt,worldVersion,worldMs,topologyHash}=scene.frame();
  const [{cellKey,bounds}]=regionalCellsForRect(world,box(start.x,start.y,0));
  for(const kind of [category,'registered-parked','public-transit']){
   const record=[epochId,epochAt,cellKey,kind,'fixture:'+kind,1,hash([kind,1]),hash([kind,2]),1,
    bounds[0],bounds[2],bounds[1],bounds[3],0,topologyHash,worldVersion,worldMs,4,Date.now()-100,Date.now(),6000,6100];
   db.prepare(`INSERT INTO ${marks} VALUES(${record.map(()=>'?').join(',')})`).run(...record);
  }
 });
 const valid=()=>fixture.db.prepare('SELECT category FROM '+marks+' WHERE valid=1 ORDER BY category').all().map(v=>v.category);
 assert.deepEqual(valid(),['public-transit']);
 const partial=()=>read(fixture,{...s.frame(),rect:box()});
 assert.equal((await partial()).payload.sweptBodies.length,1);
 const route=commuteSamples();
 for(const [i,pose] of route.entries()){
  if(i&&i%25===0)await s.tick(25*175);
  await s.drive(pose);
  await s.step(i);
 }
 await s.drive(end,1,400);
 await s.step(route.length);
 const [{cellKey,bounds}]=regionalCellsForRect(world,box(end.x,end.y,0));
 const head=s.frame();
 fixture.db.prepare(`UPDATE ${marks} SET valid=1,source_revision=source_revision+1 WHERE valid=0`)
  .run();
 for(const kind of [category,'registered-parked']){
  const row=[head.epochId,head.epochAt,cellKey,kind,'fixture:'+kind,1,hash([kind,3]),hash([kind,4]),1,
   bounds[0],bounds[2],bounds[1],bounds[3],0,head.topologyHash,head.worldVersion,head.worldMs,
   5,Date.now()-100,Date.now(),6100,6200];
  fixture.db.prepare(`INSERT INTO ${marks} VALUES(${row.map(()=>'?').join(',')})`).run(...row);
 }
 await s.command('park');
 assert.deepEqual(valid(),[category,'public-transit','registered-parked']);
 assert.deepEqual((await read(fixture,{...s.frame(),rect:box(end.x,end.y)})).payload.sweptBodies,[]);
 const [receipt]=fixture.db.prepare('SELECT vehicle_id FROM world63_family_vehicle_ends_v1').all();
 assert.equal(receipt.vehicle_id,s.vehicleId);
});
