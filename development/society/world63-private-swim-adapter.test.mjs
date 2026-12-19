import assert from 'node:assert/strict';
import {test} from 'node:test';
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

test('the actual read-only entry is off by default: URL hints or an unregistered object add no authority or queries',async()=>{
 const f=await fixture();
 try{
  let attempted=0;
  const knobs={readFence(){attempted++},readOutcome(){attempted++}};
  const baseline=await get(make(f),f);
  const n=f.stats.statements.length;
  f.stats.statements.length=0;
  const pretend=await get(make(f,{privateSwimQualification:knobs}),f,{query:'/api/world/society?swimTrained=true'});
  assert.equal(pretend.me.sceneCondition.swimTrained,false);assert.deepEqual(pretend.me.sceneCondition,baseline.me.sceneCondition);
  assert.equal(attempted,0);assert.equal(f.stats.statements.length,n);
  assert.equal((await call(make(f),f,{method:'POST'})).status,405);
 }finally{f.db.close()}
});

test('registered local authority crosses the actual GET without shipping a receipt or private session binding',async()=>{
 const f=await fixture(true);
 try{
  let privateA;
  const a=source({readOutcome(pin){privateA??=pin.sessionBinding;return envelope(pin,{sessionBinding:privateA})}});
  const app=make(f,{privateSwimQualification:a});
  const viewA=await get(app,f),viewB=await get(app,f,{token:f.tokenB});
  assert.equal(viewA.me.cid,actor.cid);assert.equal(viewA.me.generation,3);
  assert.equal(viewA.me.sceneCondition.swimTrained,true);
  assert.equal(viewB.visualReturnScope,viewA.visualReturnScope,'public life scope is identical across these two logins');
  assert.equal(viewB.me.sceneCondition.swimTrained,false,'the old private session outcome cannot be used for a second session');
  assert.equal(viewA.me.sceneCondition.health.value,74);assert.equal(viewA.me.sceneCondition.shield.value,19);
  const packed=JSON.stringify(viewA);
  assert.ok(privateA&&privateA!==f.hashA);
  for(const hidden of [f.tokenA,f.hashA,privateA,'formal-shaped-fixture-receipt','qualificationRevision','sessionBinding']){
   assert.equal(packed.includes(hidden),false);
  }
  assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
  assert.equal(f.db.prepare('SELECT version FROM society_world').get().version,17);
 }finally{f.db.close()}
});

test('revocation/source revision, expired login, and wrong receipt provenance stay unknown on the managed path',async()=>{
 const f=await fixture();
 try{
  let rev=2;
  const switched=source({readFence:p=>({...p,qualificationRevision:rev}),readOutcome:p=>{rev++;return envelope(p)}});
  assert.equal((await get(make(f,{privateSwimQualification:switched}),f)).me.sceneCondition.swimTrained,false);
  const rehearsal=source({readOutcome:p=>envelope(p,{provenance:'isolated-practice'})});
  assert.equal((await get(make(f,{privateSwimQualification:rehearsal}),f)).me.sceneCondition.swimTrained,false);
  const tokenExpired=source({readOutcome:p=>{
   f.db.prepare('UPDATE sessions SET expires_at=? WHERE token_hash=?').run('2000-01-01T00:00:00.000Z',f.hashA);
   return envelope(p)
  }});
  assert.equal((await get(make(f,{privateSwimQualification:tokenExpired}),f)).me.sceneCondition.swimTrained,false);
  assert.equal((await call(make(f,{privateSwimQualification:tokenExpired}),f)).status,401);
 }finally{f.db.close()}
});
