// Development-only generic timing model bound to actual R643 source spans.
// No action input is wired to the game. All fetches use hardcoded local mocks.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
// Passive diagnostics for the isolated latency probe. No request, audio,
// visual game event, targeting, simulation write, local storage or telemetry.
// A caller supplies already-observed milestones, never a raw response/body.
// Scope must be a fresh value per role/world lifetime, not a player identifier.
const number=n=>Number.isFinite(n)&&n>=0;
const outcome=new Set(['confirmed','rejected','unconfirmed']);
const gap=(a,b)=>number(a)&&number(b)&&b>=a?+(b-a).toFixed(1):null;

export function createWorld63FeedbackTrace({now,scope,queueSlowMs=300,replySlowMs=750}={}){
 if(typeof now!=='function'||typeof scope!=='function'||!number(queueSlowMs)||!number(replySlowMs))
  throw TypeError('isolated monotonic clock and scoped reader required');
 function begin(){
  const current=scope(),t0=now();
  if(current==null||!number(t0))return null;
  let local=null,sent=null,reply=null,visible=null,verdict=null,invalid=false,last=t0;
  const t=()=>{
   const next=now();if(invalid||!Object.is(scope(),current)||!number(next)||next<last){invalid=true;return null}
   last=next;return next;
  };
  return Object.freeze({
   localFeedback(){const n=t();if(n==null||local!=null)return false;local=n;return true},
   requestStarted(){const n=t();if(n==null||sent!=null||reply!=null)return false;sent=n;return true},
   observedReply(kind){
    const n=t();if(n==null||sent==null||reply!=null||!outcome.has(kind)||n<sent)return false;
    reply=n;verdict=kind;return true
   },
   confirmedReadback(){
    const n=t();if(n==null||reply==null||verdict!=='confirmed'||visible!=null||n<reply)return false;
    visible=n;return true
   },
   sample(){
    const n=t();if(n==null)return Object.freeze({phase:'scope-ended',message:''});
    const phase=visible!=null?'confirmed-readback':verdict==='confirmed'?'confirmed-not-observed':
      verdict==='rejected'?'rejected':verdict==='unconfirmed'?'unconfirmed':
      sent==null?(n-t0>=queueSlowMs?'waiting-queue-slow':'waiting-queue'):
      n-sent>=replySlowMs?'waiting-reply-slow':'waiting-reply';
    const message={
     'waiting-queue':'正在等待游戏提交。',
     'waiting-queue-slow':'同步队列繁忙，这次还未提交。请勿重复操作。',
     'waiting-reply':'已发起请求，正在等待游戏确认。',
     'waiting-reply-slow':'确认较慢，请勿重复操作。',
     'unconfirmed':'尚未确认结果，请查看游戏内记录再决定。',
     'confirmed-not-observed':'游戏已确认，等待显示同步。'
    }[phase]??'';
    return Object.freeze({phase,message,localFeedbackMs:gap(t0,local),queueMs:gap(t0,sent),replyMs:gap(sent,reply),
     confirmedReadbackMs:gap(reply,visible),totalConfirmedMs:gap(t0,visible)});
   }
  });
 }
 return Object.freeze({begin});
}


export function createVirtualTime(){
 let now=0,ordinal=0;const jobs=[];
 function after(ms,run,repeat=0){
  if(!(ms>=0)||typeof run!=='function')throw Error('invalid synthetic timer');
  jobs.push({at:now+ms,order:ordinal++,run,repeat});
 }
 const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
 return {
  now:()=>now,after,every:(ms,fn)=>after(ms,fn,ms),settle,
  delay:(ms,value)=>new Promise(r=>after(ms,()=>r(value))),
  async until(target){
   if(target<now)throw Error('non-monotonic synthetic clock');
   await settle();
   for(;;){
    jobs.sort((a,b)=>a.at-b.at||a.order-b.order);
    if(!jobs.length||jobs[0].at>target)break;
    const j=jobs.shift();now=j.at;
    if(j.repeat)after(j.repeat,j.run,j.repeat);
    j.run();await settle();
   }
   now=target;await settle();
  }
 };
}

const cue=Object.freeze({key:'fixture-opaque-social-cue',room:'isolated-room',at:1001});
function makeBrowser(time){
 const state={};
 const node={dataset:state,toggleAttribute(){},hasAttribute(){return false}};
 const doc={hidden:false,querySelector(){return null},getElementById(id){return id==='game'?node:null},addEventListener(){},
  body:{hasAttribute(){return false}}};
 return {document:doc,performance:{now:time.now},Date:{now:()=>100000+time.now()},
  AbortSignal:{timeout:ms=>Object.freeze({syntheticDeadlineMs:ms})},addEventListener(){},setInterval:(fn,ms)=>time.every(ms,fn),state};
}

function onlineSource(anchors,browser,fetchStub){
 const exact=anchors.online.replace(/^export\s+/gm,'');
 const factory=new Function('document','performance','Date','AbortSignal','addEventListener','setInterval','fetch',
  exact+'\nreturn neighborhood;');
 return factory(browser.document,browser.performance,browser.Date,browser.AbortSignal,browser.addEventListener,browser.setInterval,fetchStub);
}
function recordVisible(anchors,observed,room,stamp){
 const merge=new Function('data','online','place','now',anchors.roomMerge+'\nreturn events;');
 return merge({armorySignals:observed.fromAck}, {signals:()=>observed.fromView},room,stamp);
}

export async function peerPresenceReplay(anchors,{firstRtt=120,rtt=120,eventProducedAt=1,scopeChangesAt=null}={}){
 const clock=createVirtualTime(),browser=makeBrowser(clock);
 let life='synthetic-A',shown=null,readAt=null,lastDraw=-1;
 const transmissions=[];
 const position=()=>({room:cue.room,x:0,y:0,vehicle:false,driving:false,directing:false});
 const online=onlineSource(anchors,browser,(_endpoint,opt)=>{
  const at=clock.now();
  const index=transmissions.length;transmissions.push({at,timeout:opt.signal.syntheticDeadlineMs,method:opt.method});
  const response={nearby:[],paused:false,signals:at>=eventProducedAt?[cue]:[]};
  return clock.delay(index===0?firstRtt:rtt,{ok:true,json:async()=>response});
 })(position,()=>true,undefined,result=>{
   if(readAt==null&&result.signals.some(x=>x.key===cue.key))readAt=clock.now();
 },undefined,()=>life);
 const boot=online.refresh(),coalesced=online.refresh()===boot;
 if(scopeChangesAt!=null)clock.after(scopeChangesAt,()=>{life='synthetic-B'});
 clock.every(16,()=>{
  // A synthetic requestAnimationFrame clock at 16ms. Draw only when the
  // original ordinary overhead idle cadence is eligible, not a real FPS test.
  const t=clock.now(),slot=Math.floor(t/(1000/32));
  if(slot===lastDraw)return;
  lastDraw=slot;
  const seen=recordVisible(anchors,{fromAck:[],fromView:online.signals()},cue.room,1000+t);
  if(seen.length&&shown==null)shown=t;
 });
 const horizon=scopeChangesAt==null?Math.max(3300,firstRtt+200):Math.max(firstRtt+100,scopeChangesAt+5);
 await clock.until(horizon);
 const unique=recordVisible(anchors,{fromAck:[cue],fromView:[cue,cue]},cue.room,1000+horizon).length;
 const otherRoom=recordVisible(anchors,{fromAck:[cue],fromView:[cue]},'different-isolated-room',1000+horizon).length;
 return {eventProducedAt,readAt,firstDrawAt:shown,visitStarts:transmissions.map(x=>x.at),deadline:transmissions[0]?.timeout,
  coalesced,mergeDuplicateCount:unique,foreignRoomCount:otherRoom,diagnostic:browser.state.presenceSync};
}

function compileSocietyQueue(anchors,b){
 const inner=`const {document,performance,fetch,onRequest}=b;
 const world63ReadOnly=false,dialog={open:false},body={querySelector(){return null}},tabs={},status={};
 const ownerLease={epoch:()=>0};const sceneWakeEpoch=0,sceneAsleep=false;
 let sceneWakePending=false,visualReturnPending=true,busy=false,reading=false,pending=null;
 const commandQueue=[],ownerEquipmentRead={pump(){}},strideSync={pump(){return false}};
 const readSceneOnWake=()=>{};const towns=[0,1,2,3],endpoint='https://isolated.invalid/observe',city=0,localCity=()=>0;
 const trafficFocusEpoch=0,visualReturnScope='isolated-same-role';
 let issued=0;const crypto={randomUUID:()=>'local-only-'+(++issued)};
 ${anchors.queueSetup}
 ${anchors.receiptInput.replace('   const res=await fetch','   onRequest(command);\n   const res=await fetch')}
    return await res.json();
 ${anchors.queueExit}
 ${anchors.queuePump}
 return {sync};`;
 return new Function('b',inner)(b);
}
export async function actionQueueReplay(anchors,{readInFlight=true,replyTransport=120}={}){
 const clock=createVirtualTime(),browser=makeBrowser(clock);
 let trace,ackAt=null,paintAt=null;
 const requests=[];
 const probe=createWorld63FeedbackTrace({now:clock.now,scope:()=> 'fixture-current'});
 const {sync}=compileSocietyQueue(anchors,{...browser,
  onRequest(command){if(command?.type==='fixture-cosmetic-cue')trace.requestStarted()},
  fetch:(ignored,opt)=>{
   const write=opt.method==='POST';requests.push({verb:write?'POST':'GET',time:clock.now()});
   const result={ok:true,stage:write?'fixture-accepted':'fixture-read'};
   // Simulated transport versus simulated body parsing are independent.
   return clock.delay(write?replyTransport:1600,{json:()=>clock.delay(write?20:40,result)});
  }});
 if(readInFlight)void sync();
 clock.after(40,()=>{
  trace=probe.begin();clock.after(16,()=>trace.localFeedback());
  void sync({type:'fixture-cosmetic-cue'}).then(result=>{
   ackAt=clock.now();
   trace.observedReply(result?.stage==='fixture-accepted'?'confirmed':'unconfirmed');
  });
 });
 clock.every(16,()=>{
  if(ackAt!=null&&paintAt==null&&trace.confirmedReadback())paintAt=clock.now();
 });
 await clock.until(350);const age310=trace.sample();
 await clock.until(950);const age910=trace.sample();
 await clock.until(2000);
 return {requestedAt:40,ackAt,paintAt,requests,age310,age910,final:trace.sample()};
}

export async function startupReplay(anchors,{clockReadyAt=480,ownedReadAt=1260,busResumeUntil=0,roleProof=true}={}){
 const clock=createVirtualTime();
 const readySource=anchors.ready.slice(0,anchors.ready.indexOf('\n\n')).replace(/^export /,'');
 // Retain only the original map reveal through its actual gate; no saved
 // positions, world clock data or account reads are written in this replay.
 const factory=new Function('readClock',`
 const validScope=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 ${readySource}
 let mapEntryPainted=false,ruralRestoreCandidate=null,ruralTerrain=false,silverRide=null;
 const document={body:{hasAttribute(){return false},removeAttribute(){}}};
 const canvas={parentElement:{removeAttribute(){}}};
 const performance={now:readClock}, note={textContent:''};
 const $=()=>({setAttribute(){},get textContent(){return note.textContent},set textContent(v){note.textContent=v}});
 ${anchors.reveal}
 }
 return {stroke(v){silverRide=v.busResumeUntil?{awaitingPoseUntil:v.busResumeUntil}:null;
  const step=streetReentryStatus({painted:mapEntryPainted,clockReady:v.clockReady,pending:v.pending,scope:v.scope,locked:false});
  if(step==='ready')revealStreetView();return {step,painted:mapEntryPainted,note:note.textContent};
 }};`);
 const model=factory(clock.now);
 let at=null,latest=null;
 clock.every(16,()=>{
  const t=clock.now();
  latest=model.stroke({busResumeUntil,clockReady:t>=clockReadyAt,pending:t<ownedReadAt,scope:roleProof&&t>=ownedReadAt?'a'.repeat(64):null});
  if(latest.painted&&at==null)at=t;
 });
 await clock.until(2200);
 return {clockReadyAt,ownedReadAt,busResumeUntil,roleProof,revealedAt:at,latest};
}


const PIN = '96424faf2d4d07d325a649164d72b0e859d72bd628be1326174d32428dde256f';
const ASSETS = Object.freeze({
  "/city2d-online.js": "dcedc7dae1c338cc232a9dfea7fec91757dfa7889a34d0e2a28e3e851bdf33f9",
  "/city2d-society.js": "48a2d7af7de676724a7fbccc61c79afdb4b2c267d1aa8f01f572d9d074f5340e",
  "/city2d.js": "87cd9f61e454921f0b628b728e390dd870db51a58bf553b6a66bea9fc55346b7",
  "/city2d-visual-return.js": "fc7312ddd6e1551c1010dec3d1a1ea8ad8829fa4268404b7948d198687d344b0"
});
const SLICES = Object.freeze({
  "online": {
    "path": "/city2d-online.js",
    "from": 0,
    "to": 9220,
    "sha": "dcedc7dae1c338cc232a9dfea7fec91757dfa7889a34d0e2a28e3e851bdf33f9"
  },
  "queueSetup": {
    "path": "/city2d-society.js",
    "from": 133487,
    "to": 134356,
    "sha": "bbfc38638ebb0592fc4d422a27d02308f83bbe3ae9086b7792eeb22fa6050932"
  },
  "queueExit": {
    "path": "/city2d-society.js",
    "from": 142127,
    "to": 142270,
    "sha": "834502886a6e4c4c4c00626b165062367a0987bae5f0ea46f5e473fd4b03fae2"
  },
  "queuePump": {
    "path": "/city2d-society.js",
    "from": 145675,
    "to": 145873,
    "sha": "bdca7efb7f12703d12e421f2b1ca8ec674065f7993859e3e2169af63e15ed354"
  },
  "receiptInput": {
    "path": "/city2d-society.js",
    "from": 134357,
    "to": 135264,
    "sha": "7ad592254a4d40e5610586a746319e177fe88af0cfb5ebce41787fc5f9f54bd8"
  },
  "roomMerge": {
    "path": "/city2d.js",
    "from": 177443,
    "to": 177625,
    "sha": "e776878b38fa4e760bc00945959394159bc893b4784e1dc064fc1baac421195d"
  },
  "ready": {
    "path": "/city2d-visual-return.js",
    "from": 507,
    "to": 2177,
    "sha": "ba6c23e066b7c732804e7daf9801730d0dcdc5cea42a145648e2d35baf421ebf"
  },
  "reveal": {
    "path": "/city2d.js",
    "from": 258280,
    "to": 258992,
    "sha": "136642533542f88c6972ce7739a3b755a52aa8ce1a0709bad14b2ebd382ab9f0"
  }
});

function sha(s){return createHash('sha256').update(s).digest('hex')}
function coreAssets(worker){
 const literals=new Map([...worker.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 return new Map(Object.keys(ASSETS).map(path=>{
  const raw=gunzipSync(Buffer.from(literals.get(path),'base64')).toString('utf8');
  return [path,raw];
 }));
}
function anchorsOf(assets) {
 for(const [p,hash] of Object.entries(ASSETS))assert.equal(sha(assets.get(p)),hash,'core source drift: '+p);
 return Object.fromEntries(Object.entries(SLICES).map(([key,seal])=>{
  const raw=assets.get(seal.path).slice(seal.from,seal.to);
  assert.equal(sha(raw),seal.sha,'anchor drift: '+key);
  return [key,raw];
 }));
}
export async function replayWorld63Latency(anchors){
 const idle=await actionQueueReplay(anchors,{readInFlight:false});
 const queued=await actionQueueReplay(anchors,{readInFlight:true});
 const slowReply=await actionQueueReplay(anchors,{readInFlight:false,replyTransport:1200});
 assert.equal(idle.final.localFeedbackMs,16);assert.equal(queued.final.localFeedbackMs,16);
 assert.equal(idle.final.queueMs,0);assert.equal(queued.final.queueMs,1600);
 assert.equal(idle.final.replyMs,140);assert.equal(queued.final.replyMs,140);
 assert.equal(idle.final.totalConfirmedMs,152);assert.equal(queued.final.totalConfirmedMs,1752);
 for(const call of [idle,queued,slowReply])assert.equal(call.requests.filter(x=>x.verb==='POST').length,1);
 assert.equal(queued.age310.phase,'waiting-queue-slow');
 assert.equal(slowReply.age910.phase,'waiting-reply-slow');
 assert.equal(slowReply.age910.confirmedReadbackMs,null);
 const peer=await peerPresenceReplay(anchors),missed=await peerPresenceReplay(anchors,{firstRtt:1800});
 const stale=await peerPresenceReplay(anchors,{firstRtt:120,scopeChangesAt:50});
 assert.deepEqual(peer.visitStarts.slice(0,2),[0,1200]);assert.equal(peer.readAt,1320);assert.equal(peer.firstDrawAt,1328);
 assert.deepEqual(missed.visitStarts.slice(0,2),[0,2400]);assert.equal(missed.readAt,2520);assert.equal(missed.firstDrawAt,2544);
 assert(peer.coalesced&&missed.coalesced);
 assert.equal(peer.mergeDuplicateCount,1);assert.equal(peer.foreignRoomCount,0);
 assert.equal(stale.firstDrawAt,null);assert.equal(stale.diagnostic,'stale');
 const starting=await startupReplay(anchors),resuming=await startupReplay(anchors,{busResumeUntil:1560});
 const noProof=await startupReplay(anchors,{roleProof:false});
 assert.equal(starting.revealedAt,1264);assert.equal(resuming.revealedAt,1568);assert.equal(noProof.revealedAt,null);
 return {idle,queued,slowReply,peer,missed,stale,starting,resuming,noProof};
}
function verifyTraceIsolation(){
 let now=0,scope=Symbol('synthetic-role-generation-a');
 const trace=createWorld63FeedbackTrace({now:()=>now,scope:()=>scope}).begin();
 assert.equal(trace.confirmedReadback(),false);
 assert.equal(trace.requestStarted(),true);assert.equal(trace.requestStarted(),false);
 now=20;assert.equal(trace.observedReply('unconfirmed'),true);assert.equal(trace.confirmedReadback(),false);
 assert.equal(trace.sample().phase,'unconfirmed');
 scope=Symbol('synthetic-role-generation-b');
 assert.equal(trace.sample().phase,'scope-ended');
 const turn=createWorld63FeedbackTrace({now:()=>now,scope:()=>scope}).begin();
 now=21;assert.equal(turn.localFeedback(),true);
 now=20;assert.equal(turn.sample().phase,'scope-ended');
}

// Closure-shared mutation lanes cannot be made concurrent by merely removing busy.
// This is an entirely synthetic counterexample and a reference acceptance
// contract for a future server change, not another active request path.
const SOURCE_VISIBLE_APPLY = "   if(world63OwnerPlay&&!command){officialFarm=result.officialFarm??null;observePersonalScope(result.visualReturnScope??null)}\n   data=result;syncMap(data.firms,data.projects,data.districts,data.weather,data.development);last=performance.now();";
function productionFenceEvidence(raw,assets) {
 const s=assets.get('/city2d-society.js');
 assert(s.includes(SOURCE_VISIBLE_APPLY),'exact shared-state apply moved');
 const read=raw.slice(raw.indexOf('async function Gh('),raw.indexOf('async function Bh('));
 assert(read.includes('worldVersion:c')&&read.includes('visualReturnScope:b'),'formal GET proof changed');
 const txn=raw.slice(raw.indexOf('async function j7(',2100000),raw.indexOf('var dc={async scheduled',2100000));
 assert(txn.includes('let R=(f?.version||0)+1')&&txn.includes('INSERT INTO society_receipts'));
 const returnAt=txn.lastIndexOf('return{...T,account:I,ledger:E');
 assert(returnAt>0);
 const result=txn.slice(returnAt);
 assert(!result.includes('worldVersion:')&&!result.includes('visualReturnScope:'),
  'POST now returns authority; redo the overlap audit before calling this blocked');
 return {readHasWorldVersion:true,readHasVisualScope:true,postCASVersion:true,
  postExposesWorldVersion:false,postExposesVisualScope:false};
}
function originalApplyForSyntheticRead(resultInput) {
 const f=new Function('result','command','initial','performance',
  'let world63OwnerPlay=true,officialFarm,visualReturnScope=initial,data,last;'+
  'const observePersonalScope=scope=>{visualReturnScope=scope;};const syncMap=()=>{};\n'+
  SOURCE_VISIBLE_APPLY+'\nreturn {data,scope:visualReturnScope};');
 return f(resultInput.result,resultInput.command,resultInput.scope,{now:()=>resultInput.at});
}
const modelStart=Object.freeze({scope:'test-fixture-generation-a',generation:1,connectionEpoch:1});
const modelB=Object.freeze({scope:'test-fixture-generation-b',generation:2,connectionEpoch:2});
const modelReconnect=Object.freeze({...modelStart,connectionEpoch:2});
const rev=v=>Number.isSafeInteger(v)&&v>0;
function fenceReference() {
 let local=modelStart,version=17,shown=0;
 return {
  current:()=>local,
  change(next){local=next;version=17;shown=0;},
  apply(result,issued,{posted=false}={}){
   if(issued!==local)return false; // old role or reconnect cannot update this page
   if(result.status===401){local=null;shown=null;return false;}
   if(!local||result.visualReturnScope!==local.scope||result.generation!==local.generation||
      !rev(result.worldVersion)||result.worldVersion<version||
      (posted&&result.receipt!==true))return false;
   version=result.worldVersion;shown=result.value;
   return true;
  },
  value:()=>shown
 };
}
export async function overlapNegativeControl(){
 function serverResult(scope,{write=false,resultProof=true}={}){
  return {status:200,value:write?1:0,receipt:write,generation:scope.generation,
   ...resultProof?{worldVersion:write?18:17,visualReturnScope:scope.scope}:{}};
 }
 const time=createVirtualTime();const reference=fenceReference();
 let shared={data:{value:0},scope:modelStart.scope},count=0,seenFirst=null,dropOldGet=false;
 const attempt=(command,payload,at)=>originalApplyForSyntheticRead({result:payload,command,scope:shared.scope,at});
 const origin=reference.current();
 time.after(40,()=>{
  count++; // same one local click/no network in the counterexample
  time.after(140,()=>{
   const post=serverResult(origin,{write:true,resultProof:false});
   assert.equal(reference.apply(post,origin,{posted:true}),false,'real POST shape fails the proposed authority contract');
   shared=attempt(true,post,time.now());assert.equal(shared.data.value,1);
   assert.equal(reference.apply(serverResult(origin,{write:true}),origin,{posted:true}),true);
  });
 });
 time.after(192,()=>{seenFirst=shared.data.value;});
 time.after(1640,()=>{
  const old=serverResult(origin);
  shared=attempt(false,old,time.now()); // actual original apply, unchanged
  dropOldGet=!reference.apply(old,origin);
 });
 await time.until(1752);
 assert.equal(count,1);assert.equal(seenFirst,1);
 assert.equal(shared.data.value,0,'removing busy with original apply should regress the visible state');
 assert.equal(reference.value(),1,'reference fence must not let late version 17 replace 18');
 assert(dropOldGet);

 // Same actor after reconnect still gets a new client request lifecycle.
 for(const switched of [modelB,modelReconnect]){
  const control=fenceReference(),old=control.current();
  control.change(switched);
  assert.equal(control.apply(serverResult(old,{write:true}),old,{posted:true}),false);
  assert.equal(control.apply(serverResult(old),old),false);
  assert.equal(control.apply({status:401},old),false);
  assert.equal(control.current(),switched);
  assert.equal(control.apply(serverResult(switched,{write:true}),switched,{posted:true}),true);
  assert.equal(control.apply({status:401},switched),false);
  assert.equal(control.current(),null);
  assert.equal(control.apply(serverResult(switched,{write:true}),switched,{posted:true}),false);
 }
 return {mode:'negative control using unchanged apply; hypothetical proof-providing case only',attempts:count,
  noFenceConfirmedSeenAt:192,noFenceRegressesWhenOldReadReturnsAt:1640,noFenceLastValue:shared.data.value,
  referenceProofFirstVisibleAt:192,referenceProofLastValue:reference.value(),realPostMissingProofRejected:true,
  sameRoleStaleReadDropped:true,roleSwitchLateReplyDropped:true,reconnectLateReplyDropped:true,current401Revokes:true};
}

if (process.argv[1]?.endsWith('world63-r643-action-latency.mjs')) {
 const beforePath=process.argv[2],afterPath=process.argv[3];
 if(!beforePath){
  console.error('Usage: node world63-r643-action-latency.mjs <exact R643 worker.js> [local two-import candidate Worker]');
  process.exitCode=2;
 }else{
  verifyTraceIsolation();
  const before=readFileSync(beforePath,'utf8');
  assert.equal(sha(before),PIN);
  const assets=coreAssets(before),original=anchorsOf(assets);
  const coreProof=productionFenceEvidence(before,assets);
  const overlap=await overlapNegativeControl();
  const beforeReplay=await replayWorld63Latency(original);
  let unchangedCandidate=null;
  if(afterPath){
   const candidate=anchorsOf(coreAssets(readFileSync(afterPath,'utf8')));
   assert.deepEqual(candidate,original);
   assert.deepEqual(await replayWorld63Latency(candidate),beforeReplay);
   unchangedCandidate=true;
  }
  console.log(JSON.stringify({runner:'synthetic clocks, stub responses, no requests, not website timing',unchangedCandidate,coreProof,overlap,results:beforeReplay},null,2));
 }
}
