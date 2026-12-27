import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {selfTest as oldFenceTest} from './world63-action-fence-contract.mjs';
import {testSqlWitness} from './world63-action-fence-sql-witness.mjs';
import {createGenericInteractionReceiptHost,genericInteractionFastReceiptAuthority as A,createGenericInteractionLane,isGenericFastInteraction} from './world63-generic-interaction-fast-receipt.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const uid='fixture-actor-a',cid='fixture-cid-a',openingId='national-initial-world.formal.v2',openingMs=1000;
const lifetimeA=hash(['fixture-unique-lifetime','A']),lifetimeB=hash(['fixture-unique-lifetime','B']);
const command=(resident=42)=>({type:'introduce',resident,request:randomUUID()});
const role={cid,generation:1,friends:{},lifeStatus:'alive'};
const oldVisual=hash(['xile-world63-visual-return:v1',openingId,openingMs,uid,1]);
const scope=lifetime=>hash(['generic-world-incarnation-v1',lifetime,oldVisual,uid,cid,1]);
const defs=[
 'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
 'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))',
 'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id))',
 "CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=COALESCE((SELECT version FROM society_world WHERE singleton=1),0)+1; END",
 'CREATE TABLE fixture_world_incarnation(singleton INTEGER PRIMARY KEY,id TEXT NOT NULL)',
 'CREATE TABLE fixture_bank(uid TEXT PRIMARY KEY,deposit INTEGER NOT NULL)'
];
test('reuse original #1002 fence contract and exact native SQLite witness',async()=>{assert.equal((await oldFenceTest()).native,'pass');assert.equal((await testSqlWitness()).exactNewWitness,true)});
test('native D1 same-role lifecycle receipt, same-start reset refusal, no replay or asset bypass; actual Chromium same-origin latency', {timeout:240000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const dir=mkdtempSync(join(tmpdir(),'generic-interaction-fast-fixture-')),mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'generic-fast-receipt'},d1Persist:dir,host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01'});
 t.after(async()=>{await mf.dispose();rmSync(dir,{recursive:true,force:true})});
 const db=await mf.getD1Database('DB'),stmt=(s,...a)=>db.prepare(s).bind(...a),row=(s,...a)=>stmt(s,...a).first(),run=(s,...a)=>stmt(s,...a).run();
 // Initial receipt predates original guard; synthetic boot only.
 await db.batch(defs.filter(x=>!x.startsWith('CREATE TRIGGER')).map(s=>db.prepare(s)));
 await db.batch([stmt('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',openingId,'initial-national-world',0,2,openingMs),stmt('INSERT INTO society_world VALUES(?,?,?)',1,10,JSON.stringify({format:2,now:2000})),stmt('INSERT INTO society_entities VALUES(?,?,?,?)','people',uid,10,JSON.stringify(role)),stmt('INSERT INTO fixture_world_incarnation VALUES(1,?)',lifetimeA),stmt('INSERT INTO fixture_bank VALUES(?,?)',uid,100)]);
 await db.prepare(defs[3]).run();
 const current=async()=>{const x=await row("SELECT w.version,json_extract(w.body,'$.now') processedMs,p.revision actorRevision,json_extract(p.body,'$.cid') cid,json_extract(p.body,'$.generation') generation,p.body role,i.id epoch FROM society_world w CROSS JOIN fixture_world_incarnation i JOIN society_entities p ON p.kind='people' AND p.entity_id=? WHERE w.singleton=1 AND i.singleton=1",uid);return {...x,actor:uid}};
 let allow=true,paused=false,epochAvailable=true;
 const opts={authorizeScope:async({db,actor,cid,generation,epoch,worldVersion,processedMs,actorRevision})=>{const s=await current();return {verified:true,formal:true,allowed:allow&&s.actor===actor&&s.cid===cid&&s.generation===generation&&s.epoch===epoch&&s.version===worldVersion&&s.processedMs===processedMs&&s.actorRevision===actorRevision,paused,clockVerified:true,actor,cid,generation,epoch,version:worldVersion}},verifyDurableLifetime:async({worldVersion,processedMs,openingId,openingMs})=>{const p=await current();return epochAvailable&&p.version===worldVersion&&p.processedMs===processedMs?{verified:true,uniqueAcrossReset:true,lifetimeId:p.epoch,openingId,openingMs,worldVersion,processedMs}:null},legacyVisualScope:async()=>oldVisual};
 const host=createGenericInteractionReceiptHost(opts);
 const head=async()=>{const p=await current();return {visualReturnScope:oldVisual,lifetimeScope:scope(p.epoch),generation:p.generation,worldVersion:p.version,actorRevision:p.actorRevision,clockVerified:true,paused:false,foreground:true,ready:true,ordinaryReadOnlyGetVerified:true,friends:JSON.parse(p.role).friends}};
 const open=async(c,e)=>{const q=await current();return host.open({db,command:c,expected:e,...q},A)};
 async function commit(c,{delta=0}={}){
  const q=await current(),p=JSON.parse(q.role);if(p.friends[c.resident])throw Error('already greeted');p.friends[c.resident]={introduced:true};
  const n=q.version+1,ms=q.processedMs+1;await db.batch([stmt('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',uid,c.request,JSON.stringify(c),delta,n,ms),stmt('UPDATE society_world SET version=?,body=? WHERE singleton=1 AND version=?',n,JSON.stringify({format:2,now:ms}),q.version),stmt('UPDATE society_entities SET revision=?,body=? WHERE kind=? AND entity_id=? AND revision=?',n,JSON.stringify(p),'people',uid,q.actorRevision)]);
  return current()
 }
 const initial=await head(),c=command(),base=await open(c,initial);assert.ok(base);const projection=await commit(c);
 const ack=await host.finish({db,base,projection,command:c,receiptVersion:projection.version,snapshotVersion:projection.version,committed:true,replay:false},A);assert.ok(ack);assert.equal(ack.receiptOnly,true);assert.equal(ack.actionFence.receiptVersion,11);assert.equal(ack.authorizesWrite,false);
 assert.equal(await host.finish({db,base,projection,command:c,receiptVersion:11,snapshotVersion:11,committed:true,replay:true},A),null);
 assert.equal(await host.finish({db,base,projection,command:{...c,resident:43},receiptVersion:11,snapshotVersion:11,committed:true},A),null);
 const now=await head();assert.ok(await host.unchanged({db,projection,expected:now},A));assert.equal(await host.unchanged({db,projection,expected:initial},A),null);
 assert.equal(await open({...command(),type:'shareMeal'},now),null);assert.equal(await open({...command(),price:0},now),null);
 assert.equal(await open(command(),{...now,actorRevision:now.actorRevision-1}),null);
 allow=false;assert.equal(await open(command(),now),null);allow=true;paused=true;assert.equal(await open(command(),now),null);paused=false;epochAvailable=false;assert.equal(await open(command(),now),null);epochAvailable=true;
 // Same opening ID/time/version/CID/generation, actual durable fixture incarnation rotates.
 await run('UPDATE fixture_world_incarnation SET id=? WHERE singleton=1',lifetimeB);
 assert.equal(await open(command(),now),null);const bHead=await head();assert.ok(await open(command(),bHead));
 // Positive delta is not eligible for fast acknowledgement even with same command.
 const c2=command(44),b2=await open(c2,bHead),p2=await commit(c2,{delta:1});assert.equal(await host.finish({db,base:b2,projection:p2,command:c2,receiptVersion:p2.version,snapshotVersion:p2.version,committed:true},A),null);
 assert.equal((await row('SELECT deposit FROM fixture_bank WHERE uid=?',uid)).deposit,100);
 // Browser isolated same origin, actual SQLite CAS receipt query and exact code.
 // Fixture's GET/full projection delay is explicit, not production latency.
 const measured=[],requests=[],source=readFileSync(new URL('./world63-generic-interaction-fast-receipt.mjs',import.meta.url),'utf8'),fence=readFileSync(new URL('./world63-action-fence-contract.mjs',import.meta.url),'utf8');
 let loseNext=false;
 const html='<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><button id="act">打招呼</button><output id="status">等待</output><div id="friends"></div><script type="module" src="/browser.js"></script></html>';
 const browser=`import {createGenericInteractionLane} from '/world63-generic-interaction-fast-receipt.mjs';
 const btn=document.querySelector('#act'),status=document.querySelector('#status'),friends=document.querySelector('#friends'),mode=new URL(location.href).searchParams.get('mode');
 const resident=Number(new URL(location.href).searchParams.get('resident')),times={};window.timings=times;
 const read=async(delay=900)=>{const r=await fetch('/snapshot?delay='+delay,{credentials:'same-origin',cache:'no-store'});return {status:r.status,snapshot:await r.json()}};
 const initial=(await read(0)).snapshot;
 const display=s=>{friends.textContent=Object.keys(s.friends).join(',');if(s.friends[resident])times.converged=performance.now()-times.click};
 display(initial);
 const make=()=>({type:'introduce',resident,request:crypto.randomUUID()});
 let preRead;
 const key=l=>'fast-fixture-pending:'+l.lifetimeScope+':'+l.generation;
 const lane=createGenericInteractionLane({submit:async(c,expected)=>{times.post=performance.now()-times.click;const r=await fetch('/introduce?fast=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({command:c,expected})});return {status:r.status,receipt:await r.json()}},readSnapshot:()=>read(900),applySnapshot:display,showReceipt:x=>{times.ack=performance.now()-times.click;status.textContent='服务器已确认；正在刷新状态'},onRevoked:()=>{status.textContent='会话已失效'},loadPending:l=>{const v=sessionStorage.getItem(key(l));return v===null?null:JSON.parse(v)},savePending:(l,x)=>{sessionStorage.setItem(key(l),JSON.stringify(x));return true},clearPending:(l,request)=>{const v=JSON.parse(sessionStorage.getItem(key(l)));if(v.request!==request)return false;sessionStorage.removeItem(key(l));return true}});
 if(mode==='baseline')preRead=read(900).then(x=>display(x.snapshot));else{lane.open(initial);preRead=lane.overview()}
 btn.onclick=async()=>{times.click=performance.now();if(mode==='baseline'){await preRead;times.post=performance.now()-times.click;const r=await fetch('/introduce?fast=0',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({command:make()})}),snap=await r.json();times.ack=performance.now()-times.click;display(snap);status.textContent='状态已更新'}else{const out=await lane.act(make());if(out.ok)status.textContent='状态已更新';else status.textContent=out.code;window.pending=lane.pending()}times.done=performance.now()-times.click};
 window.ready=true;`;
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');const send=(status,obj,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(typeof obj==='string'?obj:JSON.stringify(obj))};
  try{if(u.pathname==='/'){return send(200,html,'text/html; charset=utf-8')}if(u.pathname==='/browser.js')return send(200,browser,'text/javascript');if(u.pathname==='/world63-generic-interaction-fast-receipt.mjs')return send(200,source,'text/javascript');if(u.pathname==='/world63-action-fence-contract.mjs')return send(200,fence,'text/javascript');
   if(u.pathname==='/snapshot'){const v=await head();requests.push({kind:'read',version:v.worldVersion});await sleep(Number(u.searchParams.get('delay')??0));return send(200,v)}
   if(u.pathname==='/introduce'&&req.method==='POST'){let text='';for await(const c of req)text+=c;const {command:c,expected}=JSON.parse(text),fast=u.searchParams.get('fast')==='1';requests.push({kind:'post',request:c.request,fast});
    if(!isGenericFastInteraction(c))return send(400,{error:'invalid'});let b=null;if(fast){b=await open(c,expected);if(!b)return send(409,{error:'scope unverified; original full path required'})}
    const p=await commit(c);if(fast){const ack=await host.finish({db,base:b,projection:p,command:c,receiptVersion:p.version,snapshotVersion:p.version,committed:true},A);if(!ack)return send(409,{error:'unverified receipt'});if(loseNext){loseNext=false;res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.flushHeaders();res.write('{"partial":');await sleep(35);res.destroy();return}return send(200,ack)}
    await sleep(800);return send(200,await head())
   }return send(404,{error:'not found'})
  }catch(e){return send(500,{error:'fixture exception:'+e.message})}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);const browserInstance=await chromium.launch({executablePath:process.env.WORLD63_CHROMIUM,headless:true,args:['--no-sandbox']});t.after(()=>browserInstance.close());
 for(const [mode,resident] of [['baseline',90],['fast',91]]){
  const page=await browserInstance.newPage({viewport:{width:390,height:844}});await page.goto(url+'/?mode='+mode+'&resident='+resident);await page.waitForFunction(()=>window.ready===true);await page.locator('#act').click();await page.waitForFunction(()=>window.timings.done!==undefined);const v=await page.evaluate(()=>({...window.timings,pending:window.pending,status:document.querySelector('#status').textContent,friends:document.querySelector('#friends').textContent}));assert.ok(v.friends.split(',').includes(String(resident)),JSON.stringify(v));assert.ok(v.converged>=v.ack-20);measured.push({mode,...v});await page.close();
 }
 t.diagnostic(JSON.stringify({measuredComparison:measured.map(v=>({mode:v.mode,clickToPostMs:Math.round(v.post),clickToReceiptMs:Math.round(v.ack),clickToAuthoritativeConvergenceMs:Math.round(v.converged)})),noSpeedThresholdAsserted:true,productionLatencyNotMeasured:true}));assert.ok(measured.every(v=>Number.isFinite(v.post)&&Number.isFinite(v.ack)&&Number.isFinite(v.converged)));
 assert.equal(requests.filter(x=>x.kind==='post'&&!x.fast).length,1);assert.equal(requests.filter(x=>x.kind==='post'&&x.fast).length,1);
 // The response of a real committed action is lost; nonce persists through
 // refresh, no automatic repeat, no invented acknowledgement or state success.
 const page=await browserInstance.newPage({viewport:{width:390,height:844}});loseNext=true;await page.goto(url+'/?mode=fast&resident=92');await page.waitForFunction(()=>window.ready===true);await page.locator('#act').click();await page.waitForFunction(()=>window.timings.done!==undefined);assert.equal((await page.evaluate(()=>window.pending)).status,'uncertain');const preReload=await page.evaluate(()=>window.pending),wirePostCount=requests.filter(x=>x.kind==='post'&&x.fast).length;assert.equal(wirePostCount,2,JSON.stringify(requests));await page.reload();await page.waitForFunction(()=>window.ready===true);await page.locator('#act').click();await page.waitForFunction(()=>window.timings.done!==undefined);assert.equal(requests.filter(x=>x.kind==='post'&&x.fast).length,wirePostCount,JSON.stringify(requests));const recovered=await page.evaluate(()=>window.pending);assert.equal(recovered.status,'uncertain-restored');assert.equal(recovered.request,preReload.request);await page.close();
 const final=await current();assert.ok(JSON.parse(final.role).friends['92']);const receipts=await row("SELECT count(*) n FROM society_receipts WHERE actor=? AND json_extract(command,'$.resident')=92",uid);assert.equal(receipts.n,1);assert.equal((await row('SELECT deposit FROM fixture_bank WHERE uid=?',uid)).deposit,100);
 t.diagnostic(JSON.stringify({nativeD1:true,chromiumSameOrigin:true,fixtureDelayMs:{read:900,fullPostProjection:800},timings:measured.map(x=>({mode:x.mode,clickToPostMs:Math.round(x.post),clickToReceiptMs:Math.round(x.ack),clickToAuthoritativeConvergenceMs:Math.round(x.converged)})),sameStartResetRejected:true,roleVersionPermissionPauseAndReceiptDeltaRejected:true,unknownResponseReloadNoRetry:true,ordinaryOnly:'introduce',productionWrites:0,actualWebsiteLatency:false}));
});
