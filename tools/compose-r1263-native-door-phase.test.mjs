// Exact candidate source and pure clock reconciliation checks only. No application startup or API.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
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
await assert.rejects(()=>prepareR1263NativeDoorPhase({originalWorker:originalWorker+' ',originalEntry}));
console.log(JSON.stringify({sourceOnly:true,fullModuleSyntax:7,exactInverse:true,oldProjectionReset:old.resetCalls,newProjectionReset:next.resetCalls,previousMotion:priorMotion,nextMotion:next.motion,heldSeconds:held.seconds,resumeSeconds:advance.seconds,officialAcceptance:false,formalWrites:0}));
