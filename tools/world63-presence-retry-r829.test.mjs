import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {patchPresenceWriter,sha} from './world63-presence-retry-r829.mjs';
const exact=JSON.parse(readFileSync(new URL('./fixtures/r829-presence-handler.json',import.meta.url),'utf8'));
assert.equal(sha(exact.handler),exact.sha);
const original=exact.handler,updated=patchPresenceWriter(original,{requireMain:false});
const auth='__Host-xile_session=isolated-presence-test',url='https://isolated.invalid/api/world/society/presence';
const H=s=>createHash('sha256').update(s).digest('hex'),flag=Symbol('existingWorld63');
const clockSql="SELECT json_extract(body,'$.now') AS world_ms FROM society_world WHERE singleton=1";
class RuleError extends Error{}
function fixture({steps=[100,110],head=110,formal=true,changeSecondHead,pausedSecond=false,throwSecond=false}={}){
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT); CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,body TEXT); CREATE TABLE writer_test(actor TEXT,clock INT,room TEXT,x INT,y INT)");
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(H('isolated-presence-test'),'fixture-cid','2099-01-01T00:00:00.000Z');
 if(head!==undefined)db.prepare('INSERT INTO society_world VALUES(1,?)').run(JSON.stringify({now:head}));
 let samples=0,headReads=0,writes=0;
 const prepare=sql=>{const stmt=db.prepare(sql);return {bind:(...params)=>({first:async()=>stmt.get(...params)}),first:async()=>{if(sql===clockSql){headReads++;if(headReads===2&&changeSecondHead!==undefined){if(changeSecondHead===null)db.exec('DELETE FROM society_world');else db.prepare('UPDATE society_world SET body=? WHERE singleton=1').run(JSON.stringify({now:changeSecondHead}));}}return stmt.get()}}};
 const env={SOCIETY:'enabled',[flag]:formal,XILE_DB:{prepare}};
 const sample=async()=>{samples++;if(samples===2&&throwSecond)throw new Error('second clock unavailable');return {now:steps[Math.min(steps.length-1,samples-1)],paused:pausedSecond&&samples===2}};
 const writer=async(_db,id,a,_wall,clock)=>{writes++;db.prepare('INSERT INTO writer_test VALUES(?,?,?,?,?)').run(id,clock,a.room,a.x,a.y);return {nearby:[],alias:'test-only'}};
 const deps=[async s=>H(s),(j,status=200)=>Response.json(j,{status}),sample,writer,flag,RuleError,async()=>{throw Error('camera not part of guard test')}];
 function packed(code){return new Function('w1','G0','wh','cc','u2','d0','j7',code+';return dc')(...deps)}
 function canonical(code){return new Function('hash','reply','sample','presence','existingWorld63','RuleError','processWorld','return '+code.slice(code.lastIndexOf('export default {')+15))(...deps)}
 const request=(cookie=auth,origin='https://isolated.invalid')=>new Request(url,{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify({room:'street',x:30,y:40})});
 const state=()=>({samples,headReads,writes,rows:db.prepare('SELECT * FROM writer_test').all().map(x=>({...x})),world:db.prepare('SELECT body FROM society_world').get()?.body});
 return {db,env,packed,canonical,request,state};
}
const canonicalSource=readFileSync(new URL('../development/society/worker.mjs',import.meta.url),'utf8');
const variants=[['packed',f=>f.packed(updated)],['canonical',f=>f.canonical(canonicalSource)]];
async function run(t,mode,opts,expected,expectedSamples,expectedHeadReads){
 const f=fixture(opts);t.after(()=>f.db.close());const app=mode(f);
 const res=await app.fetch(f.request(),f.env),body=await res.json();
 assert.equal(res.status,expected,JSON.stringify(body));const x=f.state();assert.equal(x.samples,expectedSamples);assert.equal(x.headReads,expectedHeadReads);
 assert.equal(x.writes,expected===200&&!body.paused?1:0);
 if(x.writes){assert.deepEqual(x.rows,[{actor:'fixture-cid',clock:opts.steps.at(-1),room:'street',x:30,y:40}])}
 return {body,x};
}
test('original real packed handler rejects recoverable head race without invoking writer',async t=>{const f=fixture();t.after(()=>f.db.close());const r=await f.packed(original).fetch(f.request(),f.env);assert.equal(r.status,503);assert.equal(f.state().writes,0)});
for(const [name,mode] of variants){
 test(name+' normal path retains one clock and one head read',async t=>run(t,mode,{steps:[100],head:100},200,1,1));
 test(name+' actual SQLite head ahead; second authentic clock catches up once',async t=>run(t,mode,{steps:[100,110],head:110},200,2,2));
 test(name+' second head advances again; reject without invoking writer',async t=>run(t,mode,{steps:[100,110],head:110,changeSecondHead:120},503,2,2));
 test(name+' still behind rejects; no additional attempt',async t=>run(t,mode,{steps:[100,105],head:110},503,2,2));
 test(name+' paused second sample returns paused without writing',async t=>{const {body}=await run(t,mode,{steps:[100,110],head:110,pausedSecond:true},200,2,1);assert.equal(body.paused,true)});
 test(name+' clock unavailable rejects without write',async t=>run(t,mode,{steps:[100,110],head:110,throwSecond:true},503,2,1));
 test(name+' missing second authoritative head rejects',async t=>run(t,mode,{steps:[100,110],head:110,changeSecondHead:null},409,2,2));
 test(name+' malformed persisted clock fails closed immediately',async t=>run(t,mode,{steps:[100],head:'bad'},503,1,1));
 test(name+' nonformal path remains unchanged; no resampling',async t=>run(t,mode,{steps:[100,110],head:110,formal:false},503,1,1));
 test(name+' bad auth and origin remain insufficient; no head read or write',async t=>{const f=fixture();t.after(()=>f.db.close());const app=mode(f);assert.equal((await app.fetch(f.request('bad'),f.env)).status,401);assert.equal((await app.fetch(f.request(auth,'https://other.invalid'),f.env)).status,403);assert.deepEqual([f.state().samples,f.state().headReads,f.state().writes],[0,0,0])});
}
