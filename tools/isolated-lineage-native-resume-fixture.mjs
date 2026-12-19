import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {create,act} from '../development/society/model.mjs';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {hash} from '../development/society/worker.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63HomeBuild} from '../development/society/world63-home-build.mjs';
import {apartment,wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {prepareHomeCidBridge} from './home-cid-bridge-prototype.mjs';
import {makeIsolatedLineageOptions} from './isolated-lineage-options.mjs';

export async function startNativeResumeFixture(t,{capture=false}={}){
 const now=120*shiftMs,epoch={request_id:'national-initial-world.formal.v2',world_ms:now};
 const uid='isolated-existing-ordinary-member',native='isolated-previously-assigned-role';
 const token='synthetic-fixture-session-only',digest=await hash(token),generation=1;
 const evidenceKey=capture?randomBytes(32):null,observed=[];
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
   const text=await out.text();
   if(evidenceKey&&req.method==='GET'&&new URL(r.url).pathname==='/__lineage_qa/options'){
    const owner=await authorizeWorld63(r,current.env);
    observed.push({http:out.status,accountHash:typeof owner==='string'?
     createHmac('sha256',evidenceKey).update('world63-lineage-read-only-v1\0').update(owner).digest('hex'):null});
   }
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(text);
  }catch{res.writeHead(500);res.end('isolated-error')}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const base='http://127.0.0.1:'+server.address().port;
 const rq=(path,accept='application/json',data,session=true)=>fetch(base+path,{method:data?'POST':'GET',
  headers:{...session&&{Cookie:'__Host-xile_session='+token},Accept:accept},body:data&&JSON.stringify(data)});
 const read=f=>{
  const db=f.db;
  const row=db.prepare("SELECT a.id,e.body FROM users a JOIN society_entities e ON e.entity_id=a.id AND e.kind='people' WHERE a.id=?").get(uid);
  return {uid:row.id,body:row.body,writes:db.prepare('SELECT total_changes() n').get().n};
 };
 const options='/__lineage_qa/options?terminal=no-verified-history-for-alive-role';
 return {before,after,rq,read,useNativeSnapshot(){current=after},observed:()=>observed.map(x=>({...x})),
  home,unit,original,native,generation,options};
}
