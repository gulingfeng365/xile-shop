// Whole Worker HTTP fixture: synthetic in-memory DB only. No real request or account.
// Requires exact hash-verified packed module bundle. No imported owner is stubbed.
const assert=(await import('node:assert/strict')).default;
const {DatabaseSync}=await import('node:sqlite');
const {createHash}=await import('node:crypto');
const {readFileSync}=await import('node:fs');
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const {createFormalBusHandoff,createProtectedFormalBusHttp,formalBusHandoffPath,formalBusHandoffAuthority}=await import('../../development/society/world63-formal-bus-handoff-v1.mjs');
const {composeFormalBusMigration}=await import('../../development/society/compose-world63-r864-formal-bus-migration.mjs');
const {apricotTiming}=await import('../../site/city2d-apricot-timing.js');
const {createOriginalBusSource,originalBusSourceAuthority}=await import('../../development/society/world63-original-bus-source-v1.mjs');const {readClock}=await import('../../development/society/worker.mjs');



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
  db.exec('PRAGMA foreign_keys=ON');for(const type of ['table','index','trigger'])for(const row of fixture.schema.rows.filter(x=>x.type===type))db.exec(row.sql);db.exec(basicSchema);db.exec(fixture.core);db.exec(fixture.parkFence);for(const meta of JSON.parse(read('development/society/fixtures/r864-formal-bus-guard-dependencies.json')))db.exec(meta.sql);db.exec('DROP TRIGGER world63_formal_motion_guard');db.exec(read('development/society/fixtures/r864-formal-bus-guard-original.sql'));const migration=composeFormalBusMigration({actualObjects:db.prepare("SELECT name,type,sql FROM sqlite_master").all(),originalBusSql:read('development/society/world63-bus-motion.sql'),formalBusSql:read('development/society/fixtures/r864-formal-bus-handoff-candidate.sql')});db.exec(migration.sql);assert.equal(migration.objects.length,27);assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='world63_motion_origin'").get().n,0);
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

  const first=check(await call(),200),owner=r862ParkingModule.namespace;
  const priorPerson=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body);
  const map=await owner.readParkingCurrentMap(env,uid,priorPerson,db.prepare('SELECT version FROM society_world').get().version);
  assert.ok(map);
  const point={x:7898657,y:8364445},route='apricot-city-v2/6/0',routeNext='apricot-city-v2/6/1';
  env.WORLD63_FORMAL_ENCOUNTER_ACTIVE='owner-approved-formal-encounter-v1';
  env.WORLD63_FORMAL_ENCOUNTER_SCOPE=JSON.stringify({approvalId:'fixture-bus-formal-anchor',uid,cid,generation:1,epochId:epoch,epochAt:at,anchorPosition:[point.x,point.y],topologyHash:map.topologyHash,targetOrdinal:1});
  let currentToken=token;const request=()=>new Request(origin+'/local-bus-owner',{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+currentToken}});
  const formal=async msg=>{const r=await app.fetch(new Request(origin+'/api/world/world63/society/formal-encounter',{method:'POST',headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+token},body:JSON.stringify(msg)}),env),body=await r.json();return {status:r.status,body}};
  let base=apricotTiming[5].offset+apricotTiming[5].period,time=m=>Object.assign(clock,{motionMs:m,worldMs:at+Math.floor(m*1.5),paused:false,rate:1.5,revision:3});
  time(base+1500);
  let version=1,outside=[],coverage={vehicles:true,parked:true,pedestrians:true,closures:true,seats:true};
  const source=createOriginalBusSource({readContext:owner.readParkingMotionContext,readClock},originalBusSourceAuthority);assert.ok(await source.warm(env,uid,originalBusSourceAuthority));const adapter=createFormalBusHandoff({env,world:map.map,readSnapshot:async key=>({...key,version:version,vehicles:[],parked:[],pedestrians:outside,closures:[],occupiedSeats:[],coverage}),readFootProof:owner.readParkingFootProof,readMotionContext:owner.readParkingMotionContext,authorizeScope:async(req,e,a)=>a.uid===uid&&a.cid===cid&&a.generation===1},formalBusHandoffAuthority);
  assert.ok(adapter,'original current map line6 owner');
  let r=await formal({op:'start',requestId:'fixture-bus-anchor'});console.log('BUS_START_ANCHOR',JSON.stringify(r));assert.equal(r.status,200);
  let head=()=>db.prepare("SELECT * FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?").get(uid);
  await delay(20);r=await formal({op:'step',requestId:'fixture-bus-hold',expectedSeq:head().seq,direction:'hold'});console.log('BUS_HOLD',JSON.stringify(r));assert.equal(r.status,200);
  const http=createProtectedFormalBusHttp(adapter,formalBusHandoffAuthority),httpLog=[];const action=async(intent,options={})=>{const r=await http(new Request(origin+formalBusHandoffPath,{method:'POST',headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+currentToken,...options},body:JSON.stringify(intent)}),env);httpLog.push({op:intent.op,status:r.status});return r.json()},capture=k=>adapter.capture(request(),env,k,formalBusHandoffAuthority);assert.equal((await action({op:'start'},{origin:'https://wrong.invalid'})).ok,false);assert.equal((await action({op:'start'},{cookie:'none'})).ok,false);
  let start=await action({op:'start'});console.log('BUS_HANDOFF',JSON.stringify(start));assert.equal(start.ok,true);assert.equal((await action({op:'start'})).replay,true);assert.equal((await adapter.readMode(request(),env,formalBusHandoffAuthority)).canonicalHeadVisible,false);assert.equal((await action({op:'cancel'})).state,'cancelled-at-original-foot');assert.equal(await adapter.readMode(request(),env,formalBusHandoffAuthority),null);await delay(20);r=await formal({op:'step',requestId:'fixture-bus-hold-after-cancel',expectedSeq:head().seq,direction:'hold'});assert.equal(r.status,200);start=await action({op:'start'});assert.equal(start.ok,true);
  const originHead=head(),beforeReceipt=db.prepare('SELECT count(*) n FROM world63_formal_motion_receipts').get().n;
  r=await formal({op:'step',requestId:'fixture-bus-parallel',expectedSeq:head().seq,direction:'hold'});assert.notEqual(r.status,200);assert.deepEqual(head(),originHead);
  const busCursor=()=>db.prepare('SELECT * FROM world63_bus_motion WHERE uid=?').get(uid),ride=()=>db.prepare('SELECT * FROM world63_confirmed_bus_rides WHERE uid=?').get(uid);
  time(base+2000);let wait=await action({op:'wait',route,sequence:busCursor().seq+1});console.log('BUS_WAIT',JSON.stringify(wait));assert.equal(wait.ok,true);
  const proposed=await source.proposal(env,uid,originalBusSourceAuthority);assert.ok(proposed?.scheduledVehicles.length);assert.equal(proposed.complete,false);assert.equal(await source.committed(env,uid,'apricot-city-v2/6',originalBusSourceAuthority),null);let firstFrame=await capture(route);console.log('BUS_FRAME1',JSON.stringify(firstFrame));assert.equal(firstFrame.doorOpen,false);
  time(base+2040);let secondFrame=await capture(route);console.log('BUS_FRAME2',JSON.stringify(secondFrame));assert.equal(secondFrame.doorOpen,true);const openSource=await source.committed(env,uid,secondFrame.vehicleId,originalBusSourceAuthority);assert.ok(openSource);assert.equal(openSource.originalFormalSeatCount,0);assert.equal(openSource.seatCoverage,false);assert.equal(openSource.availableSeatIds,null);assert.equal(openSource.complete,false);
  coverage={vehicles:true,parked:true,pedestrians:true,closures:true};assert.equal((await action({op:'board',route,sequence:busCursor().seq})).ok,false);assert.equal(ride(),undefined);
  coverage={vehicles:true,parked:true,pedestrians:true,closures:true,seats:true};time(base+2090);await capture(route);time(base+2140);assert.equal((await capture(route)).doorOpen,true);
  const joined=await action({op:'board',route,sequence:busCursor().seq});console.log('BUS_BOARD',JSON.stringify(joined));assert.equal(joined.ok,true);assert.equal((await action({op:'board',route,sequence:busCursor().seq})).replay,true);const seated=await source.committed(env,uid,ride().vehicle_id,originalBusSourceAuthority);assert.ok(seated);assert.equal(seated.originalFormalSeatCount,1);assert.equal(seated.seatCoverage,false);assert.equal(seated.availableSeatIds,null);const frow=db.prepare('SELECT body FROM world63_bus_vehicle_frames WHERE vehicle_id=?').get(ride().vehicle_id);db.prepare('UPDATE world63_bus_vehicle_frames SET body=? WHERE vehicle_id=?').run(JSON.stringify({...JSON.parse(frow.body),x:JSON.parse(frow.body).x+999}),ride().vehicle_id);assert.equal(await source.committed(env,uid,ride().vehicle_id,originalBusSourceAuthority),null);db.prepare('UPDATE world63_bus_vehicle_frames SET body=? WHERE vehicle_id=?').run(frow.body,ride().vehicle_id);
  const secondToken='fixture-bus-reopened-session';db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(createHash('sha256').update(secondToken).digest('hex'),uid,'2099-01-01','2000-01-01');currentToken=secondToken;assert.equal((await action({op:'status'})).state,'riding');assert.equal((await action({op:'cancel'})).ok,false);assert.equal((await action({op:'advance'})).state,'riding');
  assert.throws(()=>db.prepare('UPDATE world63_confirmed_bus_rides SET delivered_world_ms=?,delivered_motion_ms=? WHERE lease_id=?').run(clock.worldMs+1000000,Math.ceil(ride().arrival_phase)+1,ride().lease_id),/missing current bus arrival frame/);time(Math.ceil(ride().arrival_phase)+1);assert.equal(await source.committed(env,uid,ride().vehicle_id,originalBusSourceAuthority),null);let exit1=await capture(routeNext);assert.equal(exit1.doorOpen,false);assert.equal((await action({op:'advance'})).ok,false);
  time(clock.motionMs+50);let exit2=await capture(routeNext);console.log('BUS_EXIT_FRAME',JSON.stringify(exit2));assert.equal(exit2.doorOpen,true);
  const done=await action({op:'advance'});console.log('BUS_EXIT',JSON.stringify(done));assert.equal(done.canonicalArrival,true);assert.equal(head().seq,originHead.seq+1);assert.deepEqual([head().x,head().y],[ride().curb_x,ride().curb_y]);assert.equal(db.prepare('SELECT count(*) n FROM world63_formal_motion_receipts').get().n,beforeReceipt+1);
  assert.equal(await adapter.readMode(request(),env,formalBusHandoffAuthority),null);assert.equal((await action({op:'advance'})).ok,false);assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,1);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit,5000);assert.throws(()=>db.prepare('UPDATE world63_bus_motion SET x=x+1 WHERE uid=?').run(uid),/formal bus cursor retired/);await delay(20);const after=await formal({op:'step',requestId:'fixture-bus-post-arrival-hold',expectedSeq:head().seq,direction:'hold'});assert.equal(after.status,200);assert.deepEqual(after.body.head.position,[ride().curb_x,ride().curb_y]);
  console.log('BUS_FORMAL_PASS',JSON.stringify({route,checks:25,httpLog,canonicalArrival:true,mode:'direct-positive-frame-only',actualSeatObservationCount:1,seatCoverage:false,completeCoverage:false,dormantBirthTriggerAbsent:true,newReceipt:ride().lease_id,postArrivalOwner:true,productionWrites:0}));
 }finally{db.close()}
}

const dir=process.argv[2];if(!dir)throw Error('Supply exact hash-verified packed R866 Worker module directory');
const fixture={schema:JSON.parse(read('development/society/fixtures/world63-regional-r850-native-schema.json')),source:JSON.parse(read('development/society/fixtures/world63-r857-registered-owner-evidence.json')),core:read('development/society/fixtures/r860-registered-original-region-core.sql'),parkFence:read('development/society/fixtures/r860-registered-original-parked-fence.sql')};
const proof=JSON.parse(read('tools/fixtures/r866-bus-source-proof.json')),modules=new Map(proof.modules.map(([name])=>[name,readFileSync(dir+'/'+name,'utf8')]));
const {create}=await import('../../development/society/model.mjs'),{writeState}=await import('../../development/society/storage.mjs');
const app=await verifyWholeWorker(modules,proof.modules);await runRegisteredParkingHttpFixture({app,fixture,create,writeState,basicSchema:read('database/schema.sql')});
