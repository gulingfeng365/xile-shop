import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {create,act} from '../development/society/model.mjs';
import {guest} from '../development/society/preview.mjs';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {writeState} from '../development/society/storage.mjs';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {makeIsolatedLineageOptions} from './isolated-lineage-options.mjs';

const initial=120*shiftMs,epoch='national-initial-world.formal.v2',terminal='reload-original-life',intent='reload-own-consent';
const oldCid='reload-own-old-cid',nextCid='reload-own-reserved-cid';
const mode='isolated-own-lineage-joined-v1',qs=new URLSearchParams({terminal,intent});
const options='/__lineage_qa/options?'+new URLSearchParams({terminal});
const preview='/__lineage_qa/preview?'+qs,execute='/__lineage_qa/execute';
const result='/__lineage_qa/result?'+new URLSearchParams({terminal});
export {options,preview,execute,result,terminal,intent};
export async function start(t,{capture=false}={}){
 const key=capture?randomBytes(32):null,gets=[];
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
   const request=new Request('http://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,body});
   const response=await f.fetch(request),rendered=await response.text();
   const path=new URL(request.url).pathname;
   if(key&&request.method==='GET'&&['/__lineage_qa/options','/__lineage_qa/result'].includes(path)){
    const who=await authorizeWorld63(request,env);
    gets.push({path,http:response.status,accountHash:typeof who==='string'?
     createHmac('sha256',key).update('world63-lineage-qa-v1\0').update(who).digest('hex'):null,
     state:path.endsWith('/result')&&rendered.includes('角色接续结果')?'result':
      rendered.includes('这次接续已有回执')?'completed':
      rendered.includes('当前可选：')?'old-preview':'unverified'});
   }
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(rendered);
  }catch{res.writeHead(500);res.end('isolated-fixture-error')}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 return {base:'http://127.0.0.1:'+server.address().port,token:a.token,readEvidence:()=>gets.map(x=>({...x})),verify(){
  const p=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id);
  const r=db.prepare(`SELECT count(*) AS n,sum(delta) AS delta,
   sum(CASE WHEN request_id=? THEN 1 ELSE 0 END) AS original
   FROM society_receipts WHERE actor=? AND request_id LIKE 'isolated-lineage-home:%'`)
   .get('isolated-lineage-home:'+terminal,a.id);
  assert.equal(JSON.parse(p.body).cid,nextCid);
  assert.deepEqual({...r},{n:1,delta:0,original:1});
  return {count:r.n,delta:r.delta,original:r.original===1};
 }};
}
export async function httpDriver({base,token}){
 const req=(path,data)=>fetch(base+path,{cache:'no-store',method:data?'POST':'GET',headers:{
  Cookie:'__Host-xile_session='+token,...data&&{'Content-Type':'application/json'}},body:data&&JSON.stringify(data)});
 return {async html(path){const r=await req(path);return {http:r.status,body:await r.text()};},
  async reload(path){return this.html(path);},async api(path,data){const r=await req(path,data);
   return {http:r.status,link:r.headers.get('Link'),body:await r.json()};}};
}
