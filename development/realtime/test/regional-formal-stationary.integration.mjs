import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const fixture=JSON.parse(read('../evidence/r861-formal-stationary-schema-fixture.json'));const src={...fixture,provider:read('../src/regional-formal-stationary-source.mjs'),ddl:[read('../../society/world63-regional-collision-coordinator-candidate.sql'),read('../../society/world63-regional-parked-fence-candidate.sql')],writers:read('../../society/world63-regional-writers.mjs'),familyFences:read('../src/regional-family-observation-fences.mjs')};
const strip=s=>s.replace(/^import .*?;\s*/gm,'').replace(/\bexport\s+(?=(?:async\s+)?(?:function|const|class))/g,'');
const mod=(s,deps,names)=>new Function(...Object.keys(deps),strip(s)+'\nreturn {'+names.join(',')+'};')(...Object.values(deps));
const writers=mod(src.writers,{},['regionalWriterDDL','beginObservation','commitObservation']), ff=mod(src.familyFences,{},['familyRegionalObservationDDL']);
const regionalReadinessAuthority=Symbol('private reviewed regional owner only');
const {createFormalStationaryOwner,formalStationaryDDL,formalStationarySchemaPins,formalWindowSQL}=mod(src.provider,{regionalReadinessAuthority},['createFormalStationaryOwner','formalStationaryDDL','formalStationarySchemaPins','formalWindowSQL']);
const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=OFF;PRAGMA recursive_triggers=OFF;CREATE TABLE users(id TEXT PRIMARY KEY)');
for(const q of src.tables)db.exec(q.sql);
db.exec("CREATE TABLE world63_bus_motion(uid TEXT,cid TEXT,generation INTEGER,world_epoch TEXT,lease TEXT,receipt TEXT,x INTEGER,y INTEGER);CREATE TABLE world63_bus_vehicle_frames(world_epoch TEXT,vehicle_id TEXT,capture_id TEXT,body TEXT);");
const prep=(sql,a=[])=>({first:async()=>db.prepare(sql).get(...a)??null,all:async()=>({results:db.prepare(sql).all(...a),success:true}),run:async()=>({success:true,changes:db.prepare(sql).run(...a).changes}),_sql:sql,_a:a});
const d1={prepare(sql){return {...prep(sql),bind(...a){return prep(sql,a)}}},batch:async rows=>{db.exec('BEGIN IMMEDIATE');try{const out=rows.map(x=>{const st=db.prepare(x._sql);if(/^\s*(SELECT|WITH SELECT)/i.test(x._sql))return {success:true,results:st.all(...x._a)};return {success:true,meta:{changes:st.run(...x._a).changes}}});db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
const sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const epochId='national-initial-world.formal.v2',epochAt=1001,topologyHash='c'.repeat(64),worldMs=2200,worldVersion=5,clockRevision=1,city=0;
const scope={epochId,epochAt,worldVersion,worldMs,city,topologyHash,clockRevision},now=Date.now(),from=now-200,through=now-20;
const player='player-fixture',npc='11',mover='mover-fixture';
db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,worldVersion,JSON.stringify({format:2,now:worldMs}));
db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
function actor(u,c,x,y){db.prepare('INSERT INTO users VALUES(?)').run(u);db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',u,1,JSON.stringify({cid:c,generation:1}));db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(u,'alias-'+u,'street',x,y,0,now-10)}
function motion(k,id,cid,seq,x0,y0,x,y,at,kind){
 const req='receipt-'+id+'-'+seq;db.prepare('INSERT INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,k,id,cid,1,seq,worldVersion,worldMs,at,topologyHash,x,y,req);
 db.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,k,id,cid,1,req,seq-1,kind,worldVersion,worldMs,at,topologyHash,x0,y0,x,y,'fixture-source',sha(req))
}
actor(player,'cid-player',150,150);motion('player',player,'cid-player',1,150,150,150,150,now-1000,'hold');motion('generated-npc',npc,'cid-npc',0,200,200,200,200,now-1000,'generated-scene-anchor');
actor(mover,'cid-mover',8500,7300);motion('player',mover,'cid-mover',2,8440,7300,8500,7300,now-50,'walk');
for(let i=0;i<1000;i++)motion('generated-npc',String(10000+i),'cid-distant-'+i,0,100000+i*10,130000,100000+i*10,130000,now-100000,'generated-scene-anchor');
for(const q of src.indexes)db.exec(q.sql);
for(const q of src.ddl)db.exec(q);
for(const q of [...writers.regionalWriterDDL(),...ff.familyRegionalObservationDDL(),...formalStationaryDDL])db.exec(q);
for(const q of src.triggers)if(!db.prepare('SELECT 1 FROM sqlite_schema WHERE name=?').get(q.name))db.exec(q.sql);
const env={XILE_DB:d1,WORLD63_REGION_FORMAL_STATIONARY_SOURCE:'owner-reviewed-formal-stationary-v2'};
const readMotionContext=async()=>({uid:player,actorCid:'cid-player',actorGeneration:1,clockRunning:true,epochId,epochAt,worldVersion,processedMs:worldMs,topologyHash,topologyRevision:'map-v1',map:{at:()=>({})},resolveCity:()=>0});
const owner=createFormalStationaryOwner({sourceHash:sha(src.provider),readMotionContext,legalPoint:async()=>true,wall:()=>now});
const frame={scope,cellKey:'1',bounds:[0,0,840,720],fromRealMs:from,throughRealMs:through,fromMotionMs:1,motionMs:2},movingFrame={...frame,cellKey:'2',bounds:[8400,7200,9240,7920]};
const checks=[],check=async(n,f)=>{try{await f();checks.push({n,pass:true})}catch(e){checks.push({n,pass:false,error:e.message})}};
const reserve=async(f=frame)=>writers.beginObservation(d1,scope,[{cellKey:f.cellKey,bounds:f.bounds}]);
const validToken=f=>db.prepare('SELECT valid FROM world63_region_observation_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=?').get(epochId,epochAt,f.cellKey)?.valid;
const wm=()=>db.prepare("SELECT valid FROM world63_region_source_watermark_v1 WHERE cell_key='1' AND category='formal-motion'").get()?.valid;
let pin,source,token,current;
await check('exact real formal schema pin installed only with explicit source flag',async()=>{assert.equal(await owner.readInstalled({...env,WORLD63_REGION_FORMAL_STATIONARY_SOURCE:'off'},regionalReadinessAuthority),null);pin=await owner.readInstalled(env,regionalReadinessAuthority);assert.ok(pin?.verified,JSON.stringify({pin}));assert.equal(pin.db,d1);assert.equal(formalStationarySchemaPins.length,54)});
await check('actual durable two formal stationary heads and immutable receipts form only formal source category',async()=>{token=await reserve();source=await owner.collectFrameSource(env,{frame,observerUid:player,observationToken:token},regionalReadinessAuthority);assert.ok(source);assert.equal(source.category,'formal-motion');assert.equal(source.complete,true);assert.equal(source.sourceRevision,1);assert.deepEqual(source.payload.stationaryHeadReceipts,['receipt-11-0','receipt-player-fixture-1']);assert.deepEqual(source.payload.overlayOwnerCids,[]);assert.equal(db.prepare('SELECT count(*) n FROM world63_region_source_watermark_v1').get().n,0)});
await check('precommit exact current token verifies; wrong token/source digest refuses',async()=>{const a={frame,source,scope,sourceFence:pin,observationToken:token,observerUid:player};assert.ok((await owner.verifyFrameReceipt(env,a,regionalReadinessAuthority))?.verified);assert.equal(await owner.verifyFrameReceipt(env,{...a,observationToken:'wrong'},regionalReadinessAuthority),null);assert.equal(await owner.verifyFrameReceipt(env,{...a,source:{...source,sourceDigest:'b'.repeat(64)}},regionalReadinessAuthority),null)});
await check('atomic original observation writer commits formal watermark; postcommit source re-verifies',async()=>{await d1.batch(writers.commitObservation(d1,token,[{...frame,sources:[source]}]));assert.equal(wm(),1);assert.equal(validToken(frame),0);const a={frame,source,scope,sourceFence:pin,observerUid:player};assert.ok((await owner.verifyFrameReceipt(env,a,regionalReadinessAuthority))?.verified)});
await check('actual original active regional lease aborts formal role mutation atomically',async()=>{
 const others=['ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'].map((c,i)=>({category:c,sourceOwner:'fixture-other-'+i,sourceRevision:1,receiptId:'fixture-r-'+i,sourceDigest:sha('fixture-other-'+i),complete:true,payload:c==='ordinary-street'?{accountedPresenceActors:[],sweptBodies:[]}:c==='registered-parked'?{parkedOwnerKeys:[]}:{sweptBodies:[]}}));
 for(const x of others)db.prepare('INSERT INTO world63_region_source_watermark_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'1',x.category,x.sourceOwner,x.sourceRevision,x.receiptId,x.sourceDigest,1,0,840,0,720,city,topologyHash,worldVersion,worldMs,clockRevision,from,through,1,2);
 const full={...frame,expectedRevision:0,sources:[source,...others]},hash=sha(full);db.prepare('INSERT INTO world63_region_frame_event_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'1',city,topologyHash,0,840,0,720,worldVersion,worldMs,clockRevision,from,through,1,2,0,1,hash,JSON.stringify(full));
 const claim={...scope,fromRealMs:from+1,throughRealMs:through,subjectKey:npc,cid:'cid-npc',generation:1,priorMotionReceipt:'receipt-11-0'},refs=[['1',1,hash]],id='fixture-formal-role-lease',proof=sha('fixture-only'),issuedAt=Date.now(),expires=issuedAt+2000,claimHash=sha(claim),fence=sha([id,claimHash,refs,proof,issuedAt,expires]);
 db.prepare('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,epochId,epochAt,claimHash,fence,JSON.stringify(claim),JSON.stringify(refs),JSON.stringify([100,100,200,200]),proof,issuedAt,expires);
 const before=db.prepare("SELECT body FROM society_entities WHERE entity_id=?").get(player).body;assert.throws(()=>db.prepare("UPDATE society_entities SET body=json_set(body,'$.incident.stage','dead') WHERE entity_id=?").run(player),/regional source watermark cell leased|regional source/);
 assert.equal(db.prepare("SELECT body FROM society_entities WHERE entity_id=?").get(player).body,before);assert.equal(wm(),1);db.prepare("INSERT INTO world63_region_lease_outcome_v1 VALUES(?,'cancelled',NULL,NULL,?)").run(id,Date.now())
});
await check('actual moving receipt in window refuses category, no path fabricated',async()=>{const t=await reserve(movingFrame);assert.equal(await owner.collectFrameSource(env,{frame:movingFrame,observerUid:player,observationToken:t},regionalReadinessAuthority),null)});
await check('actual role legal/body state invalidates formal watermark and first observation with durable head unchanged',async()=>{token=await reserve();db.prepare("UPDATE society_entities SET body=json_set(body,'$.incident.stage','dead') WHERE entity_id=?").run(player);assert.equal(wm(),0);assert.equal(validToken(frame),0);assert.equal(db.prepare("SELECT seq FROM world63_formal_motion_heads WHERE subject_key=?").get(player).seq,1);assert.equal(await owner.verifyFrameReceipt(env,{frame,source,scope,sourceFence:pin,observerUid:player},regionalReadinessAuthority),null);db.prepare("UPDATE society_entities SET body=json_remove(body,'$.incident') WHERE entity_id=?").run(player)});
await check('REPLACE prior alias conflict invalidates old formal head observation; unrelated region intact',async()=>{token=await reserve();const tf=await reserve(movingFrame);db.prepare("INSERT INTO users VALUES('different')").run();db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run('different','alias-'+player,'street',30000,30000,0,now);assert.equal(validToken(frame),0);assert.equal(validToken(movingFrame),1);db.prepare('DELETE FROM society_presence WHERE actor=?').run('different');db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(player,'alias-'+player,'street',150,150,0,now-10)});
await check('NPC principal vehicle overlay and family driving owner invalidate formal observation',async()=>{token=await reserve();db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,?,?,?,?)').run('npc-economy:11',epochId,epochAt,11,'cid-npc',1,1,worldMs,1,JSON.stringify({caravan:{vehicleParking:{status:'parked',pose:{x:200,y:200}}}}));assert.equal(validToken(frame),0);token=await reserve();db.prepare('INSERT INTO world63_family_vehicle_live_v1 VALUES(?,?,?,?,?,?,?)').run('car-npc','npc-economy:11','npc-economy:11','fixture-grant','driving',0,JSON.stringify({binding:{epochId,epochAt},trip:{motion:{pose:{x:200,y:200},seen:now}}}));assert.equal(validToken(frame),0);token=await reserve();assert.equal(await owner.collectFrameSource(env,{frame,observerUid:player,observationToken:token},regionalReadinessAuthority),null)});
await check('duplicate receipt/head REPLACE cannot mutate immutable history; next legitimate original apply succeeds',async()=>{
 const guarded=new DatabaseSync(':memory:');try{
  for(const q of src.tables.filter(q=>['world63_formal_motion_heads','world63_formal_motion_receipts'].includes(q.name)))guarded.exec(q.sql);
  for(const q of src.triggers.filter(q=>['world63_formal_motion_head_insert_guard','world63_formal_motion_head_update_guard','world63_formal_motion_head_no_delete','world63_formal_motion_receipt_no_update','world63_formal_motion_receipt_no_delete','world63_formal_motion_apply'].includes(q.name)))guarded.exec(q.sql);
  for(const q of formalStationaryDDL.filter(q=>q.includes('no_replace_v2')))guarded.exec(q);
  const insert=guarded.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'),args=[epochId,epochAt,'player',player,'cid-player',1,'initial',-1,'approved-test-anchor',worldVersion,worldMs,now-1000,topologyHash,150,150,150,150,'fixture',sha('initial')];insert.run(...args);
  const head=guarded.prepare('SELECT * FROM world63_formal_motion_heads').get();
  assert.throws(()=>guarded.prepare('INSERT OR REPLACE INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...args),/regional immutable motion receipt/);
  assert.throws(()=>guarded.prepare('INSERT OR REPLACE INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...Object.values(head)),/regional immutable motion head identity/);
  assert.deepEqual(guarded.prepare('SELECT * FROM world63_formal_motion_heads').get(),head);
  insert.run(epochId,epochAt,'player',player,'cid-player',1,'next',0,'hold',worldVersion,worldMs,now-500,topologyHash,150,150,150,150,'fixture',sha('next'));assert.equal(guarded.prepare('SELECT seq FROM world63_formal_motion_heads').get().seq,1)
 }finally{guarded.close()}
});
const plan=db.prepare('EXPLAIN QUERY PLAN '+formalWindowSQL).all(epochId,epochAt,from,now,0,840,0,720);
console.log(JSON.stringify({checks,passed:checks.filter(q=>q.pass).length,nativeSQLite:true,exactOriginalSchemaPins:formalStationarySchemaPins.length,fixtureHeads:1003,formalCategoryOnly:true,newDdlCount:formalStationaryDDL.length,queryPlan:plan.map(x=>x.detail),productionWrite:0}));if(checks.some(q=>!q.pass))process.exitCode=1;db.close();
