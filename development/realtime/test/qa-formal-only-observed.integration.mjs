import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const src={protocol:read('../src/protocol.mjs'),access:read('../src/access.mjs'),bridge:read('../src/owner-bridge.mjs'),auth:read('../../society/world63-auth-entry.mjs'),worker:read('../../society/worker.mjs'),motion:read('../../society/world63-formal-motion-encounter.mjs'),stream:read('../src/formal-observed-stream.mjs'),client:read('../src/formal-observed-client.mjs'),host:read('../src/formal-observed-r859-host.mjs'),qaHost:read('../src/formal-observed-r860-qa-host.mjs'),qaFormalReader:read('../src/qa-formal-proof-reader.mjs'),qaFormalHost:read('../src/formal-observed-qa-formal-only-host.mjs'),ui:read('../../../site/city2d-formal-encounter.js'),schemas:["CREATE TABLE society_world(\n singleton INTEGER PRIMARY KEY CHECK(singleton=1),\n version INTEGER NOT NULL, body TEXT NOT NULL\n)","CREATE TABLE society_receipts(\n actor TEXT NOT NULL, request_id TEXT NOT NULL, command TEXT NOT NULL,\n delta INTEGER NOT NULL, version INTEGER NOT NULL, world_ms INTEGER NOT NULL,\n PRIMARY KEY(actor,request_id)\n)","CREATE TABLE society_entities(\n kind TEXT NOT NULL, entity_id TEXT NOT NULL, revision INTEGER NOT NULL,\n body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(kind,entity_id)\n)","CREATE TABLE society_presence(\n actor TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,\n alias TEXT NOT NULL UNIQUE, room TEXT NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,\n vehicle INTEGER NOT NULL, seen INTEGER NOT NULL\n)","CREATE TABLE world63_formal_motion_heads(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),seq INTEGER NOT NULL CHECK(seq>=0),world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x INTEGER NOT NULL,y INTEGER NOT NULL,last_request TEXT NOT NULL,\n PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key),UNIQUE(epoch_id,epoch_at,cid)\n)","CREATE TABLE world63_formal_motion_receipts(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),request_id TEXT NOT NULL,expected_seq INTEGER NOT NULL CHECK(expected_seq>=-1),kind TEXT NOT NULL CHECK(kind IN ('approved-test-anchor','verified-arrival-anchor','generated-scene-anchor','walk','hold')),world_version INTEGER NOT NULL CHECK(world_version>0),world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x0 INTEGER NOT NULL,y0 INTEGER NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,source_receipt TEXT NOT NULL,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),\n PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key,request_id)\n)"]};
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,'source anchor '+a);return s.slice(i,j)};
const strip=s=>s.replace(/^import .*?;\s*/gm,'').replace(/^export \{[^\n]*\};?\s*$/gm,'').replace(/\bexport\s+(?=(?:async\s+)?(?:const|function|class))/g,'');
const mod=(s,deps,names)=>new Function(...Object.keys(deps),strip(s)+'\nreturn {'+names.join(',')+'};')(...Object.values(deps));
const proto=mod(src.protocol,{},['VERSION','MAX_DOWN','PATH','label','positive','natural','validRoom','decode','generation']);
const access=mod(src.access,proto,['regionKey','validGrant']);
const bounds={width:10000000,minY:-10000000,maxY:10000000,cell:6144};
const {createOwnerProofReader}=mod(src.bridge,{label:proto.label,positive:proto.positive,PATH:proto.PATH,regionKey:access.regionKey,validGrant:access.validGrant},['createOwnerProofReader']);
const {hash}=mod(cut(src.worker,'export async function hash','export async function readClock'),{},['hash']);
const reply=(error,status)=>Response.json({error},{status});
const {authorizeWorld63}=mod(cut(src.auth,'export async function authorizeWorld63','async function readAdmission'),{national:true,sessionCookie:'__Host-xile_session=',hash,reply,unavailable:()=>reply('unavailable',503),authorityError:()=>reply('clock',503)},['authorizeWorld63']);
const original=mod(cut(src.motion,'export const formalMotionEncounterAuthority','const response=')+'\n'+cut(src.motion,'export async function readNearbyFormalNpcPositions','export async function readOwnEncounterRecovery'),{checkStaticMotionFence:async(d,q)=>q.staticMotionFence===undefined,blocker:()=>false,pedestrianRoadPlace:()=>null},['formalMotionEncounterAuthority','readVerifiedFormalObserver','readNearbyFormalNpcPositions']);
const {createFormalObservedStream,observedPath,observedPlayerSQL,observedNpcSQL}=mod(src.stream,{...proto,...access,bounds},['createFormalObservedStream','observedPath','observedPlayerSQL','observedNpcSQL']);
const {createObservedClient}=mod(src.client,{...proto},['createObservedClient']);
const {wrapR859ObservedEntry}=mod(src.host,{createOwnerProofReader,createFormalObservedStream,observedPath},['wrapR859ObservedEntry']);
const {wrapR860ObservedQAEntry}=mod(src.qaHost,{createOwnerProofReader,createFormalObservedStream,observedPath},['wrapR860ObservedQAEntry']);
const {createQAFormalProofReader}=mod(src.qaFormalReader,{label:proto.label,positive:proto.positive,natural:proto.natural},['createQAFormalProofReader']);
const {wrapQAFormalOnlyObservedEntry}=mod(src.qaFormalHost,{createQAFormalProofReader,createFormalObservedStream,observedPath},['wrapQAFormalOnlyObservedEntry']);
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);');
for(const s of src.schemas)db.exec(s);
db.exec('CREATE INDEX world63_formal_motion_scene_index ON world63_formal_motion_heads(epoch_id,epoch_at,subject_kind,x,y)');
const prep=(sql,a=[])=>({first:async()=>db.prepare(sql).get(...a)??null,all:async()=>({results:db.prepare(sql).all(...a)}),run:async()=>({success:true,changes:db.prepare(sql).run(...a).changes})});
const d1={prepare(sql){return {...prep(sql),bind(...a){return prep(sql,a)}}}};
const epoch='national-initial-world.formal.v2',epochAt=1001,topology='c'.repeat(64),worldVersion=2,worldMs=1200;
let wall=Date.now(),paused=false,topo=topology,fault=null;
const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_REALTIME_ACTIVE:'owner-approved-realtime-v1',WORLD63_REALTIME_OBSERVED_READ:'owner-reviewed-observed-stream-v1',WORLD63_REALTIME_ORIGIN:'https://game.invalid',XLRT_GRANT_SECRET:'fixture-only-not-a-real-secret-1234567890',WORLD_CLOCK:{fetch:async()=>new Response()},XILE_DB:d1};
db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,worldVersion,JSON.stringify({format:2,now:worldMs}));
db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,2,epochAt);
const name=i=>'peer-'+i,token=i=>'fixture-token-'+i,sha=s=>createHash('sha256').update(s).digest('hex');
async function person(i,x,y){
 const uid=name(i),cid='cid-'+i;
 db.prepare('INSERT INTO users VALUES(?)').run(uid);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(token(i)),uid,new Date(wall+120000).toISOString());
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,1,JSON.stringify({cid,generation:1}));motion('player',uid,cid,1,1,x,y,wall);return uid
}
function motion(k,id,cid,g,seq,x,y,at=wall,{topologyHash=topology,receipt=true,room='street',vehicle=0}={}){
 const rid='receipt-'+id+'-'+seq;
 db.prepare('INSERT OR REPLACE INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,epochAt,k,id,cid,g,seq,worldVersion,worldMs,at,topologyHash,x,y,rid);
 if(receipt)db.prepare('INSERT OR REPLACE INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,epochAt,k,id,cid,g,rid,seq-1,seq===0?'generated-scene-anchor':'walk',worldVersion,worldMs,at,topologyHash,x,y,x,y,'fixture-receipt',sha(rid));
 if(k==='player'&&db.prepare('SELECT 1 FROM users WHERE id=?').get(id))db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'alias-'+id,room,x,y,vehicle,at);
}
const actor0=await person(0,100,100),actor1=await person(1,110,120);
motion('generated-npc','11','npc-cid-11',1,1,120,140);
motion('generated-npc','12','npc-cid-12',1,1,150,150,wall,{receipt:false});
db.prepare('INSERT INTO users VALUES(?)').run('hint');db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run('hint','hint-alias','street',110,110,0,wall);
for(let i=0;i<6000;i++)motion('generated-npc',String(1000+i),'distant-'+i,1,1,100000+i*300,120000,wall);
const readContext=async(e,uid)=>{
 const p=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid);
 if(!p)return null;const a=JSON.parse(p.body),q={uid,actorCid:a.cid,actorGeneration:a.generation,epochId:epoch,epochAt,worldVersion,processedMs:worldMs,worldMs,nowMs:wall,clockRunning:!paused,topologyHash:topo,topologyRevision:'fixture-map',map:{at:()=>({})},resolveCity:()=>0};
 if(fault){const f=fault;fault=null;f()}return q;
};
const readObserver=(e,u,q)=>original.readVerifiedFormalObserver(e.XILE_DB,u,q,original.formalMotionEncounterAuthority,false);
const reader=createOwnerProofReader({authorize:authorizeWorld63,hash,readContext,readObserver,wall:()=>wall});
const host=createFormalObservedStream({ownerReader:reader,
 readContext:async(e,r)=>readContext(e,await authorizeWorld63(r,e)),
 readVerifiedObserver:(d,u,q)=>original.readVerifiedFormalObserver(d,u,q,original.formalMotionEncounterAuthority,false),
 readNearbyFormalNpcs:(d,u,q)=>original.readNearbyFormalNpcPositions(d,u,q,original.formalMotionEncounterAuthority),
 privateAlias:async(e,a,c,g)=>'npc-'+sha(JSON.stringify([e,a,c,g])).slice(0,32),wall:()=>wall});
const server=http.createServer(async(req,res)=>{try{let body='';for await(const s of req)body+=s;const q=new Request(env.WORLD63_REALTIME_ORIGIN+observedPath,{method:'POST',headers:{Cookie:'__Host-xile_session='+req.headers['x-fixture-token'],Origin:req.headers['x-fixture-origin']||env.WORLD63_REALTIME_ORIGIN,'Content-Type':'application/json'},body});const r=await host.handle(q,env);res.statusCode=r.status;r.headers.forEach((v,k)=>res.setHeader(k,v));res.end(await r.text())}catch(e){res.statusCode=500;res.end(e.message)}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const call=async(i,prior=null,origin=null,extra={})=>{const q={version:1,generation:prior?.generation??null,last:prior?.number??0,...extra};const r=await fetch('http://127.0.0.1:'+server.address().port,{method:'POST',headers:{'Content-Type':'application/json','x-fixture-token':token(i),...(origin?{'x-fixture-origin':origin}:{})},body:JSON.stringify(q)});return {status:r.status,frame:r.status===200?await r.json():null}};
const checks=[];const check=async(n,f)=>{try{await f();checks.push({n,pass:true})}catch(e){checks.push({n,pass:false,error:e.message})}};
const changes=()=>db.prepare('SELECT total_changes() n').get().n;
let a,b,npc;
try{
 await check('actual auth + exact native receipt, stable same NPC across two actual HTTP clients, hints and missing receipt excluded',async()=>{
  const before=changes();const ra=await call(0),rb=await call(1);assert.equal(ra.status,200);assert.equal(rb.status,200);a=ra.frame;b=rb.frame;
  assert.equal(a.type,'full');assert.equal(b.type,'full');npc=a.up.find(x=>x.kind==='npc');assert.ok(npc);assert.deepEqual(npc,b.up.find(x=>x.kind==='npc'));assert.equal(a.up.length,2);assert.equal(b.up.length,2);assert.equal(a.complete,false);assert.equal(a.displayAuthority,false);assert.ok(!JSON.stringify(a).includes('npc-cid'));assert.equal(changes(),before)
 });
 await check('same source change produces ordered delta identically across clients',async()=>{
  wall+=200;motion('generated-npc','11','npc-cid-11',1,2,130,140);
  const ra=await call(0,a),rb=await call(1,b);assert.equal(ra.status,200);assert.equal(rb.status,200);
  assert.equal(ra.frame.type,'delta');assert.equal(rb.frame.type,'delta');assert.equal(ra.frame.base,a.number);assert.equal(rb.frame.base,b.number);assert.deepEqual(ra.frame.up,rb.frame.up);assert.equal(ra.frame.up.length,1);a=ra.frame;b=rb.frame
 });
 await check('read-only ordinary hint and revoked/stale NPC removed, no phantom position',async()=>{
  wall+=200;db.prepare("DELETE FROM world63_formal_motion_receipts WHERE subject_key='11' AND request_id='receipt-11-2'").run();
  const r=await call(0,a);assert.equal(r.status,200);assert.deepEqual(r.frame.remove,[npc.alias]);a=r.frame
 });
 await check('scope transfer forces new full, old cursor cannot carry prior room or cell',async()=>{
  wall+=200;motion('player',actor0,'cid-0',1,2,7000,100);const r=await call(0,a);assert.equal(r.status,200);assert.equal(r.frame.type,'full');assert.notEqual(r.frame.generation,a.generation);assert.equal(r.frame.up.length,0);a=r.frame;
 });
 await check('bad origin and injected client coordinates denied before owner lookup',async()=>{assert.equal((await call(0,null,'https://evil.invalid')).status,403);assert.equal((await call(0,null,null,{x:100})).status,400)});
 await check('room and owner loss refuses, after return reconnect full',async()=>{
  wall+=200;motion('player',actor0,'cid-0',1,3,7000,100,wall,{room:'room-a:1'});assert.equal((await call(0,a)).status,403);
  wall+=200;motion('player',actor0,'cid-0',1,4,100,100);const r=await call(0,a);assert.equal(r.status,200);assert.equal(r.frame.type,'full');a=r.frame
 });
 await check('changed topology, clock pause, and session revocation refuse',async()=>{
  wall+=200;paused=true;assert.equal((await call(0,a)).status,403);paused=false;topo='d'.repeat(64);assert.equal((await call(0,a)).status,403);topo=topology;
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(actor1);assert.equal((await call(1,b)).status,403);wall+=200;motion('player',actor0,'cid-0',1,4,100,100);const q=await call(0,a);assert.equal(q.status,200);assert.ok(!q.frame.up.some(x=>x.alias==='alias-peer-1'));if(q.frame.type==='delta')assert.ok(q.frame.remove.includes('alias-peer-1'));a=q.frame
 });
 await check('default-off host returns original response, does not touch live reader',async()=>{
  let called=0;const e=wrapR859ObservedEntry({fetch:()=>{called++;return new Response('original')}},{authorize:()=>{throw Error('unexpected')},readAuthority:()=>null,hash,loadScene:()=>null,loadEncounter:()=>null,wall:()=>wall});
  assert.equal(await(await e.fetch(new Request('https://game.invalid/other'),{})).text(),'original');assert.equal(called,1);
  assert.equal((await e.fetch(new Request('https://game.invalid'+observedPath),{})).status,403)
 });
 await check('active exact owner host adapter reads original actual auth and NPC verifier, never writes',async()=>{
  wall+=200;motion('player',actor0,'cid-0',1,4,100,100);const before=changes(),entry={fetch:()=>new Response('original')};
  const wrapped=wrapR859ObservedEntry(entry,{authorize:authorizeWorld63,readAuthority:async()=>({ok:true}),hash,loadScene:async()=>({readFormalMotionContext:async(e,u)=>readContext(e,u),formalMotionContextAuthority:Symbol('test-fixture')}),loadEncounter:async()=>original,wall:()=>wall});
  const req=new Request(env.WORLD63_REALTIME_ORIGIN+observedPath,{method:'POST',headers:{Cookie:'__Host-xile_session='+token(0),Origin:env.WORLD63_REALTIME_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify({version:1,generation:null,last:0})});const r=await wrapped.fetch(req,env);assert.equal(r.status,200);assert.equal((await r.json()).displayAuthority,false);assert.equal(changes(),before)
 });
 await check('client real HTTP reconnect, scope change, stale response and no display promotion',async()=>{
  let clock=0,s='scope-a',enabled=true,frames=[],clears=[],timer=()=>1;const client=createObservedClient({scope:()=>s,eligible:()=>enabled,now:()=>clock,fetcher:async(_,o)=>{const r=await fetch('http://127.0.0.1:'+server.address().port,{...o,headers:{...o.headers,'x-fixture-token':token(0)}});clock+=5;return r},onShadow:x=>frames.push(x),onClear:x=>clears.push(x),timer,cancel:()=>{}});
  wall+=200;motion('player',actor0,'cid-0',1,5,100,100);client.start();await client.tick();assert.equal(client.snapshot()?.complete,false);
  wall+=200;clock+=200;motion('player',actor0,'cid-0',1,6,105,100);await client.tick();assert.equal(client.snapshot()?.number,2);
  s='scope-b';client.scopeChanged();assert.equal(client.snapshot(),null);wall+=200;clock+=200;motion('player',actor0,'cid-0',1,7,105,100);await client.tick();assert.equal(client.snapshot()?.number,1);enabled=false;assert.equal(client.snapshot(),null);client.stop();
 });
 await check('exact patched formal-modal DOM harness and real HTTP overlay, no normal-page polling, close clears',async()=>{
  wall+=200;motion('player',actor0,'cid-0',1,20,100,100);motion('generated-npc','11','npc-cid-11',1,20,120,140);
  let clicks=0,painted=[],scopeKey='fixture-role',contextArcs=0;
  class Node{constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.style={};this.attributes={};this.listeners={};this.open=false;this.hidden=false;this.textContent='';this.value='';}
   append(...v){this.children.push(...v)} replaceChildren(...v){this.children=v;} get options(){return this.children}
   setAttribute(k,v){this.attributes[k]=v;} addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
   showModal(){this.open=true;} close(){this.open=false;for(const f of this.listeners.close??[])f()}
   getContext(){return {save(){},restore(){},beginPath(){},arc(){contextArcs++},fill(){},stroke(){}}}
  }
  const doc={location:{origin:'https://game.invalid'},hidden:false,listeners:{},createElement(tag){return new Node(tag,this)},addEventListener(k,f){(this.listeners[k]??=[]).push(f)}};doc.body=doc.createElement('body');const h=doc.createElement('section');
  const all=n=>[n,...n.children.flatMap(all)],wait=ms=>new Promise(r=>setTimeout(r,ms));
  const install=mod(src.ui,{},['installFormalEncounterUI']).installFormalEncounterUI;
  const initialReads=clicks;
  const ui=install({host:h,scope:()=>scopeKey,canEnter:()=>true,paint:(canvas,pose)=>painted.push(pose),request:async(url,options)=>{
   if(url.endsWith(observedPath)){clicks++;return fetch('http://127.0.0.1:'+server.address().port,{...options,headers:{...options.headers,'x-fixture-token':token(0)}})}
   const h=db.prepare("SELECT x,y,seq FROM world63_formal_motion_heads WHERE subject_key=? AND subject_kind='player'").get(actor0);
   return Response.json({ok:true,scope:'approved-test-only-formal-motion',position:{position:[h.x,h.y],seq:h.seq},npcs:[],candidates:[]})
  }});
  try{
   ui.refresh();await wait(20);assert.equal(clicks,initialReads);assert.equal(ui.entry.hidden,false);
   ui.entry.onclick();await wait(20);assert.equal(clicks,initialReads);
   const button=all(ui.dialog).find(n=>n.textContent==='实时在场观察（只读）'),out=all(ui.dialog).find(n=>n.attributes['aria-label']==='正式实时在场观察');
   assert.ok(button&&!button.hidden);button.onclick();for(let i=0;i<30&&!out.textContent.includes('已核实 1 人');i++)await wait(20);
   assert.ok(out.textContent.includes('已核实 1 人'),out.textContent);assert.ok(contextArcs>=1);assert.ok(clicks>initialReads);
   ui.close();const before=clicks;await wait(400);assert.equal(clicks,before);assert.equal(out.textContent,'');assert.equal(button.attributes['aria-pressed'],'false');
  }finally{if(ui.dialog.open)ui.close()}
 });
 await check('dedicated existing QA scope active host: exact one NPC only, no other player or target',async()=>{
  wall+=200;motion('player',actor0,'cid-0',1,30,100,100);motion('generated-npc','11','npc-cid-11',1,30,120,140);motion('generated-npc','12','npc-cid-12',1,30,150,150);
  db.prepare('INSERT OR REPLACE INTO sessions VALUES(?,?,?)').run(await hash(token(1)),actor1,new Date(wall+120000).toISOString());motion('player',actor1,'cid-1',1,30,120,100);
  const qa={approvalId:'fixture-authorized-scope',uid:actor0,cid:'cid-0',generation:1,epochId:epoch,epochAt,anchorPosition:[100,100],topologyHash:topology,targetOrdinal:11};
  const qenv={...env,WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify(qa),WORLD63_REALTIME_OBSERVED_READ:'owner-reviewed-observed-qa-v1'};
  const wrapped=wrapR860ObservedQAEntry({fetch:()=>new Response('original')},{authorize:authorizeWorld63,readAuthority:async()=>({ok:true}),hash,loadScene:async()=>({readFormalMotionContext:async(e,u)=>readContext(e,u),formalMotionContextAuthority:Symbol('fixture')}),loadEncounter:async()=>original,wall:()=>wall});
  const serverQA=http.createServer(async(req,res)=>{try{let body='';for await(const s of req)body+=s;const q=new Request(qenv.WORLD63_REALTIME_ORIGIN+observedPath,{method:'POST',headers:{Cookie:'__Host-xile_session='+req.headers['x-fixture-token'],Origin:req.headers['x-fixture-origin']||qenv.WORLD63_REALTIME_ORIGIN,'Content-Type':'application/json','X-Xile-Map-Mode':req.headers['x-fixture-mode']||'national-63'},body});const r=await wrapped.fetch(q,qenv);res.statusCode=r.status;res.end(await r.text())}catch(e){res.statusCode=500;res.end(e.message)}});
  await new Promise(r=>serverQA.listen(0,'127.0.0.1',r));
  const requestQa=async(i,md='national-63')=>{const r=await fetch('http://127.0.0.1:'+serverQA.address().port,{method:'POST',headers:{'Content-Type':'application/json','x-fixture-token':token(i),'x-fixture-mode':md},body:JSON.stringify({version:1,generation:null,last:0})});return {status:r.status,frame:r.status===200?await r.json():null}};
  try{
   const before=changes(),r=await requestQa(0);assert.equal(r.status,200);assert.equal(r.frame.up.length,1);assert.equal(r.frame.up[0].kind,'npc');assert.equal(r.frame.up[0].x,120);assert.ok(!JSON.stringify(r.frame).includes('npc-cid'));assert.equal((await requestQa(1)).status,403);assert.equal((await requestQa(0,'other')).status,403);assert.equal(changes(),before);
   qenv.WORLD63_FORMAL_ENCOUNTER_SCOPE=JSON.stringify({...qa,generation:2});assert.equal((await requestQa(0)).status,403);
   qenv.WORLD63_FORMAL_ENCOUNTER_SCOPE=JSON.stringify(qa);qenv.WORLD63_FORMAL_ENCOUNTER_ACTIVE='off';assert.equal((await requestQa(0)).status,403);
   qenv.WORLD63_FORMAL_ENCOUNTER_ACTIVE='owner-approved-formal-encounter-v1';qenv.WORLD63_REALTIME_OBSERVED_READ='owner-reviewed-observed-stream-v1';assert.equal((await requestQa(0)).status,403);
  }finally{await new Promise(r=>serverQA.close(r))}
 });
 await check('QA-only formal receipt proof works with mismatched or absent ordinary presence, same opaque role across two sessions',async()=>{
  wall+=200;motion('player',actor0,'cid-0',1,31,100,100);motion('generated-npc','11','npc-cid-11',1,31,120,140);
  db.prepare("UPDATE society_presence SET x=9000,y=9000 WHERE actor=?").run(actor0);
  const alt='fixture-token-alt';db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(alt),actor0,new Date(wall+120000).toISOString());
  const qa={approvalId:'fixture-authorized-scope',uid:actor0,cid:'cid-0',generation:1,epochId:epoch,epochAt,anchorPosition:[100,100],topologyHash:topology,targetOrdinal:11};
  const qenv={...env,WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify(qa),WORLD63_REALTIME_OBSERVED_READ:'owner-reviewed-observed-qa-v1'};
  const wrapped=wrapQAFormalOnlyObservedEntry({fetch:()=>new Response('original')},{authorize:authorizeWorld63,readAuthority:async()=>({ok:true}),hash,loadScene:async()=>({readFormalMotionContext:async(e,u)=>readContext(e,u),formalMotionContextAuthority:Symbol('fixture')}),loadEncounter:async()=>original,wall:()=>wall});
  const srv=http.createServer(async(req,res)=>{try{let body='';for await(const s of req)body+=s;const q=new Request(qenv.WORLD63_REALTIME_ORIGIN+observedPath,{method:'POST',headers:{Cookie:'__Host-xile_session='+req.headers['x-fixture-token'],Origin:qenv.WORLD63_REALTIME_ORIGIN,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body});const r=await wrapped.fetch(q,qenv);res.statusCode=r.status;res.end(await r.text())}catch(e){res.statusCode=500;res.end(e.message)}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const call=async(tok)=>{const r=await fetch('http://127.0.0.1:'+srv.address().port,{method:'POST',headers:{'Content-Type':'application/json','x-fixture-token':tok},body:JSON.stringify({version:1,generation:null,last:0})});return {status:r.status,frame:r.status===200?await r.json():null}};
  try{
   const before=changes(),a=await call(token(0));assert.equal(a.status,200);assert.equal(a.frame.self.x,100);assert.ok(a.frame.self.alias.startsWith('qa-formal-'));assert.equal(a.frame.up.length,1);assert.equal(changes(),before);
   db.prepare('DELETE FROM society_presence WHERE actor=?').run(actor0);
   const b=await call(alt);assert.equal(b.status,200);assert.equal(a.frame.self.alias,b.frame.self.alias);assert.deepEqual(a.frame.up,b.frame.up);
   assert.equal((await call(token(1))).status,403);wall+=2100;assert.equal((await call(alt)).status,403);
  }finally{await new Promise(r=>srv.close(r))}
 });
 const lat=[],cpu0=process.cpuUsage();const before=changes();let cursor=null;
 for(let i=0;i<60;i++){wall+=160;motion('player',actor0,'cid-0',1,100+i,100+i,100);const t=performance.now();const r=await call(0,cursor);lat.push(performance.now()-t);assert.equal(r.status,200);cursor=r.frame}
 const cpu=process.cpuUsage(cpu0),sorted=lat.sort((a,b)=>a-b);
 const params=[epoch,epochAt,topology,worldVersion,-1500,1500,-1500,1500,wall-2000,wall];
 const plan=db.prepare('EXPLAIN QUERY PLAN '+observedNpcSQL).all(...params);
 console.log(JSON.stringify({checks,passed:checks.filter(x=>x.pass).length,realNativeSqlite:true,actualOriginalAuthAndMotionReaders:true,syntheticMapAndPopulationFixtures:true,benchmark:{localHttpRequests:lat.length,remoteFixtureHeads:6000,p50Ms:sorted[Math.floor(lat.length*.5)],p95Ms:sorted[Math.floor(lat.length*.95)],maxMs:sorted.at(-1),cpuUserMs:cpu.user/1000,cpuSystemMs:cpu.system/1000,queryPlan:plan.map(x=>x.detail),fixtureWrites:changes()-before},stats:host.stats,officialDeployment:false}));
 if(checks.some(x=>!x.pass))process.exitCode=1
}finally{await new Promise(r=>server.close(r));db.close()}
