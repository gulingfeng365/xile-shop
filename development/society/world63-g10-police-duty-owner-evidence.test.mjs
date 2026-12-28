// Native same-transaction duty credential + real shared read-only scene
// adapter from #1265. Synthetic accounts/map/clock only, no production scope.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readState,writeState} from './storage.mjs';
import {createFormalMotionEncounterRuntime} from './pop-formal-motion-encounter-runtime.mjs';
import {createFormalSceneEvidenceReader} from './world63-formal-scene-evidence.mjs';
import {createPoliceDutyEvidenceOwner,policeDutyOwnerAuthority as A,policeDutyOwnerEnabled} from './world63-g10-police-duty-owner-evidence.mjs';
import {createPoliceReturnV2,policeReturnV2Authority as R} from './world63-g10-police-return-v2.mjs';

const src=p=>readFileSync(new URL(p,import.meta.url),'utf8'),unexport=s=>s.replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
const epochId='national-initial-world.formal.v1',base=1700000000000,id='fixture-duty-officer',caller='fixture-duty-caller',cid='fixture-duty-cid';
const hash=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),b=>b.toString(16).padStart(2,'0')).join('');
const authSrc=src('./world63-auth-entry.mjs'),authStart=authSrc.indexOf('export async function authorizeWorld63('),authEnd=authSrc.indexOf('\nasync function readAdmission',authStart);
const authorize=new Function('national','unavailable','authorityError','sessionCookie','reply','hash',authSrc.slice(authStart,authEnd).replace(/^export /,'')+'\nreturn authorizeWorld63')(
 true,()=>null,()=>null,'__Host-xile_session=',(_,status)=>new Response(null,{status}),hash);
const authRead=new Function('readClock',unexport(src('./authority-read.mjs'))+'\nreturn {readAuthority,checkAuthority}')(async env=>structuredClone(env.clock));
const vis=src('./world63-visual-return.mjs'),epochStart=vis.indexOf('export async function readWorld63Epoch('),epochEnd=vis.indexOf('// Public local-storage',epochStart);
const readEpoch=new Function('valid',vis.slice(epochStart,epochEnd).replace(/^export /,'')+'\nreturn readWorld63Epoch')(n=>Number.isSafeInteger(n)&&n>=0);
const validWorld=new Function(unexport(src('./world63-boundary.mjs'))+'\nreturn validWorld63')();
const readRoleFrame=new Function('authorizeWorld63','readAuthority','checkAuthority','readState','readWorld63Epoch','dualPhaseV1','validWorld63',
 unexport(src('./world63-scene-authority.mjs'))+'\nreturn readWorld63SceneAuthority')(authorize,authRead.readAuthority,authRead.checkAuthority,readState,readEpoch,'world63-dual-phase-v1',validWorld);

const legal=src('./legal.mjs'),ls=legal.indexOf('// A call is not evidence of an offence.'),le=legal.indexOf('// Presence scopes visible scene notices;');
const help=legal.split('\n').find(l=>l.startsWith('const helpKinds='));
const jobs=src('../../site/city2d-jobs.js'),shiftMs=Number(jobs.match(/export const shiftMs=(\d+)\*3600000;/)[1])*3600000;
const address=(city,sector)=>({i:0,j:0,id:'district-'+city+'-'+sector});
const inCustody=c=>['custody','criminalHold','sentence'].includes(c?.stage);
const gates=new Function('national','column','row','coreI','coreJ','areaAt','urbanFootprint','inCustody','shiftMs','address',
 legal.slice(ls,le).replace(/^export /gm,'')+'\n'+help+'\nreturn {policeEmployee,fieldFor,sameIdentity,handleReview,handleField}')(
 true,()=>0,()=>0,0,0,()=>null,()=>null,inCustody,shiftMs,address);
const attendanceSrc=src('./attendance.mjs'),as=attendanceSrc.indexOf('const second='),ae=attendanceSrc.indexOf('function candidates(',as);
const attendance=new Function('address','frontage',attendanceSrc.slice(as,ae).replace(/^export /gm,'')+'\nreturn attendance')(address,()=>null);
const model=src('./model.mjs'),ms=model.indexOf(" case 'start':"),me=model.indexOf(" case 'pulse':",ms);
// Compile the identical original start block without running it during construction.
const originalStart=new Function('attendance','validFirm','check','s','p','current','job','spot','w',
 'let message;switch("start"){'+model.slice(ms,me)+'}return message;');
const check=(ok,msg)=>{if(!ok)throw Error(msg??'old legal rejected')};
const station={room:'district-0-1:1',x:420,y:490};
const stageSpot={room:'street',x:100,y:100};
const secret={visualCaseIdentity:{event:'fixture-kept-private'},receipt:{value:17}};
const startCommand={type:'start',request:'fixture-shift-start'};
const dispatchCommand={type:'legal',op:'dispatchCall',number:7,request:'fixture-dispatch'};
const resolveCommand={type:'legal',op:'resolveCall',number:7,request:'fixture-resolve'};
const topologyHash='a'.repeat(64);
const scope={approvalId:'fixture-motion-approval',uid:id,cid,generation:2,epochId,epochAt:base,anchorPosition:[100,100],topologyHash,targetOrdinal:1};

async function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
 CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER);
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
 CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);`);
 db.exec(src('../../database/migrations/city2d-society.sql'));
 db.exec(src('./world63-formal-motion-encounter-candidate.sql'));
 for(const u of [id,caller]){db.prepare('INSERT INTO users VALUES(?)').run(u);db.prepare('INSERT INTO bank_accounts VALUES(?,1000,0)').run(u);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(u+'-session'),u,'2099-01-01')}
 const dbapi={prepare(sql){const st=db.prepare(sql);return {bind(...a){return{async first(){return st.get(...a)??null},async all(){return {results:st.all(...a)}},async run(){return {meta:{changes:st.run(...a).changes}}}}},async first(){return st.get()??null},async all(){return {results:st.all()}},async run(){return {meta:{changes:st.run().changes}}}}}};
 const batch=async all=>{db.exec('BEGIN IMMEDIATE');try{for(const x of all)await x.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}};
 const receipts=(actor,cmd,version,worldMs)=>dbapi.prepare('INSERT INTO society_receipts VALUES(?,?,?,0,?,?)').bind(actor,cmd.request,JSON.stringify(cmd),version,worldMs);
 const firms=Array.from({length:63*12},(_,i)=>({city:Math.floor(i/12),sector:i%12,open:true,staff:[],owner:null}));firms[1].staff=[id];
 const state={format:2,now:base,tick:3,firms,npcs:[],cases:[],projects:[],people:{
 [id]:{cid,generation:2,energy:90,firm:1,role:2,privatePoliceService:structuredClone(secret)},
 [caller]:{cid:'fixture-duty-caller-cid',generation:1,policeCall:{number:7,at:base,kind:'help',subjectScope:[1,'fixture-duty-caller-cid'],location:stageSpot,review:{actor:id,actorScope:[2,cid],at:base,until:base+180000}}}
 }};
 const clock={worldMs:base,motionMs:1000,revision:2,rate:1.5,protocol:'world63-dual-phase-v1',paused:false};
 await batch([dbapi.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,1,?)").bind(epochId,base),...writeState(dbapi,state,1)]);
 const env={XILE_DB:dbapi,SOCIETY:'enabled',clock,WORLD_CLOCK:{fetch:()=>Response.json(clock)},
 WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify(scope)};
 const request=new Request('https://fixture.invalid/',{headers:{Cookie:'__Host-xile_session='+id+'-session'}});
 const map={at(x,y){return x>0&&y>0&&x<1000&&y<1000?{}:null}};
 const readMotionContext=async(_env,uid)=>({uid,actorCid:cid,actorGeneration:2,epochId,epochAt:base,
  worldVersion:db.prepare('SELECT version FROM society_world').get().version,processedMs:JSON.parse(db.prepare('SELECT body FROM society_world').get().body).now,
  worldMs:clock.worldMs,nowMs:Date.now(),topologyHash,map,clockRunning:true,source:'formal-motion-context-v1',resolveCity:()=>0});
 const scene={readFormalMotionContext:readMotionContext,formalMotionContextAuthority:Symbol('fixture'),staticMotionReleaseRuntime:{check:async(_db,q)=>q.staticMotionFence===undefined},footGait:()=>({walking:30}),blocker:()=>false,pedestrianRoadPlace:()=>null};
 const motion=createFormalMotionEncounterRuntime({appendFormalPopEvent(){throw Error('unused')}},{ensureC38GeneratedMember(){throw Error('unused')}},scene,{authorize,readAuthority:authRead.readAuthority});
 const sceneReader=createFormalSceneEvidenceReader({motionRuntime:motion,readMotionContext,authorize});
 // #1260 actual closed verifier: never call it using a test-only scene receipt.
 const walk=src('./world63-public-safety-return-walk.mjs'),ws=walk.indexOf('export function motionClock('),we=walk.indexOf('export function onReturnStreet(');
 const clocks=new Function('dualPhaseV1','natural',walk.slice(ws,we).replace(/^export /gm,'')+'\nreturn {motionClock,sameDispatch}')('world63-dual-phase-v1',n=>Number.isSafeInteger(n)&&n>=0);
 const original=unexport(src('./world63-public-safety-return.mjs'));
 const legacy=new Function('motionClock','sameDispatch','policeStation','onReturnStreet',original+'\nreturn {beginPoliceReturn,returningOnFoot,acceptPoliceReturn,policeReturnView}')(
 clocks.motionClock,clocks.sameDispatch,()=>station,()=>false);
 const returnVerifier=createPoliceReturnV2({...gates,legacy});
 const owner=createPoliceDutyEvidenceOwner({readRoleFrame,...gates,sceneReader,returnVerifier});
 const read=()=>readState(dbapi),input=(s,version,command=startCommand,spot=station)=>({request,env,s,id,version,clock:structuredClone(clock),command,spot});
 return {db,dbapi,batch,receipts,env,request,clock,read,input,motion,sceneReader,readMotionContext,owner,returnVerifier};
}
async function start(f){
 const row=await f.read(),s=row.state,input=f.input(s,row.version);
 const c=await f.owner.captureStart(input,A);assert.ok(c.ok,JSON.stringify(c));
 const x=s.people[id];originalStart(attendance,y=>y&&y.open&&!y.sealed,check,s,x,s.firms[1],{duty:'fixture'},station,x.work);
 const done=f.owner.afterStart({...input,token:c.token},A);assert.ok(done.ok,JSON.stringify(done));
 const guard=f.owner.guardOriginalStartReceipt(f.dbapi,{...input,handle:done.handle},A);assert.ok(guard);
 assert.equal(f.owner.guardOriginalStartReceipt(f.dbapi,{...input,handle:done.handle},A),null);
 x.privatePoliceService=done.nextPrivate;
 await f.batch([guard,...writeState(f.dbapi,s,row.version+1,row.previous)]);
 return f.read();
}
test('native actual authenticated role frame, original accepted start receipt + same CAS, durable existing employee only, no attendance authority',async t=>{
 const f=await fixture(t);assert.equal(policeDutyOwnerEnabled,false);
 const old=await f.read(),input=f.input(old.state,old.version);
 assert.equal((await f.owner.currentDuty(input,A)).ok,false);
 const fake=await f.owner.captureStart(input,A);assert.ok(fake.ok,JSON.stringify(fake));
 assert.equal(f.owner.afterStart({...input,token:fake.token},A).ok,false,'no original start no anchor');
 const row=await start(f),d=row.state.people[id].privatePoliceService.activeDutyV1;
 assert.equal(d.startVersion,2);assert.equal(d.startRequest,startCommand.request);assert.equal(d.cid,cid);assert.equal(d.role,2);
 assert.deepEqual(row.state.people[id].privatePoliceService.visualCaseIdentity,secret.visualCaseIdentity);
 const now=await f.owner.currentDuty(f.input(row.state,row.version),A);
 assert.ok(now.ok,JSON.stringify(now));assert.equal(now.attendanceConfirmed,false);assert.equal(now.authorizesDispatch,false);
 assert.equal((await f.owner.captureStart(f.input(row.state,row.version),A)).ok,false);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n,1);
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1000);
});
test('original receipt and same role/world/shift required; a later original start/quit or missing proof blocks old anchor',async t=>{
 const f=await fixture(t),row=await start(f),input=f.input(row.state,row.version);
 for(const mutate of [s=>{s.people[id].generation=3},s=>{s.people[id].role=3},s=>{s.people[id].work=null},
  s=>{s.people[id].privatePoliceService.activeDutyV1.startRequest='forged-start'},s=>{s.firms[1].staff=[]}]){
  const s=structuredClone(row.state);mutate(s);
  assert.equal((await f.owner.currentDuty(f.input(s,row.version),A)).ok,false);
 }
 assert.equal((await f.owner.currentDuty({...input,request:new Request('https://fixture.invalid/')},A)).ok,false);
 f.db.prepare('DELETE FROM society_receipts WHERE actor=? AND request_id=?').run(id,startCommand.request);
 assert.equal((await f.owner.currentDuty(input,A)).ok,false);
});
test('actual shared #1265 approved-test receipt verifies but cannot authorize original dispatch/resolve or #1260 return, missing indoor stays closed',async t=>{
 const f=await fixture(t),row=await start(f),s=row.state;
 f.clock.worldMs=base+10;f.clock.motionMs+=10;s.now=f.clock.worldMs;
 gates.handleReview(s,id,dispatchCommand,station,check,true);
 await f.batch([f.receipts(id,dispatchCommand,3,s.now),...writeState(f.dbapi,s,3,row.previous)]);
 const ready=await f.read(),before=f.db.prepare('SELECT total_changes() n').get().n;
 assert.equal((await f.owner.stageEvidence(f.input(ready.state,ready.version,dispatchCommand,station),'dispatchCall',A)).code,'formal-indoor-scene-proof-unavailable');
 const departure={type:'legal',op:'departCall',number:7,request:'fixture-depart'};
 assert.equal((await f.owner.stageEvidence(f.input(ready.state,ready.version,departure,stageSpot),'departCall',A)).code,'current-motion-proof-unavailable');
 assert.equal(f.db.prepare('SELECT total_changes() n').get().n,before);
 const initialized=await f.motion.initializeFormalPlayerMotion(f.env,{uid:id,requestId:'fixture-anchor'},await f.readMotionContext(f.env,id),
  {readApprovedAnchor:async a=>({...a,kind:'approved-test-anchor',receiptId:scope.approvalId,position:scope.anchorPosition,topologyHash})},f.motion.formalMotionEncounterAuthority);
 assert.ok(initialized.ok,JSON.stringify(initialized));
 const proof=await f.sceneReader.readOwnStreetEvidence(f.request,f.env);assert.ok(proof);
 assert.equal(await f.sceneReader.verifyEvidence(proof,f.request,f.env),true);assert.equal(proof.formalMutationEligible,false);
 // Each consumer checks the shared reader's actual 2s TTL. Reacquire via
 // an existing original stationary receipt rather than assuming it survives
 // the preceding canonical role reads (slow runtimes legitimately expire).
 const renew=async requestId=>{
  await new Promise(r=>setTimeout(r,5));
  const head=f.db.prepare("SELECT seq FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?").get(id);
  const held=await f.motion.stepFormalPlayerMotion(f.env,id,{requestId,expectedSeq:head.seq,direction:'hold'},await f.readMotionContext(f.env,id),f.motion.formalMotionEncounterAuthority);
  assert.ok(held.ok,JSON.stringify(held));
 };
 await renew('fixture-stationary-before-depart-check');
 const one=await f.owner.stageEvidence(f.input(ready.state,ready.version,departure,stageSpot),'departCall',A);
 assert.equal(one.ok,false);assert.ok(['motion-test-only-no-owner-lease','current-motion-proof-unavailable'].includes(one.code),JSON.stringify(one));
 await renew('fixture-stationary-before-resolve-check');
 const two=await f.owner.captureReturn(f.input(ready.state,ready.version,resolveCommand,stageSpot),A);
 assert.equal(two.ok,false);assert.ok(['motion-test-only-no-owner-lease','current-motion-proof-unavailable'].includes(two.code),JSON.stringify(two));
 assert.equal(await f.owner.returnStreetAttendance(f.input(ready.state,ready.version,{type:'pulse',request:'fixture-pulse'},stageSpot),A),false);
 const diff=f.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n;
 assert.equal(diff,2,'only real fixture start and original dispatch receipts, not a new formal action');
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1000);
});

test('actual original fixture dispatch/depart/arrival/resolve and #1260 pending anchor bind to same durable start and resolve receipt; absent shared motion/indoor authority still blocks',async t=>{
 const f=await fixture(t);let row=await start(f);
 const advance=async(cmd,op,spot)=>{
  f.clock.worldMs+=10;f.clock.motionMs+=10;row.state.now=f.clock.worldMs;
  if(op==='dispatchCall')gates.handleReview(row.state,id,cmd,spot,check,true);
  else gates.handleField(row.state,id,cmd,spot,check,true,f.clock);
  await f.batch([f.receipts(id,cmd,row.version+1,row.state.now),...writeState(f.dbapi,row.state,row.version+1,row.previous)]);
  row=await f.read();
 };
 await advance(dispatchCommand,'dispatchCall',station);
 await advance({type:'legal',op:'departCall',number:7,request:'fixture-depart-original'},'departCall',stageSpot);
 await advance({type:'legal',op:'arriveCall',number:7,request:'fixture-arrive-original'},'arriveCall',stageSpot);
 f.clock.worldMs+=10;f.clock.motionMs+=10;row.state.now=f.clock.worldMs;
 const worldKey=epochId+':'+base;
 const q={s:row.state,id,worldKey,command:resolveCommand,clock:structuredClone(f.clock),spot:stageSpot};
 // Isolated #1260 original verifier, not a claim the current shared reader
 // has a formal lease. Exact original legal reducer below is fixture-only.
 const cap=f.returnVerifier.capture(q,R);assert.ok(cap.ok);
 gates.handleField(row.state,id,resolveCommand,stageSpot,check,true,f.clock);
 const resolved=f.returnVerifier.afterResolve({...q,token:cap.token},R);assert.ok(resolved.ok);
 const shift=row.state.people[id].privatePoliceService.activeDutyV1;
 row.state.people[id].work.policeReturn={...resolved.anchor,dutyStartRequest:shift.startRequest,dutyStartVersion:shift.startVersion};
 await f.batch([f.receipts(id,resolveCommand,row.version+1,row.state.now),...writeState(f.dbapi,row.state,row.version+1,row.previous)]);
 row=await f.read();
 const args=f.input(row.state,row.version,{type:'pulse',request:'fixture-return-original'},stageSpot);
 assert.equal((await f.owner.stageEvidence(args,'returnStreet',A)).code,'current-motion-proof-unavailable');
 assert.equal((await f.owner.completeReturn({...args,spot:station},A)).code,'formal-indoor-scene-proof-unavailable');
 const wrong=structuredClone(row.state);wrong.people[id].work.policeReturn.dutyStartVersion=1;
 assert.equal((await f.owner.completeReturn(f.input(wrong,row.version,args.command,station),A)).code,'resolve-receipt-unproven');
 f.db.prepare('DELETE FROM society_receipts WHERE actor=? AND request_id=?').run(id,resolveCommand.request);
 assert.equal((await f.owner.completeReturn({...args,spot:station},A)).code,'resolve-receipt-unproven');
 assert.ok(row.state.people[id].work.policeReturn);assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1000);
});

test('native original start CAS rejects changed stored role and stale sibling data before original receipt touches state',async t=>{
 const f=await fixture(t),row=await f.read(),s=row.state,input=f.input(s,row.version);
 const cap=await f.owner.captureStart(input,A);assert.ok(cap.ok);
 const x=s.people[id];originalStart(attendance,y=>y&&y.open&&!y.sealed,check,s,x,s.firms[1],{duty:'fixture'},station,x.work);
 const done=f.owner.afterStart({...input,token:cap.token},A);assert.ok(done.ok);
 const guard=f.owner.guardOriginalStartReceipt(f.dbapi,{...input,handle:done.handle},A);assert.ok(guard);
 x.privatePoliceService=done.nextPrivate;
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE kind='people' AND entity_id=?").run(id);
 await assert.rejects(()=>f.batch([guard,...writeState(f.dbapi,s,2,row.previous)]),/society_conflict/);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n,0);
 assert.equal(f.db.prepare('SELECT version FROM society_world').get().version,1);
 const current=await f.read();assert.equal(current.state.people[id].generation,3);
 assert.equal(current.state.people[id].privatePoliceService.activeDutyV1,undefined);
 assert.deepEqual(current.state.people[id].privatePoliceService.visualCaseIdentity,secret.visualCaseIdentity);
 const second=await fixture(t),fresh=await second.read(),i2=second.input(fresh.state,fresh.version);
 const c2=await second.owner.captureStart(i2,A);assert.ok(c2.ok);
 const x2=fresh.state.people[id];originalStart(attendance,y=>y&&y.open&&!y.sealed,check,fresh.state,x2,fresh.state.firms[1],{duty:'fixture'},station,x2.work);
 const d2=second.owner.afterStart({...i2,token:c2.token},A);assert.ok(d2.ok);
 const g2=second.owner.guardOriginalStartReceipt(second.dbapi,{...i2,handle:d2.handle},A);assert.ok(g2);
 x2.privatePoliceService=d2.nextPrivate;
 second.db.prepare("UPDATE society_entities SET body=json_set(body,'$.privatePoliceService.receipt.value',99) WHERE kind='people' AND entity_id=?").run(id);
 await assert.rejects(()=>second.batch([g2,...writeState(second.dbapi,fresh.state,2,fresh.previous)]),/society_conflict/);
 const unchanged=await second.read();assert.equal(unchanged.state.people[id].privatePoliceService.receipt.value,99);
 assert.equal(unchanged.state.people[id].privatePoliceService.activeDutyV1,undefined);
 assert.equal(second.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n,0);
});
test('same-world latest accepted shift receipt fence rejects an old anchor after a subsequent original-type receipt even if a stale body still matches the old role',async t=>{
 const f=await fixture(t),row=await start(f);
 // Synthetic stale state/receipt fixture: an original zero-delta start/quit
 // type is later than this private anchor. It must not renew old authority.
 const later={type:'quit',request:'fixture-later-quit'};
 await f.batch([f.receipts(id,later,3,row.state.now),...writeState(f.dbapi,row.state,3,row.previous)]);
 const current=await f.read();
 assert.equal((await f.owner.currentDuty(f.input(current.state,current.version),A)).code,'start-receipt-unproven');
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1000);
});
