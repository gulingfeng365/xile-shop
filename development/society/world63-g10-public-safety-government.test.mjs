// Isolated, never an official account or official D1. Actual shared
// municipalView, legalAction, persisted SQLite state, and visual scope run.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
process.env.CITY_NATIONAL='1';
const {createGovernmentPublicSafetyReader,governmentPublicSafetyEntryAuthority:A,
 publicSafetyPublicInformation}=await import('./world63-g10-public-safety-government.mjs');
const {legalAction}=await import('./legal.mjs');
const {world63VisualReturnScope}=await import('./world63-visual-return.mjs');
const {writeState}=await import('./storage.mjs');
const {address}=await import('../../site/city2d-jobs.js');
const {streetTop}=await import('../../site/city2d-grid.js');
const {governmentPublicSafetyPanel}=await import('../../site/city2d-g10-government-safety-panel.js');
const now=1700000000000,epoch=now-1000,gov='fixture-clerk',ordinary='fixture-citizen';
const epochReceipt={request_id:'national-initial-world.formal.v2',world_ms:epoch};
const origin='https://isolated-game.invalid',path='/api/world/world63/society';
const activation='owner-approved-current-city-municipal-read-v1',scopeHeader='X-Xile-Visual-Scope';
const check=(value,msg)=>{if(!value)throw Error(msg??'denied')};
const hash=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');

async function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(`CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT NOT NULL,entity_id TEXT NOT NULL,revision INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,delta INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(user_id TEXT,token_hash TEXT PRIMARY KEY,expires_at TEXT);
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',2,0,${epoch});
 `);
 const actor={firm:0,role:1,cid:'fixture-formal-clerk-cid',generation:1,work:{done:false,offSite:false,last:now,elapsed:1000},
  municipalCases:[{id:42,private:'PRIVATE_ACTOR_SENTINEL'}],privatePoliceService:'PRIVATE_TRACE_SENTINEL'};
 const s={format:2,now,people:{[gov]:actor,[ordinary]:{cid:'fixture-ordinary-cid',generation:1}},firms:[],npcs:[],cases:[],projects:[]};
 s.firms[0]={city:0,sector:0,form:'government',open:true,owner:null,staff:[gov]};
 const a=address(0,1),spot={room:'street',x:a.i*840+40,y:streetTop(a.j)+40};
 for(let i=0;i<5;i++){
  const id='fixture-reporter-'+i;s.people[id]={cid:'PRIVATE_REPORTER_'+i,generation:1};
  legalAction(s,id,s.people[id],{op:'call',kind:'help'},spot,[],check,()=>{},true,
   {protocol:'world63-dual-phase-v1',motionMs:0,revision:1});
  assert.ok(s.people[id].policeCall.number>0);
 }
 let ver=2;
 const writeDb={prepare(text){
  const st=sql.prepare(text);return {bind:(...args)=>()=>st.run(...args)};
 }};
 function save(){const b=writeState(writeDb,s,++ver);sql.exec('BEGIN');try{for(const f of b)f();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}
 save();
 for(const [id,token] of [[gov,'fixture-session-gov'],[ordinary,'fixture-session-ordinary']]){
  sql.prepare('INSERT INTO users VALUES(?)').run(id);
  sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(id,await hash(token),'9999-12-31T00:00:00.000Z');
  sql.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,id,'district-0-0:1',107,244,0,Date.now());
 }
 let aggregateReads=0,roleReads=0,afterAggregate=null,paused=false,worldMs=now;
 const db={prepare(text){
  assert.doesNotMatch(text,/\b(?:INSERT|DELETE|UPDATE|ALTER|DROP|REPLACE|ATTACH|PRAGMA)\b/i);
  if(text.includes('sp.room,sp.x'))roleReads++;
  const st=sql.prepare(text);let args=[];
  return {bind(...a){args=a;return this},first:async()=>st.get(...args),
   all:async()=>{const results=st.all(...args);aggregateReads++;if(afterAggregate)await afterAggregate();return {success:true,results}}};
 }};
 const scope=await world63VisualReturnScope(db,gov,actor,epochReceipt);
 const ordinaryScope=await world63VisualReturnScope(db,ordinary,s.people[ordinary],epochReceipt);
 // The fixture provides the same authenticated-UID & world-clock result
 // shape required of authorizeWorld63/readAuthority. They do not accept
 // requested actor IDs; the test sessions are resolved by their own hash.
 async function authorize(req){
  const token=req.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
  return token?sql.prepare('SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').get(await hash(token),new Date().toISOString())?.user_id:null
 }
 async function readAuthority(_,uid){
  const row=sql.prepare("SELECT version,json_extract(body,'$.now') AS processedMs FROM society_world WHERE singleton=1").get();
  return {ok:true,uid,clock:{paused,worldMs},world:row}
 }
 const handler=createGovernmentPublicSafetyReader({authorize,readAuthority});
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_G10_GOVERNMENT_SAFETY_READ:activation,XILE_DB:db};
 const req=({token='fixture-session-gov',visualScope=scope,city=0,params='',method='GET',headers={}}={})=>new Request(origin+path+'?feed=government-public-safety&city='+city+params,
  {method,headers:{Cookie:token==null?'':'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63',[scopeHeader]:visualScope,'X-Xile-World-Version':String(sql.prepare('SELECT version FROM society_world WHERE singleton=1').get().version),...headers}});
 return {sql,s,save,scope,ordinaryScope,env,req,read:(request=req(),e=env,cap=A)=>handler(request,e,cap),
  hook:fn=>{afterAggregate=fn},clock:(ms,p)=>{worldMs=ms;paused=p},
  counts:()=>({aggregateReads,roleReads}),natBefore:()=>sql.prepare('SELECT total_changes() n').get().n};
}

test('actual municipal role + current scope + own fresh desk + approved gate: local aggregate only, zero writes',async t=>{
 const f=await fixture(t),before=f.natBefore(),rows=f.sql.prepare('SELECT * FROM society_entities ORDER BY kind,entity_id').all();
 const r=await f.read();const b=await r.json();
 assert.equal(r.status,200,JSON.stringify(b));
 assert.deepEqual(b.reports.countBand,{lower:5,upper:9});
 assert.equal(b.audience,'government-current-city');assert.deepEqual(b.area,{city:0});
 for(const k of ['attendance','judiciary','satisfaction'])assert.deepEqual(b[k],{status:'unknown',value:null});
 assert.match(r.headers.get('Cache-Control'),/private, no-store/);
 const str=JSON.stringify(b);
 for(const token of ['PRIVATE_','fixture-','cid','actorScope','dispatchRef','policeReturn','"room"','"x"','"y"','"role"','"scope"','"number"','"receipt"','"queue"'])assert.ok(!str.includes(token),token);
 assert.equal(f.natBefore(),before);assert.deepEqual(f.sql.prepare('SELECT * FROM society_entities ORDER BY kind,entity_id').all(),rows);
 assert.equal(f.counts().aggregateReads,1);assert.equal(f.counts().roleReads,2);
});

test('public information has no metrics; disabled/missing capability/ordinary user get no government sample',async t=>{
 const f=await fixture(t),before=f.natBefore();
 assert.equal(publicSafetyPublicInformation.audience,'public-information');
 assert.ok(!Object.hasOwn(publicSafetyPublicInformation,'reports'));
 let r=await f.read(f.req(),{...f.env,WORLD63_G10_GOVERNMENT_SAFETY_READ:undefined});assert.equal(r.status,404);
 r=await f.read(f.req(),f.env,Symbol());assert.equal(r.status,404);
 r=await f.read(f.req({token:null}));assert.equal(r.status,401);
 r=await f.read(f.req({token:'fixture-session-ordinary',visualScope:f.ordinaryScope}));assert.equal(r.status,403);
 assert.equal(f.counts().aggregateReads,0);assert.equal(f.natBefore(),before);
});
test('only own current city and expected visual scope; no granular, other-city, country or write request',async t=>{
 const f=await fixture(t);
 for(const opts of [{city:'all'},{city:'00'},{city:63},{params:'&city=0'},{params:'&actor=someone'},
   {params:'&since=1'},{params:'&scope=government'},{visualScope:'bad'}])
  assert.equal((await f.read(f.req(opts))).status,400,JSON.stringify(opts));
 assert.equal((await f.read(f.req({city:1}))).status,403);
 assert.equal((await f.read(f.req({visualScope:'a'.repeat(64)}))).status,403);
 assert.equal((await f.read(f.req({headers:{Origin:'https://evil.invalid'}}))).status,403);
 assert.equal((await f.read(f.req({headers:{'X-Xile-Map-Mode':'legacy'}}))).status,403);
 assert.equal((await f.read(f.req({method:'POST'}))).status,405);
 assert.equal(f.counts().aggregateReads,0);
});
test('role/roster, explicit duty, physical desk, generation and real-clock gates fail closed',async t=>{
 const f=await fixture(t),p=f.s.people[gov];
 for(const mutate of [
  ()=>p.role=4,()=>p.role='1',()=>p.firm=1,()=>p.cid=null,()=>p.suspended=true,()=>p.work.offSite=true,
  ()=>delete p.generation,()=>p.generation=null,()=>p.work.done=true,()=>p.lifeStatus='incapacitated',()=>p.armory={case:{stage:'custody'}},()=>p.work.last=now-600001,()=>p.generation=2,()=>f.s.firms[0].staff=[],
  ()=>f.s.firms[0].privateOwner='fixture-private-owner'
 ]){
  const oldP=structuredClone(p),oldF=structuredClone(f.s.firms[0]);mutate();f.save();
  assert.equal((await f.read()).status,403,mutate.toString());
  Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,oldP);f.s.firms[0]=oldF;
 }
 f.save();
 for(const [room,x,y,vehicle,seen] of [
  ['street',107,244,0,Date.now()],['district-0-0:1',420,250,0,Date.now()],
  ['district-0-0:1',107,244,1,Date.now()],['district-0-0:1',107,244,0,Date.now()-20001],
  ['district-0-0:1',107,244,0,Date.now()+20001]
 ]){
  f.sql.prepare('UPDATE society_presence SET room=?,x=?,y=?,vehicle=?,seen=? WHERE actor=?').run(room,x,y,vehicle,seen,gov);
  assert.equal((await f.read()).status,403);
 }
 f.sql.prepare("UPDATE society_presence SET room='district-0-0:1',x=107,y=244,vehicle=0,seen=? WHERE actor=?").run(Date.now(),gov);
 f.clock(now,true);assert.equal((await f.read()).status,403);
 f.clock(now+600001,false);assert.equal((await f.read()).status,403);
 assert.equal(f.counts().aggregateReads,0);
});
test('role, session or epoch change after aggregate query never releases stale authorized data',async t=>{
 for(const scenario of ['role','cid','session','epoch']){
  await t.test(scenario,async st=>{
   const f=await fixture(st);
   f.hook(()=>{
    if(scenario==='role'){f.s.people[gov].role=2;f.save()}
    if(scenario==='cid'){f.s.people[gov].cid='replacement-identity';f.save()}
    if(scenario==='session')f.sql.prepare('DELETE FROM sessions WHERE user_id=?').run(gov);
    if(scenario==='epoch')f.sql.prepare("UPDATE society_receipts SET world_ms=? WHERE request_id=?").run(epoch-1,epochReceipt.request_id);
   });
   const r=await f.read();assert.equal(f.counts().aggregateReads,1);assert.equal(r.status,403);assert.deepEqual(await r.json(),{ok:false,code:'government-read-denied'});
  });
 }
});
test('source snapshot too dense fails closed, not a fake zero total',async t=>{
 const f=await fixture(t);
 for(let i=0;i<520;i++)f.s.people['extra-'+i]={cid:'fake'+i};
 f.save();const r=await f.read();assert.equal(r.status,503);assert.deepEqual(await r.json(),{ok:false,code:'statistics-unavailable'});
});

function fakeDom(){
 const events=new Map();
 const doc={hidden:false,addEventListener(n,f){events.set(n,f)},removeEventListener(n){events.delete(n)},
  createElement(tag){return {tag,children:[],textContent:'',append(...x){this.children.push(...x)}}},
  fire(n){events.get(n)?.()}};
 const root={ownerDocument:doc,children:[],replaceChildren(...x){this.children=x}};
 const text=node=>String(node.textContent??'')+(node.children??[]).map(text).join('\n');
 return {doc,root,read:()=>text(root)};
}
const ctx=scope=>({signedIn:true,live:true,visualReturnScope:scope,characterCid:'CURRENT_PRIVATE_CID',generation:1,city:0,role:1,mayReview:0,worldVersion:12,processedWorldMs:now});
const report=()=>({ok:true,audience:'government-current-city',area:{city:0},snapshot:{worldVersion:12,processedWorldMs:now},
 privacy:{smallCellsBelow:5},coverage:'latest-retained-call-per-character-not-a-complete-history',
 reports:{countBand:{lower:5,upper:9},progress:{awaitingReview:null},response:{arrivalsSampleBand:null,medianCallToArrival:null}},
 privateOther:'PRIVATE_INJECTED'});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
test('panel renders government bands and unknown quality only; no secret, no false zero, no cached private reply',async()=>{
 const d=fakeDom();let context=ctx('a'.repeat(64));const requests=[];
 const panel=governmentPublicSafetyPanel({root:d.root,currentContext:()=>context,fetchImpl:async(url,options)=>{
  requests.push({url,options});return Response.json(report())
 }});
 assert.equal(await panel.open(),true);assert.match(d.read(),/5–9/);assert.match(d.read(),/未知/);assert.doesNotMatch(d.read(),/PRIVATE_INJECTED/);
 assert.equal(requests[0].options.cache,'no-store');assert.equal(requests[0].options.headers[scopeHeader],context.visualReturnScope);assert.equal(requests[0].options.headers['X-Xile-World-Version'],'12');assert.ok(!JSON.stringify(requests[0]).includes('CURRENT_PRIVATE_CID'));
 context={...context,role:2};panel.sync();assert.doesNotMatch(d.read(),/5–9/);
 await panel.refresh();assert.match(d.read(),/5–9/);
 context={...context,signedIn:false};panel.sync();assert.doesNotMatch(d.read(),/5–9/);
 assert.equal(await panel.refresh(),false);
 panel.dispose();assert.equal(d.read(),'');assert.equal(requests.length,2);
});
test('switch account/role while pending: stale replies cannot reappear or remove the new current report',async()=>{
 const d=fakeDom();let context=ctx('a'.repeat(64));const q=[];
 const panel=governmentPublicSafetyPanel({root:d.root,currentContext:()=>context,fetchImpl:async()=>{const v=deferred();q.push(v);return v.promise}});
 const old=panel.open();
 context={...context,visualReturnScope:'b'.repeat(64),role:2};panel.sync();
 const current=panel.refresh();q[1].resolve(Response.json(report()));assert.equal(await current,true);assert.match(d.read(),/5–9/);
 q[0].resolve(Response.json({...report(),reports:{countBand:{lower:15,upper:19}}}));
 assert.equal(await old,false);assert.match(d.read(),/5–9/);assert.doesNotMatch(d.read(),/15–19/);
 const delayed=panel.refresh();context={...context,characterCid:'OTHER_PRIVATE_CID'};
 q[2].resolve(Response.json(report()));assert.equal(await delayed,false);assert.doesNotMatch(d.read(),/5–9/);
 context={...context,mayReview:null};panel.sync();assert.equal(await panel.refresh(),false);
 panel.dispose();
});
test('hide/show, failed reauthorization, wrong city and closed panel discard outstanding results',async()=>{
 const d=fakeDom();let context=ctx('a'.repeat(64));const q=[];
 const panel=governmentPublicSafetyPanel({root:d.root,currentContext:()=>context,fetchImpl:async()=>{const v=deferred();q.push(v);return v.promise}});
 const first=panel.open();q[0].resolve(Response.json(report()));await first;assert.match(d.read(),/5–9/);
 d.doc.hidden=true;d.doc.fire('visibilitychange');assert.equal(d.read(),'');
 d.doc.hidden=false;d.doc.fire('visibilitychange');assert.doesNotMatch(d.read(),/5–9/);
 const next=panel.refresh();q[1].resolve(new Response(null,{status:403}));assert.equal(await next,false);assert.doesNotMatch(d.read(),/5–9/);
 const wrong=panel.refresh();q[2].resolve(Response.json({...report(),area:{city:1}}));assert.equal(await wrong,false);
 const closing=panel.refresh();panel.close();q[3].resolve(Response.json(report()));assert.equal(await closing,false);assert.equal(d.read(),'');
 panel.dispose();
});
