import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {gateQaHelmetWrite,qaHelmetCommand,checkQaHelmetCommand,applyQaHelmetStage,validateQaHelmetResult,describeQaHelmetCommitConflict} from './world63-qa-helmet-write-gate.mjs';
import {armoryAction} from './armory.mjs';
import {WALKING_PRESENCE_MS} from './presence.mjs';
// Synthetic native SQLite only: exact existing migration with real trigger.
const migration=readFileSync(new URL('../../database/migrations/city2d-society.sql',import.meta.url),'utf8');
const uid='isolated-helmet-qa',cid='isolated-life',host='qa1.xn--fjqs1p.shop',token='synthetic-session',model='helmet-lv1';
const keys=['issue','stow','reequip'];
const ids={issue:'10000000-0000-4000-8000-000000000001',stow:'10000000-0000-4000-8000-000000000002',reequip:'10000000-0000-4000-8000-000000000003'};
const spot={room:'street',x:100,y:200,alias:'fixture'},worldVersion=20,worldMs=1700000000000;
const stable=v=>JSON.stringify(v,(_k,o)=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])):o);
const hash=v=>createHash('sha256').update(v).digest('hex');
const initial=(passive=false)=>({cid,generation:2,bag:{},energy:70,fitness:50,history:[],health:passive?100:71,xp:{},firm:null,role:null,work:null,suspended:false,review:[],...(passive?{policeCall:{at:worldMs-10000,kind:'help',status:'awaiting-review',location:{room:'street',x:100,y:200},subjectScope:[2,cid],number:1}}:{})});
const snapshot=c=>JSON.stringify(c);
async function fixture(t,{passive=false,phase='issue',prior={}}={}){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 sqlite.exec('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT);CREATE TABLE shop_admins(uid TEXT PRIMARY KEY);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER)');
 sqlite.exec(migration);
 const run=(sql,...args)=>sqlite.prepare(sql).run(...args),get=(sql,...args)=>sqlite.prepare(sql).get(...args);
 let probeReads=0;
 const db={prepare(sql){if(sql.startsWith('SELECT CASE WHEN ('))probeReads++;const q=sqlite.prepare(sql);return {bind:(...v)=>({first:async()=>q.get(...v)})}}};
 const actor=initial(passive),now=Date.now();
 run('INSERT INTO users VALUES(?,?)',uid,'xile_qa_01');
 run('INSERT INTO bank_accounts VALUES(?,?,?)',uid,100,0);
 run('INSERT INTO sessions VALUES(?,?,?)',hash(token),uid,new Date(now+300000).toISOString());
 run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({now:worldMs,format:2}));
 run('INSERT INTO society_entities VALUES(?,?,?,?)','people',uid,worldVersion,JSON.stringify(actor));
 run('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)',uid,'fixture',spot.room,spot.x,spot.y,0,now);
 const g={startsAt:now-1000,expiresAt:now+240000,actor:{host,uid,cid,generation:2},scene:{room:spot.room,x:spot.x,y:spot.y,radius:16},phase,requests:ids,allowEmptyInitialization:phase==='issue',allowPassiveUnassignedCall:passive,passiveCallHash:passive?hash(stable(actor.policeCall)):null};
 const env={XILE_DB:db,XILE_OWNER_UID:'synthetic-owner',WORLD63_QA_ARMOR_ACTIVE:'owner-approved-qa-helmet-v1',WORLD63_QA_ARMOR_SCOPE:JSON.stringify(g)};
 const raw={type:'armory',op:phase==='stow'?'stow':'issue',model,request:'20000000-0000-4000-8000-000000000001'};
 const request=new Request('https://'+host+'/api/world/world63/society?crew=0,0',{method:'POST',headers:{Origin:'https://'+host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+token},body:JSON.stringify(raw)});
 const entry=await gateQaHelmetWrite(request,env,async()=>uid);
 assert.equal(entry.allowed,true);
 const proof=entry.proof;
 assert.deepEqual(qaHelmetCommand(proof,uid,raw,true),{type:'armory',op:raw.op,model,request:ids[phase]});
 const actorWorld={now:worldMs,people:{[uid]:structuredClone(actor)}};
 const fence=await checkQaHelmetCommand(db,proof,actorWorld,worldVersion,spot,false);
 assert.ok(fence);
 // The old exact CAS expression is a literal compatibility guard; no changed
 // predicate, parameter, grouping or boundary is allowed in the new module.
 const priorFence=oldFence(g,actor,{issue:null,stow:null,reequip:null},hash(token));
 assert.equal(fence.sql,priorFence.sql);assert.deepEqual(fence.bind,priorFence.bind);
 assert.equal(applyQaHelmetStage(fence,actorWorld,uid),true);
 const [delta,message]=armoryAction(actorWorld,actorWorld.people[uid],fence.stage.command,spot,(b,m)=>{if(!b)throw Error(m)},[],()=>{throw Error('foreign action forbidden')},uid);
 actorWorld.people[uid].history.unshift(message);
 assert.equal(validateQaHelmetResult(fence,actorWorld,uid,delta,null),true);
 const state=()=>snapshot({person:get('SELECT body FROM society_entities WHERE kind=\'people\' AND entity_id=?',uid).body,world:get('SELECT version,body FROM society_world WHERE singleton=1'),receipts:sqlite.prepare('SELECT * FROM society_receipts ORDER BY version').all(),bank:get('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?',uid)});
 function commit(){
  sqlite.exec('BEGIN IMMEDIATE');
  try{
   run('INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN '+fence.sql+' THEN ? ELSE -1 END,?)',uid,fence.stage.command.request,JSON.stringify(fence.stage.command),delta,...fence.bind,worldVersion+1,worldMs);
   run('UPDATE society_entities SET revision=?,body=? WHERE kind=\'people\' AND entity_id=?',worldVersion+1,JSON.stringify(actorWorld.people[uid]),uid);
   run('UPDATE society_world SET version=? WHERE singleton=1',worldVersion+1);
   sqlite.exec('COMMIT');
  }catch(error){sqlite.exec('ROLLBACK');throw error}
 }
 function reject(){const before=state();assert.throws(commit,/society_conflict|UNIQUE constraint/);assert.equal(state(),before)}
 return {sqlite,db,run,get,entry,fence,actor,actorWorld,g,commit,reject,state,probeReads:()=>probeReads};
}
function oldFence(g,actor,receipts,sessionHash){
 let sql="CAST(unixepoch('subsec')*1000 AS INTEGER)>=? AND CAST(unixepoch('subsec')*1000 AS INTEGER)<? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND julianday(expires_at)>julianday('now'))";
 const bind=[g.startsAt,g.expiresAt,sessionHash,uid];
 sql+=" AND EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND u.username='xile_qa_01' AND NOT EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?";
 bind.push(uid,g.actor.cid,g.actor.generation);
 if(g.allowPassiveUnassignedCall){sql+=" AND json_extract(e.body,'$.policeCall')=json(?)";bind.push(JSON.stringify(actor.policeCall))}
 else sql+=" AND json_extract(e.body,'$.policeCall') IS NULL";
 sql+=')';
 sql+=" AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room=? AND x=? AND y=? AND vehicle=0 AND seen>CAST(unixepoch('subsec')*1000 AS INTEGER)-? AND seen<=CAST(unixepoch('subsec')*1000 AS INTEGER))";
 bind.push(uid,spot.room,spot.x,spot.y,WALKING_PRESENCE_MS);
 // Receipt records are native and immutable; confirm the exact known
 // predecessor/absence in the same original CAS, not a client phase.
 for(const step of keys){
  const r=receipts[step];
  if(r){sql+=" AND EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND command=? AND delta=0 AND version=? AND world_ms=?)";bind.push(uid,g.requests[step],r.command,r.version,r.world_ms)}
  else{sql+=" AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=?)";bind.push(uid,g.requests[step])}
 }

 return {sql,bind};
}
const message=async f=>describeQaHelmetCommitConflict(f.db,f.fence);
const targets=['批准时段','原会话','角色或已核旧来电','实际步行凭证','指定原生回执','全局版本'];
function only(result,kind){
 assert.match(result,/提交结果未确认/);assert.match(result,/事后观察/);
 for(const tag of targets)assert.equal(result.includes(tag),tag===kind,tag);
 assert.doesNotMatch(result,/isolated-|synthetic-|10000000-|1700000000000/);
}
test('healthy exact original predicate commits the single item, with no diagnostic read, zero game-bank delta and preserved old passive call',async t=>{
 const f=await fixture(t,{passive:true});
 assert.equal(f.probeReads(),0);f.commit();assert.equal(f.probeReads(),0);
 const a=JSON.parse(f.get("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?",uid).body);
 assert.equal(a.armory.gear.owned[model],1);assert.deepEqual(a.policeCall,f.actor.policeCall);
 assert.equal(f.get('SELECT COUNT(*) n FROM society_receipts').n,1);assert.equal(f.get('SELECT delta FROM society_receipts').delta,0);assert.equal(f.get('SELECT deposit FROM bank_accounts').deposit,100);
});
test('same approved radius but changed exact present sample or stale real seen fail the exact transaction and classify only current walking evidence',async t=>{
 for(const mode of ['moved-in-radius','stale','vanished','future']){
  const f=await fixture(t);
  if(mode==='moved-in-radius')f.run('UPDATE society_presence SET x=x+1 WHERE actor=?',uid);
  if(mode==='stale')f.run('UPDATE society_presence SET seen=? WHERE actor=?',Date.now()-WALKING_PRESENCE_MS-1000,uid);
  if(mode==='vanished')f.run('DELETE FROM society_presence WHERE actor=?',uid);
  if(mode==='future')f.run('UPDATE society_presence SET seen=? WHERE actor=?',Date.now()+60000,uid);
  f.reject();only(await message(f),'实际步行凭证');
 }
});
test('true world-head competitor produces the same SQLite guard error while all authorization and walking predicates remain valid',async t=>{
 const f=await fixture(t);
 f.run('UPDATE society_world SET version=? WHERE singleton=1',worldVersion+1);
 f.reject();only(await message(f),'全局版本');
});
test('native same actor receipt competition is distinct from world-only; no retry or duplicate/asset write',async t=>{
 const f=await fixture(t);
 f.run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',uid,ids.issue,JSON.stringify(f.fence.stage.command),0,worldVersion+1,worldMs);
 f.run('UPDATE society_world SET version=? WHERE singleton=1',worldVersion+1);
 f.reject();const r=await message(f);assert.match(r,/指定原生回执、全局版本/);assert.doesNotMatch(r,/实际步行凭证|原会话/);
 assert.equal(f.get('SELECT COUNT(*) n FROM society_receipts').n,1);
});
test('session and exact old passive call are fail-closed, without role or call details in the category',async t=>{
 const f=await fixture(t,{passive:true});
 f.run('UPDATE sessions SET expires_at=?',new Date(Date.now()-1000).toISOString());
 f.reject();only(await message(f),'原会话');
 f.run('UPDATE sessions SET expires_at=?',new Date(Date.now()+60000).toISOString());
 const changed=structuredClone(f.actor);changed.policeCall.number++;
 f.run("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?",JSON.stringify(changed),uid);
 f.reject();only(await message(f),'角色或已核旧来电');
});
test('diagnosis is honest about a restored transient state, inaccessible/forged fence and probe failure',async t=>{
 const f=await fixture(t);
 f.run('DELETE FROM society_presence WHERE actor=?',uid);f.reject();
 f.run('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)',uid,'fixture',spot.room,spot.x,spot.y,0,Date.now());
 const r=await message(f);assert.match(r,/事后|回滚后各项仍匹配/);assert.match(r,/提交瞬间原因未确认/);
 const reads=f.probeReads();assert.match(await describeQaHelmetCommitConflict(f.db,{...f.fence}),/未取得有效事后分类/);
 assert.equal(f.probeReads(),reads);
 assert.match(await describeQaHelmetCommitConflict({prepare(){throw Error('not available')}},f.fence),/未取得有效事后分类/);
});
