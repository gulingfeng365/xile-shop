// Whole Worker HTTP fixture: synthetic in-memory DB only. No real request or account.
// Requires exact hash-verified packed module bundle. No imported owner is stubbed.
const assert=(await import('node:assert/strict')).default;
const {DatabaseSync}=await import('node:sqlite');
const {createHash}=await import('node:crypto');
const {readFileSync}=await import('node:fs');
import vm from 'node:vm';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
process.env.CITY_NATIONAL='1';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const {createOriginalBusSource,originalBusSourceAuthority}=await import('../../development/society/world63-original-bus-source-v1.mjs');
const {createReviewedBusSceneAdapter,reviewedBusSceneAuthority}=await import('../../development/society/world63-reviewed-bus-scene-adapter.mjs');
const {readClock}=await import('../../development/society/worker.mjs');
const sourceRoot=process.env.REGIONAL_REVIEW_SOURCE_ROOT??fileURLToPath(root),pins=JSON.parse(read('tools/fixtures/r866-bus-source-proof.json')).originalRegionalSourcePins;
for(const [path,expected] of Object.entries(pins)){assert.equal(createHash('sha256').update(readFileSync(resolve(sourceRoot,path),'utf8')).digest('hex'),expected,path)}
const {createRegionalReadinessOwner,regionalReadinessAuthority}=await import(pathToFileURL(resolve(sourceRoot,'development/realtime/src/regional-readiness.mjs')).href);
const clockCode=read('tools/fixtures/r866-original-clock-service.mjs');assert.equal(createHash('sha256').update(clockCode).digest('hex'),'1ca6d9da7c63037dea16d4b77e23a1342d6ffca82a6cab7a04b404c9c39269a2');const clockModule=await import('../../tools/fixtures/r866-original-clock-service.mjs');const live=JSON.parse(read('tools/fixtures/r866-bus-source-proof.json')).liveReadOnly;
const clockRaw=live.clock.clock[0],actualWorld=live.clock.world[0];const clockDB={prepare(sql){if(sql!=='SELECT * FROM xile_world_clock_r3_now')throw Error('unexpected read-only replay clock operation');return {first:async()=>clockRaw}}};



async function verifyWholeWorker(modules, expected){
 const hashes=new Map(expected.map(([name,sha])=>[name,sha]));
 assert.equal(modules.size,hashes.size);
 const m=new Map();
 const resolve=(name,parent)=>{const v=m.get(name.replace(/^\.\//,''));if(!v)throw Error('missing exact module '+name+' '+parent.identifier);return v};
 const load=async(name,parent)=>{const v=resolve(name,parent);if(v.status==='unlinked')await v.link(resolve);if(v.status==='linked')await v.evaluate();return v};
 for(const [name,src] of modules){assert.equal(createHash('sha256').update(src).digest('hex'),hashes.get(name),name);m.set(name,new vm.SourceTextModule(src,{identifier:name,importModuleDynamically:load}))}
 const main=m.get('worker.js');await main.link(resolve);await main.evaluate();
 globalThis.r866SceneModule=await load('pop-formal-local-scene-runtime.mjs',main);globalThis.r866CatchupModule=await load('pop-formal-world-catchup-runtime.mjs',main);return main.namespace.default;
}

async function testSource({app,fixture,create,writeState,basicSchema}){
 const db=new DatabaseSync(':memory:'),uid='fixture-current-bus-source',cid='fixture-current-bus-source-cid',token='fixture-current-bus-source-token';
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async(column)=>{const x=db.prepare(q).get(...args);return column?x?.[column]??null:x??null},all:async()=>({results:db.prepare(q).all(...args),success:true}),run:async()=>({success:true,meta:db.prepare(q).run(...args),results:[]})});
 const d1={prepare:q=>stmt(q),async batch(stmts){db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:{success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
 try{
  db.exec('PRAGMA foreign_keys=ON');for(const type of ['table','index','trigger'])for(const row of fixture.schema.rows.filter(x=>x.type===type))db.exec(row.sql);db.exec(basicSchema);db.exec(fixture.core);db.exec(fixture.parkFence);
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(uid,uid,'fixture','fixture',0,'2000-01-01');db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(createHash('sha256').update(token).digest('hex'),uid,'2099-01-01','2000-01-01');db.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(uid,5000,uid,0,'2000-01-01');
  const st=create(actualWorld.processed_ms);assert.equal(st.firms.length,756);st.tick=Math.floor(actualWorld.processed_ms/14400000);st.people[uid]={bag:{},energy:70,firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[],cid,generation:1};
  await d1.batch(writeState(d1,st,1));await d1.batch([d1.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',actualWorld.epoch_id,'initial-national-world',0,2,actualWorld.epoch_at),...writeState(d1,st,2)]);
  const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',XILE_DB:d1,WORLD_CLOCK:{fetch:req=>clockModule.default.fetch(req,{WORLD:clockDB})}};
  const {readAuthority}=await import('../../development/society/authority-read.mjs'),owner=r866SceneModule.namespace,readContext=async(e,u)=>owner.readFormalMotionContext(e,u,await readAuthority(e,u),owner.formalMotionContextAuthority),context=await readContext(env,uid);console.log('ACTUAL_SCOPE',JSON.stringify(context?{uid:context.uid,epochId:context.epochId,epochAt:context.epochAt,worldVersion:context.worldVersion,worldMs:context.worldMs,processedMs:context.processedMs,topologyHash:context.topologyHash}:null));assert.ok(context);
  const processedRuntime=r866CatchupModule.namespace.createFormalWorldCatchupRuntime({authorize:async()=>null,readClock,shiftMs:14400000});
  const processed=await processedRuntime.inspect(env);console.log('ACTUAL_CLOCK_REPLAY',JSON.stringify(processed));assert.equal(processed.readyForActualActivities,false);assert.equal(processed.lagMs,clockRaw.world_ms-actualWorld.processed_ms);
  const source=createOriginalBusSource({readContext,readClock,readProcessedClock:e=>processedRuntime.inspect(e)},originalBusSourceAuthority);
  const before=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
  assert.ok(await source.warm(env,uid,originalBusSourceAuthority));const p=await source.proposal(env,uid,originalBusSourceAuthority);console.log('SIGNED_SCHEDULE_POSITIVE',JSON.stringify(p?{source:p.source,scope:p.scope,processedAligned:p.processedAligned,vehicles:p.scheduledVehicles.map(v=>({vehicleId:v.vehicleId,route:v.route,cycle:v.cycle})),omittedStaticInvalid:p.omittedStaticInvalid,complete:p.complete,seatAuthority:p.seatAuthority}:null));assert.ok(p);assert.equal(p.processedAligned,false);assert.equal(p.complete,false);assert.equal(p.seatAuthority,false);assert.ok(p.scheduledVehicles.length>0);assert.equal(await source.proposal(env,uid,Symbol()),null);
  const vehicle=p.scheduledVehicles[0];assert.equal(await source.committed(env,uid,vehicle.vehicleId,originalBusSourceAuthority),null);
  const regional=createRegionalReadinessOwner({pins:[],providers:[],readMotionContext:readContext,readProcessedClock:e=>processedRuntime.inspect(e)}),readiness=await regional.inspect(env,regionalReadinessAuthority);assert.equal(readiness.ready,false);assert.equal(readiness.missingOwners.length,6);
  const rect=[Math.round(vehicle.x)-320,Math.round(vehicle.y)-320,Math.round(vehicle.x)+320,Math.round(vehicle.y)+320],key={epoch:p.scope.epochId+':'+p.scope.epochAt,revision:p.scope.clockRevision,worldVersion:p.scope.worldVersion,motionMs:p.scope.motionMs,worldMs:p.scope.clockWorldMs,vehicleId:vehicle.vehicleId};
  let typedCalls=0;const adapter=createReviewedBusSceneAdapter({env,regionalOwner:regional,regionalAuthority:regionalReadinessAuthority,resolveObservation:async(e,k)=>({source:'original-bus-scene-observation-v1',db:d1,verified:true,key:k,observerUid:uid,rect,topologyHash:p.scope.topologyHash,ownerGeometryDigest:p.scope.geometryDigest}),projectOwnerSource:async()=>{typedCalls++;throw Error('no actual coverage')}},reviewedBusSceneAuthority);
  const denied=await adapter.inspect(key,reviewedBusSceneAuthority);assert.equal(denied.complete,false);assert.equal(denied.reason,'actual-six-source-review-incomplete');assert.equal(await adapter.readSnapshot(key,reviewedBusSceneAuthority),null);assert.equal(typedCalls,0);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,before);
  console.log('BUS_R866_SOURCE_PASS',JSON.stringify({actualClockReplay:true,scope:p.scope,projectionCount:p.scheduledVehicles.length,omitted:p.omittedStaticInvalid,processedReady:false,lagMs:processed.lagMs,actualCommittedBus:null,missingOwners:readiness.missingOwners,missingSchema:readiness.schema?.missing?.length,missingTables:readiness.schema?.missingTables,coverage:false,seatCoverage:false,checks:12,productionWrites:0}));
 }finally{db.close()}
}

const dir=process.argv[2];if(!dir)throw Error('Supply exact packed R866 modules directory; original #1497 source checkout if not merged');
const fixture={schema:JSON.parse(read('development/society/fixtures/world63-regional-r850-native-schema.json')),source:JSON.parse(read('development/society/fixtures/world63-r857-registered-owner-evidence.json')),core:read('development/society/fixtures/r860-registered-original-region-core.sql'),parkFence:read('development/society/fixtures/r860-registered-original-parked-fence.sql')};
const proof=JSON.parse(read('tools/fixtures/r866-bus-source-proof.json')),modules=new Map(proof.modules.map(([name])=>[name,readFileSync(dir+'/'+name,'utf8')]));
const {create}=await import('../../development/society/model.mjs'),{writeState}=await import('../../development/society/storage.mjs');
const app=await verifyWholeWorker(modules,proof.modules);await testSource({app,fixture,create,writeState,basicSchema:read('database/schema.sql')});
