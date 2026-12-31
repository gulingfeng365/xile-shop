import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
process.env.CITY_NATIONAL='1';
const {readGovernmentSafetyOwnerFeed:ownerRead,governmentSafetyOwnerAuthority:A}=await import('./world63-g10-government-safety-owner-feed.mjs');
const {authorizeWorld63}=await import('./world63-auth-entry.mjs');
const {readAuthority}=await import('./authority-read.mjs');
const {hash}=await import('./worker.mjs');
const {existingWorld63}=await import('./world63-boundary.mjs');
const {world63VisualReturnScope}=await import('./world63-visual-return.mjs');
const {legalAction}=await import('./legal.mjs');
const {readState,writeState}=await import('./storage.mjs');
const {beginPublicSafetyClosure,stagePublicSafetyClosure,publicSafetyClosureCommitAuthority:C}=await import('./world63-g10-public-safety-closure-history.mjs');
const {address}=await import('../../site/city2d-jobs.js');
const {streetTop}=await import('../../site/city2d-grid.js');

const schema=await readFile(new URL('../../database/migrations/city2d-society.sql',import.meta.url),'utf8');
const origin='https://fictional-local-game.invalid',path='/api/world/world63/society',epoch=1700000000000,MIN=60000;
const gov='fixture-government',other='fixture-other-city-government',ordinary='fixture-ordinary',officer='fixture-officer',reporter='fixture-reporter';
const key='fixture-synthetic-auth-';
const check=(ok,msg)=>{if(!ok)throw Error(msg||'denied')};
const street=city=>{const a=address(city,1);return {room:'street',x:a.i*840+40,y:streetTop(a.j)+40}};
const station=city=>({room:address(city,1).id+':1'});
const count5={lower:5,upper:9};
const receiptWindow='owner-approved-receipt-cas-v1';
const readGate='owner-approved-current-city-municipal-read-v1';

async function fixture(t,{withHistory=true}={}){
 const native=new DatabaseSync(':memory:');t.after(()=>native.close());
 native.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE sessions(user_id TEXT,token_hash TEXT PRIMARY KEY,expires_at TEXT); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);');
 native.exec(schema);
 let mutationAllowed=true,afterHistory=null,retainedReads=0,historyReads=0,clockMs=epoch,clockBroken=false,seq=0;
 const db={prepare(sql){
  if(!mutationAllowed)assert.doesNotMatch(sql,/\b(?:INSERT|DELETE|UPDATE|ALTER|DROP|REPLACE|ATTACH)\b/i,'owner feed must not issue writes');
  const st=native.prepare(sql);let args=[];
  const run=()=>{check(mutationAllowed,'unexpected SQL mutation');return st.run(...args)};
  return {bind(...a){args=a;return this},run,first:async()=>{
   const r=st.get(...args)??null;
   if(!mutationAllowed&&sql.includes('AS summaryType')){
    historyReads++;
    if(afterHistory)await afterHistory();
   }
   return r;
  },all:async()=>{
   const results=st.all(...args);
   if(!mutationAllowed&&sql.includes('processedWorldMs')&&sql.includes('UNION ALL'))retainedReads++;
   return {success:true,results};
  }};
 }};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_G10_GOVERNMENT_SAFETY_READ:readGate,
  WORLD63_G10_FIELD_CLOSURE_HISTORY:withHistory?receiptWindow:undefined,[existingWorld63]:true,WORLD63_DUAL_PHASE:'cutover-v1',
  XILE_DB:db,WORLD_CLOCK:{fetch:async()=>{
   if(clockBroken)throw Error('synthetic clock unavailable');
   return Response.json({worldMs:clockMs,paused:false,rate:1.5,revision:1,protocol:'world63-dual-phase-v1',motionMs:clockMs-epoch});
  }}};
 const s={format:2,now:epoch,people:Object.create(null),firms:Array.from({length:756},(_,i)=>({city:Math.floor(i/12),sector:i%12,staff:[]})),
   npcs:[],cases:[],projects:[],policeDeskSeq:0,unrelatedWorldMarker:'PROTECT_EXISTING_WORLD'};
 function person(id,city,role){
  s.people[id]={generation:1,cid:'PRIVATE_'+id,...(role!=null?{firm:city*12,role,work:{offSite:false,last:epoch,elapsed:10,done:false}}:{})};
 }
 person(gov,0,1);person(other,1,1);person(ordinary);person(officer,0,0);person(reporter);
 s.people[officer].firm=1;
 s.firms[0]={city:0,sector:0,open:true,owner:null,staff:[gov]};
 s.firms[12]={city:1,sector:0,open:true,owner:null,staff:[other]};
 s.firms[1]={city:0,sector:1,open:true,owner:null,staff:[officer]};
 for(const who of [gov,other,ordinary,officer,reporter,...Array.from({length:10},(_,i)=>'fixture-retained-'+i)]){
  native.prepare('INSERT INTO users VALUES(?)').run(who);
  native.prepare('INSERT INTO bank_accounts VALUES(?,?,?)').run(who,100,0);
  native.prepare('INSERT INTO sessions VALUES(?,?,?)').run(who,await hash(key+who),'9999-12-31T00:00:00.000Z');
  if(who.startsWith('fixture-retained-'))person(who);
 }
 function commit(row,r){
  native.exec('BEGIN');
  try{
   db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(r.actor,r.request_id,r.command,r.delta,r.version,r.world_ms).run();
   for(const st of writeState(db,row.state,r.version,row.previous))st.run();native.exec('COMMIT');
  }catch(e){native.exec('ROLLBACK');throw e}
  clockMs=row.state.now;
 }
 commit({state:s,version:0,previous:new Map()},{actor:'',request_id:'national-initial-world.formal.v1',command:'initial-national-world',delta:0,version:1,world_ms:epoch});
 commit(await readState(db),{actor:'',request_id:'national-initial-world.formal.v2',command:'initial-national-world',delta:0,version:2,world_ms:epoch});
 async function legal(who,op,spot,number,delay=MIN){
  const row=await readState(db),state=row.state,p=state.people[who];
  state.now+=delay;if(p.work)p.work.last=state.now;
  const command={type:'legal',request:'fixture-law-'+(++seq),op,kind:'help',...(number==null?{}:{number})},
   pendingReceipt={actor:who,request_id:command.request,command:JSON.stringify(command),delta:0,version:row.version+1,world_ms:state.now};
  const token=await beginPublicSafetyClosure({env,state,actor:who,command,previousVersion:row.version,previous:row.previous,spot,replay:false,paused:false},C);
  legalAction(state,who,p,command,spot,[],check,()=>{},true,{protocol:'world63-dual-phase-v1',motionMs:state.now-epoch,revision:1});
  if(op==='resolveCall'){
   const staged=stagePublicSafetyClosure(state,token,{pendingReceipt,posted:true,replay:false},C);
   assert.equal(staged.captured,withHistory);
  }
  commit(row,pendingReceipt);
  return state;
 }
 // Real synthetic legalAction chains use original transaction and retention.
 // Five closed calls are later absent from the current retained-case view.
 for(let i=0;i<5;i++){
  const w=await legal(reporter,'call',street(0),null,3*MIN),n=w.people[reporter].policeCall.number;
  await legal(officer,'reviewCall',station(0),n);
  await legal(officer,'dispatchCall',station(0),n);
  await legal(officer,'departCall',street(0),n);
  await legal(officer,'arriveCall',street(0),n,6*MIN);
  await legal(officer,'resolveCall',street(0),n);
 }
 await legal(reporter,'call',street(0),null,3*MIN);
 // One extra retained reporter in city 0 gives five pending reports exactly;
 // six reports in city 1 are a different jurisdiction, not part of that total.
 for(let i=0;i<10;i++)await legal('fixture-retained-'+i,'call',street(i<4?0:1),null,MIN);
 const row=await readState(db);
 for(const who of [gov,other])row.state.people[who].work.last=row.state.now;
 commit(row,{actor:'',request_id:'fixture-final-duty-tick',command:'tick',delta:0,version:row.version+1,world_ms:row.state.now});
 const final=await readState(db);
 for(const [who,city] of [[gov,0],[other,1]])native.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(who,'private-'+who,address(city,0).id+':1',107,244,0,Date.now());
 const scopes=new Map();
 for(const who of [gov,other,ordinary])scopes.set(who,await world63VisualReturnScope(db,who,final.state.people[who]));
 const req=({who=gov,city=0,scope=scopes.get(who),method='GET',params='',headers={}}={})=>new Request(origin+path+'?feed=government-public-safety&city='+city+params,
   {method,headers:{Cookie:who==null?'':'__Host-xile_session='+key+who,'X-Xile-Map-Mode':'national-63','X-Xile-Visual-Scope':scope??'a'.repeat(64),'X-Xile-World-Version':String(native.prepare('SELECT version FROM society_world WHERE singleton=1').get().version),...headers}});
 async function read(request=req(),e=env,authority=A){mutationAllowed=false;try{return await ownerRead(request,e,authority)}finally{mutationAllowed=true}}
 const changes=()=>native.prepare('SELECT total_changes() n').get().n;
 const stored=()=>native.prepare('SELECT version,body FROM society_world').get();
 return {native,db,env,req,read,changes,stored,scope:scopes.get(gov),final,stats:()=>({retainedReads,historyReads}),
   afterHistory:fn=>{afterHistory=fn},breakClock:()=>{clockBroken=true}};
}

test('actual exported owner session and authority, original legal/CAS data, one same-city snapshot for retained and captured history',async t=>{
 const f=await fixture(t),before=f.changes(),head=f.stored();
 assert.equal(await authorizeWorld63(f.req(),f.env),gov);
 assert.equal((await readAuthority(f.env,gov)).world.version,f.final.version);
 const r=await f.read(),body=await r.json();
 assert.equal(r.status,200,JSON.stringify(body));assert.match(r.headers.get('Cache-Control'),/private, no-store/);
 assert.equal(body.snapshot.worldVersion,f.final.version);
 assert.equal(body.snapshot.processedWorldMs,f.final.state.now);
 assert.deepEqual(body.reports.countBand,count5);assert.deepEqual(body.reports.progress.awaitingReview,count5);
 assert.equal(body.reports.progress.fieldCompleted,null);
 assert.deepEqual(body.closureHistory.fieldCompletedBand,count5);
 assert.deepEqual(body.closureHistory.response.sampleBand,count5);
 assert.deepEqual(body.closureHistory.response.p50CallToArrival,{lowerGameMinutes:5,upperExclusiveGameMinutes:10});
 assert.equal(body.closureHistory.coverageUnknown,true);
 assert.equal(body.satisfaction.status,'unknown');assert.equal(body.attendance.status,'unknown');
 const response=JSON.stringify(body);
 for(const k of ['PRIVATE_','fixture-','subjectScope','actorScope','policeCall','g10PublicSafetyClosed','epochAt','firstVersion','lastVersion','request_id','"cid"','"coordinates"','"room"','"x"','"y"'])assert.ok(!response.includes(k),k);
 assert.equal(f.changes(),before);assert.deepEqual(f.stored(),head);
 assert.equal(f.stats().historyReads,1);
});

test('actual session rejects ordinary roles, cross-city, wrong scope, missing gate/cap, malformed paths and write methods without aggregate reads',async t=>{
 const f=await fixture(t),changes=f.changes();
 for(const [opts,status] of [[{who:ordinary},403],[{who:other,city:0},403],[{city:1},403],
  [{who:null},401],[{scope:'f'.repeat(64)},403],
  [{headers:{'X-Xile-World-Version':''}},400],[{headers:{'X-Xile-World-Version':'01'}},400],
  [{headers:{'X-Xile-World-Version':'9007199254740992'}},400],
  [{headers:{'X-Xile-World-Version':String(f.final.version-1)}},409],[{params:'&city=0'},400],[{params:'&person=someone'},400],
  [{headers:{Origin:'https://untrusted.invalid'}},403],[{method:'POST'},405]])
  assert.equal((await f.read(f.req(opts))).status,status,JSON.stringify(opts));
 assert.equal((await f.read(f.req(),{...f.env,WORLD63_G10_GOVERNMENT_SAFETY_READ:''})).status,404);
 assert.equal((await f.read(f.req(),f.env,Symbol())).status,404);
 assert.equal(f.stats().historyReads,0);assert.equal(f.stats().retainedReads,0);assert.equal(f.changes(),changes);
 const ownOther=await f.read(f.req({who:other,city:1})),b=await ownOther.json();
 assert.equal(ownOther.status,200);assert.deepEqual(b.reports.countBand,count5);
 assert.equal(b.closureHistory.fieldCompletedBand,null);
});

test('old same-generation CID context cannot obtain newer data; incomplete generation is denied',async t=>{
 const f=await fixture(t),before=f.changes(),row=f.stored(),version=row.version+1;
 f.native.exec('BEGIN');
 try{
  f.native.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','fixture-cid-race-tick','tick',0,version,f.final.state.now);
  f.native.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','PRIVATE_FIXTURE_REPLACEMENT'),revision=? WHERE kind='people' AND entity_id=?").run(version,gov);
  f.native.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(version);
  f.native.exec('COMMIT');
 }catch(e){f.native.exec('ROLLBACK');throw e}
 const changed=f.changes(),old=await f.read(f.req({headers:{'X-Xile-World-Version':String(row.version)}}));
 assert.ok(changed>before);assert.equal(old.status,409);assert.deepEqual(await old.json(),{ok:false,code:'government-context-stale'});
 assert.equal(f.stats().retainedReads,0);assert.equal(f.stats().historyReads,0);assert.equal(f.changes(),changed);
 const fresh=await f.read();assert.equal(fresh.status,200);
 f.native.prepare("UPDATE society_entities SET body=json_remove(body,'$.generation') WHERE kind='people' AND entity_id=?").run(gov);
 const incomplete=f.changes(),d=await f.read();assert.equal(d.status,403);assert.equal(f.changes(),incomplete);
});

test('history source absent is unknown, not zero or a claimed pre-activation case history',async t=>{
 const f=await fixture(t,{withHistory:false}),before=f.changes(),r=await f.read(),b=await r.json();
 assert.equal(r.status,200);assert.deepEqual(b.reports.countBand,count5);assert.equal(b.closureHistory.status,'source-checked');
 assert.equal(b.closureHistory.coverageUnknown,true);assert.equal(b.closureHistory.fieldCompletedBand,null);
 assert.equal(b.closureHistory.response.p50CallToArrival,null);assert.equal(f.changes(),before);
});

test('real clock/session recheck after history read rejects late information, and clock outage is not a false zero',async t=>{
 const f=await fixture(t);
 f.afterHistory(()=>{f.native.prepare('DELETE FROM sessions WHERE user_id=?').run(gov)});
 const denied=await f.read();assert.equal(f.stats().historyReads,1);assert.equal(denied.status,403);
 assert.deepEqual(await denied.json(),{ok:false,code:'government-read-denied'});
 const g=await fixture(t);g.breakClock();
 const unavailable=await g.read();assert.equal(unavailable.status,503);
 assert.deepEqual(await unavailable.json(),{ok:false,code:'authority-unavailable'});
});

test('same-world version changes while history is read deny the entire response; corrupt history remains unknown',async t=>{
 const f=await fixture(t);
 f.afterHistory(()=>{
  const row=f.stored(),version=row.version+1;
  // An independent synthetic owner batch wins a newer world version.
  f.native.exec('BEGIN');
  try{
   f.native.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','fixture-race-tick','tick',0,version,f.final.state.now);
   f.native.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(version);
   f.native.exec('COMMIT');
  }catch(e){f.native.exec('ROLLBACK');throw e}
 });
 const stale=await f.read();assert.equal(stale.status,403);assert.equal(f.stats().historyReads,1);
 assert.deepEqual(await stale.json(),{ok:false,code:'government-read-denied'});
 f.afterHistory(null);
 // Fixture-only invalid source: retained rows remain valid and separate.
 f.native.prepare("UPDATE society_world SET body=json_set(body,'$.g10PublicSafetyClosed',NULL) WHERE singleton=1").run();
 const before=f.changes(),r=await f.read(),b=await r.json();
 assert.equal(r.status,200);assert.deepEqual(b.reports.countBand,count5);
 assert.equal(b.closureHistory.status,'source-unavailable');assert.equal(b.closureHistory.fieldCompletedBand,null);
 assert.equal(b.closureHistory.coverageUnknown,true);assert.equal(f.changes(),before);
});

test('real owner GET response is rendered by the dedicated municipal slot without exposing identity or automatic requests',async t=>{
 const f=await fixture(t),{municipalView}=await import('./world63-municipal-formal.mjs'),
  {mountMunicipalSafetySlot}=await import('../../site/city2d-g10-municipal-safety-slot.js');
 const events=new Map(),node=tag=>({tag,ownerDocument:doc,children:[],textContent:'',hidden:false,disabled:false,
  append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n}});
 const doc={hidden:false,createElement:node,addEventListener(k,v){events.set(k,v)},removeEventListener(k){events.delete(k)}};
 const root=node('fixture-slot'),all=n=>[n,...n.children.flatMap(all)],text=()=>all(root).map(n=>n.textContent).join('\n');
 let current={data:{readOnly:true,preview:false,paused:false,me:f.final.state.people[gov],worldVersion:f.final.version,now:f.final.state.now,
  visualReturnScope:f.scope,municipal:municipalView(f.final.state,gov,[0])},city:0,signedIn:true,live:true};
 let listener=null,requests=0;
 const ui=mountMunicipalSafetySlot({root,ownerEnabled:true,readWorld:()=>current,subscribeWorld:cb=>{listener=cb;return ()=>{listener=null}},
  fetchImpl:async(url,opt)=>{
   requests++;
   const headers=new Headers(opt.headers);headers.set('Cookie','__Host-xile_session='+key+gov);
   return f.read(new Request(origin+url,{method:opt.method,headers,signal:opt.signal}));
  }});
 assert.equal(requests,0);
 const btn=all(root).find(n=>n.tag==='button'&&n.textContent==='核对本市治安统计');
 assert.equal(await btn.onclick(),true);assert.equal(requests,1);
 assert.match(text(),/历史采集的现场处理完成/);assert.match(text(),/5–9/);assert.match(text(),/覆盖率未知/);
 assert.match(text(),/不能相加/);
 assert.doesNotMatch(text(),/PRIVATE_|fixture-|request_id|g10PublicSafetyClosed/);
 current={...current,live:false};listener();assert.equal(text(),'');
 ui.dispose();assert.equal(listener,null);
});
