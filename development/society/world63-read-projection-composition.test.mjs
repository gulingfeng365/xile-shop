// Run from repo root: CITY_NATIONAL=1 node --test development/society/world63-read-projection-composition.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {world63AuthEntry} from './world63-auth-entry.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {create} from './model.mjs';
import {hash} from './worker.mjs';
import {createWorld63SwimQualificationAdapter,world63SwimAdapterPolicy}
 from './world63-private-swim-adapter.mjs';

const gameTime=1802479999000,origin='https://isolated-private-role.invalid';
const actor={uid:'qa-role-A',cid:'qa-CID-A',generation:3};
const epoch={id:'national-initial-world.formal.v2',at:gameTime-1000};
const allowed={issuerId:'registered-source-fixture',stageId:'game-stage-fixture'};
const time={worldMs:gameTime,rate:50,paused:false,revision:9};
const wrapDb=(db,stats)=>({
 prepare(sql){
  stats.statements.push(sql.trim());
  assert.match(sql.trim(),/^(select|with)\b/i,'read-only route issued a write');
  const stmt=db.prepare(sql),adapt=(args=[])=>({
   bind:(...params)=>adapt(params),first:async()=>stmt.get(...args)??null,
   all:async()=>({results:stmt.all(...args)})
  });return adapt()
 }
});
function envelope(pin,edits={}){
 const receipt={receiptId:'formal-shaped-fixture-receipt',eventId:'fixture-completed-course',
  op:'swim-training-result',...allowed,actor:{key:actor.uid,cid:actor.cid,generation:actor.generation},
  epoch,completedAt:gameTime-1,outcome:'passed'};
 return {schema:'world63-private-swim-qualification-v1',provenance:'approved-game-qualification',status:'active',
  visualReturnScope:pin.visualReturnScope,sessionBinding:pin.sessionBinding,expectedVersion:pin.expectedVersion,
  qualificationRevision:pin.qualificationRevision,receipt,...edits};
}
async function fixture(format2=false){
 const db=new DatabaseSync(':memory:'),stats={statements:[],clocks:0};
 db.exec(`
  CREATE TABLE users(id TEXT PRIMARY KEY);
  CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
  CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
  CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
  CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
  CREATE TABLE society_receipts(request_id TEXT PRIMARY KEY,actor TEXT,delta INTEGER,world_ms INTEGER,version INTEGER,command TEXT);
 `);
 const tokenA='fake-current-cookie-for-role-A',tokenB='different-fake-session-same-role-A';
 const hashA=await hash(tokenA),hashB=await hash(tokenB);
 db.prepare('INSERT INTO users VALUES (?)').run(actor.uid);
 for(const t of [hashA,hashB])db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(t,actor.uid,'2099-01-01T00:00:00.000Z');
 db.prepare('INSERT INTO bank_accounts VALUES (?,?,?)').run(actor.uid,123,0);
 db.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run(epoch.id,'',0,epoch.at,2,'initial-national-world');
 const world=create(gameTime);
 const player={...newBlankPlayer(),cid:actor.cid,generation:actor.generation,health:74,vitals:{natural:19}};
 if(format2){
  const head={...world,format:2};
  for(const kind of ['firms','npcs','cases','projects','people']){
   delete head[kind];
   for(const [id,row] of Object.entries(kind==='people'?{[actor.uid]:player}:world[kind]??{}))
    db.prepare('INSERT INTO society_entities VALUES (?,?,?,?)').run(kind,id,17,JSON.stringify(row));
  }
  db.prepare('INSERT INTO society_world VALUES (1,17,?)').run(JSON.stringify(head));
 }else{
  world.people[actor.uid]=player;
  db.prepare('INSERT INTO society_world VALUES (1,17,?)').run(JSON.stringify(world));
 }
 const env={SOCIETY:'enabled',XILE_DB:wrapDb(db,stats),WORLD_CLOCK:{fetch:async r=>{
  assert.equal(new URL(r.url).pathname,'/api/world/clock');stats.clocks++;return Response.json(time)
 }}};
 return {db,env,stats,tokenA,tokenB,hashA};
}
const make=(f,config={})=>world63AuthEntry({},{ownerVisualReturn:true,...config});
const call=(app,f,{token=f.tokenA,query='/api/world/society',method='GET'}={})=>
 app.fetch(new Request(origin+query,{method,headers:token?{cookie:'__Host-xile_session='+token}:undefined}),f.env);
const get=async(app,f,options)=>{
 const r=await call(app,f,options);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');
 const result=await r.json();assert.equal(result.readOnly,true);return result;
};
const source=(ops={})=>createWorld63SwimQualificationAdapter({policy:world63SwimAdapterPolicy,
 approvedSources:[allowed],
 readFence:p=>({...p,qualificationRevision:2}),
 readOutcome:p=>envelope(p),...ops});


const anchoredRevision='afc5a7d085476981b0533808cbe2d21cdc81a632';
const originalUrl=new URL('./world63-auth-entry-r139-baseline.mjs',import.meta.url).href;
async function loadR139Baseline(){
 const anchoredSource=execFileSync('git',['show',anchoredRevision+':development/society/world63-auth-entry.mjs'],{encoding:'utf8'});
 const hooks=registerHooks({
  resolve(specifier,context,next){return specifier===originalUrl?{url:originalUrl,shortCircuit:true}:next(specifier,context)},
  load(url,context,next){return url===originalUrl?{source:anchoredSource,format:'module',shortCircuit:true}:next(url,context)}
 });
 try{return (await import(originalUrl)).world63AuthEntry}finally{hooks.deregister()}
}
const old=await loadR139Baseline();
const gate='verified-owner-continuation-read-v1',dual='world63-dual-phase-v1';
const paused={readOnly:true,canExecute:false,status:'development-paused'};
test('default-off exact R139 ordinary GET: legacy and dual clock; read-only DB statements also unchanged',async()=>{
 for(const dualPhase of [false,true]){
  const f=await fixture(true);
  try{
   if(dualPhase){f.env.WORLD63_DUAL_PHASE='cutover-v1';f.env.WORLD_CLOCK.fetch=async()=>Response.json({...time,rate:1.5,protocol:dual,motionMs:123456});}
   const r=await call(old({},{ownerVisualReturn:true}),f);
   const raw=await r.text(),headers=[...r.headers],sql=f.stats.statements.splice(0);
   let calls=0;const never=()=>{calls++;throw Error('configured but not enabled')};
   const app=make(f,{readOwnContinuation:never,privateSwimQualification:source({readFence:never,readOutcome:never})});
   const got=await call(app,f,{query:'/api/world/society?privateSwimQualificationEnabled=true&WORLD63_CONTINUATION_READ_SCOPE='+gate});
   assert.equal(r.status,200);assert.equal(got.status,200);
   assert.equal(await got.text(),raw);assert.deepEqual([...got.headers],headers);assert.deepEqual(f.stats.statements,sql);
   assert.equal(calls,0);
   const packet=JSON.parse(raw);
   assert.deepEqual(packet.trafficClock,dualPhase?{worldMs:time.worldMs,paused:false,protocol:dual,motionMs:123456,revision:time.revision,rate:1.5}:{worldMs:time.worldMs,paused:false});
  }finally{f.db.close()}
 }
});
test('the two optional reads fail independently and never authorize action or return private evidence',async()=>{
 const f=await fixture(true);
 try{
  const base=await get(old({},{ownerVisualReturn:true}),f);
  for(const [description,continueEnabled,swimInstalled,courseMode,wantSwim] of [
   ['continuation enabled, swim unsupplied',true,false,'none',false],
   ['swim enabled, continuation unsupplied',false,true,'valid',true],
   ['continuation enabled, swim returns no evidence',true,true,'none',false],
   ['continuation enabled, swim throws',true,true,'error',false],
   ['both configured independently',true,true,'valid',true],
  ]){
   f.env.WORLD63_CONTINUATION_READ_SCOPE=gate;
   let continuations=0,outcomes=0;
   const reader=raw=>{continuations++;assert.equal(raw.ownerId,actor.uid);
    assert.equal(raw.cid,actor.cid);assert.ok(!('sessionBinding' in raw));assert.ok(Object.isFrozen(raw));
    return {...raw,source:gate,readOnly:true,verified:true,state:'eligible-preview',privateReceipt:'continuation-fixture-secret'}};
   const adapter=source({readOutcome(pin){outcomes++;if(courseMode==='error')throw Error('fixture missing source');return courseMode==='valid'?envelope(pin):null}});
   const cfg={privateSwimQualificationEnabled:true,privateSwimQualification:swimInstalled?adapter:null,readOwnContinuation:continueEnabled?reader:null};
   const app=make(f,cfg);
   const got=await get(app,f),want=structuredClone(base);
   if(continueEnabled)want.continuationPreview=paused;
   want.me.sceneCondition.swimTrained=wantSwim;
   assert.deepEqual(got,want,description);assert.equal(continuations,Number(continueEnabled),description);
   assert.equal(outcomes,Number(swimInstalled),description);
   assert.doesNotMatch(JSON.stringify(got),/continuation-fixture-secret|formal-shaped-fixture-receipt|sessionBinding|qualificationRevision/);
   assert.equal((await call(app,f,{method:'POST'})).status,405);
   assert.equal((await call(app,f,{token:''})).status,401);
   assert.equal(continuations,Number(continueEnabled));assert.equal(outcomes,Number(swimInstalled));
  }
 }finally{f.db.close()}
});
