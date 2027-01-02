// Exact candidate source and pure clock reconciliation checks only. No application startup or API.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash as hashForTest} from 'node:crypto';
import assert from 'node:assert/strict';
import {prepareR1263NativeDoorPhase} from './compose-r1263-native-door-phase.mjs';
const [workerPath,entryPath]=process.argv.slice(2);
if(!workerPath||!entryPath)throw Error('usage: node tools/compose-r1263-native-door-phase.test.mjs ACTUAL_WORKER ACTUAL_ENTRY');
const originalWorker=readFileSync(workerPath,'utf8'),originalEntry=readFileSync(entryPath,'utf8'),p=await prepareR1263NativeDoorPhase({originalWorker,originalEntry});
for(const [name,raw] of Object.entries({...p.leaves,'worker.js':p.worker,'entry.mjs':p.entry})){const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:raw,encoding:'utf8',maxBuffer:1<<20});assert.equal(result.status,0,name+' '+result.stderr)}
const calendar=s=>Function(s.slice(s.indexOf('const localDate='),s.indexOf('export const rentalTerms')).replaceAll('export ','')+';return createWorldSceneClock')()();
const clockOld=calendar(p.originalLeaves['city2d-world-calendar.js']),clockNew=calendar(p.leaves['city2d-world-calendar.js']),walker=p.leaves['city2d-rebuild-walkers.js'],oldWalker=p.originalLeaves['city2d-rebuild-walkers.js'];
const native=Function(walker.slice(walker.indexOf('function nativeWalkPhase('),walker.indexOf('export function createRebuildWalkers('))+';return nativeWalkPhase')();
const base={worldMs:1000000000,paused:false,rate:50,protocol:'world63-dual-phase-v1',motionMs:20000000,revision:10},scope='a'.repeat(64),pack=(at,version=8000,extra={})=>({...clockNew.localWalkProjection(at),scope,cid:'source-only-identity',generation:1,scene:0,worldVersion:version,...extra});
assert(clockOld.observe(base,null,0)&&clockNew.observe(base,null,0));const before=clockOld.worldMs(1000),start=native(null,pack(1000)),pause={...base,worldMs:base.worldMs+5000,motionMs:base.motionMs+100,paused:true,rate:0,revision:11};assert(clockOld.observe(pause,null,1000)&&clockNew.observe(pause,null,1000));const after=clockOld.worldMs(1000),step=native(start.state,pack(1000,8001));assert.equal(before-after,45000);assert(step.continuous&&step.seconds===0);assert.equal(clockOld.worldMs(1000),clockNew.worldMs(1000));const resume={...pause,paused:false,rate:1.5,revision:12};assert(clockOld.observe(resume,null,1300)&&clockNew.observe(resume,null,1300));const held=native(step.state,pack(1500,8001)),advance=native(held.state,pack(2400,8002));assert.equal(held.seconds,0);assert.equal(advance.seconds,.2);assert.equal(clockOld.worldMs(2400),clockNew.worldMs(2400));
const rollback={...resume,worldMs:resume.worldMs-1000,motionMs:resume.motionMs-100,revision:13};assert(!clockOld.observe(rollback,null,2500)&&!clockNew.observe(rollback,null,2500));clockNew.clear();assert(clockNew.observe(rollback,null,2500)&&native(advance.state,pack(2500,8003)).reset);for(const change of [{cid:'other'},{generation:2},{scene:1}])assert(native(advance.state,{...advance.state,...change}).reset);
for(const change of [{worldVersion:8001},{revision:9},{anchorWorldMs:advance.state.anchorWorldMs-1}])assert(native(advance.state,{...advance.state,...change}).invalid);
assert.equal(native(advance.state,{...advance.state,phase:advance.state.anchorMotionMs+36001}),null);assert.equal(native(advance.state,null),null);
const slice=s=>s.slice(s.indexOf('    const t=ms/1000'),s.indexOf('    if(frameDeparture&&'));
const run=s=>Function('Q','nativeWalkPhase',`let{previousMs,previousMotion,previousScale,scale,hour,ms,walkPhase,walkPhasePresent,walkPhaseRejected=false,clockEvidence}=Q,artAnchor=0,motionAnchor=0,admitFrom=-Infinity,admissions=1,resetCalls=0;const DAY_SECONDS=1728,pinKey="signed",hourAt=t=>Math.floor(((t%DAY_SECONDS+DAY_SECONDS)%DAY_SECONDS)*24/DAY_SECONDS),reset=()=>{previousMs=-1;previousMotion=previousScale=null;artAnchor=motionAnchor=0;walkPhase=null;walkPhasePresent=walkPhaseRejected=false;admissions=0;resetCalls++};${slice(s).replaceAll('return [];','return{rejected:true,admissions,resetCalls,walkPhasePresent,walkPhaseRejected,walkPhase};').replaceAll('return []}','return{rejected:true,admissions,resetCalls,walkPhasePresent,walkPhaseRejected,walkPhase}}')}return{motion,admissions,resetCalls,admitFrom,walkPhasePresent,walkPhaseRejected,walkPhase}`);
const ms=after/50,priorMotion=before/50000+576,q={previousMs:before/50,previousMotion:priorMotion,previousScale:1,scale:1,hour:Math.floor((((ms/1000+576)%1728+1728)%1728)*24/1728),ms,walkPhase:start.state,walkPhasePresent:true,clockEvidence:step.state};
const old=run(oldWalker)(q,native),next=run(walker)(q,native);assert(old.resetCalls===1&&old.admissions===0&&next.resetCalls===0&&next.admissions===1&&next.motion===priorMotion&&next.admitFrom===priorMotion);assert.equal(run(walker)({...q,clockEvidence:null},native).resetCalls,1);assert.equal(run(walker)({...q,clockEvidence:{...q.clockEvidence,cid:'other'}},native).resetCalls,1);assert.equal(run(walker)({...q,previousMs:ms,previousMotion:next.motion,walkPhase:next.walkPhase},native).motion,next.motion);
// Same-clock contradictory owner anchors must stay denied across another tile
// in the same frame, another malformed/no-proof frame, and only recover on
// re-proven nondecreasing anchors or a different genuine clear-generation.
const bad={...q.clockEvidence,worldVersion:q.walkPhase.worldVersion-1},firstBad=run(walker)({...q,clockEvidence:bad},native);
assert(firstBad.rejected&&firstBad.walkPhaseRejected&&firstBad.admissions===0&&firstBad.walkPhase===q.walkPhase);
const repeatBad=run(walker)({...q,walkPhase:firstBad.walkPhase,walkPhasePresent:firstBad.walkPhasePresent,walkPhaseRejected:firstBad.walkPhaseRejected,clockEvidence:bad},native);
assert(repeatBad.rejected&&repeatBad.walkPhaseRejected&&repeatBad.admissions===0);
const noAfterBad=run(walker)({...q,walkPhase:firstBad.walkPhase,walkPhasePresent:false,walkPhaseRejected:true,clockEvidence:null},native);
assert(noAfterBad.rejected&&noAfterBad.walkPhaseRejected);
const recovered=run(walker)({...q,walkPhase:firstBad.walkPhase,walkPhasePresent:false,walkPhaseRejected:true,clockEvidence:q.clockEvidence},native);
assert(!recovered.rejected&&!recovered.walkPhaseRejected&&recovered.resetCalls===1);
// Whole original clock-observe → ordinary data=result → private projection
// → exact sampler projection contract. Reconstruct prior reviewed V2 leaves
// from this actual immutable R1263 input, not fabricated helper callbacks.
const historicalV2={
  "city2d-world-calendar.js": {
    "edits": [
      [
        " let sample=null;\n const clockWorldMs=",
        " let sample=null,walkGeneration=Object.freeze({});\n const clockWorldMs="
      ],
      [
        "   sample={...next,offset,floorWorldMs,receivedAt};",
        "   if(!sample||sample.epoch!==next.epoch)walkGeneration=Object.freeze({});\n   sample={...next,offset,floorWorldMs,receivedAt};"
      ],
      [
        "  clear(){sample=null},",
        "  // Private visual phase only. No scene/business clock or persisted time is changed.\n  localWalkProjection(frameAt){\n   if(sample?.epoch!=='world63-dual-phase-v1'||!Number.isFinite(frameAt)||frameAt<sample.receivedAt)return null;\n   const phase=sample.phase+(sample.paused?0:Math.min(36000,frameAt-sample.receivedAt));\n   return Object.freeze({token:walkGeneration,epoch:sample.epoch,revision:sample.revision,\n    anchorWorldMs:sample.worldMs,anchorMotionMs:sample.phase,phase,paused:sample.paused});\n  },\n  clear(){sample=null;walkGeneration=Object.freeze({})},"
      ]
    ],
    "sha": "5b1c54320ef55f9029fb15f25bd16be11ff19e5442fb38fce8f0c60d71bd299f"
  },
  "city2d-society.js": {
    "edits": [
      [
        " const npcWorldTime=()=>world63OwnerPlay||world63ReadOnly?sceneClock.worldMs(performance.now()):incident.time();",
        " const npcWorldTime=()=>world63OwnerPlay||world63ReadOnly?sceneClock.worldMs(performance.now()):incident.time();\n // The local signed-door artwork may use only the current authenticated\n // scene's already accepted dual-phase observation. No model packet or\n // authoritative movement permission is created.\n const npcWalkProjection=()=>{\n  const scope=visualReturnScope,me=data?.me,generation=roleGeneration(data);\n  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||sceneWakePending||sceneAsleep||!me||me.suspended||\n   typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||data.visualReturnScope!==scope||\n   typeof me.cid!=='string'||!me.cid||!Number.isSafeInteger(generation)||generation<1||\n   !Number.isSafeInteger(data.worldVersion)||data.worldVersion<1||!Number.isSafeInteger(sceneWakeEpoch)||sceneWakeEpoch<0)return null;\n  const observed=sceneClock.localWalkProjection?.(performance.now()),clock=readPublicClock(data.trafficClock);\n  if(!observed||!clock||clock.epoch!==observed.epoch||clock.revision!==observed.revision||\n   clock.worldMs!==observed.anchorWorldMs||clock.phase!==observed.anchorMotionMs||clock.paused!==observed.paused)return null;\n  return Object.freeze({...observed,scope,cid:me.cid,generation,scene:sceneWakeEpoch,worldVersion:data.worldVersion});\n };"
      ],
      [
        "sceneTime:incident.time,npcWorldTime,residentAgeTime,trafficTime,",
        "sceneTime:incident.time,npcWorldTime,npcWalkProjection,residentAgeTime,trafficTime,"
      ],
      [
        "'./city2d-world-calendar.js?v=w63owner2-r149-pr71'",
        "'./city2d-world-calendar.js?v=w63owner2-r149-pr71-native-door-phase-v1'"
      ]
    ],
    "sha": "1e210b2b4f98b57ab232597404a6150e0c9779da1c8c53ee9b05930139b1c8da"
  },
  "city2d-rebuild-walkers.js": {
    "edits": [
      [
        "export function createRebuildWalkers({ground,person,pin}={}) {",
        "// Pure, private visual clock reconciliation. Use only the exact current\n// authenticated clock owner's token and monotonically accepted anchor.\n// The already observed visual phase may wait for a lower estimate to catch\n// up after pause/rate/revision corrections; it never creates elapsed time.\nfunction nativeWalkPhase(previous,evidence){\n  if(!evidence||typeof evidence.token!=='object'||evidence.token===null||\n    evidence.epoch!=='world63-dual-phase-v1'||typeof evidence.scope!=='string'||!/^[a-f0-9]{64}$/.test(evidence.scope)||\n    typeof evidence.cid!=='string'||!evidence.cid||!Number.isSafeInteger(evidence.generation)||evidence.generation<1||\n    !Number.isSafeInteger(evidence.revision)||evidence.revision<0||\n    !Number.isSafeInteger(evidence.scene)||evidence.scene<0||!Number.isSafeInteger(evidence.worldVersion)||evidence.worldVersion<1||\n    !Number.isSafeInteger(evidence.anchorWorldMs)||evidence.anchorWorldMs<0||\n    !Number.isSafeInteger(evidence.anchorMotionMs)||evidence.anchorMotionMs<0||\n    typeof evidence.paused!=='boolean'||!Number.isFinite(evidence.phase)||\n    evidence.phase<evidence.anchorMotionMs||evidence.phase-evidence.anchorMotionMs>36000||\n    evidence.paused&&evidence.phase!==evidence.anchorMotionMs)return null;\n  const same=!!previous&&previous.token===evidence.token&&previous.epoch===evidence.epoch&&\n    previous.scope===evidence.scope&&previous.cid===evidence.cid&&previous.generation===evidence.generation&&previous.scene===evidence.scene;\n  if(same&&(evidence.revision<previous.revision||evidence.worldVersion<previous.worldVersion||evidence.anchorWorldMs<previous.anchorWorldMs||\n    evidence.anchorMotionMs<previous.anchorMotionMs))return {invalid:true};\n  if(previous&&!same)return {continuous:false,reset:true,state:{...evidence,high:evidence.phase},seconds:0};\n  const high=same?Math.max(previous.high,evidence.phase):evidence.phase;\n  return {continuous:same,reset:false,state:{...evidence,high},seconds:same?(high-previous.high)/1000:0};\n}\nexport function createRebuildWalkers({ground,person,pin}={}) {"
      ],
      [
        "  let artAnchor=0,motionAnchor=0,suspended=false,rebindDeparture=null,frameDeparture=null;",
        "  let artAnchor=0,motionAnchor=0,suspended=false,rebindDeparture=null,frameDeparture=null,walkPhase=null,walkPhasePresent=false,walkPhaseRejected=false;"
      ],
      [
        "    artAnchor=motionAnchor=0;suspended=false;rebindDeparture=frameDeparture=null;clearFrameRoutes();",
        "    artAnchor=motionAnchor=0;walkPhase=null;walkPhasePresent=walkPhaseRejected=false;suspended=false;rebindDeparture=frameDeparture=null;clearFrameRoutes();"
      ],
      [
        "  function suspend(){rebindDeparture=frameDeparture=null;clearFrameRoutes();if(previous!==null)suspended=true;}",
        "  function suspend(){rebindDeparture=frameDeparture=null;walkPhasePresent=false;clearFrameRoutes();if(previous!==null)suspended=true;}"
      ],
      [
        "  function sample(tile,ms,hour,scale=1,admission='start') {",
        "  function sample(tile,ms,hour,scale=1,admission='start',clockEvidence=null) {"
      ],
      [
        "    if(ms<previousMs)reset();\n    if(previousScale!==null&&scale!==previousScale){",
        "    const observed=pinKey?nativeWalkPhase(walkPhase,clockEvidence):null;\n    // Genuine clear/identity/anchor reversal invalidates prior admissions.\n    // An absent or unsupported clock proof retains the old conservative\n    // behavior. Only same-owner accepted phase can bridge projection drift.\n    if(observed?.invalid){\n      // Do not let another tile in this same contradictory frame become a\n      // fresh first admission. Retain the last accepted clock fence only.\n      const last=walkPhase;reset();walkPhase=last;walkPhaseRejected=true;return [];\n    }\n    if(!observed&&walkPhaseRejected)return [];\n    const provenContinuation=!!observed?.continuous&&walkPhasePresent;\n    if(observed?.reset||ms<previousMs&&!provenContinuation)reset();\n    const phaseContinuous=provenContinuation&&previousMotion!==null;\n    if(previousScale!==null&&scale!==previousScale&&!phaseContinuous){"
      ],
      [
        "    const motion=motionAnchor+(t-artAnchor)/scale;",
        "    const motion=phaseContinuous?previousMotion+observed.seconds:motionAnchor+(t-artAnchor)/scale;\n    if(phaseContinuous){\n      if(previousScale!==scale||ms<previousMs)admitFrom=motion;\n      artAnchor=t;motionAnchor=motion;\n    }\n    if(observed?.state)walkPhase=observed.state;\n    walkPhasePresent=!!observed?.state;\n    if(walkPhasePresent)walkPhaseRejected=false;"
      ]
    ],
    "sha": "2fbdbf0d78b087922dc00e54a5a0b777be8b37e648d1202a6b63bc09d1a253d1"
  }
};
const h=s=>hashForTest('sha256').update(s).digest('hex'),v2={};
for(const [name,rec] of Object.entries(historicalV2)){let raw=p.originalLeaves[name];for(const [a,b] of rec.edits){assert(raw.indexOf(a)>=0&&raw.indexOf(a)===raw.lastIndexOf(a));raw=raw.replace(a,()=>b)}assert.equal(h(raw),rec.sha);v2[name]=raw}
const actualClockSource=s=>s.slice(s.indexOf('const localDate='),s.indexOf('export const rentalTerms')).replaceAll('export ','');
const actualGetter=s=>s.slice(s.indexOf(' const npcWorldTime='),s.indexOf(' const residentAgeTime='));
const actualInstall=s=>s.slice(s.indexOf('   data=result;'),s.indexOf('   if(!command&&world63OwnerPlay&&mapScopeReadState',s.indexOf('   data=result;')));
const actualObserve=s=>s.slice(s.indexOf('    effortClockAccepted=issuedSceneEpoch===sceneWakeEpoch'),s.indexOf('   if(world63OwnerPlay){',s.indexOf('    effortClockAccepted=issuedSceneEpoch===sceneWakeEpoch')));
const actualScope=s=>s.slice(s.indexOf(' function observePersonalScope(next)'),s.indexOf(' function renderOfficialShelf()',s.indexOf(' function observePersonalScope(next)')));
const actualEarly=s=>s.slice(s.indexOf('    strideSync.reset();effortDisplay.reset();effortShown=haltedEffort=null;journal?.reset();data=null;officialFarm=null;'),s.indexOf("    officialShelf={state:'idle'};",s.indexOf('    strideSync.reset();effortDisplay.reset();effortShown=haltedEffort=null;journal?.reset();data=null;officialFarm=null;')));
const actualNormalScope=s=>s.slice(s.indexOf('   if(world63OwnerPlay&&!command){officialFarm=result.officialFarm??null;observePersonalScope'),s.indexOf('   const npcPrevious=data,'));
function bridge(calendarSource,societySource){
 const source=Function(actualClockSource(calendarSource)+';return {createWorldSceneClock,readPublicClock};')();
 return Function('sceneClock','readPublicClock','scope',`const world63OwnerPlay=true,world63ReadOnly=false,command=null;let visualReturnScope=scope,sceneWakeEpoch=0,sceneWakePending=false,sceneAsleep=false,sessionRejected=false,data=null,verifiedCaseSnapshot=null,effortClockAccepted=false,receiptTime=0,officialFarm=null,studentId=null,studentOwner=null,effortShown=null,haltedEffort=null;const document={hidden:false},performance={now:()=>receiptTime},incident={time:()=>null},roleGeneration=result=>result?.me?.generation??result?.life?.generation,strideSync={reset(){}},effortDisplay={reset(){}},journal=null,clearRecruitmentPanel=()=>{},clearClinicReceiptRead=()=>{},activeOverviewRead=null,resetPersonalView=()=>{},window={dispatchEvent(){}},Event=class{};${actualGetter(societySource)}${actualScope(societySource)}return{push(result,at){receiptTime=at;const issuedSceneEpoch=sceneWakeEpoch,issuedInForeground=true;if(true){${actualObserve(societySource)}if((world63ReadOnly||world63OwnerPlay)&&['world-not-ready','new-player'].includes(result.admission)){${actualEarly(societySource)}return{early:true,accepted:effortClockAccepted,projection:npcWalkProjection(),noData:data===null,scope:visualReturnScope}}${actualNormalScope(societySource)}${actualInstall(societySource)}return{accepted:effortClockAccepted,projection:npcWalkProjection(),installed:data===result,world:sceneClock.worldMs(at)}},scopeOnly(next){observePersonalScope(next)},clear(){sceneClock.clear()}}`)(source.createWorldSceneClock(),source.readPublicClock,scope)
}
const oldBridge=bridge(v2['city2d-world-calendar.js'],v2['city2d-society.js']),newBridge=bridge(p.leaves['city2d-world-calendar.js'],p.leaves['city2d-society.js']),response=(trafficClock,worldVersion=8000,cid='source-only')=>({visualReturnScope:scope,me:{cid,generation:1},worldVersion,trafficClock,calendar:null});
const oldGood=oldBridge.push(response(base),0),newGood=newBridge.push(response(base),0);assert(oldGood.accepted&&newGood.accepted&&oldGood.projection&&newGood.projection);
const rawRejected={...base,revision:9,worldMs:base.worldMs-1000,motionMs:base.motionMs-100};
const oldRejected=oldBridge.push(response(rawRejected,8001),1000),newRejected=newBridge.push(response(rawRejected,8001),1000);
assert(!oldRejected.accepted&&oldRejected.installed&&oldRejected.projection===null&&!newRejected.accepted&&newRejected.installed&&newRejected.projection?.contradiction===true&&newRejected.projection.token===newGood.projection.token);
const v2walker=v2['city2d-rebuild-walkers.js'],v2phase=Function(v2walker.slice(v2walker.indexOf('function nativeWalkPhase('),v2walker.indexOf('export function createRebuildWalkers('))+';return nativeWalkPhase')();
const bms=newRejected.world/50,bq={previousMs:newGood.world/50,previousMotion:newGood.world/50000+576,previousScale:1,scale:1,hour:Math.floor((((bms/1000+576)%1728+1728)%1728)*24/1728),ms:bms,walkPhase:native(null,newGood.projection).state,walkPhasePresent:true,clockEvidence:newRejected.projection};
const v2result=run(v2walker)({...bq,walkPhase:v2phase(null,oldGood.projection).state,clockEvidence:oldRejected.projection},v2phase),v3result=run(walker)(bq,native);
assert(!v2result.rejected&&v2result.admitFrom===-Infinity&&v2result.admissions===1&&v3result.rejected&&v3result.admissions===0&&v3result.walkPhaseRejected);
const noPrior=run(walker)({...bq,previousMs:-1,previousMotion:null,walkPhase:null,walkPhasePresent:false},native);
assert(noPrior.rejected&&noPrior.walkPhase?.token===newGood.projection.token);
assert(run(walker)({...bq,walkPhase:v3result.walkPhase,walkPhasePresent:false,walkPhaseRejected:true},native).rejected);
const missingAfter=newBridge.push(response(null,8002),1100);assert(!missingAfter.accepted&&missingAfter.installed&&missingAfter.projection.contradiction===true);
const acceptedAgain={...base,worldMs:base.worldMs+50000,motionMs:base.motionMs+1000,revision:11},acceptedResponse=newBridge.push(response(acceptedAgain,8003),1200);
assert(acceptedResponse.accepted&&acceptedResponse.projection&&!acceptedResponse.projection.contradiction&&acceptedResponse.projection.token===newGood.projection.token);
const lowerVersion=newBridge.push(response(acceptedAgain,8002),1300);assert(lowerVersion.accepted&&lowerVersion.projection.contradiction&&lowerVersion.projection.worldVersion===8003);
newBridge.clear();const afterClear=newBridge.push(response(rawRejected,1),1400);
assert(afterClear.accepted&&afterClear.projection&&!afterClear.projection.contradiction&&afterClear.projection.token!==newGood.projection.token);
const anotherIdentity=newBridge.push(response({...rawRejected,revision:8},2,'changed'),1500);assert(!anotherIdentity.accepted&&anotherIdentity.installed&&anotherIdentity.projection===null);
const returnedWithoutApproval=newBridge.push(response({...rawRejected,revision:8},2),1600);assert(!returnedWithoutApproval.accepted&&returnedWithoutApproval.projection===null);
const legacy=bridge(p.leaves['city2d-world-calendar.js'],p.leaves['city2d-society.js']).push(response({worldMs:1,paused:false,rate:50},1),0);assert(legacy.accepted&&legacy.projection===null);
// V4: reconstruct the exact V3 society source, then prove a same-owner
// lower version was actually installed at B, was never sampled by a tile,
// and a missing C cannot erase the already known contradiction.
const historicalV3={
  "edits": [
    [
      " const npcWorldTime=()=>world63OwnerPlay||world63ReadOnly?sceneClock.worldMs(performance.now()):incident.time();",
      " const npcWorldTime=()=>world63OwnerPlay||world63ReadOnly?sceneClock.worldMs(performance.now()):incident.time();\n // A private local-artwork fence is bound only to an already accepted\n // original scene clock and the original current identity. Rejected raw\n // anchors must not disappear into the ordinary legacy/missing proof path.\n let nativeWalkClockOwner=null;\n const nativeWalkIdentity=result=>{\n  const scope=visualReturnScope,me=result?.me,generation=roleGeneration(result);\n  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||sceneWakePending||sceneAsleep||!me||me.suspended||\n   typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||result.visualReturnScope!==scope||\n   typeof me.cid!=='string'||!me.cid||!Number.isSafeInteger(generation)||generation<1||\n   !Number.isSafeInteger(result.worldVersion)||result.worldVersion<1||!Number.isSafeInteger(sceneWakeEpoch)||sceneWakeEpoch<0)return null;\n  return {scope,cid:me.cid,generation,scene:sceneWakeEpoch,worldVersion:result.worldVersion};\n };\n const sameNativeWalkOwner=(a,b)=>!!a&&!!b&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation&&a.scene===b.scene;\n const nativeWalkMatches=(clock,observed)=>!!clock&&!!observed&&clock.epoch===observed.epoch&&clock.revision===observed.revision&&\n  clock.worldMs===observed.anchorWorldMs&&clock.phase===observed.anchorMotionMs&&clock.paused===observed.paused;\n const rememberNativeWalkClockOwner=(result,accepted)=>{\n  const identity=nativeWalkIdentity(result);\n  if(nativeWalkClockOwner&&!sameNativeWalkOwner(nativeWalkClockOwner,identity))nativeWalkClockOwner=null;\n  if(accepted!==true||!identity)return;\n  const observed=sceneClock.localWalkProjection?.(performance.now()),clock=readPublicClock(result.trafficClock);\n  if(!observed||observed.contradiction||!nativeWalkMatches(clock,observed))return;\n  if(nativeWalkClockOwner?.token===observed.token&&sameNativeWalkOwner(nativeWalkClockOwner,identity)&&\n     identity.worldVersion<nativeWalkClockOwner.worldVersion)return;\n  nativeWalkClockOwner=Object.freeze({...identity,token:observed.token});\n };\n const npcWalkProjection=()=>{\n  const identity=nativeWalkIdentity(data),observed=sceneClock.localWalkProjection?.(performance.now()),owner=nativeWalkClockOwner;\n  if(!identity||!observed||!owner||owner.token!==observed.token||!sameNativeWalkOwner(owner,identity))return null;\n  // The original scene-clock owner explicitly rejected a lower raw anchor.\n  // Even if the ordinary overview subsequently installs that result into\n  // data, this typed marker stays bound to the previously accepted owner.\n  if(observed.contradiction||identity.worldVersion<owner.worldVersion)\n   return Object.freeze({...observed,...identity,worldVersion:owner.worldVersion,contradiction:true});\n  if(identity.worldVersion!==owner.worldVersion||!nativeWalkMatches(readPublicClock(data.trafficClock),observed))return null;\n  return Object.freeze({...observed,...identity});\n };"
    ],
    [
      "sceneTime:incident.time,npcWorldTime,residentAgeTime,trafficTime,",
      "sceneTime:incident.time,npcWorldTime,npcWalkProjection,residentAgeTime,trafficTime,"
    ],
    [
      "'./city2d-world-calendar.js?v=w63owner2-r149-pr71'",
      "'./city2d-world-calendar.js?v=w63owner2-r149-pr71-native-door-phase-v1'"
    ],
    [
      "   data=result;\n   verifiedCaseSnapshot=effortClockAccepted?result:null;",
      "   data=result;\n   rememberNativeWalkClockOwner(result,effortClockAccepted);\n   verifiedCaseSnapshot=effortClockAccepted?result:null;"
    ]
  ],
  "sha": "a94c52078d2a5418963af1d1a145f290a564f13f68544e9c7f54d59eca10fe26"
};
let v3Society=p.originalLeaves['city2d-society.js'];for(const [a,b] of historicalV3.edits){assert(v3Society.indexOf(a)>=0&&v3Society.indexOf(a)===v3Society.lastIndexOf(a));v3Society=v3Society.replace(a,()=>b)}assert.equal(h(v3Society),historicalV3.sha);
const actualNewCalendar=p.leaves['city2d-world-calendar.js'],actualV4Society=p.leaves['city2d-society.js'];
const keeperV3=bridge(actualNewCalendar,v3Society),keeperV4=bridge(actualNewCalendar,actualV4Society),keeperOld=keeperV3.push(response(base,8003),0),keeperNew=keeperV4.push(response(base,8003),0);
assert(keeperOld.accepted&&keeperNew.accepted);
const oldB=keeperV3.push(response(pause,8002),1000),newB=keeperV4.push(response(pause,8002),1000);
assert(oldB.accepted&&newB.accepted&&oldB.projection.contradiction&&newB.projection.contradiction&&oldB.world===newB.world);
const oldC=keeperV3.push(response(null,8004),1100),newC=keeperV4.push(response(null,8004),1100);
assert(!oldC.accepted&&!newC.accepted&&oldC.installed&&newC.installed&&oldC.projection===null&&newC.projection?.contradiction&&newC.projection.token===keeperNew.projection.token&&newC.projection.worldVersion===8003);
assert(native(null,oldC.projection)===null&&native(null,newC.projection).invalid);
const currentD=keeperV4.push(response(resume,8004),1200),unknownAfter=keeperV4.push(response(null,8005),1300);assert(currentD.accepted&&currentD.projection&&!currentD.projection.contradiction&&!unknownAfter.accepted&&unknownAfter.projection===null);
// Both actual official no-role admissions run the original early data=null
// and original scope update, never the ordinary data=result owner keeper.
// Test extracts only those state operations, not any game/UI execution.
for(const admission of ['new-player','world-not-ready']){
 const old=bridge(actualNewCalendar,v3Society),next=bridge(actualNewCalendar,actualV4Society);old.push(response(base,8003),0);next.push(response(base,8003),0);
 const early={admission,trafficClock:rawRejected,calendar:null,...(admission==='new-player'?{visualReturnScope:'b'.repeat(64)}:{})};
 const oldEarly=old.push(early,1000),nextEarly=next.push(early,1000);
 assert(oldEarly.early&&nextEarly.early&&oldEarly.noData&&nextEarly.noData&&oldEarly.scope===nextEarly.scope&&!oldEarly.accepted&&!nextEarly.accepted);
 const oldReturn=old.push(response(null,8004),1100),nextReturn=next.push(response(null,8004),1100);
 assert(oldReturn.projection?.contradiction&&nextReturn.projection===null);
}
const priorScope=bridge(actualNewCalendar,v3Society),cleanScope=bridge(actualNewCalendar,actualV4Society);priorScope.push(response(base,8003),0);cleanScope.push(response(base,8003),0);priorScope.push(response(rawRejected,8004),1000);cleanScope.push(response(rawRejected,8004),1000);priorScope.scopeOnly(null);cleanScope.scopeOnly(null);assert(priorScope.push(response(null,8005),1100).projection?.contradiction&&cleanScope.push(response(null,8005),1100).projection===null);
await assert.rejects(()=>prepareR1263NativeDoorPhase({originalWorker:originalWorker+' ',originalEntry}));
console.log(JSON.stringify({sourceOnly:true,fullModuleSyntax:7,exactInverse:true,actualRejectedInstallBridge:true,preSampleVersionContradictionSticky:true,originalEarlyScopeClear:true,oldProjectionReset:old.resetCalls,newProjectionReset:next.resetCalls,previousMotion:priorMotion,nextMotion:next.motion,heldSeconds:held.seconds,resumeSeconds:advance.seconds,officialAcceptance:false,formalWrites:0}));
