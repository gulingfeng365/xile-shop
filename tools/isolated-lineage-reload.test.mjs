import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {create,act} from '../development/society/model.mjs';
import {guest} from '../development/society/preview.mjs';
import {writeState} from '../development/society/storage.mjs';
import {wards} from '../site/city2d-atlas.js';
import {national} from '../site/city2d-grid.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {makeIsolatedLineageOptions} from './isolated-lineage-options.mjs';

const initial=120*shiftMs,epoch='national-initial-world.formal.v2',terminal='reload-original-life',intent='reload-own-consent';
const oldCid='reload-own-old-cid',nextCid='reload-own-reserved-cid';
const mode='isolated-own-lineage-joined-v1',qs=new URLSearchParams({terminal,intent});
const options='/__lineage_qa/options?'+new URLSearchParams({terminal});
const preview='/__lineage_qa/preview?'+qs,execute='/__lineage_qa/execute';
const result='/__lineage_qa/result?'+new URLSearchParams({terminal});
async function start(t){
 const f=makeIsolatedLineageOptions({mode,initial}),{db,env,world}=f,sql=env.XILE_DB;
 t.after(()=>db.close());
 const a=await guest(db,800),state=create(initial),unit=wards.findIndex(x=>x.city===0);
 const rent={type:'lease',unit},cost=act(state,a.id,rent),p=state.people[a.id];
 const {lease}=p;
 const leaseKey=createHash('sha256').update(JSON.stringify([a.id,oldCid,2,epoch,initial,lease.unit,lease.until])).digest('hex');
 Object.assign(p,{cid:oldCid,generation:2,deceased:true,lifeStatus:'deceased',health:0,
  leasedHomeBuild:{leaseKey,revision:1,diff:null}});
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const put=(uid,k,cmd,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(uid,k,cmd,delta,v,initial);
 await sql.batch([put('',epoch,'initial-national-world',0,2),...writeState(sql,state,2)]);
 await sql.batch([put(a.id,'original-lease',JSON.stringify(rent),cost,3),...writeState(sql,state,3)]);
 const until=initial+12000;
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(terminal,a.id,world,epoch,initial,initial,oldCid,2,JSON.stringify(lease),nextCid);
 db.prepare('INSERT INTO shared_canonical_role VALUES(?,?,?,?,?,?)').run(world,epoch,oldCid,a.id,'human',2);
 db.prepare('INSERT INTO shared_terminal_read VALUES(?,?,?,?,?,?,?,1)').run(terminal,world,epoch,oldCid,a.id,2,'terminal-proof');
 db.prepare("INSERT INTO human_terminal_read VALUES(?,?,?,?,?,?,?,?,'life.ended',1,'confirmed-death')")
  .run(terminal,world,epoch,a.id,oldCid,2,initial,'terminal-proof');
 db.prepare('INSERT INTO human_world_read VALUES(?,?,3)').run(world,epoch);
 db.prepare("INSERT INTO human_consent_read VALUES(?,?,?,?,?,?,?,?,'create-own','consent-proof',1,1,?)")
  .run(intent,terminal,world,epoch,a.id,oldCid,2,nextCid,until);
 db.prepare("INSERT INTO human_avatar_read VALUES(?,?,?,'own',?,NULL,'owned','available',0,?,?,'reservation-proof',5,?,?,2)")
  .run(nextCid,world,epoch,a.id,terminal,a.id,until+10,oldCid);
 const server=createServer(async(req,res)=>{
  try{
   let body;
   if(req.method==='POST'){const chunks=[];for await(const c of req)chunks.push(c);body=Buffer.concat(chunks);}
   const response=await f.fetch(new Request('http://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,body}));
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());
  }catch{res.writeHead(500);res.end('isolated-fixture-error')}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 return {base:'http://127.0.0.1:'+server.address().port,token:a.token,verify(){
  const p=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id);
  const r=db.prepare("SELECT count(*) AS n,sum(delta) AS delta FROM society_receipts WHERE actor=? AND request_id=?")
   .get(a.id,'isolated-lineage-home:'+terminal);
  assert.equal(JSON.parse(p.body).cid,nextCid);
  assert.deepEqual({...r},{n:1,delta:0});
 }};
}
async function httpDriver({base,token}){
 const req=(path,data)=>fetch(base+path,{cache:'no-store',method:data?'POST':'GET',headers:{
  Cookie:'__Host-xile_session='+token,...data&&{'Content-Type':'application/json'}},body:data&&JSON.stringify(data)});
 return {async html(path){const r=await req(path);return {http:r.status,body:await r.text()};},
  async reload(path){return this.html(path);},async api(path,data){const r=await req(path,data);
   return {http:r.status,link:r.headers.get('Link'),body:await r.json()};}};
}
async function chromeDriver(t,{base,token}){
 const {chromium}=createRequire(import.meta.url)('playwright');
 const b=await chromium.launch({executablePath:process.env.ISOLATED_CHROMIUM||'/usr/bin/chromium',headless:true,
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 t.after(()=>b.close());
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 await c.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 await c.addCookies([{name:'__Host-xile_session',value:token,url:base,secure:true,httpOnly:true,sameSite:'Strict'}]);
 const p=await c.newPage();
 return {
  async html(path){const r=await p.goto(base+path);return {http:r.status(),body:await p.content()};},
  async reload(){const r=await p.reload();return {http:r.status(),body:await p.content()};},
  api(path,data){return p.evaluate(async({path,data})=>{
   const r=await fetch(path,{cache:'no-store',method:data?'POST':'GET',
    headers:data?{'Content-Type':'application/json'}:{},body:data&&JSON.stringify(data)});
   return {http:r.status,link:r.headers.get('Link'),body:await r.json()};
  },{path,data})}
 };
}
(national?test:test.skip)('old HTML preview → one continued role → reload shows only result and old proof cannot execute again',async t=>{
 const f=await start(t),browser=process.env.LINEAGE_QA_CHROMIUM==='1',d=browser?await chromeDriver(t,f):await httpDriver(f);
 t.diagnostic(browser?'Chromium 390×844 with local-only routing':'Loopback HTTP only; actual Chromium reload requires LINEAGE_QA_CHROMIUM=1');
 const before=await d.html(options);assert.equal(before.http,200);assert.match(before.body,/本人新角色（第 3 代）/);
 const old=await d.api(preview);assert.equal(old.body.status,'preview-only');
 const saved={terminal,intent,basis:old.body.basis};
 const done=await d.api(execute,saved);assert.equal(done.http,201,JSON.stringify(done.body));assert.ok(done.link.includes(result));
 const first=await d.html(result),reloaded=await d.reload(result);
 for(const view of [first,reloaded]){assert.equal(view.http,200);assert.match(view.body,/角色接续结果/);}
 const newView=await d.html(options),sameView=await d.reload(options);
 for(const view of [newView,sameView]){
  assert.equal(view.http,200);assert.match(view.body,/这次接续已有回执/);
  assert.doesNotMatch(view.body,/当前可选：|本人新角色/);
  assert.match(view.body,/返回开放世界/);
 }
 const stale=await d.api(execute,saved);
 assert.equal(stale.http,409,JSON.stringify(stale.body));assert.notEqual(stale.body.status,'committed');
 f.verify();
});
