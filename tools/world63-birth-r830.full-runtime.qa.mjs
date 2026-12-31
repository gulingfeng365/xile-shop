import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const H=s=>createHash('sha256').update(s).digest('hex');
const path='https://xn--fjqs1p.shop/open-world/birth-trial',origin=new URL(path).origin;
const birthSince='2026-12-22T05:14:24.032Z',epoch='national-initial-world.formal.v2',epochAt=1700000000000;
const stats={fitness:6,agility:6,learning:6,craft:6,social:6,presence:6},choice={state:0,city:0,ward:0},form={op:'confirm',choice,stats,members:[]};
function fixture(app){
 const db=new DatabaseSync(':memory:');
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,created_at TEXT);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE shop_admins(uid TEXT);
 CREATE TABLE society_presence(actor TEXT PRIMARY KEY,room TEXT,x INTEGER,y INTEGER,seen INTEGER);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness INTEGER,agility INTEGER,learning INTEGER,craft INTEGER,social INTEGER,presence INTEGER,revision INTEGER,updated_at TEXT);
 CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,door_id TEXT,floor INTEGER,PRIMARY KEY(epoch_id,epoch_at,home_id));
 CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,PRIMARY KEY(epoch_id,epoch_at,home_id));
 `);
 db.prepare('INSERT INTO society_world VALUES(1,42,?)').run(JSON.stringify({format:2,now:epochAt}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,2,epochAt);
 for(let i=0;i<16;i++){
  const uid='fixture-'+i,token='isolated-birth-session-'+i;
  db.prepare('INSERT INTO users VALUES(?,?,?)').run(uid,'isolated'+i,i===15?'2025-01-01T00:00:00.000Z':birthSince);
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(H(token),uid,'2099-01-01T00:00:00.000Z');
  db.prepare('INSERT INTO bank_accounts VALUES(?,100,0)').run(uid);
  db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(uid,JSON.stringify({cid:'birth-fixture-'+i,generation:1,history:[],health:100}));
 }
 const d1={prepare(sql){const st=db.prepare(sql);const stmt=args=>({first:async()=>st.get(...args)??null,run:async()=>({meta:{changes:st.run(...args).changes}}),
  all:async()=>({results:st.all(...args)}),execute:()=>st.columns().length?{results:st.all(...args)}:{meta:st.run(...args)}});return {...stmt([]),bind:(...args)=>stmt(args)}},
  async batch(qs){db.exec('BEGIN IMMEDIATE');try{const r=qs.map(q=>q.execute());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:d1,WORLD_CLOCK:{fetch(){throw Error('birth registration must not change world clock')}}};
 const raw=async(i,body=null,{scope,requestOrigin=origin,cookie='isolated-birth-session-'+i,query='?status'}={})=>{
  let headers={cookie:'__Host-xile_session='+cookie};if(body!==null){headers={...headers,'origin':requestOrigin,'content-type':'application/json','x-birth-scope':scope??''}};
  const r=await app.fetch(new Request(path+query,{method:body===null?'GET':'POST',headers,...(body===null?{}:{body:JSON.stringify(body)})}),env);
  return {status:r.status,headers:r.headers,data:r.headers.get('content-type')?.includes('json')?await r.json():await r.text()}
 };
 const read=async i=>(await raw(i)).data;
 const write=async(i,body,opts={})=>raw(i,body,{scope:(await read(i)).scope,...opts});
 const issue=async i=>{let r=await write(i,{op:'issue'});assert.equal(r.status,200,JSON.stringify(r));return (await read(i)).invitation.code};
 const entity=i=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get('fixture-'+i).body);
 const set=(i,x,revision=0)=>db.prepare("UPDATE society_entities SET body=?,revision=? WHERE kind='people' AND entity_id=?").run(JSON.stringify({...entity(i),...x}),revision,'fixture-'+i);
 const invariant=()=>{assert.equal(db.prepare('SELECT count(*) n FROM bank_accounts WHERE deposit<>100 OR frozen<>0').get().n,0);assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE actor<>''").get().n,0);assert.equal(db.prepare("SELECT json_extract(body,'$.now') n FROM society_world").get().n,epochAt)};
 return {db,raw,read,write,issue,entity,set,invariant,close:()=>db.close()}
}
async function verifyBirth(app){
 const test=async(label, fn)=>{const f=fixture(app);try{await fn(f);f.invariant();console.log('PASS',label)}finally{f.close()}};
 await test('actual authenticated HTML / eligibility / new single first registration and reload replay, 3+36 points',async f=>{
  let page=await f.raw(0,null,{query:''});assert.equal(page.status,200);assert.match(page.data,/出生地 3 点/);assert.match(page.data,/36 点/);assert.match(page.data,/不授予产权/);
  assert.equal((await f.raw(0,null,{query:'?eligibility'})).data.eligible,true);
  assert.equal((await f.raw(0,null,{cookie:'wrong'})).status,401);
  const state=await f.read(0);assert.equal(state.fresh,true);assert.equal(state.home,null);
  const wrong=await f.write(0,form,{scope:'bad'});assert.equal(wrong.status,409);
  assert.equal((await f.write(0,form,{requestOrigin:'https://invalid.example'})).status,403);
  assert.equal((await f.write(0,{...form,stats:{...stats,fitness:7}})).status,400);
  const r=await f.write(0,form);assert.equal(r.status,200,JSON.stringify(r));let after=await f.read(0);
  assert.equal(after.home.cost,3);assert.equal(after.home.remaining,0);assert.equal(after.home.door,'road-963460497');assert.equal(after.home.floor,Math.floor(Number(after.home.room)/100));assert.deepEqual(after.stats,stats);
  assert.equal(f.entity(0).lease,undefined);assert.equal(f.entity(0).homeTitle,undefined);
  const v=f.db.prepare('SELECT version FROM society_world').get().version;
  let replay=await f.write(0,{...form,choice:{state:0},stats:{...stats,fitness:8,craft:4}});
  assert.equal(replay.status,200);assert.deepEqual(replay.data.home,after.home);
  assert.deepEqual((await f.read(0)).stats,stats);assert.equal(f.db.prepare('SELECT version FROM society_world').get().version,v)
 });
 for(let size of [2,3,4])await test('distinct sessions opt in '+size+' co-birth; atomic shared home, separate slots and stats',async f=>{
  const members=[];for(let i=0;i<size;i++)members.push(await f.issue(i));
  assert.equal(new Set(members).size,size);
  assert.equal((await f.read(size)).invitation,undefined);
  for(let i=0;i<size;i++){
   const personal={...stats,fitness:6+i,craft:6-i};const r=await f.write(i,{...form,members,stats:personal});
   assert.equal(r.status,i===size-1?200:202,JSON.stringify(r));
   if(i<size-1)for(let j=0;j<size;j++)assert.equal((await f.read(j)).home,null);
  }
  const rows=await Promise.all(Array.from({length:size},(_,i)=>f.read(i)));
  assert.equal(new Set(rows.map(r=>r.home.home)).size,1);assert.equal(new Set(rows.map(r=>r.home.x)).size,size);assert.equal(new Set(rows.map(r=>r.home.registration)).size,1);
  for(let i=0;i<size;i++){assert.equal(rows[i].home.cohortSize,size);assert.equal(rows[i].home.cost,3);assert.equal(rows[i].stats.fitness,6+i);assert.equal(rows[i].invitation,undefined);assert.equal(f.entity(i).homeTitle,undefined)}
  const r=await f.write(size,form);assert.equal(r.status,200,JSON.stringify(r));assert.notEqual(r.data.home.home,rows[0].home.home);
  assert.deepEqual((await f.write(0,{...form,choice:{state:0,city:1},members:[]})).data.home,rows[0].home)
 });
 await test('cancelled invitation cannot be forged; exact consent roster and individual session',async f=>{
  const members=[await f.issue(0),await f.issue(1),await f.issue(2)];
  const a={...form,members};assert.equal((await f.write(0,a)).status,202);
  assert.equal((await f.write(0,{...a,members:members.slice(0,2)})).status,409);
  assert.equal((await f.write(1,a,{scope:(await f.read(0)).scope})).status,409);
  assert.equal((await f.write(1,a)).status,202);
  assert.equal((await f.write(0,{op:'cancel'})).status,200);
  assert.equal((await f.write(2,a)).status,202);
  for(let i=0;i<3;i++)assert.equal(f.entity(i).birthHome,undefined);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM xile_character_stats_v1').get().n,0);
 });
 await test('older, prior receipt, wrong generation, administrator, preowned and occupied lease rejected',async f=>{
  f.set(1,{generation:2});f.set(2,{history:[{}]});f.set(3,{lease:{home:'road-963460497#401'}});f.set(4,{homeTitle:{home:'road-963460497#402'}});f.db.prepare('INSERT INTO shop_admins VALUES(?)').run('fixture-5');
  // Existing business history receipt only in this case; no actual new business write.
  f.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-6','old-receipt','historical-fixture',0,2,epochAt);
  for(let i of [1,2,3,4,5,6,15]){
   assert.equal((await f.raw(i,null,{query:'?eligibility'})).data.eligible,false);assert.equal((await f.raw(i,form)).status,404);assert.equal(f.entity(i).birthHome,undefined)
  }
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM xile_character_stats_v1').get().n,0);
  f.db.prepare("DELETE FROM society_receipts WHERE actor='fixture-6'").run()
 });
 await test('residential lease/title exclusion plus actual registered family floor conflict',async f=>{
  f.set(12,{lease:{home:'road-963460497#401'}});f.set(13,{homeTitle:{home:'road-963460497#402'}});
  const a=await f.write(0,form);assert.equal(a.status,200,JSON.stringify(a));assert.ok(!['road-963460497#401','road-963460497#402'].includes(a.data.home.home));
  f.db.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?,?)').run(epoch,epochAt,'fixture-formal-home',a.data.home.door,a.data.home.floor);
  f.db.prepare('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?)').run(epoch,epochAt,'fixture-formal-home');
  const b=await f.write(1,form);assert.ok([200,409].includes(b.status),JSON.stringify(b));
  if(b.status===200){assert.notEqual(b.data.home.floor,a.data.home.floor);assert.notEqual(b.data.home.home,a.data.home.home)}
  else{assert.equal(f.entity(1).birthHome,undefined);assert.equal((await f.read(1)).stats,null)}
  console.log('formal occupancy conflict result',b.status);
 });
 await test('cohort full dwelling conflict rolls back whole group, no stats or property writes',async f=>{
  f.set(12,{lease:{door:'road-963460497'}});
  const members=[await f.issue(0),await f.issue(1)];
  assert.equal((await f.write(0,{...form,members})).status,202);
  const r=await f.write(1,{...form,members});assert.equal(r.status,409,JSON.stringify(r));assert.equal(r.data.unavailable,true);
  for(let i=0;i<2;i++){assert.equal(f.entity(i).birthHome,undefined);assert.equal((await f.read(i)).stats,null)}
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM xile_character_stats_v1').get().n,0)
 });
 console.log('EXACT R830 BIRTH HTTP 8/8 PASS');
}

// Exact deployed R830 artifact paths obtained from authorized read-only
// artifact interface. Do not substitute a rebuild or current other release.
// node --experimental-vm-modules tools/world63-birth-r830.full-runtime.qa.mjs /path/to/worker.js /path/to/pop-pilot-runtime.mjs
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const [mainPath,popPath]=process.argv.slice(2);if(!mainPath||!popPath)throw Error('exact R830 artifacts required');
const main=readFileSync(mainPath,'utf8'),pop=readFileSync(popPath,'utf8');
assert.equal(H(main),'ec7fe308e00c0db24911633b22aa0a0959cfc5f6a8e494701301f26035d92d0a');
assert.equal(H(pop),'c5d0eb63efa8ae00e8451dd1acd2f9d1dba18ae4f23368fa9af2dbfb858084cd');
const p=new vm.SourceTextModule(pop,{identifier:'pop-pilot-runtime.mjs'});await p.link(()=>{throw Error('unexpected static dependency')});await p.evaluate();
const mod=new vm.SourceTextModule(main,{identifier:'r830',importModuleDynamically(spec){throw Error('unexpected lazy import: '+spec)}});await mod.link(async spec=>{if(spec==='./pop-pilot-runtime.mjs')return p;throw Error('unexpected static '+spec)});await mod.evaluate();await verifyBirth(mod.namespace.default);
