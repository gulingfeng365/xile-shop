import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {sceneCondition,sceneVitals} from './player-scene-condition.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {createFormalRoleShapeUpgrade,formalRoleShapeUpgradeAuthority as authority,newRoleHealthShape,normalizeExistingRoleHealth} from './world63-role-shape-upgrade.mjs';

const epochAt=1700000000000,worldMs=epochAt+60000;
const epochId='national-initial-world.formal.v2';
const firstCid=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const actor=(i,extra={})=>({...newBlankPlayer(),cid:firstCid(i),generation:i,...extra});
const roles=(...ids)=>ids.map(i=>({uid:'fixture-'+i,cid:firstCid(i),generation:i}));
const absent=(...ids)=>ids.map(i=>({uid:'fixture-'+i,cid:null,generation:null}));
const roleBody=(db,i)=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get('fixture-'+i).body);
const own=(o,k)=>Object.hasOwn(o,k);
const sampleActors={
 1:actor(1,{bag:{tea:12},fitness:30,lease:{until:999999999,unit:0},history:['old history','accepted game help'],privateSocialReceipt:{id:'synthetic-help',status:'accepted'},work:null}),
 2:actor(2,{vitals:{natural:5,armor:{torso:{key:'vest-fixture',max:12,durability:6}}},fitness:90}),
 3:actor(3,{health:17,combatInjuredAt:epochAt}),
 4:actor(4,{health:0,deceased:true}),
 5:actor(5,{health:null}),
 6:actor(6,{combatKnockdown:{at:epochAt}}),
 7:{...newBlankPlayer(),bag:{bread:2},fitness:40},
 8:{...newBlankPlayer(),health:100,vitals:{natural:2},energy:31},
 9:{...newBlankPlayer(),cid:firstCid(9)},
 10:{...newBlankPlayer(),cid:null,generation:null},
 11:actor(11,{vitals:{natural:null}}),
 12:actor(12,{health:100}),
 13:actor(13,{fitness:50,guardedUnknown:{mustStay:true}})
};
const setup=async(t,{full=false,newCid}={})=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec('PRAGMA foreign_keys=ON');
 for(const name of ['schema','migrations/public-uid','migrations/youdan-bank','migrations/city2d-society'])
  db.exec(readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8'));
 // Only exact collision-query columns in this wholly synthetic fixture.
 db.exec(`CREATE TABLE society_pop_members(cid TEXT);
 CREATE TABLE society_pop_legacy_identity(cid TEXT);
 CREATE TABLE world63_c38_alias_index(formal_cid TEXT);
 CREATE TABLE society_npc_economic_principals(cid TEXT,principal_key TEXT,actor_revision INTEGER,actor_json TEXT);
 CREATE TABLE world63_formal_motion_heads(cid TEXT);
 CREATE TABLE world63_formal_motion_receipts(cid TEXT);
 CREATE TABLE world63_formal_encounter_receipts(actor_cid TEXT,npc_cid TEXT);`);
 const hooks={beforeBatch:null,lostReply:false,batches:0};
 const XILE_DB={
  prepare(sql){const stmt=db.prepare(sql);
   const statement=(...args)=>({first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args),
    batch:()=>/^\s*SELECT\b/i.test(sql)?{results:stmt.all(...args)}:{results:[],meta:stmt.run(...args)}});
   return {...statement(),bind:statement};
  },
  async batch(statements){
   hooks.batches++;if(hooks.beforeBatch){const f=hooks.beforeBatch;hooks.beforeBatch=null;f();}
   db.exec('BEGIN IMMEDIATE');
   let result;try{result=statements.map(stmt=>stmt.batch());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
   if(hooks.lostReply){hooks.lostReply=false;throw Error('simulated transport loss after commit')}
   return result;
  }
 };
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB,
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs,paused:false,rate:50})}};
 const bookings=new Map(),backups=new Map(),backupHealth={durable:true,immutable:true,private:true};
 const op=createFormalRoleShapeUpgrade({
  readApproval:(_e,r)=>bookings.get(r.action+':'+r.batchId),
  backup:{put:(_e,k,d)=>backups.set(k,structuredClone(d)),get:(_e,k)=>({document:backups.get(k),...backupHealth})},
  ...(newCid?{newCid}:{})
 });
 const state=full?create(worldMs):{format:2,now:worldMs,tick:400,people:{},npcs:[],firms:[],cases:[],projects:[],news:[]};
 state.people=Object.fromEntries(Object.entries(sampleActors).map(([i,p])=>['fixture-'+i,structuredClone(p)]));
 if(full)state.npcs[0]={...state.npcs[0],cid:firstCid(100),generation:1};
 else state.npcs=[{cid:firstCid(100),generation:1,npc:true}];
 for(const i of Object.keys(sampleActors)){
  const uid='fixture-'+i;
  db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(uid,uid,'test-only','test-only',31,'2025-01-01');
  db.prepare('INSERT INTO bank_accounts VALUES(?,?,?,?,?)').run(uid,70,'card-fixture-'+i,0,'2025-01-01');
  db.prepare('INSERT INTO wallet_ledger VALUES(?,?,?,?,?,?,?)').run('welcome-'+i,uid,100,'welcome','fixture','fixture','2025-01-01');
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(createHash('sha256').update('isolated-session-'+i).digest('hex'),uid,'2099-01-01','2025-01-01');
 }
 await XILE_DB.batch(writeState(XILE_DB,state,1));
 await XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)").bind(epochId,epochAt),...writeState(XILE_DB,state,2,new Map(db.prepare('SELECT kind,entity_id,body FROM society_entities').all().map(x=>[x.kind+'/'+x.entity_id,x.body])))]);
 const head=()=>db.prepare('SELECT * FROM society_world').get();
 const auth=(batchId,kind,rs,action='inspect',planHash,extra={})=>{
  const approval={source:'formal-role-shape-operator-review-v1',verified:true,policy:'world63-player-role-missing-fields-v1',batchId,kind,roles:rs,action,
   planHash,approvalId:'approval-'+action+'-'+batchId,epochId,epochAt,worldVersion:head().version,worldMs:JSON.parse(head().body).now,expiresRealMs:Date.now()+300000,...extra};
  if(kind==='cid'&&action!=='inspect')approval.firstIdentityMigrationApproved=true;
  if(kind==='cid'&&action==='rollback')approval.noDependentStateVerified=true;
  bookings.set(action+':'+batchId,approval);return approval;
 };
 const inspect=async(batchId,kind,rs)=>{auth(batchId,kind,rs);return op.inspect(env,{batchId},authority)};
 const commit=async(batchId,kind,rs,plan,extra)=>{auth(batchId,kind,rs,'commit',plan.planHash,extra);return op.commit(env,plan,authority)};
 const rollback=async(batchId,kind,rs,plan,extra)=>{auth(batchId,kind,rs,'rollback',plan.planHash,extra);return op.rollback(env,{batchId,planHash:plan.planHash},authority)};
 const query=async i=>world63OwnerEntry({}).fetch(new Request('https://fixture.invalid/api/world/world63/society',{headers:{cookie:'__Host-xile_session=isolated-session-'+i,'X-Xile-Map-Mode':'national-63'}}),env);
 const snapshot=()=>Object.fromEntries(['users','bank_accounts','wallet_ledger','player_uids','sessions','society_presence','society_outfits'].map(n=>[n,db.prepare('SELECT * FROM '+n+' ORDER BY 1').all()]));
 return {db,env,op,hooks,head,auth,inspect,commit,rollback,bookings,backups,backupHealth,query,snapshot};
};

test('new/old health uses actual scene default, dynamic shield and field-preserving projection',()=>{
 assert.deepEqual(newRoleHealthShape(),{...newBlankPlayer(),health:100});
 for(const i of [1,2]){
  const p=sampleActors[i],r=normalizeExistingRoleHealth(p,roles(i)[0],worldMs);
  assert.equal(r.status,'health-default-added');assert.deepEqual(r.actor,{...p,health:100});
  assert.deepEqual(sceneCondition(r.actor,worldMs,true),sceneCondition(p,worldMs,true));
  assert.equal(own(r.actor.vitals??{},'natural'),own(p.vitals??{},'natural'));
  const trained={...r.actor,fitness:100};assert.equal(sceneVitals(trained).natural,sceneVitals({...p,fitness:100}).natural);
 }
 for(const i of [3,4,5,6,11,12]){
  const p=sampleActors[i];assert.deepEqual(normalizeExistingRoleHealth(p,roles(i)[0],worldMs).actor,p);
 }
 assert.equal(normalizeExistingRoleHealth(sampleActors[1],roles(2)[0],worldMs).status,'identity-review');
});

test('native SQLite exact batches, unrelated financial/privacy rows untouched, repeat and rollback',async t=>{
 const f=await setup(t),{db,op,env,head}=f,pre=f.snapshot(),body=head().body;
 const oldNpc=db.prepare("SELECT * FROM society_entities WHERE kind='npcs'").all();
 const initial=roles(1,2,3,4,5,6,11,12),p=await f.inspect('health-first', 'health',initial);
 assert.equal(p.ok,true,JSON.stringify(p));assert.equal(p.eligible,2,JSON.stringify(p));
 assert.deepEqual(p.counts,{'health-default-added':2,'explicit-health-preserved':3,'malformed-health-review':1,'injury-or-shape-review':2});
 assert.equal((await op.commit(env,p,null)).ok,false);
 assert.equal((await op.commit(env,p,authority)).ok,false);
 assert.equal((await op.commit(env,{...p},authority)).ok,false);
 const a=await f.commit('health-first','health',initial,p);
 assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.rolesChanged,2);
 assert.equal(head().version,3);assert.equal(head().body,body);
 assert.deepEqual(f.snapshot(),pre);
 assert.deepEqual(db.prepare("SELECT * FROM society_entities WHERE kind='npcs'").all(),oldNpc);
 for(const i of [1,2])assert.deepEqual(roleBody(db,i),{...sampleActors[i],health:100});
 for(const i of [3,4,5,6,11,12])assert.deepEqual(roleBody(db,i),sampleActors[i]);
 assert.equal((await op.commit(env,p,authority)).replayed,true);
 assert.equal(head().version,3);
 const p2=await f.inspect('health-second','health',roles(13));
 assert.equal(p2.eligible,1,JSON.stringify(p2));
 assert.equal((await f.commit('health-second','health',roles(13),p2)).ok,true);
 const back=await f.rollback('health-first','health',initial,p);
 assert.equal(back.ok,true,JSON.stringify(back));assert.equal(head().version,5);
 assert.deepEqual(roleBody(db,1),sampleActors[1]);assert.deepEqual(roleBody(db,2),sampleActors[2]);
 assert.deepEqual(roleBody(db,13),{...sampleActors[13],health:100});
 assert.equal((await op.rollback(env,{batchId:'health-first',planHash:p.planHash},authority)).replayed,true);
 assert.equal(head().version,5);assert.equal(head().body,body);
 assert.deepEqual(f.snapshot(),pre);
 const records=db.prepare("SELECT request_id,command,delta FROM society_receipts WHERE actor='' AND request_id LIKE 'role-shape:%' ORDER BY version").all();
 assert.equal(records.length,3);assert.ok(records.every(x=>x.delta===0&&!x.command.includes('fixture-')&&!x.command.includes('bread')));
});

test('reject missing durable backup, mismatched approvals, concurrent row changes and preimages',async t=>{
 const f=await setup(t),{db,op,env}=f,rs=roles(1),p=await f.inspect('health-race','health',rs);
 assert.equal(p.eligible,1,JSON.stringify(p));f.backupHealth.durable=false;
 assert.equal((await f.commit('health-race','health',rs,p)).code,'private-durable-backup-unverified');
 f.backupHealth.durable=true;
 f.auth('health-race','health',roles(2),'commit',p.planHash);
 assert.equal((await op.commit(env,p,authority)).code,'batch-approval-mismatch');
 f.hooks.beforeBatch=()=>db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id='fixture-1'").run(JSON.stringify({...sampleActors[1],health:30}));
 const denied=await f.commit('health-race','health',rs,p);
 assert.equal(denied.code,'world-or-role-CAS-conflict',JSON.stringify(denied));
 assert.equal(roleBody(db,1).health,30);assert.equal(f.head().version,2);
 assert.equal(db.prepare("SELECT count(*) n FROM society_receipts").get().n,1);
 const a=await f.inspect('competing-a','health',roles(2)),b=await f.inspect('competing-b','health',roles(2));
 f.auth('competing-a','health',roles(2),'commit',a.planHash);f.auth('competing-b','health',roles(2),'commit',b.planHash);
 assert.equal((await op.commit(env,a,authority)).ok,true);
 assert.equal((await op.commit(env,b,authority)).code,'world-preimage-changed');
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id='fixture-2'").run(JSON.stringify({...sampleActors[2],health:20}));
 assert.equal((await f.rollback('competing-a','health',roles(2),a)).code,'exact-role-preimage-changed');
 assert.equal(roleBody(db,2).health,20);
});

test('lost reply resolves exact zero-delta receipt without duplicate state write',async t=>{
 const f=await setup(t),p=await f.inspect('health-lost','health',roles(13));
 f.hooks.lostReply=true;
 const a=await f.commit('health-lost','health',roles(13),p);
 assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.recovered,true);assert.equal(a.writes,null);
 assert.equal((await f.op.commit(f.env,p,authority)).writes,0);
 assert.equal(f.head().version,3);assert.equal(roleBody(f.db,13).health,100);
});

test('first CID is separately approved UUIDv4 generation1, excludes partial/null and preserves all state',async t=>{
 const f=await setup(t),{db,head,op,env}=f,rs=absent(7,8,9,10),pre=f.snapshot();
 const p=await f.inspect('cid-first','cid',rs);
 assert.equal(p.eligible,2,JSON.stringify(p));assert.equal(p.counts['identity-present-or-partial-review'],2);
 const a=await f.commit('cid-first','cid',rs,p);
 assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.rolesChanged,2);
 const p7=roleBody(db,7),p8=roleBody(db,8),uidRegex=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
 assert.match(p7.cid,uidRegex);assert.match(p8.cid,uidRegex);assert.notEqual(p7.cid,p8.cid);
 assert.deepEqual(p7,{...sampleActors[7],cid:p7.cid,generation:1});
 assert.deepEqual(p8,{...sampleActors[8],cid:p8.cid,generation:1});
 assert.deepEqual(roleBody(db,9),sampleActors[9]);assert.deepEqual(roleBody(db,10),sampleActors[10]);
 assert.equal((await op.commit(env,p,authority)).replayed,true);
 assert.equal((await f.inspect('cid-repeat','cid',rs)).eligible,0);
 const rb=await f.rollback('cid-first','cid',rs,p);assert.equal(rb.ok,true,JSON.stringify(rb));assert.equal(head().version,4);
 assert.deepEqual(roleBody(db,7),sampleActors[7]);assert.deepEqual(roleBody(db,8),sampleActors[8]);assert.deepEqual(f.snapshot(),pre);
});

test('CID rejects registry or duplicate collisions and cannot roll back dependent identities',async t=>{
 const f=await setup(t,{newCid:()=>firstCid(200)}),{db,op,env}=f;
 db.prepare("INSERT INTO society_pop_members VALUES(?)").run(firstCid(200));
 assert.equal((await f.inspect('cid-collide','cid',absent(7))).code,'proposed-cid-collision');
 db.prepare('DELETE FROM society_pop_members').run();
 assert.equal((await f.inspect('cid-duplicate','cid',absent(7,8))).code,'proposed-cid-collision');
 const p=await f.inspect('cid-guard','cid',absent(7));
 const a=await f.commit('cid-guard','cid',absent(7),p);assert.equal(a.ok,true,JSON.stringify(a));
 db.prepare('INSERT INTO world63_formal_motion_heads VALUES(?)').run(firstCid(200));
 const r=await f.rollback('cid-guard','cid',absent(7),p);
 assert.equal(r.code,'world-or-role-CAS-conflict',JSON.stringify(r));assert.equal(roleBody(db,7).cid,firstCid(200));
 db.exec('DELETE FROM world63_formal_motion_heads');
 const q=await f.inspect('cid-health','health',[{uid:'fixture-7',cid:firstCid(200),generation:1}]);
 assert.equal(q.eligible,1,JSON.stringify(q));
 assert.equal((await f.commit('cid-health','health',[{uid:'fixture-7',cid:firstCid(200),generation:1}],q)).ok,true);
 assert.equal((await f.rollback('cid-guard','cid',absent(7),p)).ok,false);assert.equal(roleBody(db,7).cid,firstCid(200));assert.equal(roleBody(db,7).health,100);
});

test('actual signed Owner entry sees same projected health and account in native national world',async t=>{
 const f=await setup(t,{full:true});
 const beforeR=await f.query(1);assert.equal(beforeR.status,200,await beforeR.clone().text());
 const before=await beforeR.json();
 const p=await f.inspect('signed-owner','health',roles(1));
 assert.equal(p.eligible,1,JSON.stringify(p));assert.equal((await f.commit('signed-owner','health',roles(1),p)).ok,true);
 const afterR=await f.query(1);assert.equal(afterR.status,200,await afterR.clone().text());
 const after=await afterR.json();
 assert.deepEqual(before.me.sceneCondition,after.me.sceneCondition);
 assert.deepEqual(after.me.sceneCondition.health,{value:100,max:100});
 assert.deepEqual(before.me.bag,after.me.bag);assert.deepEqual(before.account,after.account);
 assert.equal(after.me.cid,before.me.cid);assert.equal(after.me.generation,before.me.generation);
 assert.equal(f.head().version,3);
});
