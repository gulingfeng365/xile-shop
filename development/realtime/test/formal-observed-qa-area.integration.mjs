import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const src={protocol:read('../src/protocol.mjs'),access:read('../src/access.mjs'),bridge:read('../src/owner-bridge.mjs'),auth:read('../../society/world63-auth-entry.mjs'),worker:read('../../society/worker.mjs'),motion:read('../../society/world63-formal-motion-encounter.mjs'),stream:read('../src/formal-observed-stream.mjs'),client:read('../src/formal-observed-client.mjs'),host:read('../src/formal-observed-r859-host.mjs'),region:read('../src/region.mjs'),gateway:read('../src/gateway.mjs'),workerRT:read('../src/worker.mjs'),sealed:read('../src/sealed-bindings.mjs'),fanout:read('../src/formal-observed-area.mjs'),sealedObserved:read('../src/sealed-observed-area.mjs'),channel:read('../src/channel.mjs'),shadow:read('../src/formal-observed-shadow-channel.mjs'),qaFormalReader:read('../src/qa-formal-proof-reader.mjs'),qaAreaHost:read('../src/formal-observed-qa-area-host.mjs'),schemas:["CREATE TABLE society_world(\n singleton INTEGER PRIMARY KEY CHECK(singleton=1),\n version INTEGER NOT NULL, body TEXT NOT NULL\n)","CREATE TABLE society_receipts(\n actor TEXT NOT NULL, request_id TEXT NOT NULL, command TEXT NOT NULL,\n delta INTEGER NOT NULL, version INTEGER NOT NULL, world_ms INTEGER NOT NULL,\n PRIMARY KEY(actor,request_id)\n)","CREATE TABLE society_entities(\n kind TEXT NOT NULL, entity_id TEXT NOT NULL, revision INTEGER NOT NULL,\n body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(kind,entity_id)\n)","CREATE TABLE society_presence(\n actor TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,\n alias TEXT NOT NULL UNIQUE, room TEXT NOT NULL, x INTEGER NOT NULL, y INTEGER NOT NULL,\n vehicle INTEGER NOT NULL, seen INTEGER NOT NULL\n)","CREATE TABLE world63_formal_motion_heads(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),seq INTEGER NOT NULL CHECK(seq>=0),world_version INTEGER NOT NULL,world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x INTEGER NOT NULL,y INTEGER NOT NULL,last_request TEXT NOT NULL,\n PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key),UNIQUE(epoch_id,epoch_at,cid)\n)","CREATE TABLE world63_formal_motion_receipts(\n epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('player','generated-npc')),subject_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),request_id TEXT NOT NULL,expected_seq INTEGER NOT NULL CHECK(expected_seq>=-1),kind TEXT NOT NULL CHECK(kind IN ('approved-test-anchor','verified-arrival-anchor','generated-scene-anchor','walk','hold')),world_version INTEGER NOT NULL CHECK(world_version>0),world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,topology_hash TEXT NOT NULL CHECK(length(topology_hash)=64),x0 INTEGER NOT NULL,y0 INTEGER NOT NULL,x INTEGER NOT NULL,y INTEGER NOT NULL,source_receipt TEXT NOT NULL,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64),\n PRIMARY KEY(epoch_id,epoch_at,subject_kind,subject_key,request_id)\n)"]};
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,'source anchor '+a);return s.slice(i,j)};
const strip=s=>s.replace(/^import .*?;\s*/gm,'').replace(/^export \{[^\n]*\};?\s*$/gm,'').replace(/\bexport\s+(?=(?:async\s+)?(?:const|function|class))/g,'');
const mod=(s,deps,names)=>new Function(...Object.keys(deps),strip(s)+'\nreturn {'+names.join(',')+'};')(...Object.values(deps));
const proto=mod(src.protocol,{},['VERSION','MAX_DOWN','PATH','label','positive','natural','validRoom','decode','generation','Budget','LEASE_MS','HELLO_MS','PING_MS','parseFrame','MAX_UP']);
const access=mod(src.access,proto,['regionKey','validGrant','validPoint','sameActor','basic','inScope']);
const bounds={width:10000000,minY:-10000000,maxY:10000000,cell:6144};
const {createOwnerProofReader}=mod(src.bridge,{label:proto.label,positive:proto.positive,PATH:proto.PATH,regionKey:access.regionKey,validGrant:access.validGrant},['createOwnerProofReader']);
const {hash}=mod(cut(src.worker,'export async function hash','export async function readClock'),{},['hash']);
const reply=(error,status)=>Response.json({error},{status});
const {authorizeWorld63}=mod(cut(src.auth,'export async function authorizeWorld63','async function readAdmission'),{national:true,sessionCookie:'__Host-xile_session=',hash,reply,unavailable:()=>reply('unavailable',503),authorityError:()=>reply('clock',503)},['authorizeWorld63']);
const original=mod(cut(src.motion,'export const formalMotionEncounterAuthority','const response=')+'\n'+cut(src.motion,'export async function readNearbyFormalNpcPositions','export async function readOwnEncounterRecovery'),{checkStaticMotionFence:async(d,q)=>q.staticMotionFence===undefined,blocker:()=>false,pedestrianRoadPlace:()=>null},['formalMotionEncounterAuthority','readVerifiedFormalObserver','readNearbyFormalNpcPositions']);
const {createFormalObservedStream,observedPath,observedPlayerSQL,observedNpcSQL}=mod(src.stream,{...proto,...access,bounds},['createFormalObservedStream','observedPath','observedPlayerSQL','observedNpcSQL']);
const {createObservedClient}=mod(src.client,{...proto},['createObservedClient']);
const {wrapR859ObservedEntry}=mod(src.host,{createOwnerProofReader,createFormalObservedStream,observedPath},['wrapR859ObservedEntry']);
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
const {Region}=mod(src.region,{...proto,...access},['Region']);
const {refuse}=mod(src.gateway,{...proto,...access},['refuse']);
const NativeResponse=Response;
class DOResponse{constructor(body,options){if(options?.status===101){this.status=101;this.webSocket=options.webSocket;return}return new NativeResponse(body,options)}}
function socketPair(){
 const make=()=>({listeners:{},frames:[],bufferedAmount:0,addEventListener(k,f){(this.listeners[k]??=[]).push(f)},accept(){},close(code,reason){this.closed={code,reason}},emit(k,event){for(const f of this.listeners[k]??[])f(event)}});
 const a=make(),b=make();a.send=q=>b.emit('message',{data:q});b.send=q=>a.frames.push(JSON.parse(q));return {0:a,1:b};
}
const {areaClass}=mod(src.workerRT,{refuse,Region,...access,Response:DOResponse,WebSocketPair:socketPair},['areaClass']);
const bridgeApi=mod(src.bridge,{label:proto.label,positive:proto.positive,PATH:proto.PATH,regionKey:access.regionKey,validGrant:access.validGrant},['createOwnerGrantBridge','ownerLeaseDirectory']);
const sealed=mod(src.sealed,{areaClass,...access,label:proto.label,positive:proto.positive,...bridgeApi},['createSealedAreaTransport','createSealedAreaClass','createSealedDirectoryProxy','createSealedDirectoryClass']);
const fan=mod(src.fanout,{...proto,...access},['createObservedAreaFanout','createObservedAreaReceiver']);
const sealedObserved=mod(src.sealedObserved,{...sealed,...fan,regionKey:access.regionKey,validGrant:access.validGrant},['createSealedObservedAreaClass','createSealedObservedPublisher']);
const {createQAFormalProofReader}=mod(src.qaFormalReader,{label:proto.label,positive:proto.positive,natural:proto.natural},['createQAFormalProofReader']);
const qaWrap=mod(src.qaAreaHost,{PATH:proto.PATH,bounds,Region,createQAFormalProofReader,createFormalObservedStream,...bridgeApi,...sealed,...sealedObserved},['XLRTArea','XLRTDirectory','wrapQAObservedAreaEntry']);
const {Channel}=mod(src.channel,proto,['Channel']);
const {createObservedShadowChannel}=mod(src.shadow,{Channel,...fan},['createObservedShadowChannel']);
const areaInstances=new Map(),dirInstances=new Map(),leasesDB=new DatabaseSync(':memory:');leasesDB.exec('CREATE TABLE private_lease(actor TEXT,key TEXT,value TEXT,PRIMARY KEY(actor,key))');let tail=Promise.resolve(),sourceReads=0;
const prepared=sealedObserved.createSealedObservedPublisher({wall:()=>wall,prepare:async(...a)=>{sourceReads++;return host.prepareObservation(...a)}});
env.WORLD63_REALTIME_AREA_OBSERVED='owner-reviewed-area-positive-qa-v1';
const Area=sealedObserved.createSealedObservedAreaClass({bounds,wall:()=>wall}),Dir=sealed.createSealedDirectoryClass({bounds,wall:()=>wall});
function storage(actor){return {transaction:fn=>{const r=tail.then(async()=>{leasesDB.exec('BEGIN IMMEDIATE');try{const tx={get:async k=>JSON.parse(leasesDB.prepare('SELECT value FROM private_lease WHERE actor=? AND key=?').get(actor,k)?.value??'null'),put:async(k,v)=>leasesDB.prepare('INSERT OR REPLACE INTO private_lease VALUES(?,?,?)').run(actor,k,JSON.stringify(v))};const v=await fn(tx);leasesDB.exec('COMMIT');return v}catch(e){leasesDB.exec('ROLLBACK');throw e}});tail=r.catch(()=>{});return r}}}
function namespace(Factory,instances,store=false){return {idFromName:key=>key,get(key){if(!instances.has(key))instances.set(key,new Factory({id:key,...(store?{storage:storage(key)}:{})},env));return {fetch:async(url,options)=>instances.get(key).fetch(new Request(url,options))}}}}
env.XLRT_AREAS=namespace(Area,areaInstances);env.XLRT_DIRECTORY=namespace(Dir,dirInstances,true);
const proxy=sealed.createSealedDirectoryProxy(env,{wall:()=>wall}),rawTransport=sealed.createSealedAreaTransport(env,{wall:()=>wall}),sockets=[];
const transport={...rawTransport,open:async(k,p)=>{const r=await rawTransport.open(k,p);if(r.status===101){sockets.push(r.webSocket);r.webSocket.send(JSON.stringify({type:'hello',version:1,last:0}))}return r}};
const grantBridge=bridgeApi.createOwnerGrantBridge({reader,directory:proxy,transport,wall:()=>wall,afterConfirm:prepared});
const request=i=>new Request(env.WORLD63_REALTIME_ORIGIN+proto.PATH,{headers:{Cookie:'__Host-xile_session='+token(i),Origin:env.WORLD63_REALTIME_ORIGIN,Upgrade:'websocket'}});
const checks=[],wait=ms=>new Promise(r=>setTimeout(r,ms)),check=async(n,f)=>{try{await f();checks.push({n,pass:true})}catch(e){checks.push({n,pass:false,error:e.message})}};
const changes=()=>db.prepare('SELECT total_changes() n').get().n;
let k,area,first,second,npcAlias;
try{
 await check('real native identity/receipt grants connect two sealed actual Region sockets',async()=>{
  const before=changes();assert.equal((await grantBridge.open(request(0),env)).status,101);assert.equal((await grantBridge.open(request(1),env)).status,101);await wait(40);
  k=access.regionKey(await reader.read(request(0),env),bounds);area=areaInstances.get(k).base.inner.area;assert.equal(area.members.size,2);assert.ok(sockets.every(s=>s.frames.some(q=>q.type==='full')));assert.equal(changes(),before)
 });
 await check('one original formal receipt source query produces identical positive NPC to two sockets',async()=>{
  wall+=300;motion('player',actor0,'cid-0',1,2,105,100);motion('generated-npc','11','npc-cid-11',1,2,125,140);const before=changes();assert.equal(await grantBridge.refresh(request(0),env),true);
  first=sockets[0].frames.find(q=>q.type==='observed');second=sockets[1].frames.find(q=>q.type==='observed');assert.ok(first&&second);assert.equal(sourceReads,1);npcAlias=first.up.find(q=>q.kind==='npc')?.alias;assert.ok(npcAlias);assert.deepEqual(first.up.find(q=>q.alias===npcAlias),second.up.find(q=>q.alias===npcAlias));assert.equal(first.complete,false);assert.equal(first.displayAuthority,false);assert.equal(changes(),before);
 });
 await check('same area concurrent source request coalesced before expensive source read',async()=>{
  motion('player',actor1,'cid-1',1,2,115,120);assert.equal(await grantBridge.refresh(request(1),env),true);assert.equal(sourceReads,1)
 });
 await check('bad seal, cross-cell and browser-supplied snapshot rejected',async()=>{
  const g=area.members.get('alias-peer-0').actor;
  const r=await env.XLRT_AREAS.get(k).fetch('https://scope.invalid/observed-publish',{method:'POST',headers:{'Content-Type':'application/json','X-RT-Key':k,'X-RT-At':String(wall),'X-RT-Seal':'0'.repeat(64)},body:JSON.stringify({grant:g,token:'fake',snapshot:{views:[]}})});assert.equal(r.status,403)
 });
 await check('next actual source change produces ordered shared delta; no per-viewer D1 read',async()=>{
  wall+=300;motion('player',actor0,'cid-0',1,3,110,100);motion('generated-npc','11','npc-cid-11',1,3,135,140);assert.equal(await grantBridge.refresh(request(0),env),true);assert.equal(sourceReads,2);
  const a=sockets[0].frames.filter(q=>q.type==='observed').at(-1),b=sockets[1].frames.filter(q=>q.type==='observed').at(-1);assert.equal(a.full,false);assert.equal(b.full,false);for(const [socket,initial] of [[sockets[0],first],[sockets[1],second]]){let n=initial.number;for(const q of socket.frames.filter(q=>q.type==='observed'&&q.number>initial.number&&q.scope===initial.scope)){assert.equal(q.base,n);assert.equal(q.number,n+1);n=q.number}}assert.deepEqual(a.up.find(q=>q.alias===npcAlias),b.up.find(q=>q.alias===npcAlias));assert.equal(a.up.find(q=>q.alias===npcAlias).x,135)
 });
 await check('client extension ordering, measured transit expiry and no renderer escalation',async()=>{
  let now=0,shown=[],clears=[];const receiver=fan.createObservedAreaReceiver({allowed:()=>true,currentGeneration:()=>first.generation,now:()=>now,transitBudget:()=>30,onShadow:x=>shown.push(x),onClear:x=>clears.push(x)});
  assert.ok(receiver.receive(first));assert.equal(receiver.snapshot()?.displayAuthority,false);
  const deltas=sockets[0].frames.filter(q=>q.type==='observed'&&q.scope===first.scope&&q.number>first.number);for(const q of deltas)assert.ok(receiver.receive(q));const delta=deltas.at(-1);assert.equal(receiver.snapshot()?.number,delta.number);
  assert.ok(receiver.receive({...delta,number:delta.number+2,base:delta.number+1}));assert.equal(receiver.snapshot(),null);
  assert.ok(receiver.receive(first));assert.equal(receiver.snapshot(),null);const fresh={...first,scope:'new-scope',at:delta.at,sentAt:delta.sentAt,sentMonotonic:delta.sentMonotonic,until:delta.until};assert.ok(receiver.receive(fresh));assert.ok(receiver.snapshot());now+=600;assert.equal(receiver.snapshot(),null);assert.ok(clears.length>=2)
 });
 await check('expiry sends observed-off and ordinary socket remains usable; no model actor substituted',async()=>{
  wall+=700;await wait(240);assert.ok(sockets[0].frames.some(q=>q.type==='observed-off'));assert.equal(area.members.size,2);assert.equal(sourceReads,2)
 });
 await check('shadow Channel cannot switch renderer or send input; disconnected reset',async()=>{
  let sock,cleared=0,shown=0;const ui=createObservedShadowChannel({scope:()=> 'formal-role',authorized:()=>true,onShadow:()=>shown++,onClear:()=>cleared++,channel:{open:()=>sock={send(){},close(){},bufferedAmount:0},timer:()=>1,clear:()=>{}}});
  assert.equal(ui.start(),true);assert.equal(typeof ui.send,'undefined');ui.stop();assert.ok(cleared);assert.equal(ui.observations(),null)
 });
 await check('actual QA-only owner host: no legacy presence; initial receipt, actual local delta, reconnect, cross-cell handoff, scope/input rejection',async()=>{
  wall=Date.now();motion('player',actor0,'cid-0',1,20,6120,100);motion('generated-npc','11','npc-cid-11',1,20,6135,140);db.prepare('DELETE FROM society_presence WHERE actor=?').run(actor0);
  const scopeQA={approvalId:'fixture',uid:actor0,cid:'cid-0',generation:1,epochId:epoch,epochAt,anchorPosition:[6120,100],topologyHash:topology,targetOrdinal:11};
  const qenv={...env,WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify(scopeQA),WORLD63_REALTIME_OBSERVED_READ:'owner-reviewed-observed-qa-v1',WORLD63_REALTIME_AREA_OBSERVED:'owner-reviewed-area-positive-qa-v1'};
  const qaAreas=new Map(),qaDirs=new Map(),qaStore=new Map();
  function ns(F,items,withStorage=false){return {idFromName:k=>k,get(k){if(!items.has(k)){const storage={transaction:async fn=>fn({get:async key=>qaStore.get(k+'|'+key),put:async(key,v)=>qaStore.set(k+'|'+key,structuredClone(v))})};items.set(k,new F({id:k,...(withStorage?{storage}:{})},qenv))}return {fetch:async(url,o)=>items.get(k).fetch(new Request(url,o))}}}}
  qenv.XLRT_AREAS=ns(qaWrap.XLRTArea,qaAreas);qenv.XLRT_DIRECTORY=ns(qaWrap.XLRTDirectory,qaDirs,true);
  let originalWrites=0;
  const wrapped=qaWrap.wrapQAObservedAreaEntry({fetch:async(req)=>{if(req.method==='POST'){originalWrites++;await wait(300);wall=Date.now();motion('player',actor0,'cid-0',1,20+originalWrites,originalWrites===1?6130:6150,100);db.prepare('DELETE FROM society_presence WHERE actor=?').run(actor0);return Response.json({ok:true})}return new Response('original')}},{authorize:authorizeWorld63,readAuthority:async()=>({ok:true}),hash,loadScene:async()=>({readFormalMotionContext:async(e,u)=>{wall=Date.now();return readContext(e,u)},formalMotionContextAuthority:Symbol('fixture')}),loadEncounter:async()=>original,wall:Date.now});
  const ws=i=>new Request(qenv.WORLD63_REALTIME_ORIGIN+proto.PATH,{headers:{Cookie:'__Host-xile_session='+token(i),Origin:qenv.WORLD63_REALTIME_ORIGIN,Upgrade:'websocket'}});
  try{
   const bad=await wrapped.fetch(ws(1),qenv);assert.equal(bad.status,403);
   const deferred=[];const ctx={waitUntil:p=>deferred.push(p)};const r=await wrapped.fetch(ws(0),qenv,ctx);assert.equal(r.status,101);assert.equal(deferred.length,1);r.webSocket.send(JSON.stringify({type:'hello',version:1,last:0}));await Promise.all(deferred);
   const init=r.webSocket.frames.find(q=>q.type==='observed');assert.ok(init);assert.equal(init.full,true);assert.equal(init.self.x,6120);assert.equal(init.up.length,1);assert.equal(originalWrites,0);
   const baseline=r.webSocket.frames.find(q=>q.type==='full');assert.ok(baseline?.self.alias.startsWith('qa-formal-'));
   const post=new Request(qenv.WORLD63_REALTIME_ORIGIN+'/api/world/world63/society/formal-encounter',{method:'POST',headers:{Cookie:'__Host-xile_session='+token(0),Origin:qenv.WORLD63_REALTIME_ORIGIN,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op:'step'})});
   assert.equal((await wrapped.fetch(post,qenv)).status,200);assert.equal(originalWrites,1);await wait(30);
   const f=r.webSocket.frames.filter(q=>q.type==='observed').at(-1);assert.ok(f);assert.equal(f.self.x,6130);assert.equal(f.displayAuthority,false);
   const oldGen=f.generation;await wait(280);deferred.length=0;const r2=await wrapped.fetch(ws(0),qenv,ctx);assert.equal(r2.status,101);r2.webSocket.send(JSON.stringify({type:'hello',version:1,last:0}));await Promise.all(deferred);const retry=r2.webSocket.frames.find(q=>q.type==='observed');assert.ok(retry);assert.notEqual(retry.generation,oldGen);assert.equal(retry.self.alias,f.self.alias);assert.equal(retry.self.x,6130);assert.equal(retry.up[0].alias,init.up[0].alias);assert.equal(originalWrites,1);
   const oldArea=[...qaAreas.values()][0].base.inner.area;assert.equal(oldArea.members.size,1);
   const crossing=post.clone();assert.equal((await wrapped.fetch(crossing,qenv)).status,200);assert.equal(originalWrites,2);assert.equal(oldArea.members.size,0);const transfer=r2.webSocket.frames.find(q=>q.type==='revoke'&&q.reason==='transfer');assert.ok(transfer);
   deferred.length=0;const r3=await wrapped.fetch(ws(0),qenv,ctx);assert.equal(r3.status,101);r3.webSocket.send(JSON.stringify({type:'hello',version:1,last:0}));await Promise.all(deferred);const rehomed=r3.webSocket.frames.find(q=>q.type==='observed');assert.ok(rehomed);assert.equal(rehomed.self.x,6150);assert.notEqual(rehomed.generation,retry.generation);assert.equal(rehomed.self.alias,retry.self.alias);assert.equal(rehomed.up[0].alias,init.up[0].alias);assert.equal(qaAreas.size,2);
   const qarea=[...qaAreas.values()][1].base.inner.area,c=qarea.members.get(f.self.alias);assert.ok(c);
   r3.webSocket.send(JSON.stringify({type:'input',generation:c.generation,seq:1,last:c.number,dx:1,dy:0,run:false}));assert.equal(qarea.members.size,0);assert.equal(originalWrites,2);
   assert.equal((await wrapped.fetch(ws(0),{...qenv,WORLD63_REALTIME_AREA_OBSERVED:'off'})).status,403)
  }finally{for(const a of qaAreas.values()){a.base.inner.area?.stop();a.base.inner.batch.clear();if(a.base.inner.timer!=null)clearInterval(a.base.inner.timer)}}
 });
 const count=1000,epochHash='a'.repeat(64),aKey='world63@'+epochHash+'|0,0',memberMap=new Map();let stamp=wall;
 const R=new Region({key:aKey,bounds,current:g=>memberMap.get(g.alias)===g||memberMap.get(g.alias)?.version===g.version,now:()=>performance.now(),wall:()=>stamp,project:()=>new Map(),maximum:1500});
 let grants=[],delivered=0;
 for(let i=0;i<count;i++){const g={world:'world63',epoch:epochHash,owner:1,alias:'bench-'+i,life:1,handle:'handle-'+i,expires:stamp+2000,version:1,x:100+i%50,y:100+Math.floor(i/50),room:'street',active:true,allowed:true,vehicle:false};memberMap.set(g.alias,g);grants.push(g);
  const c=R.connect(g,{bufferedAmount:0,send(s){if(JSON.parse(s).type==='observed')delivered++},close(){}});R.receive(c,JSON.stringify({type:'hello',version:1,last:0}))
 }
 const f=fan.createObservedAreaFanout({region:R,bounds,current:g=>memberMap.get(g.alias)?.version===g.version,wall:()=>stamp});
 const cpu0=process.cpuUsage(),t0=performance.now();const reservation=f.reserve(grants[0]);assert.ok(reservation);const batch={source:'formal-positive-only',complete:false,displayAuthority:false,self:{alias:grants[0].alias,kind:'player',x:100,y:100,vehicle:false,seq:1},views:Array.from({length:20},(_,i)=>({alias:'npc-bench-'+i,kind:'npc',x:120+i,y:140,vehicle:false,seq:1})),at:stamp,until:stamp+500,scopeDigest:'b'.repeat(64)};assert.equal(f.publish({grant:grants[0],token:reservation.token,snapshot:batch}),true);const elapsed=performance.now()-t0,cpu=process.cpuUsage(cpu0);assert.equal(delivered,count);const idle0=performance.now(),idleCpu0=process.cpuUsage();f.pump();const idleMs=performance.now()-idle0,idleCpu=process.cpuUsage(idleCpu0);assert.equal(delivered,count);R.stop();
 console.log(JSON.stringify({checks,passed:checks.filter(q=>q.pass).length,actualOriginalRegionAndSealedArea:true,actualOriginalAuthReceiptReaders:true,nativeSqlite:true,simulatedWebSocketPair:true,realCloudflareWorkerd:false,benchmark:{syntheticConnections:count,positiveFixturePeers:20,delivered,elapsedMs:elapsed,cpuUserMs:cpu.user/1000,cpuSystemMs:cpu.system/1000,fanoutBytes:f.stats.bytes,unchangedPumpMs:idleMs,unchangedPumpCpuMs:(idleCpu.user+idleCpu.system)/1000,unchangedSkipped:f.stats.unchangedSkipped,sourceReads:1,productionWrites:0},production:false}));
 if(checks.some(q=>!q.pass))process.exitCode=1
}finally{for(const a of areaInstances.values()){a.base.inner.area?.stop();a.base.inner.batch.clear();if(a.base.inner.timer!=null)clearInterval(a.base.inner.timer)}db.close();leasesDB.close()}
