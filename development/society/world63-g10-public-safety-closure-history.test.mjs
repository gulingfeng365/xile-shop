import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
process.env.CITY_NATIONAL='1';
const {legalAction}=await import('./legal.mjs');
const {readState,writeState}=await import('./storage.mjs');
const {existingWorld63}=await import('./world63-boundary.mjs');
const {address}=await import('../../site/city2d-jobs.js');
const {streetTop}=await import('../../site/city2d-grid.js');
const {publicSafetyStatisticsAuthority:R,readPublicSafetyStatistics:retained}=await import('./world63-g10-public-safety-statistics.mjs');
const {publicSafetyClosureCommitAuthority:A,beginPublicSafetyClosure:begin,stagePublicSafetyClosure:stage,
 readCapturedPublicSafetyClosures:read}=await import('./world63-g10-public-safety-closure-history.mjs');

const epoch=1700000000000,MIN=60000,field='g10PublicSafetyClosed';
const schema=await readFile(new URL('../../database/migrations/city2d-society.sql',import.meta.url),'utf8');
const check=(yes,msg)=>{if(!yes)throw new Error(msg||'denied')};
const street=city=>{const a=address(city,1);return {room:'street',x:a.i*840+40,y:streetTop(a.j)+40}};
const station=city=>({room:address(city,1).id+':1'});
const actor=city=>'fixture-officer-'+city;
const caller=city=>'fixture-caller-'+city;
const count5={lower:5,upper:9};
const gate='owner-approved-receipt-cas-v1';

async function fixture(t,{legacy=false}={}){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 // Execute the unmodified repository schema, including its original guard
 // and bank trigger. Minimal synthetic parent tables satisfy its references.
 sql.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,frozen INTEGER,deposit INTEGER);');
 sql.exec(schema);
 sql.exec("INSERT INTO users VALUES('synthetic-bank-check'); INSERT INTO bank_accounts VALUES('synthetic-bank-check',0,100);");
 let reads=0,requestSeq=0;
 const db={prepare(source){
  const st=sql.prepare(source);let args=[];
  return {bind(...x){args=x;return this},first:async()=>{reads++;return st.get(...args)??null},
   all:async()=>{reads++;return {success:true,results:st.all(...args)}},run:()=>st.run(...args)}
 }};
 const env={SOCIETY:'enabled',[existingWorld63]:true,WORLD63_G10_FIELD_CLOSURE_HISTORY:gate,XILE_DB:db};
 const s={format:2,now:epoch,policeDeskSeq:0,people:Object.create(null),firms:Array.from({length:63*12},(_,i)=>({city:Math.floor(i/12),sector:i%12,staff:[]})),
  npcs:[],cases:[],projects:[],unrelatedWorldMarker:{keep:'ORIGINAL_NON_POLICE_FIELD'}};
 for(const city of [0,1]){
  s.firms[city*12+1]={city,sector:1,open:true,owner:null,staff:[actor(city)]};
  s.people[actor(city)]={firm:city*12+1,role:0,cid:'PRIVATE_OFFICER_CID_'+city,generation:2,
    work:{done:false,elapsed:100,last:epoch,offSite:false},privatePoliceService:{trace:'PRIVATE_TRACE_SENTINEL'}};
  s.people[caller(city)]={cid:'PRIVATE_CALLER_CID_'+city,generation:3};
 }
 if(legacy){delete s.people[caller(0)].generation;delete s.people[caller(0)].cid;}
 const pending=(row,who,command)=>({actor:who,request_id:command.request,command:JSON.stringify(command),
  delta:0,version:row.version+1,world_ms:row.state.now});
 function commit(row,r,{failAfter=false}={}){
  // Same first INSERT and writeState() statement order as processWorld.
  const b=[db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind(r.actor,r.request_id,r.command,r.delta,r.version,r.world_ms),...writeState(db,row.state,r.version,row.previous)];
  sql.exec('BEGIN');
  try{for(const st of b)st.run();if(failAfter)throw new Error('fixture transaction aborted');sql.exec('COMMIT')}
  catch(e){sql.exec('ROLLBACK');throw e}
 }
 commit({state:s,version:0,previous:new Map()},{actor:'',request_id:'national-initial-world.formal.v1',
  command:'initial-national-world',delta:0,version:1,world_ms:epoch});
 const v1=await readState(db);
 commit(v1,{actor:'',request_id:'national-initial-world.formal.v2',command:'initial-national-world',delta:0,version:2,world_ms:epoch});
 const makeCommand=(op,number,kind='help')=>({type:'legal',op,kind,...(number==null?{}:{number}),request:'fixture-'+String(++requestSeq).padStart(6,'0')});
 function apply(row,who,command,spot){
  const v=row.state,p=v.people[who];
  if(p.work)p.work.last=v.now;
  return legalAction(v,who,p,command,spot,[],check,()=>{},true,{protocol:'world63-dual-phase-v1',motionMs:v.now-epoch,revision:1});
 }
 async function run(city,op,delay=MIN,{who=op==='call'?caller(city):actor(city),spot=['reviewCall','dispatchCall','finishCallReview'].includes(op)?station(city):street(city),
  command:provided}={}){
  const row=await readState(db),old=row.state.people[caller(city)].policeCall;
  const command=provided??makeCommand(op,op==='call'?null:old?.number);
  row.state.now+=delay;
  apply(row,who,command,spot);
  const r=pending(row,who,command);commit(row,r);
  return {row,command,r};
 }
 async function arrived(city=0,{wait=2*MIN,ride=4*MIN}={}){
  await run(city,'call',3*MIN);await run(city,'reviewCall',wait);await run(city,'dispatchCall',MIN);
  await run(city,'departCall',MIN);await run(city,'arriveCall',ride);
  return await readState(db);
 }
 async function closureInput(city=0,command=null,opts={}){
  const row=await readState(db),who=actor(city),q=row.state.people[caller(city)].policeCall;
  command??=makeCommand('resolveCall',q.number);
  row.state.now+=MIN;row.state.people[who].work.last=row.state.now;
  const spot=street(city);
  const input={env,state:row.state,actor:who,command,previousVersion:row.version,previous:row.previous,spot,replay:false,paused:false,...opts};
  const r=pending(row,who,command);
  return {row,who,command,spot,input,r};
 }
 async function close(city=0,options={}){
  const i=await closureInput(city,null,options),token=await begin(i.input,A);
  const result=apply(i.row,i.who,i.command,i.spot);
  assert.match(result,/现场处理记录已完成/);
  const staged=stage(i.row.state,token,{pendingReceipt:i.r,posted:true,replay:false},A);
  commit(i.row,i.r);
  return {i,token,staged};
 }
 const head=()=>sql.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
 const summary=()=>JSON.parse(head().body)[field];
 return {sql,db,env,run,arrived,closureInput,apply,commit,close,makeCommand,pending,summary,head,
  changes:()=>sql.prepare('SELECT total_changes() n').get().n,reads:()=>reads,
  read:city=>read(db,{city},R),state:()=>readState(db)};
}

test('actual legal chain and original SQL CAS retain five independent closed calls across overwrite/reload',async t=>{
 const f=await fixture(t);
 for(let j=0;j<5;j++){
  await f.arrived(0);
  const r=await f.close(0);
  assert.deepEqual(r.staged,{ok:true,captured:true,staged:true});
  assert.equal(f.summary().cities['0'][0],j+1);
  assert.equal(f.summary().lastVersion,r.i.r.version);
  assert.equal(stage(r.i.row.state,r.token,{pendingReceipt:r.i.r,posted:true,replay:false},A).captured,false);
 }
 // Legal replacement of the last report does not erase the aggregate.
 await f.run(0,'call',3*MIN);
 const persisted=await f.state();
 const q=persisted.state.people[caller(0)].policeCall;
 assert.equal(q.number,6);assert.equal(q.dispatch,undefined);
 const priorStats=await retained(f.db,{city:0},R);
 assert.equal(priorStats.reports.progress.fieldCompleted,null);
 const before=f.changes(),out=await f.read(0);
 assert.equal(out.ok,true,JSON.stringify(out));assert.equal(out.coverageUnknown,true);
 assert.deepEqual(out.fieldCompletedBand,count5);assert.deepEqual(out.response.sampleBand,count5);
 assert.deepEqual(out.response.p50CallToArrival,{lowerGameMinutes:5,upperExclusiveGameMinutes:10});
 assert.deepEqual(out.response.p50DispatchToArrival,{lowerGameMinutes:5,upperExclusiveGameMinutes:10});
 assert.equal(out.snapshot.worldVersion,persisted.version);
 assert.equal(f.changes(),before);
 assert.deepEqual(persisted.state.unrelatedWorldMarker,{keep:'ORIGINAL_NON_POLICE_FIELD'});
 assert.equal(f.sql.prepare('SELECT deposit FROM bank_accounts').get().deposit,100);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM society_receipts WHERE delta!=0').get().n,0);
});

test('separate city counters, partial-history label, suppression and overflow response buckets',async t=>{
 const f=await fixture(t);
 for(let i=0;i<5;i++){
  await f.arrived(0,{wait:62*MIN,ride:MIN});assert.equal((await f.close()).staged.captured,true);
 }
 await f.arrived(1);assert.equal((await f.close(1)).staged.captured,true);
 const [zero,one,other,all]=await Promise.all([f.read(0),f.read(1),f.read(62),f.read(null)]);
 assert.deepEqual(zero.response.p50CallToArrival,{lowerGameMinutes:60,upperExclusiveGameMinutes:null});
 assert.deepEqual(zero.response.p50DispatchToArrival,{lowerGameMinutes:0,upperExclusiveGameMinutes:5});
 for(const v of [one,other]){assert.equal(v.fieldCompletedBand,null);assert.equal(v.response.p50CallToArrival,null);}
 assert.deepEqual(all.fieldCompletedBand,count5);assert.equal(all.coverageUnknown,true);
 const raw=JSON.stringify(f.summary()),projection=JSON.stringify(zero);
 for(const key of ['PRIVATE_','fixture-','request_id','actorScope','policeCall','"number"','"room"','"x"','"y"','"cid"','"receipt"']){
  assert.ok(!raw.includes(key),key);assert.ok(!projection.includes(key),key)
 }
 assert.ok(!projection.includes('cities'));assert.ok(!projection.includes('epochAt'));
 assert.deepEqual(zero.satisfaction,{status:'unknown',value:null,reason:'no-authorized-satisfaction-series'});
});

test('default closed; no historical backfill after later activation',async t=>{
 const f=await fixture(t);await f.arrived();
 const off={...f.env,WORLD63_G10_FIELD_CLOSURE_HISTORY:undefined};
 const i=await f.closureInput(0,null,{env:off});const reads=f.reads();
 assert.equal(await begin(i.input,A),null);assert.equal(await begin({...i.input,env:f.env},Symbol()),null);
 assert.equal(await begin({...i.input,env:f.env,replay:true},A),null);
 assert.equal(await begin({...i.input,env:f.env,paused:true},A),null);
 assert.equal(await begin({...i.input,env:{...f.env,SOCIETY:'sandbox'}},A),null);
 assert.equal(await begin({...i.input,env:{...f.env,[existingWorld63]:false}},A),null);
 assert.equal(f.reads(),reads);
 f.apply(i.row,i.who,i.command,i.spot);f.commit(i.row,i.r);
 assert.equal(f.summary(),undefined);assert.equal((await f.read(0)).fieldCompletedBand,null);
 await f.arrived();const later=await f.close();
 assert.equal(later.staged.captured,true);assert.equal(f.summary().cities['0'][0],1);
 assert.equal(f.summary().firstVersion,later.i.r.version);
 assert.equal((await f.read(0)).coverageUnknown,true);
});

test('a real SQLite stale CAS rejects the entire closure, and same-request retry commits once',async t=>{
 const f=await fixture(t);await f.arrived();
 const i=await f.closureInput(),token=await begin(i.input,A);assert.ok(token);
 f.apply(i.row,i.who,i.command,i.spot);
 assert.equal(stage(i.row.state,token,{pendingReceipt:i.r,posted:true,replay:false},A).captured,true);
 // Other legitimate world update wins this next version first.
 const concurrent=await f.state();concurrent.state.now=i.row.state.now;
 f.commit(concurrent,{actor:'',request_id:'fixture-conflicting-tick',command:'tick',delta:0,
  version:concurrent.version+1,world_ms:concurrent.state.now});
 assert.throws(()=>f.commit(i.row,i.r),/society_conflict/);
 assert.equal(f.summary(),undefined);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND request_id=?').get(i.who,i.command.request).n,0);
 const retry=await f.closureInput(0,i.command),fresh=await begin(retry.input,A);assert.ok(fresh);
 f.apply(retry.row,retry.who,retry.command,retry.spot);
 assert.equal(stage(retry.row.state,fresh,{pendingReceipt:retry.r,posted:true,replay:false},A).captured,true);
 f.commit(retry.row,retry.r);
 assert.equal(f.summary().cities['0'][0],1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND request_id=?').get(i.who,i.command.request).n,1);
 const replay=await f.closureInput(0,i.command,{replay:true});assert.equal(await begin(replay.input,A),null);
 assert.equal((await f.state()).state.people[caller(0)].policeCall.dispatch.resolvedAt,retry.row.state.now);
});

test('failure after the original receipt and state writes rolls back both; a lost response cannot double capture',async t=>{
 const f=await fixture(t);await f.arrived();
 const i=await f.closureInput(),token=await begin(i.input,A);assert.ok(token);
 f.apply(i.row,i.who,i.command,i.spot);assert.equal(stage(i.row.state,token,{pendingReceipt:i.r,posted:true,replay:false},A).captured,true);
 assert.throws(()=>f.commit(i.row,i.r,{failAfter:true}),/transaction aborted/);
 assert.equal(f.summary(),undefined);assert.equal((await f.state()).state.people[caller(0)].policeCall.dispatch.resolvedAt,undefined);
 const retry=await f.closureInput(0,i.command),next=await begin(retry.input,A);assert.ok(next);
 f.apply(retry.row,retry.who,retry.command,retry.spot);stage(retry.row.state,next,{pendingReceipt:retry.r,posted:true,replay:false},A);
 f.commit(retry.row,retry.r);
 // Response lost, reload same receipt: the existing worker decides replay,
 // and even a mistaken non-replay call no longer has a live assignment.
 const after=await f.closureInput(0,i.command);assert.equal(await begin(after.input,A),null);
 assert.throws(()=>f.apply(after.row,after.who,after.command,after.spot),/有效出警记录/);
 assert.equal(f.summary().cities['0'][0],1);
});

test('missing receipt, wrong raw commit snapshot and lack of CID/generation fail closed',async t=>{
 const f=await fixture(t);await f.arrived();
 let i=await f.closureInput();
 assert.equal(await begin({...i.input,previous:new Map()},A),null);
 // Tamper uncommitted report only. The original readState().previous witness
 // must reject even though the legal same-actor dispatch fields still exist.
 i.row.state.people[caller(0)].policeCall.location.x++;
 assert.equal(await begin(i.input,A),null);
 i=await f.closureInput();
 // Receipt source unavailable, not an inferred closure. Delete only isolated
 // fixture's arrival receipt; no source row or closure is manufactured.
 f.sql.prepare("DELETE FROM society_receipts WHERE json_valid(command) AND json_extract(command,'$.op')='arriveCall'").run();
 assert.equal(await begin(i.input,A),null);
 f.apply(i.row,i.who,i.command,i.spot);f.commit(i.row,i.r);
 assert.equal(f.summary(),undefined);
 const legacy=await fixture(t,{legacy:true});await legacy.arrived();
 const k=await legacy.closureInput();assert.equal(await begin(k.input,A),null);
 legacy.apply(k.row,k.who,k.command,k.spot);legacy.commit(k.row,k.r);
 assert.equal(legacy.summary(),undefined);
});

test('duplicate original stage evidence or an already committed closure receipt cannot be captured again',async t=>{
 for(const op of ['arriveCall','resolveCall']){
  const f=await fixture(t),row=await f.arrived(),q=row.state.people[caller(0)].policeCall;
  // This intentionally corrupts an isolated fixture, as if another source
  // repeated the old arrival or reopened a previously closed call. The
  // existing legal handler would never create this duplicate.
  const cmd=f.makeCommand(op,q.number);
  f.commit(row,f.pending(row,actor(0),cmd));
  const i=await f.closureInput();
  assert.equal(await begin(i.input,A),null,op);
  f.apply(i.row,i.who,i.command,i.spot);f.commit(i.row,i.r);
  assert.equal(f.summary(),undefined);
 }
});

test('a high-activity receipt source is bounded and cannot be treated as full historical coverage',async t=>{
 const f=await fixture(t);await f.arrived();
 const row=await f.state(),next=row.version+1;
 const put=f.sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 // Original trigger checks next world version for each receipt. Insert many
 // synthetic unrelated receipts in one isolated transaction and commit one
 // original world head to exercise the actor-prefix scan limit.
 f.sql.exec('BEGIN');
 try{
  for(let j=0;j<4097;j++)put.run(actor(0),'fixture-extra-'+j,'unrelated',0,next,row.state.now);
  f.sql.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(next);
  f.sql.exec('COMMIT');
 }catch(e){f.sql.exec('ROLLBACK');throw e}
 const i=await f.closureInput(),before=f.reads();
 assert.equal(await begin(i.input,A),null);
 assert.equal(f.reads()-before,2,'only formal epoch and bounded count query; no broad JSON stage search');
 f.apply(i.row,i.who,i.command,i.spot);f.commit(i.row,i.r);
 assert.equal(f.summary(),undefined);assert.equal((await f.read(0)).coverageUnknown,true);
});

test('same-generation and exact closure transition are enforced after begin',async t=>{
 const f=await fixture(t);await f.arrived();
 for(const mutate of [
  i=>i.row.state.people[caller(0)].generation++,
  i=>i.row.state.people[actor(0)].cid+='-changed',
  i=>i.row.state.people[caller(0)].policeCall.dispatch.resolvedAt++,
  i=>i.row.state.people[caller(0)].policeCall.dispatch.interruptedAt=i.row.state.now,
  i=>i.row.state.people[actor(0)].work.policeDispatch={},
  i=>i.row.state.people[actor(0)].work=null,
  i=>i.row.state.people[actor(0)].role=1,
  i=>i.row.state.people[caller(0)].policeCall.location.x+=1
 ]){
  const i=await f.closureInput(),tok=await begin(i.input,A);assert.ok(tok);
  f.apply(i.row,i.who,i.command,i.spot);mutate(i);
  assert.equal(stage(i.row.state,tok,{pendingReceipt:i.r,posted:true,replay:false},A).captured,false);
  assert.equal(i.row.state[field],undefined);
 }
 const i=await f.closureInput(),tok=await begin(i.input,A);assert.ok(tok);
 assert.equal(stage(i.row.state,tok,{pendingReceipt:i.r,posted:true,replay:false},A).captured,false,'begin alone is not an actual closure');
 assert.equal(f.summary(),undefined);
});

test('receipt match and authority are exact; no stage on changed receipt, actor, timestamp or amount',async t=>{
 const f=await fixture(t);await f.arrived();
 for(const changes of [{delta:-1},{version:99},{world_ms:epoch},{actor:'other-actor'},{request_id:'different-request'},{command:'other-command'}]){
  const i=await f.closureInput(),tok=await begin(i.input,A);assert.ok(tok);
  f.apply(i.row,i.who,i.command,i.spot);
  assert.equal(stage(i.row.state,tok,{pendingReceipt:{...i.r,...changes},posted:true,replay:false},A).captured,false);
  assert.equal(i.row.state[field],undefined)
 }
 const k=await f.closureInput(),tok=await begin(k.input,A);
 f.apply(k.row,k.who,k.command,k.spot);
 assert.deepEqual(stage(k.row.state,tok,{pendingReceipt:k.r,posted:true,replay:false},Symbol()),{ok:false,code:'forbidden'});
 assert.equal(k.row.state[field],undefined);assert.equal(f.summary(),undefined);
});

test('desk-only, release, expired and invalid scene do not become closed field response history',async t=>{
 const f=await fixture(t);
 await f.run(0,'call',3*MIN);await f.run(0,'reviewCall');await f.run(0,'finishCallReview');
 assert.equal(f.summary(),undefined);
 await f.arrived();
 let i=await f.closureInput();
 assert.equal(await begin({...i.input,spot:street(1)},A),null);
 assert.equal(await begin({...i.input,command:{...i.command,op:'releaseCall'}},A),null);
 // Release via original legal action; no closure is persisted.
 await f.run(0,'releaseCall');
 i=await f.closureInput();assert.equal(await begin(i.input,A),null);
 await f.arrived();i=await f.closureInput();
 i.row.state.now=i.row.state.people[caller(0)].policeCall.dispatch.until;
 i.row.state.people[actor(0)].work.last=i.row.state.now;
 assert.equal(await begin(i.input,A),null);assert.equal(f.summary(),undefined);
});

test('an explicit null summary is corrupt, not permission to reset a prior archive',async t=>{
 const f=await fixture(t),r=await f.state();
 r.state[field]=null;
 f.commit(r,{actor:'',request_id:'fixture-null-archive',command:'tick',delta:0,version:r.version+1,world_ms:r.state.now});
 assert.deepEqual(await f.read(0),{ok:false,code:'source-unverified'});
 await f.arrived();const i=await f.closureInput();
 assert.equal(await begin(i.input,A),null);
 f.apply(i.row,i.who,i.command,i.spot);f.commit(i.row,i.r);
 assert.equal(f.summary(),null);
});

test('unauthorized/ambiguous read and corrupted historical summary fail without exposure or repair',async t=>{
 const f=await fixture(t),n=f.reads(),changes=f.changes();
 assert.deepEqual(await read(f.db,{city:0},Symbol()),{ok:false,code:'forbidden'});
 assert.deepEqual(await read(f.db,{city:0,who:'x'},R),{ok:false,code:'invalid-area'});
 assert.deepEqual(await read(f.db,{city:63},R),{ok:false,code:'invalid-area'});
 assert.equal(f.reads(),n);assert.equal(f.changes(),changes);
 await f.arrived();await f.close();
 const row=await f.state();
 row.state[field].cities['0'][2][0]++;
 const r={actor:'',request_id:'fixture-malformed-summary',command:'tick',delta:0,version:row.version+1,world_ms:row.state.now};
 f.commit(row,r);
 assert.deepEqual(await f.read(0),{ok:false,code:'source-unverified'});
 await f.arrived();const i=await f.closureInput();assert.equal(await begin(i.input,A),null);
 f.apply(i.row,i.who,i.command,i.spot);f.commit(i.row,i.r);
 assert.equal(f.summary().cities['0'][0],1,'existing invalid summary is not silently reset or repaired');
});
