import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import http from 'node:http';
import {readFileSync} from 'node:fs';
const read=(p)=>readFileSync(new URL(p,import.meta.url),'utf8');
const exact=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,'original source anchor '+a);return s.slice(i,j)};
const authSource=read('../../society/world63-auth-entry.mjs'),workerSource=read('../../society/worker.mjs'),motionSource=read('../../society/world63-formal-motion-encounter.mjs');
const modules={protocol:read('../src/protocol.mjs'),access:read('../src/access.mjs'),region:read('../src/region.mjs'),bridge:read('../src/owner-bridge.mjs'),
 auth:exact(authSource,'export async function authorizeWorld63','async function readAdmission'),hash:exact(workerSource,'export async function hash','export async function readClock'),motion:exact(motionSource,'export const formalMotionEncounterAuthority','const response=')+'\n'+exact(motionSource,'export async function readVerifiedFormalObserver','export async function readOwnEncounterRecovery')};
const strip=s=>s.replace(/^import .*?;\s*/gm,'').replace(/\bexport\s+(?=(?:async\s+)?(?:const|function|class))/g,'');
function evalModule(s,deps,names){return new Function(...Object.keys(deps),strip(s)+'\nreturn { '+names.join(', ')+' };')(...Object.values(deps))}
const proto=evalModule(modules.protocol,{},['VERSION','LEASE_MS','HELLO_MS','MAX_DOWN','generation','parseFrame','validRoom','label','positive','Budget','PATH']);
const access=evalModule(modules.access,proto,['regionKey','validGrant','basic','inScope','sameActor']);
const {Region}=evalModule(modules.region,{...proto,...access},['Region']);
const {createOwnerProofReader,ownerLeaseDirectory,createOwnerGrantBridge}=evalModule(modules.bridge,{...proto,...access},['createOwnerProofReader','ownerLeaseDirectory','createOwnerGrantBridge']);
const {hash}=evalModule(modules.hash,{},['hash']);
const reply=(error,status)=>Response.json({error},{status});
const {authorizeWorld63}=evalModule(modules.auth,{national:true,sessionCookie:'__Host-xile_session=',hash,reply,unavailable:()=>reply('unavailable',503),authorityError:()=>reply('clock',503)},['authorizeWorld63']);
const {formalMotionEncounterAuthority,readVerifiedFormalObserver}=evalModule(modules.motion,{checkStaticMotionFence:async(db,q)=>q.staticMotionFence===undefined,blocker:()=>false,pedestrianRoadPlace:()=>null},['formalMotionEncounterAuthority','readVerifiedFormalObserver']);
const topology='c'.repeat(64),epochId='national-initial-world.formal.v2',epochAt=1001;
const bounds={width:10000,minY:0,maxY:10000,metre:24,cell:6144};
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);
CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER);
CREATE TABLE world63_formal_motion_heads(epoch_id TEXT,epoch_at INTEGER,subject_kind TEXT,subject_key TEXT,cid TEXT,generation INTEGER,seq INTEGER,last_request TEXT,real_ms INTEGER,x INTEGER,y INTEGER,world_version INTEGER,world_ms INTEGER,topology_hash TEXT, PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key));
CREATE TABLE world63_formal_motion_receipts(epoch_id TEXT,epoch_at INTEGER,subject_kind TEXT,subject_key TEXT,cid TEXT,generation INTEGER,request_id TEXT,expected_seq INTEGER,x INTEGER,y INTEGER,real_ms INTEGER,topology_hash TEXT,PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key,request_id));`);
const d1={prepare(sql){return {bind(...a){return {first:async()=>db.prepare(sql).get(...a)??null}}}}};
const uid='test-user',tokenA='fixture-token-A',tokenB='fixture-token-B',expires=new Date(Date.now()+60000).toISOString();
db.prepare('INSERT INTO users VALUES(?)').run(uid);
for(let s of [tokenA,tokenB])db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(s),uid,expires);
db.prepare('INSERT INTO society_entities VALUES(?,?,?)').run('people',uid,JSON.stringify({cid:'cid-A',generation:1}));
db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,1,JSON.stringify({format:2,now:1100}));
db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','initial-national-world',0,epochId,epochAt,2);
const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_REALTIME_ACTIVE:'owner-approved-realtime-v1',WORLD63_REALTIME_ORIGIN:'https://game.invalid',WORLD_CLOCK:{fetch:async()=>new Response()},XILE_DB:d1};
let paused=false,contextTopo=topology,afterRead=null,contextReads=0;
const readContext=async(env,user)=>{contextReads++;
 const p=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(user)?.body??'null');
 const w=db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
 if(!p)return null;
 const n=Date.now(),q={uid:user,actorCid:p.cid,actorGeneration:p.generation,epochId,epochAt,worldVersion:w.version,processedMs:JSON.parse(w.body).now,worldMs:1200,nowMs:n,clockRunning:!paused,topologyHash:contextTopo,topologyRevision:'fixture-map',map:{at:()=>({})},resolveCity:()=>0};
 if(afterRead){const f=afterRead;afterRead=null;f()}
 return q;
};
const readObserver=(env,uid,q)=>readVerifiedFormalObserver(env.XILE_DB,uid,q,formalMotionEncounterAuthority,false);
const reader=createOwnerProofReader({authorize:authorizeWorld63,hash,readContext,readObserver});
const tokenAHash=await hash(tokenA);
const tokenHeader=t=>'other=cookie; __Host-xile_session='+t;
const request=(token=tokenA,origin='https://game.invalid')=>new Request('https://game.invalid/api/world/world63/realtime',{headers:{Cookie:tokenHeader(token),Origin:origin,Upgrade:'websocket'}});
function install(seq,x=100,y=110,{seen=Date.now(),role='cid-A',gen=1,topo=topology}={}){
 db.prepare('DELETE FROM world63_formal_motion_heads').run();
 db.prepare('INSERT INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'player',uid,role,gen,seq,'receipt-'+seq,seen,x,y,1,1200,topo);
 db.prepare('INSERT OR REPLACE INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'player',uid,role,gen,'receipt-'+seq,seq-1,x,y,seen,topo);
 db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(uid,'alias-fixture','street',x,y,0,seen);
}
const dirs=new Map(),leasesDB=new DatabaseSync(':memory:');
leasesDB.exec('CREATE TABLE private_lease(actor TEXT,key TEXT,value TEXT,PRIMARY KEY(actor,key));');
let tail=Promise.resolve();
function directory(key){
 if(!dirs.has(key)){
  const storage={transaction:fn=>{let result=tail.then(async()=>{leasesDB.exec('BEGIN IMMEDIATE');try{
   const tx={get:async k=>JSON.parse(leasesDB.prepare('SELECT value FROM private_lease WHERE actor=? AND key=?').get(key,k)?.value??'null'),
    put:async(k,v)=>leasesDB.prepare('INSERT OR REPLACE INTO private_lease VALUES(?,?,?)').run(key,k,JSON.stringify(v))};
   const r=await fn(tx);leasesDB.exec('COMMIT');return r
  }catch(e){leasesDB.exec('ROLLBACK');throw e}});
  tail=result.catch(()=>{});return result}};
  dirs.set(key,ownerLeaseDirectory(storage,{bounds,actorKey:key}));
 }
 return dirs.get(key);
}
const areas=new Map(),closed=[];
function getArea(key){
 if(!areas.has(key)){
  const auth=new Map(),r=new Region({key,bounds,now:()=>performance.now(),current:q=>(auth.get(q.handle)||[]).some(x=>x.version===q.version&&x.owner===q.owner&&x.life===q.life&&x.epoch===q.epoch&&x.x===q.x&&x.y===q.y)});
  areas.set(key,{auth,r,frames:[]});
 }
 return areas.get(key)
}
const transport={
 async open(key,p){const a=getArea(key);a.auth.set(p.handle,[p]);const wire={frames:[],send(q){this.frames.push(JSON.parse(q))},close(){closed.push(p.handle)}};const c=a.r.connect(p,wire);a.r.receive(c,JSON.stringify({type:'hello',version:1,last:0}));a.frames.push(wire.frames);return {status:101};},
 async confirm(key,p){const a=getArea(key),c=a.r.members.get(p.alias);if(!c)return {status:409};a.auth.set(p.handle,[c.actor,p]);if(!a.r.confirm(c,p))return {status:409};a.auth.set(p.handle,[p]);a.r.broadcast();return {status:204}},
 async revoke(key,handle){const a=getArea(key);a.auth.delete(handle);a.r.revoke(handle);return {status:204}}
};
const bridge=createOwnerGrantBridge({reader,directory,transport});
const server=http.createServer(async(req,res)=>{
 try{const operation=new URL(req.url,'http://127.0.0.1').pathname.slice(1);const q=request(req.headers['x-fixture-token']||tokenA,req.headers['x-fixture-origin']||'https://game.invalid');
 let result;if(operation==='open')result=(await bridge.open(q,env)).status;else if(operation==='refresh')result=await bridge.refresh(q,env);else if(operation==='revoke')result=await bridge.revoke(q,env);else result=!!await reader.read(q,env);
 res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result))
 }catch(e){res.statusCode=500;res.end(JSON.stringify({error:e.message}))}
});
const changes=()=>db.prepare('SELECT total_changes() changes').get().changes;
const checks=[];
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const call=async(op,t=tokenA,origin='https://game.invalid')=>{const response=await fetch('http://127.0.0.1:'+server.address().port+'/'+op,{headers:{'x-fixture-token':t,'x-fixture-origin':origin}});assert.equal(response.status,200);return response.json()};
const check=async(n,f)=>{try{await f();checks.push({n,pass:true})}catch(e){checks.push({n,pass:false,error:e.message})}};
try{
 install(1);
 await check('real auth, native existing motion/alias, same actor grant without data writes',async()=>{const n=changes();assert.equal(await call('proof'),true);assert.equal(await call('open'),101);assert.equal(changes(),n);const a=[...areas.values()][0];assert.equal(a.r.members.size,1);const f=a.frames[0][0];assert.equal(f.self.alias,'alias-fixture');assert.equal(f.self.x,100);assert.ok(!JSON.stringify(f).includes(uid)&&!JSON.stringify(f).includes('cid-A')&&!JSON.stringify(f).includes(tokenA))});
 await check('same receipt repeat no duplicate movement',async()=>{const n=changes();assert.equal(await call('refresh'),true);assert.equal(changes(),n)});
 await check('real newer receipt exact point projected via Region',async()=>{install(2,140);const n=changes();assert.equal(await call('refresh'),true);assert.equal(changes(),n);const a=[...areas.values()][0];assert.equal(a.r.members.get('alias-fixture').actor.x,140);assert.equal(a.frames[0].at(-1).self.x,140)});
 await check('unknown session and cross-origin denied',async()=>{assert.equal(await call('open','unknown'),403);assert.equal(await call('open',tokenA,'https://evil.invalid'),403)});
 await check('same UID different session cannot revoke; explicit new claim revokes old',async()=>{const a=[...areas.values()][0],old=a.r.members.get('alias-fixture').actor.handle;assert.equal(await call('revoke',tokenB),true);assert.equal(a.r.members.get('alias-fixture').actor.handle,old);assert.equal(await call('open',tokenB),101);const current=a.r.members.get('alias-fixture').actor;assert.notEqual(current.handle,old);assert.equal(current.owner,2);assert.ok(closed.includes(old));assert.equal(await call('revoke',tokenA),true);assert.equal(a.r.members.get('alias-fixture').actor.handle,current.handle)});
 await check('forged visual point veto and live owner lease revoked',async()=>{db.prepare('UPDATE society_presence SET x=x+1 WHERE actor=?').run(uid);const n=changes();assert.equal(await call('proof',tokenB),false);assert.equal(await call('refresh',tokenB),false);assert.equal(changes(),n);assert.equal([...areas.values()][0].r.members.size,0);db.prepare('UPDATE society_presence SET x=140 WHERE actor=?').run(uid)});
 await check('expired formal receipt and paused clock fail closed',async()=>{install(3,140,110,{seen:Date.now()-2200});assert.equal(await call('proof'),false);install(4,140);paused=true;assert.equal(await call('proof'),false);paused=false});
 await check('changed formal topology and current role generation fail closed',async()=>{contextTopo='d'.repeat(64);assert.equal(await call('proof'),false);contextTopo=topology;db.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify({cid:'cid-B',generation:2}),uid);assert.equal(await call('proof'),false);db.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify({cid:'cid-A',generation:1}),uid)});
 await check('mid-read stale role and session denial',async()=>{install(5,140);afterRead=()=>db.prepare('UPDATE sessions SET expires_at=? WHERE token_hash=?').run('1999-01-01',tokenAHash);assert.equal(await call('proof'),false);db.prepare('UPDATE sessions SET expires_at=? WHERE token_hash=?').run(expires,tokenAHash)});
 await check('explicit same-session revoke only',async()=>{install(6,140);assert.equal(await call('open'),101);assert.equal(await call('revoke'),true);assert.equal([...areas.values()][0].r.members.size,0)});
 await check('HTTP-only actor refresh avoids extra formal map context reads',async()=>{const n=contextReads;assert.equal(await call('refresh'),false);assert.equal(contextReads,n)});
}finally{server.close();db.close();leasesDB.close()}
console.log(JSON.stringify({checks,pass:checks.filter(q=>q.pass).length,realHTTP:true,nativeSQLite:true,actualAuthAndObserver:true,syntheticContextAndMap:true,productionWrites:0}));
if(checks.some(q=>!q.pass))process.exitCode=1;
