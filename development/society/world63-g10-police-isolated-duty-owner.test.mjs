// Native same-transaction duty credential + real shared read-only scene
// adapter from #1265. Synthetic accounts/map/clock only, no production scope.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readState,writeState} from './storage.mjs';
import {createFormalMotionEncounterRuntime} from './pop-formal-motion-encounter-runtime.mjs';
import {createFormalSceneEvidenceReader} from './world63-formal-scene-evidence.mjs';
import {createIsolatedFormalInteriorOwner,prepareIsolatedInteriorMigration,isolatedInteriorAuthority as I} from './world63-formal-interior-owner-candidate.mjs';
import {createIsolatedPoliceDutyOwner,isolatedPoliceDutyAuthority as P} from './world63-g10-police-isolated-duty-owner.mjs';
import {region,simulate,column,row as gridRow} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreI,coreJ,national} from '../../site/city2d-grid.js';
import {address as mapAddress,frontage as mapFrontage,jobAt} from '../../site/city2d-jobs.js';
import {areaAt} from '../../site/city2d-atlas.js';
import {urbanFootprint} from '../../site/city2d-nation.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
import * as actualLegacy from './world63-public-safety-return.mjs';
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
const help=legal.slice(legal.indexOf('const helpKinds='),legal.indexOf('export function legalAction('));
const jobs=src('../../site/city2d-jobs.js'),shiftMs=Number(jobs.match(/export const shiftMs=(\d+)\*3600000;/)[1])*3600000;
const address=mapAddress;
const inCustody=c=>['custody','criminalHold','sentence'].includes(c?.stage);
const gates=new Function('national','column','row','coreI','coreJ','areaAt','urbanFootprint','inCustody','shiftMs','address',
 legal.slice(ls,le).replace(/^export /gm,'')+'\n'+help+'\nreturn {policeEmployee,fieldFor,sameIdentity,handleReview,handleField,recordPoliceCall,deskCity}')(
 national,column,gridRow,coreI,coreJ,areaAt,urbanFootprint,inCustody,shiftMs,address);
const attendanceSrc=src('./attendance.mjs'),as=attendanceSrc.indexOf('const second='),ae=attendanceSrc.indexOf('function candidates(',as);
const attendance=new Function('address','frontage',attendanceSrc.slice(as,ae).replace(/^export /gm,'')+'\nreturn attendance')(address,mapFrontage);
const model=src('./model.mjs'),ms=model.indexOf(" case 'start':"),me=model.indexOf(" case 'pulse':",ms);
// Compile the identical original start block without running it during construction.
const originalStart=new Function('attendance','validFirm','check','s','p','current','job','spot','w',
 'let message;switch("start"){'+model.slice(ms,me)+'}return message;');
const check=(ok,msg)=>{if(!ok)throw Error(msg??'old legal rejected')};
const map=expand(region(simulate(0)),0,()=>{}),space=workplaceSpace(map,'district-0-1',1),station={room:space.room,x:space.landing[0],y:space.landing[1]};
const MARK='isolated-formal-interior-owner-v1',PMARK='isolated-police-duty-owner-v1',delay=ms=>new Promise(r=>setTimeout(r,ms));
const stageSpot={room:'street',x:space.entrance.approach[0],y:space.entrance.approach[1]};
const secret={visualCaseIdentity:{event:'fixture-kept-private'},receipt:{value:17}};
const startCommand={type:'start',request:'fixture-shift-start'};
const dispatchCommand={type:'legal',op:'dispatchCall',number:1,request:'fixture-dispatch'};
const resolveCommand={type:'legal',op:'resolveCall',number:1,request:'fixture-resolve'};
const topologyHash='a'.repeat(64);
const scope={approvalId:'fixture-motion-approval',uid:id,cid,generation:2,epochId,epochAt:base,anchorPosition:space.entrance.approach,topologyHash,targetOrdinal:1};


const pulseStart=model.indexOf(" case 'pulse':"),pulseEnd=model.indexOf(" case 'backup':",pulseStart);
const originalPulse=new Function('check','period','s','p','w','spot','switchDummy',
 'switch("pulse"){'+model.slice(pulseStart,pulseEnd)+'}');

async function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
 CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,source_kind TEXT,cid TEXT,generation INTEGER,revision INTEGER,current_json TEXT,PRIMARY KEY(epoch_id,epoch_at,ordinal));
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
 CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);`);
 sql.exec(src('../../database/migrations/city2d-society.sql'));sql.exec(src('./world63-formal-motion-encounter-candidate.sql'));
 const g=sql.prepare("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'").get().sql;
 const migration=await prepareIsolatedInteriorMigration(g,await hash(g),I);
 sql.exec('BEGIN');for(const d of migration.ddl)sql.exec(d);sql.exec('COMMIT');
 for(const u of [id,caller]){sql.prepare('INSERT INTO users VALUES(?)').run(u);sql.prepare('INSERT INTO bank_accounts VALUES(?,1000,0)').run(u);sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(u+'-session'),u,'2099-01-01')}
 const stmt=(s,args=[])=>{const t=sql.prepare(s);return {sql:s,args,async first(){return t.get(...args)??null},async all(){return {results:t.all(...args)}},async run(){return {meta:{changes:t.run(...args).changes}}}}};
 const db={prepare(s){return {bind:(...a)=>stmt(s,a),...stmt(s)}},async batch(rows){sql.exec('BEGIN IMMEDIATE');try{const results=[];for(const r of rows)results.push(await r.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
 const firms=Array.from({length:63*12},(_,i)=>({city:Math.floor(i/12),sector:i%12,open:true,staff:[],owner:null}));firms[1].staff=[id];
 const state={format:2,now:base,tick:3,firms,npcs:[],cases:[],projects:[],people:{
 [id]:{cid,generation:2,energy:90,health:100,firm:1,role:0,privatePoliceService:structuredClone(secret)},
 [caller]:{cid:'fixture-duty-caller-cid',generation:1,health:100}}};
 await db.batch([db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,1,?)").bind(epochId,base),...writeState(db,state,1)]);
 let row=await readState(db);const call={type:'legal',op:'call',kind:'help',request:'fixture-existing-help'};
 gates.recordPoliceCall(row.state,caller,row.state.people[caller],call,stageSpot,check,true);
 assert.equal(row.state.people[caller].policeCall.number,1);assert.ok(gates.deskCity(stageSpot)===0);
 await db.batch([db.prepare('INSERT INTO society_receipts VALUES(?,?,?,0,2,?)').bind(caller,call.request,JSON.stringify(call),base),...writeState(db,row.state,2,row.previous)]);
 const origin=Date.now(),clock={worldMs:base,motionMs:1000,revision:2,rate:1.5,protocol:'world63-dual-phase-v1',paused:false};
 const tick=()=>{const d=Date.now()-origin;clock.worldMs=base+Math.floor(d*1.5);clock.motionMs=1000+d;};
 const env={XILE_DB:db,SOCIETY:'enabled',clock,WORLD_CLOCK:{fetch:()=>Response.json(clock)},WORLD63_FORMAL_INTERIOR_FIXTURE:MARK,WORLD63_ISOLATED_POLICE_DUTY_FIXTURE:PMARK};
 const request=new Request('https://fixture.invalid/',{headers:{Cookie:'__Host-xile_session='+id+'-session'}}),other=new Request('https://fixture.invalid/',{headers:{Cookie:'__Host-xile_session='+caller+'-session'}});
 const staticMapRevision='b'.repeat(64),subject={kind:'player',key:id,cid,generation:2,originReceipt:'fixture-verified-arrival-source'};
 const anchor=space.entrance.approach;
 sql.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,base,'player',id,cid,2,'fixture-arrival-anchor',-1,'verified-arrival-anchor',2,base,Date.now()-150,topologyHash,...anchor,...anchor,subject.originReceipt,'1'.repeat(64));
 const motionContext=async(_env,uid)=>({uid,actorCid:cid,actorGeneration:2,epochId,epochAt:base,worldVersion:sql.prepare('SELECT version FROM society_world').get().version,
  processedMs:JSON.parse(sql.prepare('SELECT body FROM society_world').get().body).now,worldMs:clock.worldMs,nowMs:Date.now(),topologyHash,staticMapRevision,map,
  clockRunning:true,source:'formal-motion-context-v2',resolveCity:pt=>gates.deskCity({room:'street',x:pt[0],y:pt[1]})});
 const scene={readFormalMotionContext:motionContext,formalMotionContextAuthority:Symbol('isolated context'),staticMotionReleaseRuntime:{check:async(_db,q)=>q.staticMapRevision===staticMapRevision},
  footGait:()=>({walking:30}),blocker,pedestrianRoadPlace};
 const motion=createFormalMotionEncounterRuntime({appendFormalPopEvent(){throw Error('unused')}},{ensureC38GeneratedMember(){throw Error('unused')}},scene,{authorize,readAuthority:authRead.readAuthority});
 const testReader=createFormalSceneEvidenceReader({motionRuntime:motion,readMotionContext:motionContext,authorize});
 const readVenueAssignment=async({subject,context,roleRevision,plotId})=>{
  const e=sql.prepare("SELECT body,revision FROM society_entities WHERE kind='people' AND entity_id=?").get(subject.key),p=JSON.parse(e.body);
  const firm=JSON.parse(sql.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(String(p.firm)).body);
  return {scope:MARK,active:firm.staff.includes(subject.key)&&firm.open===true&&firm.sector===1&&p.firm===1&&p.role===0&&e.revision===roleRevision,
   assignmentReceipt:'fixture-existing-roster-role',roleKey:'base:'+p.role,cid:p.cid,generation:p.generation,worldVersion:context.worldVersion,roleRevision:e.revision,plotId};
 };
 const interior=createIsolatedFormalInteriorOwner({env,db,authority:I,approveSubjects:[subject],authorize,schedulerCapability:Symbol('fixture scheduler'),
  readCurrentContext:async(_env,s)=>({...await motionContext(_env,s.key),subjectKind:s.kind,subjectKey:s.key}),
  readPhysicalScene:async({context})=>({scope:MARK,complete:true,receipt:'fixture-current-complete-scene',epochId,epochAt:base,worldVersion:context.worldVersion,
   topologyHash,staticMapRevision,realMs:Date.now(),others:[]}),readVenueAssignment});
 assert.ok(interior);
 const ret=createPoliceReturnV2({...gates,legacy:actualLegacy});
 const duty=createPoliceDutyEvidenceOwner({readRoleFrame,...gates,sceneReader:testReader,returnVerifier:ret});
 const bridge=createIsolatedPoliceDutyOwner({env,db,authority:P,authorize,readRoleFrame,readState,writeState,readMotionContext:motionContext,motionRuntime:motion,interiorOwner:interior,dutyOwner:duty,returnVerifier:ret,
  policeEmployee:gates.policeEmployee,fieldFor:gates.fieldFor,
  startReducer(s,uid,command,spot){const p=s.people[uid];originalStart(attendance,y=>y&&y.open&&!y.sealed,check,s,p,s.firms[p.firm],jobAt(s.firms[p.firm],p.role),spot,p.work)},
  reviewReducer:(s,uid,c,spot)=>gates.handleReview(s,uid,c,spot,check,true),
  fieldReducer:(s,uid,c,spot,clk)=>gates.handleField(s,uid,c,spot,check,true,clk),
  pulseReducer:(s,uid,_c,spot)=>{const p=s.people[uid];originalPulse(check,shiftMs,s,p,p.work,spot)}});
 assert.ok(bridge);let serial=0;
 const head=()=>sql.prepare("SELECT * FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?").get(id);
 const actScene=async(op,target)=>{tick();return interior.act(request,env,{op,requestId:'isolated-motion-'+(++serial),expectedSeq:head().seq,plotId:space.plotId,...(target===undefined?{}:{target})})};
 const okScene=async(op,target)=>{const x=await actScene(op,target);assert.ok(x.ok,JSON.stringify({op,target,x}));return x};
 async function sceneMove(op,target){
  await delay(1300);let v=await actScene(op,target);
  if(v.code==='fresh-hold-required'){await okScene('hold');await delay(1100);v=await actScene(op,target)}
  assert.ok(v.ok,JSON.stringify({op,target,v}));return v;
 }
 const stationId=space.room+'/base-0';
 async function walkInside(target){
  const dest=target==='exit'?space.landing:space.stations.find(s=>s.id===target).position;
  for(let i=0;i<36;i++){
   const v=await sceneMove('walk',target);
   if(v.position[0]===dest[0]&&v.position[1]===dest[1])return v;
  }throw Error('actual room path not converged');
 }
 async function freshLease(){
  await delay(150);await okScene('lease',stationId);
 }
 async function exitStation(){
  await delay(150);await okScene('release');await walkInside('exit');await delay(150);return okScene('exit');
 }
 async function enterStation(){
  for(let i=0;i<8;i++){
   const h=head();if(h.x===space.entrance.position[0]&&h.y===space.entrance.position[1])break;
   await sceneMove('street-walk');
  }
  await delay(150);await okScene('enter');await walkInside(stationId);await freshLease();
 }
 async function outsideStep(direction,wait=800){
  await delay(wait);tick();let h=head();
  let v=await motion.stepFormalPlayerMotion(env,id,{requestId:'isolated-road-'+(++serial),expectedSeq:h.seq,direction},await motionContext(env,id),motion.formalMotionEncounterAuthority);
  if(v.code==='hold-required'){tick();h=head();const held=await motion.stepFormalPlayerMotion(env,id,{requestId:'isolated-road-'+(++serial),expectedSeq:h.seq,direction:'hold'},await motionContext(env,id),motion.formalMotionEncounterAuthority);assert.ok(held.ok,JSON.stringify(held));await delay(wait);tick();h=head();v=await motion.stepFormalPlayerMotion(env,id,{requestId:'isolated-road-'+(++serial),expectedSeq:h.seq,direction},await motionContext(env,id),motion.formalMotionEncounterAuthority)}
  assert.ok(v.ok,JSON.stringify({direction,v}));return v;
 }
 const callBridge=async(command,req=request,next=env)=>{tick();return bridge.act(req,next,command)};
 const okBridge=async(command)=>{const result=await callBridge(command);assert.equal(result.ok,true,JSON.stringify({stage:command.op??command.type,result}));return result};
 return {sql,db,request,other,env,bridge,interior,ret,head,tick,clock,actScene,okScene,sceneMove,enterStation,exitStation,freshLease,walkInside,outsideStep,callBridge,okBridge,stationId};
}
test('native actual mapped police station, original legal shift→review→dispatch→exit→actual street walk→arrive→resolve→actual same station return + exact zero-delta CAS', {timeout:180000},async t=>{
 assert.ok(space?.stations.some(s=>s.id===space.room+'/base-0'));
 const f=await fixture(t),before=()=>f.sql.prepare('SELECT count(*) n FROM society_receipts').get().n;
 assert.equal((await f.callBridge(startCommand)).ok,false,'unproven anchor is not indoor arrival');
 const n0=before();assert.equal(n0,2);
 await f.enterStation();
 assert.equal((await f.callBridge(startCommand,f.other)).ok,false,'other identity cannot claim');assert.equal(before(),n0);
 let leased=await f.interior.readOwnEvidence(f.request,f.env);assert.ok(leased);assert.equal(leased.formalMutationEligible,false);assert.equal(await f.interior.verifyIsolatedEvidence(leased,f.env),true);
 await f.okBridge(startCommand);
 assert.equal(await f.interior.verifyIsolatedEvidence(leased,f.env),false,'old lease invalid after original world commit');
 const review={type:'legal',op:'reviewCall',number:1,request:'fixture-review'};
 assert.equal((await f.callBridge(review)).ok,false,'stale lease cannot review');
 await delay(150);await f.okScene('release');await f.freshLease();await f.okBridge(review);
 await delay(150);await f.okScene('release');await f.freshLease();await f.okBridge(dispatchCommand);
 assert.equal((await f.callBridge({type:'legal',op:'departCall',number:1,request:'fixture-depart'})).ok,false,'no actual departure while inside');
 await f.exitStation();await f.okBridge({type:'legal',op:'departCall',number:1,request:'fixture-depart'});
 assert.equal((await f.callBridge({type:'legal',op:'arriveCall',number:1,request:'fixture-arrive'})).ok,false,'no actual street walk');
 // Select a real continuous sidewalk; an outward crossing can run into
 // a road edge. Check the existing actual map, then let the original motion
 // owner independently verify the same collision-aware street walk.
 const door=space.entrance.position,legalPoint=p=>{const tile=map.at(...p);return tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(tile,...p)!=='road'};
 const direction=Object.entries({east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]}).find(([,d])=>Array.from({length:110},(_,i)=>i+1).every(i=>legalPoint([door[0]+d[0]*i,door[1]+d[1]*i])))?.[0];
 assert.ok(direction,'actual same-site sidewalk route');
 await f.outsideStep(direction,900);await f.outsideStep(direction,900);
 await f.okBridge({type:'legal',op:'arriveCall',number:1,request:'fixture-arrive'});
 // Read fresh actual stationary receipt if necessary; original travel already completed.
 await f.outsideStep('hold',150);await f.okBridge(resolveCommand);
 const state=await readState(f.db);assert.equal(state.state.people[caller].policeCall.dispatch.resolvedAt,state.state.now);
 assert.ok(state.state.people[id].work.policeReturn);assert.equal((await f.callBridge({type:'pulse',request:'fixture-return'})).ok,false,'cannot return from street');
 await f.enterStation();await f.okBridge({type:'pulse',request:'fixture-return'});
 const after=await readState(f.db),p=after.state.people[id];
 assert.equal(p.work.policeReturn,undefined);assert.equal(p.privatePoliceService.isolatedFieldV1.stage,'returned');
 assert.equal(p.privatePoliceService.lastReturnV2.number,1);
 assert.deepEqual(p.privatePoliceService.visualCaseIdentity,secret.visualCaseIdentity);assert.deepEqual(p.privatePoliceService.receipt,secret.receipt);
 const view=await f.ret.view(f.db,{s:after.state,id,worldKey:epochId+':'+base,version:after.version},R);
 assert.equal(view.returnReceipt.stage,'returned');assert.ok(view.returnReceipt.streetSamples>=2);assert.equal(view.returnReceipt.payable,false);
 assert.doesNotMatch(JSON.stringify(view),/fixture-|scope|proof|resolution|policeTrace|motionMs/);
 const receipts=f.sql.prepare('SELECT count(*) n,sum(delta) delta FROM society_receipts WHERE actor=?').get(id);
 assert.equal(receipts.n,7);assert.equal(receipts.delta,0);assert.equal(f.sql.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1000);
 assert.equal((await f.callBridge({type:'pulse',request:'fixture-return'})).ok,false);assert.equal(f.sql.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n,7);
 assert.equal((await f.callBridge({type:'pulse',request:'fixture-other-return'},f.request,{...f.env})).ok,false);
});
