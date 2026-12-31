import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {summarizeStaticMotionTransitionReadiness,staticMotionPreflightAuthority} from './world63-static-motion-preflight-owner.mjs';
import {patchSharedStaticParkingWorkerSource} from '../../tools/world63-static-motion-wiring-compose.mjs';
const dir=process.env.STATIC_MOTION_PACKED_DIR,sha=s=>createHash('sha256').update(s).digest('hex'),H=c=>c.repeat(64);
const expected={
 old:{scene:'12c5d9181bff64e39b9bb446e7fd65a97a90cae10343b713f80ba4807eadb71e',motion:'6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3',parking:'7bac5b3da17a6b20a2059d08c486877d764e86d6cebace0673872344e8bc75c2'},
 next:{scene:'6e8dde998c6f850ebb86f324401a71234e520fa7efec6a311c5d6c2253282ae0',motion:'6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3',parking:'a142de72d9e815dacc72e6b504a31a1ff2a5bb74c9feee2efd18f294a6a0b685'}
};
const names={scene:'pop-formal-local-scene-runtime.mjs',motion:'pop-formal-motion-encounter-runtime.mjs',parking:'vehicle-parking-runtime.mjs'};
const epochId='national-initial-world.formal.v2',epochAt=1000000000000,worldMs=epochAt+100000;
const pid='fixture-player',cid='fixture-cid',npcCid='fixture-generated-cid';
const points={inside:[13561084,5643502],door:[13561084,5643628],approach:[13561084,5643640]};
const auth={uid:pid,ok:true,world:{version:3,processedMs:worldMs},clock:{worldMs,paused:false}};
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first(),run=(db,sql,...args)=>db.prepare(sql).bind(...args).run();
async function native(t){
 const {Miniflare,convertV4MiniflareOptions}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated')}}",d1Databases:{DB:'static-motion-packed-test'}};
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);t.after(()=>mf.dispose());return mf.getD1Database('DB');
}
async function modules(stage){
 const out={};for(const [k,n]of Object.entries(names)){const p=resolve(dir,stage,n);assert.equal(sha(readFileSync(p)),expected[stage][k]);out[k]=await import(pathToFileURL(p).href)}
 return out;
}
const src=readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').replace(/^\s*--.*$/gm,'');
const positions=[...src.matchAll(/^CREATE (?:TABLE|TRIGGER|INDEX) /gm)].map(x=>x.index);
const motionSchema=positions.map((x,i)=>src.slice(x,positions[i+1]??src.length).trim());
const tables=[
 'CREATE TABLE users(id TEXT PRIMARY KEY)',
 'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
 'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
 'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id))',
 'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,current_json TEXT)',
 'CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,request_id TEXT,ordinal INTEGER,cid TEXT)',
 'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id INTEGER,epoch_at INTEGER)',
 'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)',
 'CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)'
];
const body={format:2,now:worldMs};
test('Shared Worker only appends static release proof to existing parking CAS, exact inverse',()=>{
 const old=readFileSync(new URL('./worker.mjs',import.meta.url),'utf8'),p=patchSharedStaticParkingWorkerSource(old);
 assert.notEqual(p.source,old);assert.equal(p.inverse(p.source),old);assert.ok(p.source.includes('parkingContextFence(at.parkingContext)'));
});
test('Exact R797 and #1206 packed scene/motion/parking native Workerd D1: legacy, revision activation, prior identity, rollback and dynamic refresh',{skip:!dir,timeout:120000},async t=>{
 const old=await modules('old'),next=await modules('next'),db=await native(t),env={XILE_DB:db};
 const rt=stage=>stage.scene.createFormalLocalSceneRuntime(),runtimeOld=rt(old),runtimeNext=rt(next);
 const oldStatic=runtimeOld.staticMotionReleaseRuntime.compiledStaticMapRevision,newStatic=runtimeNext.staticMotionReleaseRuntime.compiledStaticMapRevision;
 const pop={appendFormalPopEvent:async()=>{throw Error('unexpected business event')},readGeneratedAdmission:async()=>({formalRangeAdmitted:true,registeredCid:npcCid})};
 const c38={ensureC38GeneratedMember:async()=>{throw Error('unexpected population write')},readFormalC38Bridge:async()=>({manifestId:'fixture-manifest'})};
 let clock=0;
 const readAuthority=async()=>({...auth,clock:{worldMs:worldMs+(clock++),paused:false}});
 const call=async stage=>stage.scene.readFormalMotionContext(env,pid,await readAuthority(),stage.scene.formalMotionContextAuthority);
 const gm=stage=>stage.motion.createFormalMotionEncounterRuntime(pop,c38,stage.scene,{authorize:async()=>pid,readAuthority});
 const oldMotion=gm(old),newMotion=gm(next);
 const configure=stage=>{const s=rt(stage).staticMotionReleaseRuntime,m=stage===old?oldMotion:newMotion;stage.parking.bindParkingAuthority({readMotionContext:async()=>call(stage),readVerifiedObserver:(db,uid,q,preview)=>m.readVerifiedFormalObserver(db,uid,q,m.formalMotionEncounterAuthority,preview),staticMotionContextFence:s.contextFence,combineStaticMotionFences:s.combine})};
 configure(old);configure(next);
 await db.batch([...tables,...motionSchema].map(s=>db.prepare(s)));
 await run(db,'INSERT INTO society_world VALUES(1,?,?)',3,JSON.stringify(body));
 await run(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 await run(db,'INSERT INTO users VALUES(?)',pid);
 await run(db,'INSERT INTO society_entities VALUES(?,?,?)','people',pid,JSON.stringify({cid,generation:1}));
 await run(db,'INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)','fixture-manifest',epochId,epochAt);
 await run(db,'INSERT INTO society_pop_generated_ranges VALUES(?,?,?)',epochId,epochAt,'[[1,2]]');
 const legacy=await call(old),newLegacy=await call(next);
 assert.equal(legacy.source,'formal-motion-context-v1');assert.equal(legacy.topologyHash,newLegacy.topologyHash);assert.equal(legacy.staticMotionFence,undefined);
 const legal=(stage,q,point)=>{const z=q.map.at(...point);return !stage.scene.blocker('street',...point,q.map,true)&&stage.scene.pedestrianRoadPlace(z,...point)!=='road'};
 assert.deepEqual(Object.values(points).map(p=>legal(old,legacy,p)),[true,true,true]);
 assert.deepEqual(Object.values(points).map(p=>legal(next,newLegacy,p)),[false,true,true]);
 const origin=Date.now()-100,raw=(kind,key,c,id,point,operation)=>run(db,'INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,kind,key,c,1,id,-1,operation,3,worldMs,origin,legacy.topologyHash,...point,...point,'fixture-prior-anchor',H('a'));
 await raw('player',pid,cid,'prior-player',points.approach,'verified-arrival-anchor');
 await raw('generated-npc','1',npcCid,'prior-npc',points.inside,'generated-scene-anchor');
 assert.equal((await oldMotion.readFormalScenePosition(db,legacy,'generated-npc','1',oldMotion.formalMotionEncounterAuthority)).formalPresence,true);
 const preflight=await summarizeStaticMotionTransitionReadiness(env,{oldSceneModule:old.scene,nextSceneModule:next.scene,readAuthority,expectedHeads:2},staticMotionPreflightAuthority);
 assert.equal(preflight.ok,true,JSON.stringify(preflight));
 assert.equal(preflight.headsInspected,2);assert.equal(preflight.players.oldLegal,1);assert.equal(preflight.players.newLegal,1);assert.equal(preflight.players.oldProofMatched,1);assert.equal(preflight.players.legacyHashMatched,1);
 assert.equal(preflight.generatedNpc.oldLegal,1);assert.equal(preflight.generatedNpc.newIllegal,1);assert.equal(preflight.generatedNpc.oldProofMatched,1);assert.equal(preflight.generatedNpc.generatedMotionGrantNotVerified,1);
 assert.equal(preflight.authorizesAnyMotion,false);assert.equal(preflight.writes,0);
 const preflightText=JSON.stringify(preflight);
 for(const secret of [pid,cid,npcCid,...Object.values(points).flat().map(String),legacy.topologyHash])assert.equal(preflightText.includes(secret),false);
 const changed=await summarizeStaticMotionTransitionReadiness(env,{oldSceneModule:old.scene,nextSceneModule:next.scene,readAuthority,expectedHeads:1},staticMotionPreflightAuthority);
 assert.equal(changed.ok,false);assert.equal(changed.reason,'bounded-head-count-changed');assert.equal(changed.headsInspected,null);assert.equal(changed.writes,0);
 assert.equal((await summarizeStaticMotionTransitionReadiness(env,{oldSceneModule:old.scene,nextSceneModule:next.scene,readAuthority})).reason,'owner-required');
 const gateway=stage=>stage===old?oldMotion.fetchFormalEncounter:newMotion.fetchFormalEncounter;
 const url='https://fixture.invalid/api/world/world63/society/formal-encounter';
 const req=(input)=>new Request(url,input?{method:'POST',headers:{'X-Xile-Map-Mode':'national-63','Origin':'https://fixture.invalid','Content-Type':'application/json','Sec-Fetch-Site':'same-origin'},body:JSON.stringify(input)}:{headers:{'X-Xile-Map-Mode':'national-63'}});
 assert.equal((await gateway(old)(req(),env)).status,404);
 const scope=q=>JSON.stringify({approvalId:'fixture-existing-approval',uid:pid,cid,generation:1,epochId,epochAt,anchorPosition:points.inside,topologyHash:q.topologyHash,targetOrdinal:1});
 env.WORLD63_FORMAL_ENCOUNTER_ACTIVE='owner-approved-formal-encounter-v1';env.WORLD63_FORMAL_ENCOUNTER_SCOPE=scope(legacy);
 // Use the exact updated source candidate for DDL proposal only. The motion,
 // permissions, map predicates and parking functions themselves are from the
 // two actual composed packed modules.
 const candidate=readFileSync(new URL('./world63-static-motion-reanchor-candidate.mjs',import.meta.url),'utf8').replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
 const api=new Function('blocker','pedestrianRoadPlace',candidate+'\nreturn {proposeStaticMotionReanchorMigration,describeStaticMotionActivation,staticMotionReanchorAuthority,formalMotionTopologyV2}')(old.scene.blocker,old.scene.pedestrianRoadPlace);
 const guard=(await get(db,"SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_guard'")).sql,apply=(await get(db,"SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_apply'")).sql;
 const proposal=await api.proposeStaticMotionReanchorMigration(guard,apply,{verifiedGuardSHA256:sha(guard),verifiedApplySHA256:sha(apply)});
 t.diagnostic(JSON.stringify({candidateDDLSHA:sha(JSON.stringify(proposal.statements)),preActivationRollbackSHA:sha(JSON.stringify(proposal.rollbackBeforeActivationOnly)),guardSHA:sha(guard),applySHA:sha(apply)}));
 await db.batch(proposal.statements.map(s=>db.prepare(s)));
 const prepared=await call(old);assert.equal(prepared.topologyHash,legacy.topologyHash);assert.equal(prepared.staticMotionFence.phase,'prepared-legacy');
 const prepParking=await old.parking.readParkingCurrentMap(env,pid,{cid,generation:1},3),preFence=old.parking.parkingContextFence(prepParking);
 assert.equal((await get(db,'SELECT 1 ok WHERE '+preFence.sql,...preFence.bind))?.ok,1);
 // A real full source request under installed-but-inactive schema keeps
 // original legacy hold and doesn't require resetting an old head.
 const before=await gateway(old)(req({op:'step',direction:'hold',expectedSeq:0,requestId:'old-ordinary-hold'}),env);
 assert.equal(before.status,200,JSON.stringify(await before.clone().json()));
 const oldHead=(await before.json()).head;assert.equal(oldHead.seq,1);
 // New static digest, exact same public dynamic metadata.
 const topo=await api.formalMotionTopologyV2({staticMapRevision:newStatic,epochId,epochAt,works:{},development:{},fronts:[]});
 const qNew={...newLegacy,source:'formal-motion-context-v2',staticMapRevision:newStatic,topologyHash:topo.topologyHash};
 const activation=await api.describeStaticMotionActivation(env,qNew,{revision:1,priorTopologyHash:legacy.topologyHash,verifiedReleaseProof:H('b')},api.staticMotionReanchorAuthority);
 assert.ok(activation);await run(db,activation.sql,...activation.bind); // isolated only
 assert.equal(await call(next),null);assert.equal(await get(db,'SELECT 1 ok WHERE '+preFence.sql,...preFence.bind),null);
 env.WORLD63_STATIC_MOTION_ACTIVE='owner-approved-static-motion-v2';
 assert.equal(await call(old),null);const q=await call(next);assert.equal(q.source,'formal-motion-context-v2');assert.equal(q.topologyHash,topo.topologyHash);
 assert.equal((await gateway(next)(req(),env)).status,503); // old bound scope is not silently widened
 env.WORLD63_FORMAL_ENCOUNTER_SCOPE=scope(q);
 let reply=await gateway(next)(req(),env),v=await reply.json();assert.equal(reply.status,200);assert.equal(v.position,null);assert.equal(v.historicalNpc.status,'historical-position-reverification-required');assert.equal(v.historicalNpc.authorizesMotion,false);assert.deepEqual(v.candidates,[]);
 reply=await gateway(next)(req({op:'start',requestId:'fixture-reanchor'}),env);v=await reply.json();assert.equal(reply.status,200,JSON.stringify(v));assert.equal(v.reanchored,true);assert.equal(v.actualPositionChanged,false);assert.deepEqual(v.head.position,points.approach);assert.equal(v.head.seq,2);
 // This does not silently accept a different old NPC anchor or create one.
 reply=await gateway(next)(req({op:'place-npc',requestId:'fixture-forbidden-npc',ordinal:1}),env);v=await reply.json();assert.equal(reply.status,409);assert.equal(v.code,'npc-static-position-reverification-required');
 const oldNpc=await get(db,"SELECT count(*) n FROM world63_formal_motion_receipts WHERE subject_kind='generated-npc'");assert.equal(oldNpc.n,1);
 const nctx=await call(next),parkContext=await next.parking.readParkingCurrentMap(env,pid,{cid,generation:1},3),newFence=next.parking.parkingContextFence(parkContext);
 assert.equal(parkContext.topologyHash,nctx.topologyHash);assert.equal((await get(db,'SELECT 1 ok WHERE '+newFence.sql,...newFence.bind))?.ok,1);
 const parkingProof=await next.parking.readParkingFootProof(env,pid,{resume:true}),headFence=next.parking.parkingHeadFence(parkingProof);
 assert.equal((await get(db,'SELECT 1 ok WHERE '+headFence.sql,...headFence.bind))?.ok,1);
 const point=points.approach,car={model:0,plate:'fixture-plate',purchased:worldMs-1,condition:100,insuredUntil:worldMs+5000,city:0,vehicleInstanceId:'fixture-car',
  vehicleParking:{status:'parked',pose:{x:point[0],y:point[1],angle:0},at:worldMs,revision:1,arrivalUsed:'fixture-history',footHead:{title:JSON.stringify([cid,1,'fixture-car','fixture-plate',worldMs-1,0,0]),parkingRevision:1,position:point,seq:0,realMs:Date.now()-200,receiptId:'fixture-foot-history',epochId,epochAt,topologyHash:legacy.topologyHash}}};
 const person={cid,generation:1,wallet:80,caravan:car},snap=JSON.stringify(person),op={op:'footStep',request:'fixture-park-hold',plate:car.plate,purchased:car.purchased,direction:'hold',expectedSeq:0},
   spot={parkingContext:parkContext,serverNow:Date.now()},check=(ok,msg)=>{if(!ok)throw Error(msg)};
 assert.throws(()=>next.parking.vehicleParkingAction({now:worldMs,firms:[]},pid,person,op,spot,[],check,nctx.map),/实际停车步行位置或序号待核验/);assert.equal(JSON.stringify(person),snap);
 car.vehicleParking.footHead.topologyHash=q.topologyHash;
 next.parking.vehicleParkingAction({now:worldMs,firms:[]},pid,person,op,spot,[],check,nctx.map);assert.equal(car.vehicleParking.footHead.seq,1);assert.equal(person.wallet,80);assert.equal(car.vehicleParking.arrivalUsed,'fixture-history');
 // Existing native explicit direction operation must use the v2 atomic map
 // fence. Pick a legal short path in the actual new AND old maps.
 const distance=Math.floor(next.scene.footGait({formal:true,outside:true}).walking*800/1000);
 const dirs={east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]};const dirName=Object.keys(dirs).find(k=>Array.from({length:distance+1},(_,i)=>[point[0]+dirs[k][0]*i,point[1]+dirs[k][1]*i]).every(z=>legal(next,nctx,z)&&legal(old,legacy,z)));
 assert.ok(dirName);reply=await gateway(next)(req({op:'step',direction:dirName,expectedSeq:2,requestId:'fixture-real-direction'}),env);v=await reply.json();assert.equal(reply.status,200,JSON.stringify(v));assert.equal(v.head.seq,4);
 const actualAfter=v.head.position;assert.notDeepEqual(actualAfter,point);
 // Rollback is a fresh immutable old map v2 revision. An already-issued
 // parking fence cannot authorize a settlement in the new revision.
 const oldTopo=await api.formalMotionTopologyV2({staticMapRevision:oldStatic,epochId,epochAt,works:{},development:{},fronts:[]});
 const rollbackQ={...legacy,source:'formal-motion-context-v2',staticMapRevision:oldStatic,topologyHash:oldTopo.topologyHash};
 const back=await api.describeStaticMotionActivation(env,rollbackQ,{revision:2,priorTopologyHash:q.topologyHash,verifiedReleaseProof:H('c')},api.staticMotionReanchorAuthority);
 assert.ok(back);await run(db,back.sql,...back.bind);assert.equal(await get(db,'SELECT 1 ok WHERE '+newFence.sql,...newFence.bind),null);assert.equal(await call(next),null);
 const backContext=await call(old);env.WORLD63_FORMAL_ENCOUNTER_SCOPE=scope(backContext);
 reply=await gateway(old)(req({op:'start',requestId:'fixture-rollback-reanchor'}),env);v=await reply.json();assert.equal(reply.status,200,JSON.stringify(v));assert.deepEqual(v.head.position,actualAfter);assert.equal(v.head.seq,5);
 // Canonical geometry unchanged but raw representation becomes object:
 // clear the old fence by a separately verified same-digest revision.
 await run(db,"UPDATE society_world SET body=json_set(body,'$.works',json('{}'))");
 assert.equal(await call(old),null);
 const sameQ={...backContext,worldMs:worldMs+clock,processedMs:worldMs};
 const refreshed=await api.describeStaticMotionActivation(env,sameQ,{revision:3,priorTopologyHash:backContext.topologyHash,verifiedReleaseProof:H('d')},api.staticMotionReanchorAuthority);
 assert.ok(refreshed);assert.equal(refreshed.priorTopologyHash,refreshed.topologyHash);await run(db,refreshed.sql,...refreshed.bind);
 const current=await call(old);assert.equal(current.topologyHash,backContext.topologyHash);assert.equal(current.staticMotionFence.revision,3);
 reply=await gateway(old)(req(),env);v=await reply.json();assert.equal(reply.status,200);assert.deepEqual(v.position.position,actualAfter);assert.equal(v.historicalNpc.historicalOnly,true);
 assert.equal((await get(db,"SELECT count(*) n FROM world63_formal_motion_receipts WHERE request_id IN ('prior-player','prior-npc')")).n,2);
 assert.equal((await get(db,"SELECT count(*) n FROM society_receipts")).n,1); // no business settlement
 t.diagnostic('Actual packed scene/motion/parking R797/#1206, native synthetic D1: legacy, active, historical NPC defer, current direction, old parking fence rejection, rollback, same-hash dynamic fence refresh. productionWrites=0.');
});