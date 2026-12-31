import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {formalMotionTopologyV2,proposeStaticMotionReanchorMigration,prepareStaticMotionRollback,describeStaticMotionActivation,createStaticMotionReanchorOwner,readCurrentStaticMotionPosition,readOwnHistoricalMotionReceipt,legalStaticMotionPoint,staticMotionReanchorAuthority as A} from './world63-static-motion-reanchor-candidate.mjs';
import {readFormalScenePosition,stepFormalPlayerMotion,formalMotionEncounterAuthority as M} from './world63-formal-motion-encounter.mjs';
import {vehicleParkingAction} from './world63-vehicle-parking.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),H=c=>c.repeat(64);
const staticOld='a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a';
const staticNew='39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c';
const epochId='national-initial-world.formal.v2',epochAt=1000000000000,worldMs=epochAt+100000,worldVersion=3;
const coordinates={inside:[13561084,5643502],door:[13561084,5643628],approach:[13561084,5643640]};
// Three public geometry probes are from the exact R797 / #1206 packed map
// comparison; no actor coordinates. This separate synthetic map supplies the
// same collision outcomes through actual blocker + pedestrianRoadPlace.
const tileOrigin=[coordinates.inside[0]-200,coordinates.inside[1]-50];
function fixtureMap(changed){
 const t={x:tileOrigin[0],y:tileOrigin[1],key:'synthetic-public-geometry',rural:true,boxes:changed?[[150,0,100,100,'building']]:[]};
 return {top:0,w:20_000_000,h:20_000_000,at:()=>t};
}
const oldMap=fixtureMap(false),newMap=fixtureMap(true);
const baseGeo={epochId,epochAt,works:{},development:{},fronts:[]};
const source=readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').replace(/^\s*--.*$/gm,'');
const offsets=[...source.matchAll(/^CREATE (?:TABLE|TRIGGER|INDEX) /gm)].map(x=>x.index);
const statements=offsets.map((x,i)=>source.slice(x,offsets[i+1]??source.length).trim());
const defs=[
 'CREATE TABLE users(id TEXT PRIMARY KEY)',
 'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
 'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
 'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id))',
 'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT)',
 'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id TEXT,epoch_at INTEGER)',
 'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)',
 'CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)'
];
const put=(db,s,...args)=>db.prepare(s).bind(...args).run(),get=(db,s,...args)=>db.prepare(s).bind(...args).first();
const native=async t=>{
 const {Miniflare,convertV4MiniflareOptions}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated')}}",d1Databases:{DB:'static-motion-fixture'}};
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);t.after(()=>mf.dispose());return mf.getD1Database('DB');
};

test('Canonical static map revision changes actual motion namespace, cache revision, neither epoch nor old dynamic hash',async()=>{
 const a=await formalMotionTopologyV2({...baseGeo,staticMapRevision:staticOld}),b=await formalMotionTopologyV2({...baseGeo,staticMapRevision:staticNew});
 assert.equal(a.legacyTopologyHash,b.legacyTopologyHash);assert.notEqual(a.topologyHash,b.topologyHash);assert.notEqual(a.topologyRevision,b.topologyRevision);
 assert.equal(await formalMotionTopologyV2({...baseGeo,staticMapRevision:null}),null);
 assert.equal(await formalMotionTopologyV2({...baseGeo,staticMapRevision:staticNew,fronts:[{firm:1},{firm:1}]}),null);
 const sorted=await formalMotionTopologyV2({...baseGeo,staticMapRevision:staticNew,fronts:[{firm:2,name:'b'},{firm:1,name:'a'}]});
 const reordered=await formalMotionTopologyV2({...baseGeo,staticMapRevision:staticNew,fronts:[{name:'a',firm:1},{name:'b',firm:2}]});
 assert.equal(sorted.topologyHash,reordered.topologyHash);
 for(const p of [coordinates.door,coordinates.approach])assert.ok(legalStaticMotionPoint(oldMap,p)&&legalStaticMotionPoint(newMap,p));
 assert.equal(legalStaticMotionPoint(oldMap,coordinates.inside),true);assert.equal(legalStaticMotionPoint(newMap,coordinates.inside),false);
});

test('Actual Workerd D1: static activation fences old proofs; only current same-point checked identity appends a reanchor; history and rollback survive',{timeout:120000},async t=>{
 const db=await native(t),env={XILE_DB:db};
 await db.batch([...defs,...statements].map(s=>db.prepare(s)));
 await put(db,'INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs}));
 await put(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 const old=await formalMotionTopologyV2({...baseGeo,staticMapRevision:staticOld}),next=await formalMotionTopologyV2({...baseGeo,staticMapRevision:staticNew});
 const users={good:coordinates.approach,bad:coordinates.inside,rollback:coordinates.door,rail:coordinates.door,race:coordinates.approach,changed:coordinates.door};
 const origin=Date.now()-200;
 const readHead=uid=>get(db,"SELECT * FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?",uid);
 const count=async table=>(await get(db,'SELECT count(*) n FROM '+table)).n;
 function q(uid,tuple=next,map=newMap,extra={}){return {source:'formal-motion-context-v2',uid,actorCid:'cid-'+uid,actorGeneration:1,epochId,epochAt,worldVersion,processedMs:worldMs,worldMs,nowMs:Date.now(),clockRunning:true,staticMapRevision:tuple.staticMapRevision,topologyHash:tuple.topologyHash,map,...extra}}
 async function raw(uid,request,expected,hash,point,sourceReceipt,kind='hold',real=Date.now()){
  return put(db,'INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,'player',uid,'cid-'+uid,1,request,expected,kind,worldVersion,worldMs,real,hash,...point,...point,sourceReceipt,H('a'));
 }
 for(const [uid,point] of Object.entries(users)){
  await put(db,'INSERT INTO users VALUES(?)',uid);
  await put(db,'INSERT INTO society_entities VALUES(?,?,?)','people',uid,JSON.stringify({cid:'cid-'+uid,generation:1}));
  await raw(uid,'arrival-'+uid,-1,old.legacyTopologyHash,point,'fixture-historical-rail-arrival','verified-arrival-anchor',origin);
 }
 // Two synthetic admitted generated anchor rows and a historical greeting.
 await put(db,'INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)','fixture-manifest',epochId,epochAt);
 await put(db,'INSERT INTO society_pop_generated_ranges VALUES(?,?,?)',epochId,epochAt,'[[1,2]]');
 for(const ordinal of [1,2])await put(db,'INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,'generated-npc',String(ordinal),'npc-'+ordinal,1,'npc-anchor-'+ordinal,-1,'generated-scene-anchor',worldVersion,worldMs,origin+1,old.legacyTopologyHash,...users.bad,...users.bad,'fixture-generated-anchor',H('c'));
 const enc=ordinal=>put(db,'INSERT INTO world63_formal_encounter_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,'enc-'+ordinal,'bad','cid-bad',1,ordinal,'npc-'+ordinal,1,'arrival-bad','npc-anchor-'+ordinal,worldVersion,worldMs,origin+10,'fixture-manifest',epochAt,30,'fixture-proof-'+ordinal,H('e'));
 await enc(1);
 // Real original function treats legacy hash as current even when supplied
 // the changed geometry: illustrates why its owner must change.
 const legacyContext=q('bad',next,newMap,{topologyHash:old.legacyTopologyHash});
 assert.equal((await readFormalScenePosition(db,legacyContext,'player','bad',M)).formalPresence,true);
 assert.equal(await readFormalScenePosition(db,q('bad'),'player','bad',M),null);
 const beforeGuard=(await get(db,"SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'")).sql,
   beforeApply=(await get(db,"SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_apply'")).sql;
 await assert.rejects(proposeStaticMotionReanchorMigration(beforeGuard,beforeApply,{verifiedGuardSHA256:H('0'),verifiedApplySHA256:sha(beforeApply)}));
 const migration=await proposeStaticMotionReanchorMigration(beforeGuard,beforeApply,{verifiedGuardSHA256:sha(beforeGuard),verifiedApplySHA256:sha(beforeApply)});
 assert.equal(migration.defaultOff,true);assert.equal(migration.requiresSeparateActivationApproval,true);
 const patchedGuard=migration.statements.at(-3),patchedApply=migration.statements.at(-1);
 assert.equal(patchedGuard.replace("(h.topology_hash=NEW.topology_hash OR (NEW.kind='hold' AND NEW.source_receipt='static-reanchor-v2:'||NEW.request_id))","h.topology_hash=NEW.topology_hash"),beforeGuard);
 assert.equal(patchedApply.replace("real_ms=excluded.real_ms,topology_hash=excluded.topology_hash,x=excluded.x","real_ms=excluded.real_ms,x=excluded.x"),beforeApply);
 t.diagnostic(JSON.stringify({originalGuardSHA:sha(beforeGuard),originalApplySHA:sha(beforeApply),candidateGuardSHA:sha(patchedGuard),candidateApplySHA:sha(patchedApply),candidateDDLSHA:sha(JSON.stringify(migration.statements)),ddlStatements:migration.statements.length,preActivationRollbackSHA:sha(JSON.stringify(migration.rollbackBeforeActivationOnly))}));
 await assert.rejects(raw('good','new-before-migration',0,next.topologyHash,users.good,'direction:hold'));
 await db.batch(migration.statements.map(s=>db.prepare(s)));
 const emptyRollback=await prepareStaticMotionRollback(env,migration,A);
 assert.ok(emptyRollback);
 await db.batch(emptyRollback.statements.map(s=>db.prepare(s)));
 assert.equal((await get(db,"SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_guard'")).sql,beforeGuard);
 assert.equal((await get(db,"SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_apply'")).sql,beforeApply);
 assert.equal(await count('world63_formal_motion_receipts'),Object.keys(users).length+2);
 await db.batch(migration.statements.map(s=>db.prepare(s)));
 // Installation without a separately authorized activation changes no old
 // legitimate operation. The actual old trigger remains equivalent.
 await raw('good','pre-activation-hold',0,old.legacyTopologyHash,users.good,'direction:hold','hold',Date.now()+1);
 const preAct=await readHead('good');
 assert.equal(preAct.topology_hash,old.legacyTopologyHash);assert.equal(preAct.seq,1);
 assert.equal(await describeStaticMotionActivation(env,q('good'),{revision:1,priorTopologyHash:H('c'),verifiedReleaseProof:H('b')},A),null);
 const activation=await describeStaticMotionActivation(env,q('good'),{revision:1,priorTopologyHash:old.legacyTopologyHash,verifiedReleaseProof:H('b')},A);
 assert.equal(activation.writes,0);assert.equal(activation.requiresSeparateActivationApproval,true);
 // Fixture-only marker activation; no production API/DB.
 await put(db,activation.sql,...activation.bind);
 assert.equal(await prepareStaticMotionRollback(env,migration,A),null);
 await assert.rejects(enc(2),/static encounter topology stale/);
 assert.equal(await count('world63_formal_encounter_receipts'),1);
 const receiptCount=await count('world63_formal_motion_receipts');
 await assert.rejects(raw('good','stale-worker',1,old.legacyTopologyHash,users.good,'direction:hold'),/static motion topology stale/);
 await assert.rejects(raw('good','current-without-reanchor',1,next.topologyHash,users.good,'direction:hold'));
 await assert.rejects(raw('good','forged-reanchor',1,next.topologyHash,users.good,'static-reanchor-v2:forged-reanchor'));
 assert.equal(await readCurrentStaticMotionPosition(env,'good',q('good',old,oldMap,{topologyHash:old.legacyTopologyHash}),A),null);
 assert.equal(await readCurrentStaticMotionPosition(env,'good',q('good'),A),null);
 const disabled=createStaticMotionReanchorOwner({staticMapRevision:staticNew,readCurrentContext:async(e,uid)=>q(uid)});
 assert.equal((await disabled.reanchor(env,'good',{expectedSeq:1,requestId:'r-good'},A)).ok,false);
 const owner=createStaticMotionReanchorOwner({enabled:true,staticMapRevision:staticNew,readCurrentContext:async(e,uid)=>q(uid)});
 const oldBad=await readHead('bad');
 assert.equal((await owner.reanchor(env,'bad',{expectedSeq:0,requestId:'r-bad'},A)).code,'current-station-not-legal');
 assert.deepEqual(await readHead('bad'),oldBad);
 assert.equal((await owner.reanchor(env,'good',{expectedSeq:1,requestId:'r-good',position:[0,0]},A)).ok,false);
 assert.equal(await count('world63_formal_motion_static_reanchor_intent_v1'),0);
 assert.equal(await count('world63_formal_motion_receipts'),receiptCount);
 const raceOwner=createStaticMotionReanchorOwner({enabled:true,staticMapRevision:staticNew,readCurrentContext:async(e,uid)=>q(uid, next,newMap,{actorCid:'wrong'})});
 assert.equal((await raceOwner.reanchor(env,'race',{expectedSeq:0,requestId:'r-race'},A)).ok,false);
 const saved=await owner.reanchor(env,'good',{expectedSeq:1,requestId:'r-good'},A);
 assert.equal(saved.ok,true,JSON.stringify(saved));assert.equal(saved.actualPositionChanged,false);assert.equal(saved.authorizesCollision,false);
 assert.equal(saved.seq,2);assert.equal(await count('world63_formal_motion_static_reanchor_intent_v1'),1);
 const good=await readHead('good');assert.deepEqual([good.x,good.y],users.good);assert.equal(good.topology_hash,next.topologyHash);
 const observed=await readCurrentStaticMotionPosition(env,'good',q('good'),A);assert.equal(observed.formalPresence,true);assert.deepEqual(observed.position,users.good);
 assert.equal((await owner.reanchor(env,'good',{expectedSeq:1,requestId:'r-good'},A)).replayed,true);
 await assert.rejects(put(db,'INSERT INTO world63_formal_motion_static_reanchor_intent_v1 SELECT * FROM world63_formal_motion_static_reanchor_intent_v1 WHERE request_id=?',saved.receiptId));
 await assert.rejects(raw('good','replay-marker',2,next.topologyHash,users.good,'static-reanchor-v2:'+saved.receiptId));
 await assert.rejects(raw('good','walk-marker',2,next.topologyHash,users.good,'static-reanchor-v2:walk-marker','walk'));
 assert.equal(await count('world63_formal_motion_static_reanchor_intent_v1'),1);
 // Existing current-motion owner and original guards still allow legal hold.
 await new Promise(r=>setTimeout(r,10));
 const normal=await stepFormalPlayerMotion(env,'good',{expectedSeq:2,requestId:'normal-current-hold',direction:'hold'},q('good'),M);
 assert.equal(normal.ok,true,JSON.stringify(normal));assert.equal((await readHead('good')).seq,3);
 // Current geometry fence rejects a race in public works; failure is
 // transactional (both new intent and receipt absent), then can retry.
 let touches=0;const racy=createStaticMotionReanchorOwner({enabled:true,staticMapRevision:staticNew,readCurrentContext:async(e,uid)=>{
  if(++touches===2)await put(db,"UPDATE society_world SET body=json_set(body,'$.works',json('{\"changed\":1}'))");
  return q(uid);
 }});
 assert.equal((await racy.reanchor(env,'changed',{expectedSeq:0,requestId:'r-change'},A)).ok,false);
 assert.equal((await readHead('changed')).seq,0);assert.equal(await count('world63_formal_motion_static_reanchor_intent_v1'),1);
 await put(db,"UPDATE society_world SET body=json_remove(body,'$.works')");
 assert.equal((await owner.reanchor(env,'changed',{expectedSeq:0,requestId:'r-change'},A)).ok,true);
 await new Promise(r=>setTimeout(r,180));
 const wordWalk=await stepFormalPlayerMotion(env,'changed',{expectedSeq:1,requestId:'current-walk',direction:'east'},q('changed'),M);
 assert.equal(wordWalk.ok,true,JSON.stringify(wordWalk));const walked=await readHead('changed');
 assert.ok(walked.x>users.changed[0]&&walked.y===users.changed[1]&&walked.topology_hash===next.topologyHash);
 // In-transaction current identity eligibility change must abort both writes.
 const oldRace=await readHead('race'),proxyDB={prepare:db.prepare.bind(db),batch:async requests=>{
  await put(db,"UPDATE society_entities SET body=json_set(body,'$.incident.stage','driving') WHERE entity_id='race'");
  return db.batch(requests);
 }};
 const raceCount=await count('world63_formal_motion_static_reanchor_intent_v1');
 assert.equal((await owner.reanchor({XILE_DB:proxyDB},'race',{expectedSeq:0,requestId:'r-identity-race'},A)).ok,false);
 assert.deepEqual(await readHead('race'),oldRace);assert.equal(await count('world63_formal_motion_static_reanchor_intent_v1'),raceCount);
 await put(db,"UPDATE society_entities SET body=json_remove(body,'$.incident') WHERE entity_id='race'");
 assert.equal((await owner.reanchor(env,'race',{expectedSeq:0,requestId:'r-identity-race'},A)).ok,true);
 // In transit: no original point is promoted. The existing arrival-history
 // receipt remains readable, same UID/CID only, no coordinates or authority.
 await put(db,"UPDATE society_entities SET body=json_set(body,'$.railJourney',json('{\"trip\":1}')) WHERE entity_id='rail'");
 assert.equal((await owner.reanchor(env,'rail',{expectedSeq:0,requestId:'r-rail'},A)).ok,false);
 const history=await readOwnHistoricalMotionReceipt(env,'rail',q('rail'),'arrival-rail',A);
 assert.equal(history.historicalOnly,true);assert.equal(history.authorizesCollision,false);assert.equal(history.authorizesPosition,false);assert.equal(Object.hasOwn(history,'position'),false);
 assert.equal(await readOwnHistoricalMotionReceipt(env,'rail',q('rail',next,newMap,{actorCid:'wrong'}),'arrival-rail',A),null);
 // Actual parking owner same-topology proof gate rejects old parked walking
 // handoff; its historic arrival-used/vehicle snapshot survives byte-for-byte.
 const car={model:0,plate:'fixture-plate',purchased:worldMs-1,condition:100,insuredUntil:worldMs+1000,city:0,
  vehicleInstanceId:'fixture-car',vehicleParking:{status:'parked',pose:{x:users.good[0],y:users.good[1],angle:0},at:worldMs,revision:1,arrivalUsed:'historic-arrival',
  footHead:{title:JSON.stringify(['cid-good',1,'fixture-car','fixture-plate',worldMs-1,0,0]),parkingRevision:1,position:users.good,seq:0,realMs:origin,receiptId:'park-history',epochId,epochAt,topologyHash:old.legacyTopologyHash}}};
 const person={cid:'cid-good',generation:1,caravan:car},beforeCar=JSON.stringify(car);
 assert.throws(()=>vehicleParkingAction({now:worldMs,firms:[]},'good',person,{op:'footStep',request:'parking-new',plate:car.plate,purchased:car.purchased,direction:'hold',expectedSeq:0},
  {parkingContext:{epochId,epochAt,topologyHash:next.topologyHash},serverNow:Date.now()},[],(condition,msg)=>{if(!condition)throw Error(msg)},newMap),/实际停车步行位置或序号待核验/);
 assert.equal(JSON.stringify(car),beforeCar);assert.equal(car.vehicleParking.arrivalUsed,'historic-arrival');
 // After activation rollback is a NEW append-only authorized revision, not
 // reinstallation of the old hash-less worker / deletion of receipts.
 const back=await describeStaticMotionActivation(env,q('good',old,oldMap),{revision:2,priorTopologyHash:next.topologyHash,verifiedReleaseProof:H('d')},A);
 assert.ok(back);await put(db,back.sql,...back.bind);
 assert.equal(await readCurrentStaticMotionPosition(env,'good',q('good'),A),null);
 await assert.rejects(raw('good','stale-new-after-rollback',3,next.topologyHash,users.good,'direction:hold'));
 const rollbackOwner=createStaticMotionReanchorOwner({enabled:true,staticMapRevision:staticOld,readCurrentContext:async(e,uid)=>q(uid,old,oldMap)});
 assert.equal((await rollbackOwner.reanchor(env,'good',{expectedSeq:3,requestId:'rollback-good'},A)).ok,true);
 const rolled=await readHead('good');assert.equal(rolled.topology_hash,old.topologyHash);assert.deepEqual([rolled.x,rolled.y],users.good);
 // An untouched legacy head can also recover through the immutable
 // activation chain, instead of being permanently stranded after rollback.
 assert.equal((await rollbackOwner.reanchor(env,'rollback',{expectedSeq:0,requestId:'rollback-legacy'},A)).ok,true);
 assert.equal(await count('world63_formal_motion_static_revision_v1'),2);
 assert.equal((await get(db,"SELECT count(*) n FROM world63_formal_motion_receipts WHERE request_id LIKE 'arrival-%'")).n,Object.keys(users).length);
 assert.equal(await count('society_receipts'),1);assert.equal(await count('world63_formal_encounter_receipts'),1);
 assert.deepEqual(JSON.parse((await get(db,'SELECT body FROM society_world WHERE singleton=1')).body),{format:2,now:worldMs});
 assert.deepEqual(JSON.parse((await get(db,"SELECT body FROM society_entities WHERE entity_id='good'")).body),{cid:'cid-good',generation:1});
 await assert.rejects(put(db,"DELETE FROM world63_formal_motion_static_revision_v1"),/immutable static motion evidence/);
 t.diagnostic('Synthetic native D1: old worker fenced; no relocation; immutable arrival and parking history; active release rollback via new compatible hash. #1206 map probe independently verified; productionWrites=0.');
});
