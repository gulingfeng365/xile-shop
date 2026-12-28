// Whole Worker HTTP fixture: synthetic in-memory DB only. No real request or account.
// Requires exact hash-verified packed module bundle. No imported owner is stubbed.
const assert=(await import('node:assert/strict')).default;
const {DatabaseSync}=await import('node:sqlite');
const {createHash}=await import('node:crypto');
const {readFileSync}=await import('node:fs');
import vm from 'node:vm';


async function verifyWholeWorker(modules, expected){
 const hashes=new Map(expected.map(([name,sha])=>[name,sha]));
 assert.equal(modules.size,hashes.size);
 const m=new Map();
 const resolve=(name,parent)=>{const v=m.get(name.replace(/^\.\//,''));if(!v)throw Error('missing exact module '+name+' '+parent.identifier);return v};
 const load=async(name,parent)=>{const v=resolve(name,parent);if(v.status==='unlinked')await v.link(resolve);if(v.status==='linked')await v.evaluate();return v};
 for(const [name,src] of modules){assert.equal(createHash('sha256').update(src).digest('hex'),hashes.get(name),name);m.set(name,new vm.SourceTextModule(src,{identifier:name,importModuleDynamically:load}))}
 const main=m.get('worker.js');await main.link(resolve);await main.evaluate();
 globalThis.r862ParkingModule=m.get('vehicle-parking-runtime.mjs');return main.namespace.default;
}
import {createRegisteredCommuteEvidence,registeredCommuteAuthority} from '../../development/society/world63-registered-commute-evidence.mjs';
async function runRegisteredParkingHttpFixture({app,fixture,create,writeState,basicSchema}){
 const db=new DatabaseSync(':memory:'),checks=[],responses=[];
 const mark=(name)=>checks.push(name);
 const uid='fixture-player',token='isolated-r859-registered-parking',cid='fixture-cid',at=1700000000000;
 const epoch='national-initial-world.formal.v1',title=structuredClone(fixture.source.title),pose=title.vehicleParking.pose,foot={x:fixture.source.bay.door.x,y:fixture.source.bay.door.y};
 title.insuredUntil=at+1000000; // synthetic test entitlement, not real player mutation
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async(column)=>{const x=db.prepare(q).get(...args);return column?x?.[column]??null:x??null},all:async()=>({results:db.prepare(q).all(...args),success:true,meta:{}}),run:async()=>({success:true,meta:db.prepare(q).run(...args),results:[]})});
 let beforeBatch=null;
 const d1={prepare:q=>stmt(q),async batch(stmts){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f(stmts)}db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:{success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
 try{
  assert.equal(db.prepare('PRAGMA database_list').get().file,'');
  db.exec('PRAGMA foreign_keys=ON');for(const type of ['table','index','trigger'])for(const row of fixture.schema.rows.filter(x=>x.type===type))db.exec(row.sql);db.exec(basicSchema);db.exec(fixture.core);db.exec(fixture.parkFence);
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(uid,uid,'fixture','fixture',0,'2000-01-01');
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(createHash('sha256').update(token).digest('hex'),uid,'2099-01-01','2000-01-01');
  db.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(uid,5000,uid,0,'2000-01-01');
  const st=create(at);assert.equal(st.firms.length,756);
  st.people[uid]={bag:{},energy:70,firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[],cid,generation:1,caravan:title};
  await d1.batch([d1.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epoch,'initial-national-world',0,1,at),...writeState(d1,st,1)]);
  const clock={worldMs:at,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:33000000000};
  const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',XILE_DB:d1,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
  const origin='https://registered-parking-proof.invalid',call=async(body=null,suffix='',headers={})=>{const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+token,...headers},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env),data=await r.json();responses.push({status:r.status,op:suffix||body?.op||'get',error:data.error??null});return {status:r.status,data}};
  const check=(r,status)=>{assert.equal(r.status,status,r.data.error);return r.data};
  const fresh=pos=>call({room:'street',...pos,vehicle:true,style:'sedan',driving:true,parkingDriving:true},'/presence');
  const footFresh=pos=>call({room:'street',...pos,vehicle:false},'/presence');
  const receipts=()=>db.prepare('SELECT request_id,command,delta,version FROM society_receipts WHERE actor=? ORDER BY version').all(uid);
  const motion=()=>JSON.parse(db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(uid).detail).registeredMotion;
  const snapshot=()=>JSON.stringify({presence:db.prepare('SELECT * FROM society_presence WHERE actor=?').get(uid),outfit:db.prepare('SELECT * FROM society_outfits WHERE actor=?').get(uid),person:db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid),receipts:receipts()});
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  const first=check(await call(),200);assert.deepEqual(first.me.verifiedVehicleResume,pose);
  check(await call(null,'',{cookie:''}),401);check(await call({room:'street',...pose},'/presence',{origin:'https://wrong.invalid'}),403);assert.equal(receipts().length,0);mark('authenticated original ingress, wrong session/origin denied');
  const action=(op,extra={})=>call({type:'vehicleParking',op,scope:first.visualReturnScope,plate:title.plate,purchased:title.purchased,request:crypto.randomUUID(),...extra});
  check(await fresh(pose),200);assert.deepEqual(motion().pose,pose);await delay(450);check(await fresh(pose),200);
  const parked=check(await action('park'),200);assert.equal(parked.me.caravan.vehicleParking.status,'parked');assert.equal(parked.me.caravan.vehicleParking.revision,3);assert.deepEqual(parked.me.caravan.vehicleParking.footHead.position,[foot.x,foot.y]);assert.equal(parked.account.deposit,5000);
const owner=r862ParkingModule.namespace,adapter=createRegisteredCommuteEvidence(owner,registeredCommuteAuthority),expect={cid,generation:1,epochId:epoch,epochAt:at,topologyHash:JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body).caravan.vehicleParking.footHead.topologyHash};const observe=()=>adapter.read(env,uid,expect,registeredCommuteAuthority);const parkProof=await observe(); assert.equal(parkProof?.kind,'registered-parked-receipt'); assert.equal(parkProof.complete,false);assert.equal(await adapter.read(env,uid,{...expect,generation:2},registeredCommuteAuthority),null);assert.equal(await adapter.read(env,uid,expect,Symbol()),null);
  assert.deepEqual(check(await call(),200).me.caravan.vehicleParking.pose,pose);
  let before=receipts();assert.equal(check(await action('park',{request:before.at(-1).request_id}),200).replay,true);assert.deepEqual(receipts(),before);check(await action('park',{plate:'wrong-title'}),409);assert.deepEqual(receipts(),before);mark('actual park from original owner, durable refresh, idempotent replay, wrong title rejected');
  check(await footFresh({x:foot.x+100,y:foot.y}),200);assert.equal((await observe())?.footPosition,null);check(await action('preparePickup'),409);
  check(await footFresh(foot),200);const held=check(await action('footStep',{expectedSeq:0,direction:'hold'}),200);assert.equal(held.me.caravan.vehicleParking.footHead.seq,1);const holdProof=await observe();assert.equal(holdProof?.footSeq,1);assert.equal(holdProof?.receiptId,JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body).caravan.vehicleParking.footHead.receiptId);
  check(await footFresh(foot),200);const prep=check(await action('preparePickup'),200),permit=prep.me.caravan.vehicleParking.pickup.id;assert.ok(permit);
  check(await fresh(pose),200);const departed=check(await action('depart',{pickupId:permit}),200);assert.equal(departed.me.caravan.vehicleParking.status,'driving');assert.equal(departed.me.caravan.vehicleParking.revision,4);assert.deepEqual(check(await call(),200).me.verifiedVehicleResume,pose);check(await action('depart',{pickupId:permit}),409);mark('real foot proof, one-use permit, same car departure and refresh');
  check(await fresh(pose),200);await delay(250);const moved={x:pose.x+2,y:pose.y,angle:0};check(await fresh(moved),200);assert.deepEqual(motion().pose,moved);const moveProof=await observe();assert.equal(moveProof?.kind,'registered-vehicle-paired-observation');assert.deepEqual(moveProof.vehiclePose,moved);assert.equal(moveProof.authorizesDriver,false);
  let old=snapshot();const bad=await fresh({x:moved.x+80,y:moved.y,angle:0});check(bad,409);assert.match(bad.data.error,/登记车辆移动未通过/);assert.equal(snapshot(),old);assert.deepEqual(check(await call(),200).me.verifiedVehicleResume,moved);assert.deepEqual((await observe())?.vehiclePose,moved);mark('legal move, inconsistent raw pose rejected before any save, refresh exact');
  // Authentic original SQL objects, synthetic source grants only for isolation;
  // these are not observations of any production transport source.
  const categories=['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'],top='a'.repeat(64),sum='b'.repeat(64),cell='fixture-http-region',bounds={minX:pose.x-300,maxX:pose.x+300,minY:pose.y-300,maxY:pose.y+300};
  await delay(450);check(await fresh(moved),200);
  let now=Date.now(),from=now-100,through=now,ver=db.prepare('SELECT version FROM society_world').get().version;
  for(const k of categories)db.prepare('INSERT INTO world63_region_source_watermark_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,cell,k,'fixture-owner',1,'fixture-'+k,sum,1,bounds.minX,bounds.maxX,bounds.minY,bounds.maxY,0,top,ver,at,3,from,through,1000,1100);
  const sources=categories.map(category=>({complete:true,category,sourceOwner:'fixture-owner',sourceRevision:1,receiptId:'fixture-'+category,sourceDigest:sum}));
  db.prepare('INSERT INTO world63_region_frame_event_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,cell,0,top,bounds.minX,bounds.maxX,bounds.minY,bounds.maxY,ver,at,3,from,through,1000,1100,0,1,'c'.repeat(64),JSON.stringify({sources}));
  const claim={epochId:epoch,epochAt:at,worldVersion:ver,worldMs:at,clockRevision:3,topologyHash:top,city:0,fromRealMs:from,throughRealMs:through};
  db.prepare('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('fixture-http-lease',epoch,at,'d'.repeat(64),'e'.repeat(64),JSON.stringify(claim),JSON.stringify([[cell,1,'c'.repeat(64)]]),JSON.stringify([bounds.minX,bounds.minY,bounds.maxX,bounds.maxY]),'f'.repeat(64),now,now+1900);
  old=snapshot();check(await fresh(moved),409);assert.equal(snapshot(),old);check(await call({leave:true},'/presence'),409);assert.equal(snapshot(),old);check(await action('park'),409);assert.equal(snapshot(),old);mark('active original region lease blocks actual HTTP move/leave/park, no partial save');
  await delay(Math.max(0,now+1980-Date.now()));check(await fresh(moved),200);
  const water=()=>Object.fromEntries(db.prepare('SELECT category,valid FROM world63_region_source_watermark_v1').all().map(x=>[x.category,x.valid]));
  assert.equal(water()['private-commercial-moving'],0);assert.equal(water()['registered-parked'],1);assert.equal(db.prepare('SELECT valid FROM world63_region_frame_head_v1').get().valid,0);
  let marker=motion();check(await call({leave:true},'/presence'),200);assert.equal(await observe(),null);assert.deepEqual(motion(),marker);assert.equal(db.prepare('SELECT seen FROM society_presence WHERE actor=?').get(uid).seen,0);mark('expired lease first observation invalidates moving frame only; leave preserves registered marker');
  check(await fresh(moved),200);await delay(450);check(await fresh(moved),200);
  const repark=check(await action('park'),200);assert.equal(repark.me.caravan.vehicleParking.revision,5);assert.deepEqual(repark.me.caravan.vehicleParking.pose,moved);assert.equal(water()['registered-parked'],0);assert.equal(repark.account.deposit,5000);assert.equal(receipts().filter(x=>x.delta!==0).length,0);mark('second park invalidates parked source in same original commit; no new money or title');
  // Isolated preexisting repaired-water incident fixture; do not create a real-world
  // incident or claim a physical water-entry run. Existing server-authorized
  // recovery pose must remain usable even if ordinary road-motion marker is absent.
  const syntheticRecovered={stage:'cleared',pose:moved,revision:1,at,recoveryDeparturePending:true,repairedAt:at};
  db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.vehicleParking',json(?),'$.caravan.waterIncident',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify({status:'driving',pose:moved,revision:6,at}),JSON.stringify(syntheticRecovered),uid);
  check(await fresh(moved),200);
  const recoveryBefore=snapshot(),refused=await call({type:'vehicleWater',op:'departRecovered',plate:title.plate,purchased:title.purchased,revision:1,request:crypto.randomUUID()});
  check(refused,409);assert.match(refused.data.error,/请核对正式角色及登记车辆/);assert.equal(snapshot(),recoveryBefore);
  const recover=check(await call({type:'vehicleWater',op:'departRecovered',scope:first.visualReturnScope,plate:title.plate,purchased:title.purchased,revision:1,request:crypto.randomUUID()}),200);
  assert.equal(recover.me.caravan.vehicleParking.revision,7);assert.deepEqual(check(await call(),200).me.verifiedVehicleResume,moved);assert.equal(recover.account.deposit,5000);mark('existing authorized repaired-water pose heartbeat preserved; missing scope denied; authorized recovery resumes actual original registered car');
  return {ok:true,checks,responses,receiptCount:receipts().length,deposit:5000,sourceCoverage:'synthetic-case-only',productionWrites:0};
 }finally{db.close()}
}


const dir=process.argv[2];if(!dir)throw Error('Supply exact hash-verified packed R862 combined candidate directory');const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),proof=JSON.parse(read('tools/fixtures/r862-registered-commute-source-proof.json'));
const modules=new Map(proof.modules.map(([name])=>[name,readFileSync(dir+'/'+name,'utf8')]));process.env.CITY_NATIONAL='1';const {create}=await import('../../development/society/model.mjs'),{writeState}=await import('../../development/society/storage.mjs');const app=await verifyWholeWorker(modules,proof.modules);
const fixture={schema:JSON.parse(read('development/society/fixtures/world63-regional-r850-native-schema.json')),source:JSON.parse(read('development/society/fixtures/world63-r857-registered-owner-evidence.json')),core:read('development/society/fixtures/r860-registered-original-region-core.sql'),parkFence:read('development/society/fixtures/r860-registered-original-parked-fence.sql')};console.log(JSON.stringify(await runRegisteredParkingHttpFixture({app,fixture,create,writeState,basicSchema:read('database/schema.sql')}),null,2));
