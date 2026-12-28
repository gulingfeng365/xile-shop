// Exercise the actual Pages worker and its normal session reader. Synthetic
// IDs and ephemeral SQLite only. No privileged session or live endpoint.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../site/_worker.js';
import {developmentOutput} from './national-output.mjs';
import {labOutput} from './national-lab-target.mjs';

const data=readFileSync(labOutput(),'utf8');
const digest=s=>createHash('sha256').update(s).digest('hex');
const url='https://laboratory.invalid';
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,balance INT); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)');
 const calls=[],cookies={};
 for(const type of ['owner','player','expired']){
   const id=type==='expired'?'owner':type;
   const token=randomUUID();
   if(type!=='expired')db.prepare('INSERT INTO users VALUES(?,?,0)').run(id,'synthetic');
   db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),id,type==='expired'?'2000-01-01':'2099-01-01');
   cookies[type]='__Host-xile_session='+token;
 }
 db.exec('PRAGMA query_only=ON');
 const env={XILE_OWNER_UID:'owner',XILE_DB:{prepare(sql){
   const stmt=db.prepare(sql);
   return {bind:(...args)=>({first:()=>stmt.get(...args)})};
 }},ASSETS:{fetch(request){
   const path=new URL(request.url).pathname;calls.push(path);
   return new Response(path==='/_labs/national-life'?data:'asset',{headers:{etag:'fixture','last-modified':'test'}});
 }}};
 const read=(path,role,method='GET',overrides={})=>worker.fetch(new Request(url+path,{method,
   headers:role?{cookie:cookies[role]}:{}}),{...env,...overrides},{});
 return {read,db,calls};
}
test('Admin panel, HTML and bootstrap stay behind the same current-user gate',async t=>{
 const {read,calls,db}=fixture();
 t.after(()=>db.close());
 for(const path of ['/lab','/lab.js','/_labs/national-life','/_labs/national-life.html',
   '/city2d-urban-apartment-panel.js','/city2d-urban-apartment-catalogue.js?v=old',
   '/%63ity2d-urban-apartment-catalogue.js','/_labs/city2d-urban-apartment-panel.js']){
   for(const role of [null,'player','expired'])for(const verb of ['GET','HEAD']){
     const r=await read(path,role,verb);
     assert.equal(r.status,404);
     assert.match(r.headers.get('cache-control'),/no-store/);
     assert.doesNotMatch(await r.text(),/national-life|全国民生|scenario/);
   }
   assert.equal((await read(path,'owner','POST')).status,404);
   assert.equal((await read(path,'owner','GET',{XILE_OWNER_UID:null})).status,404);
 }
 assert.deepEqual(calls,[]);
 for(const role of ['owner','player']){
   const access=await read('/api/world/lab-access',role);
   assert.equal((await access.json()).available,role==='owner');
 }
 for(const path of ['/_labs/national-life','/_labs/national-life.html']){
   const r=await read(path,'owner');
   assert.equal(r.status,200);assert.equal(await r.text(),data);
   assert.equal(r.headers.get('cache-control'),'private, no-store');
   assert.equal(r.headers.get('vary'),'Cookie');
   assert.equal(r.headers.get('content-security-policy'),"frame-ancestors 'self'");
   assert.equal(r.headers.has('etag'),false);
   assert.equal(r.headers.has('last-modified'),false);
   assert.equal((await read(path,'owner','HEAD')).body,null);
 }
 assert.deepEqual(calls,Array(4).fill('/_labs/national-life'));
 assert.equal((await read('/_labs/national-life','owner','GET',{ASSETS:null})).status,404);
 assert.equal((await read('/_labs/national-life','owner','GET',{XILE_DB:null})).status,404);
});
test('Fixed lab output and owner-only frame, no general site output',()=>{
 for(const path of ['site','site/index.html','site/_labs/national-life.html','site/city2d.js'])
   assert.throws(()=>developmentOutput(path),/site/);
 assert.match(readFileSync('site/lab.html','utf8'),/href="#national-life"/);
 assert.match(readFileSync('site/lab.js','utf8'),/\['national-life',\['全国民生','national-life'\]\]/);
 assert.match(data,/connect-src 'none'/);
 assert.ok(!data.includes('BUNDLE_HASH'));
 const script=data.match(/<script>([\s\S]+)<\/script>/)?.[1];
 assert.ok(script);
 const hash=createHash('sha256').update(script).digest('base64');
 assert.ok(data.includes("script-src 'sha256-"+hash+"'"));
});
