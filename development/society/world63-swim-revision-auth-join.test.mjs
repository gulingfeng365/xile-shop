// Node 24: CITY_NATIONAL=1 node --experimental-vm-modules development/society/world63-swim-revision-auth-join.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {posix,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createContext,SourceTextModule,SyntheticModule} from 'node:vm';
import {DatabaseSync} from 'node:sqlite';

const AUTH='7ff1b5db92e05c52d6e3aa5671b2fa35f2d86b49';
const COURSE='7c0e8b41ae890fc461981d5c029665f62a5776a4';
const prefix='development/society/',q='world63-private-swim-qualification.mjs',a='world63-private-swim-adapter.mjs',entry='world63-auth-entry.mjs';
const actor={key:'practice-account-A',cid:'practice-CID-A',generation:1};
const epoch={id:'practice-epoch-A',at:1000},boot='national-initial-world.formal.v2';
const curriculum={stageId:'lake-practice-switches',issuerId:'isolated-practice-engine'};
const path='/api/world/society',steps=['start','right','up','right','right','down','down','right','up'];
const fakeToken='xile-local-course-qa-no-production-session';
const req=createRequire(resolve('package.json'));
const readGit=(revision,file)=>execFileSync('git',['show',revision+':'+file],{encoding:'utf8',maxBuffer:3_000_000});

async function graph(readFile){
 const modules=new Map();
 const context=createContext({process:{env:{CITY_NATIONAL:'1'}},console,atob,btoa,URL,URLSearchParams,TextDecoder,TextEncoder,
  performance,setTimeout,clearTimeout,setInterval,clearInterval,structuredClone,fetch,Request,Response,Headers,crypto,Buffer,Uint8Array,
  DecompressionStream,CompressionStream,ReadableStream,Date});
 let reader;
 function get(id){
  if(modules.has(id))return modules.get(id);
  let mod;
  if(id.startsWith('node:')){
   const source=req(id),names=[...new Set(['default',...Object.keys(source)])];
   mod=new SyntheticModule(names,function(){for(const k of names)this.setExport(k,k==='default'?source:source[k])},{context,identifier:id});
  }else if(id==='I:'+prefix+q){
   // The only linker substitution. The exact read adapter & auth-entry code
   // are reused, but in this test graph the reader requires isolated-practice
   // provenance. It is impossible to enable this variant from a Worker input.
   const names=['createWorld63PrivateSwimQualificationReader','prospectiveWorld63SwimQualificationRead'];
   mod=new SyntheticModule(names,function(){
    this.setExport(names[0],reader[names[0]]);
    this.setExport(names[1],reader.isolatedSwimQualificationRead);
   },{context,identifier:id});
  }else{
   const file=id.slice(2).split('?')[0],pin=id.startsWith('P:')?COURSE:AUTH,body=readFile(pin,file);
   if(typeof body!=='string')throw Error('Missing exact input '+id);
   mod=new SourceTextModule(body,{context,identifier:id,initializeImportMeta:m=>{m.url='file:///xile-test/'+id}});
  }
  modules.set(id,mod);return mod;
 }
 const link=(i,r)=>{
  if(i.startsWith('node:'))return get(i);
  const file=posix.normalize(posix.join(posix.dirname(r.identifier.slice(2)),i));
  const variant=r.identifier.slice(0,2);
  const id=variant==='I:'&&[prefix+a,prefix+q].includes(file)?'I:':variant==='P:'?'P:':'R:';
  return get(id+file);
 };
 async function load(id){
  const m=get(id);if(m.status==='unlinked')await m.link(link);await m.evaluate();return m.namespace;
 }
 reader=await load('R:'+prefix+q);
 return {base:await load('R:'+prefix+entry),fixture:await load('I:'+prefix+entry),
  formalAdapter:await load('R:'+prefix+a),fixtureAdapter:await load('I:'+prefix+a),
  course:await load('P:'+prefix+'world63-swim-practice.mjs'),
  store:await load('P:'+prefix+'world63-swim-practice-revision-sqlite.mjs'),
  model:await load('R:'+prefix+'model.mjs'),players:await load('R:'+prefix+'player-shape.mjs'),
  worker:await load('R:'+prefix+'worker.mjs'),practiceHtml:readFile(COURSE,prefix+'world63-swim-practice.html')};
}
function database(){
 const db=new DatabaseSync(':memory:'),queries=[];
 db.exec(`
  CREATE TABLE users(id TEXT PRIMARY KEY);
  CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
  CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
  CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
  CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
  CREATE TABLE society_receipts(request_id TEXT PRIMARY KEY,actor TEXT,delta INTEGER,world_ms INTEGER,version INTEGER,command TEXT);
 `);
 const xile={prepare(sql){
  const trimmed=sql.trim();
  assert.match(trimmed,/^(select|with)\b/i,'authenticated view must stay read-only');
  queries.push(trimmed);
  const stmt=db.prepare(sql);
  const adapt=(args=[])=>({
   bind:(...p)=>adapt(p),
   first:async()=>{
    const row=stmt.get(...args);
    // The synthetic world DB stores the exact init-receipt shape expected
    // by 7ff. Its private epoch is labelled practice by this local D1 shim,
    // so the SQLite course's original immutable epoch is never rewritten.
    return row?.request_id===boot&&trimmed.startsWith('SELECT request_id,command,world_ms')
     ?{...row,request_id:epoch.id}:row??null;
   },all:async()=>({results:stmt.all(...args)})});
  return adapt();
 }};
 return {db,queries,xile};
}
async function listen(handler){
 let origin;
 const server=createServer(async(req,res)=>{
  try{
   const chunks=[];let n=0;
   for await(const c of req){n+=c.length;if(n>256){res.writeHead(413);res.end();return}chunks.push(c)}
   const r=await handler(new Request(origin+req.url,{method:req.method,headers:req.headers,...(n?{body:Buffer.concat(chunks)}:{})}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(500);res.end()}
 });
 await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes)});
 origin='http://127.0.0.1:'+server.address().port;
 return {origin,close:()=>new Promise((yes,no)=>server.close(e=>e?no(e):yes()))};
}
export async function checkIsolatedAtomicRevisionAuth(readFile=readGit){
 const g=await graph(readFile);
 const data=database(),now=epoch.at+100;
 const {db}=data,xile=g.store.openIsolatedSwimRevisionSource({policy:g.store.isolatedSwimRevisionSourcePolicy});
 let server;
 try{
  const launch=g.course.createWorld63SwimPracticeSessions(g.course.isolatedSwimPracticePolicy,{ledger:xile});
  const practiceCookie='practice_role='+launch.open('A');
  const practice=g.course.createWorld63SwimPracticeHandler({html:g.practiceHtml,sessions:launch});
  const tokenHash=await g.worker.hash(fakeToken);
  db.prepare('INSERT INTO users VALUES (?)').run(actor.key);
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(tokenHash,actor.key,'2099-01-01T00:00:00.000Z');
  db.prepare('INSERT INTO bank_accounts VALUES (?,?,?)').run(actor.key,123,0);
  db.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run(boot,'',0,epoch.at,2,'initial-national-world');
  const world=g.model.create(epoch.at),head={...world,format:2};
  const player={...g.players.newBlankPlayer(),cid:actor.cid,generation:actor.generation,health:74,vitals:{natural:19}};
  for(const kind of ['firms','npcs','cases','projects','people']){
   delete head[kind];
   for(const [uid,row] of Object.entries(kind==='people'?{[actor.key]:player}:world[kind]??{}))
    db.prepare('INSERT INTO society_entities VALUES (?,?,?,?)').run(kind,uid,17,JSON.stringify(row));
  }
  db.prepare('INSERT INTO society_world VALUES (1,17,?)').run(JSON.stringify(head));
  const env={SOCIETY:'enabled',XILE_DB:data.xile,WORLD_CLOCK:{fetch:async r=>{
   assert.equal(new URL(r.url).pathname,'/api/world/clock');return Response.json({worldMs:now,rate:50,paused:false,revision:9});
  }}};
  let fences=0,outcomes=0,cutDuringRead=false;
  const snapshot=pin=>{
   if(pin?.epoch?.id!==epoch.id||pin.epoch.at!==epoch.at)return null;
   try{return xile.read({key:pin.actor.uid,cid:pin.actor.cid,generation:pin.actor.generation},epoch)}
   catch{return null}
  };
  const adapter=adapterModule=>adapterModule.createWorld63SwimQualificationAdapter({
   policy:adapterModule.world63SwimAdapterPolicy,approvedSources:[curriculum],
   readFence(pin){fences++;const live=snapshot(pin);return live?{...pin,qualificationRevision:live.qualificationRevision}:null},
   readOutcome(pin){
    outcomes++;
    const live=snapshot(pin);
    if(live?.qualificationRevision!==pin.qualificationRevision||!live.activeReceipt)return null;
    const result={schema:'world63-private-swim-qualification-v1',provenance:'isolated-practice',status:'active',
     visualReturnScope:pin.visualReturnScope,sessionBinding:pin.sessionBinding,
     expectedVersion:pin.expectedVersion,qualificationRevision:live.qualificationRevision,receipt:live.activeReceipt};
    if(cutDuringRead){cutDuringRead=false;launch.revokeQualification('A')}
    return result;
   }
  });
  const options={ownerVisualReturn:true};
  const off=g.base.world63AuthEntry({},{...options,privateSwimQualification:adapter(g.formalAdapter)});
  const realGuard=g.base.world63AuthEntry({},{...options,privateSwimQualificationEnabled:true,privateSwimQualification:adapter(g.formalAdapter)});
  const on=g.fixture.world63AuthEntry({},{...options,privateSwimQualificationEnabled:true,privateSwimQualification:adapter(g.fixtureAdapter)});
  let app=off;
  server=await listen(req=>new URL(req.url).pathname.startsWith('/practice')?practice(req):app.fetch(req,env));
  const authCookie='__Host-xile_session='+fakeToken;
  const call=(active,method='GET',cookie=authCookie,suffix='')=>{
   app=active;
   return fetch(server.origin+path+suffix,{method,headers:{cookie}});
  };
  const view=async(active,suffix='')=>{
   const r=await call(active,'GET',authCookie,suffix);
   assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');
   const body=await r.json();assert.equal(body.readOnly,true);
   assert.doesNotMatch(JSON.stringify(body),/sessionBinding|qualificationRevision|isolated-practice-engine|lake-practice-switches|swim-training:|xile-local-course-qa/);
   return body;
  };
  const trained=p=>p.me.sceneCondition.swimTrained;
  const original=await view(off,'?privateSwimQualificationEnabled=true');
  assert.equal(trained(original),false);assert.equal(fences,0);
  assert.equal(trained(await view(on)),false);
  assert.equal(xile.read(actor,epoch).qualificationRevision,0);
  for(const action of steps){
   const r=await fetch(server.origin+'/practice/action',{method:'POST',
    headers:{cookie:practiceCookie,origin:server.origin,'content-type':'application/json'},body:JSON.stringify({action})});
   assert.equal(r.status,200);
  }
  const after=xile.read(actor,epoch);
  assert.equal(after.qualificationRevision,1);assert.equal(Object.keys(after.receipts).length,1);
  assert.equal(after.activeReceipt.actor.key,actor.key);assert.equal(after.activeReceipt.epoch.id,epoch.id);
  const enabled=await view(on);
  assert.equal(trained(enabled),true);
  const want=structuredClone(original);want.me.sceneCondition.swimTrained=true;
  assert.deepEqual(enabled,want,'only current character projected swim boolean changes');
  const providers=fences+outcomes;
  assert.equal(trained(await view(off)),false);assert.equal(fences+outcomes,providers);
  assert.equal(trained(await view(realGuard)),false,'unaltered formal policy must reject the actual fixture');
  assert.equal(fences+outcomes,providers);
  assert.equal((await call(on,'POST')).status,405);
  assert.equal((await call(on,'GET','')).status,401);
  const change=(g)=>{player.generation=g;db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(player),actor.key);
   db.prepare('UPDATE society_world SET version=version+1 WHERE singleton=1').run()};
  change(2);
  const next=await view(on);
  assert.equal(trained(next),false);assert.notEqual(next.visualReturnScope,enabled.visualReturnScope);
  assert.equal(xile.read({...actor,generation:2},epoch).qualificationRevision,0);
  change(1); // restore the synthetic fixture to specifically test a revocation race
  cutDuringRead=true;
  assert.equal(trained(await view(on)),false,'revoked after outcome, before final fence, cannot appear certified');
  assert.equal(cutDuringRead,false);
  assert.equal(trained(await view(on)),false);
  const revoked=xile.read(actor,epoch);
  assert.equal(revoked.qualificationRevision,2);assert.equal(revoked.activeReceipt,null);
  assert.equal(Object.keys(revoked.receipts).length,1);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.key).deposit,123);
  return {nativeAuthRead:true,actualLoopbackCourse:true,formalGateDefaultOff:true,
   unknown:true,certified:true,otherGenerationRejected:true,revoked:true,privateFieldsLeaked:false,
   originalVitals:true,formationVersion:AUTH,isolatedStoreVersion:COURSE};
 }finally{if(server)await server.close();xile.close();db.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 test('same sealed practice result privately projects through pinned read-only auth GET',()=>checkIsolatedAtomicRevisionAuth());
}
