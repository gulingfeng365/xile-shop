import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {create,act} from '../development/society/model.mjs';
import {hash} from '../development/society/worker.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63HomeBuild} from '../development/society/world63-home-build.mjs';
import {apartment,wards} from '../site/city2d-atlas.js';
import {national} from '../site/city2d-grid.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {prepareHomeCidBridge} from './home-cid-bridge-prototype.mjs';
import {makeIsolatedLineageOptions} from './isolated-lineage-options.mjs';

(national?test:test.skip)('actual isolated reads resume for the same already-assigned native role without creating a continuation',async t=>{
 const now=120*shiftMs,epoch={request_id:'national-initial-world.formal.v2',world_ms:now};
 const uid='isolated-existing-ordinary-member',native='isolated-previously-assigned-role';
 const token='synthetic-fixture-session-only',digest=await hash(token),generation=1;
 const before=makeIsolatedLineageOptions({initial:now}),after=makeIsolatedLineageOptions({initial:now}),world=before.world;
 const unit=wards.findIndex(x=>x.city===0),home='/api/world/world63/home-build';
 const state=create(now),previous={type:'lease',unit},cost=act(state,uid,previous);
 assert.equal(cost,-60);
 const p=state.people[uid],{lease}=p;
 p.generation=generation;delete p.cid;
 const oldKey=createHash('sha256').update(JSON.stringify(['legacy-owner-slot',uid,epoch.request_id,now,lease.unit,lease.until])).digest('hex');
 p.leasedHomeBuild={leaseKey:oldKey,revision:2,diff:null};
 const original=structuredClone(p);
 // These are two pre-existing synthetic snapshots. This command never calls
 // any registrar or a runtime assignment. The existing isolated bridge
 // describes the already authorized post-state without touching either DB.
 const ctx={uid,world,epoch};
 const next=prepareHomeCidBridge({...ctx,person:original},{...ctx,person:{...structuredClone(original),cid:native}},
  {nowTick:state.tick,occupants:[{uid,unit,until:lease.until}]});
 assert.ok(next?.person);assert.deepEqual(next.person.lease,original.lease);
 for(const [f,person] of [[before,original],[after,next.person]]){
  const {db,env}=f,sql=env.XILE_DB;t.after(()=>db.close());
  db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(uid,'isolated ordinary');
  db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(digest,uid);
  db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(uid,500,uid);
  const s=structuredClone(state);s.people[uid]=person;
  db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
  const receipt=(actor,id,cmd,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind(actor,id,cmd,delta,v,now);
  await sql.batch([receipt('',epoch.request_id,'initial-national-world',0,2),...writeState(sql,s,2)]);
  await sql.batch([receipt(uid,'prior-original-lease',JSON.stringify(previous),cost,3),...writeState(sql,s,3)]);
 }
 let current=before;
 const server=createServer(async(req,res)=>{
  try{
   let body;
   if(req.method==='POST'){const c=[];for await(const x of req)c.push(x);body=Buffer.concat(c);}
   const r=new Request('http://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,body});
   const out=await (new URL(r.url).pathname===home?world63HomeBuild(r,current.env):current.fetch(r));
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(await out.text());
  }catch{res.writeHead(500);res.end('isolated-error')}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const base='http://127.0.0.1:'+server.address().port;
 const rq=(path,accept='application/json',data)=>fetch(base+path,{method:data?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+token,Accept:accept},body:data&&JSON.stringify(data)});
 const read=f=>{
  const db=f.db;
  const row=db.prepare("SELECT a.id,e.body FROM users a JOIN society_entities e ON e.entity_id=a.id AND e.kind='people' WHERE a.id=?").get(uid);
  return {uid:row.id,body:row.body,writes:db.prepare('SELECT total_changes() n').get().n};
 };
 const [preA,preB]=[read(before),read(after)];
 const originalGET=await rq(home);assert.equal(originalGET.status,200);const oldHome=await originalGET.json();
 const options='/__lineage_qa/options?terminal=no-verified-history-for-alive-role';
 assert.equal((await (await rq(options)).json()).code,'native-role-required');
 current=after; // re-open against the pre-existing native snapshot; no data write
 const post=await rq(options);assert.equal(post.status,409);
 assert.deepEqual(await post.json(),{status:'waiting',code:'native-role-no-eligible-event',returnTo:'/open-world',
  readOnly:true,options:[],personalCategories:[]});
 const html=await rq(options,'text/html');assert.equal(html.status,409);
 assert.match(await html.text(),/已核验当前角色，但没有可接续的历史记录，可返回原角色/);
 const postGET=await rq(home);assert.equal(postGET.status,200);const nativeHome=await postGET.json();
 const strip=({layoutScope,...x})=>x;
 assert.equal(nativeHome.unit,apartment(unit).id+':1');assert.notEqual(nativeHome.layoutScope,oldHome.layoutScope);
 assert.deepEqual(strip(nativeHome),strip(oldHome));assert.equal(nativeHome.revision,2);
 const execute=await rq('/__lineage_qa/execute','application/json',
  {terminal:'no-verified-history-for-alive-role',intent:'not-a-real-intent',basis:{}});
 assert.equal(execute.status,404);
 assert.deepEqual(read(before),preA);assert.deepEqual(read(after),preB);
 const restored=JSON.parse(preB.body);assert.equal(preA.uid,preB.uid);
 assert.equal(restored.cid,native);assert.equal(restored.generation,generation);
 assert.deepEqual(restored.lease,original.lease);assert.equal(restored.leasedHomeBuild.diff,original.leasedHomeBuild.diff);
});
