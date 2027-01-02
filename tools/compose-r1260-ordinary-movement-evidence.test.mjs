import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeR1260OrdinaryMovementEvidence,composeOrdinaryMovementEvidenceOnReviewedLeaf,pins} from './compose-r1260-ordinary-movement-evidence.mjs';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const base=readFileSync(process.argv[2]??'original-city2d-rebuild-session.js','utf8');
const out=composeR1260OrdinaryMovementEvidence(base);assert.equal(sha(out),pins.candidate);
const segment=(s,e)=>out.slice(out.indexOf(s),out.indexOf(e,out.indexOf(s)));
const keep=segment('  function preserveOriginalOrdinaryEvidence(','  function persistDraft(');
const recover=segment('  async function recoverMovementFault(','\n  const canRecoverBuilding=');
const original={seq:4,point:[1,2],scene:'street',motionMs:120};const request={seq:4,points:[[3,2],[5,2]],acceptPrefix:true};
const same=(a,b)=>!!a&&!!b&&a[0]===b[0]&&a[1]===b[1];
const prove=new Function('saved','outbox','persistMovement','same','steps',`let draftStored=false;${keep};return preserveOriginalOrdinaryEvidence`);
{
 let calls=[];const candidate={saved:original,request};let fn=prove(original,{archiveOrdinary:x=>{calls.push(['archive',x]);return true}},q=>{calls.push(['persist',q]);return true},same,[[6,2]]);
 assert.equal(fn(candidate,'real-other-scene'),true);assert.deepEqual(calls,[['persist',candidate],['archive','real-other-scene']]);
 calls=[];fn=prove(original,{archiveOrdinary:x=>{calls.push(x);return true}},()=>false,same,[]);assert.equal(fn(candidate,'reason'),false);assert.deepEqual(calls,[]);
 const record={saved:original,request,tail:[[6,2]]};const foreign={seq:9,point:[50,50],scene:'indoor',door:'b',level:2,motionMs:400};
 fn=prove(foreign,{read:()=>record,archiveOrdinary:x=>{calls.push(x);return true}},()=>assert.fail('foreign steps merged'),same,[[70,80]]);
 assert.equal(fn(candidate,'old'),true);assert.deepEqual(calls,['old']);
 fn=prove(foreign,{read:()=>({...record,saved:{...original,motionMs:121}}),archiveOrdinary:()=>assert.fail('wrong record archived')},()=>assert.fail('foreign'),same,[]);assert.equal(fn(candidate,'old'),false);
 fn=prove(original,{archiveOrdinary:()=>false},()=>true,same,[]);assert.equal(fn(candidate,'old'),false);
 // Existing draftStored flag must never manufacture a successful latest write.
 let fenced=0;const oldAttempt={saved:original,request,tail:[[6,2]]};const failedWrite=prove(original,{read:()=>oldAttempt,archiveOrdinary:()=>{fenced++;return true}},()=>false,same,[[6,2]]);assert.equal(failedWrite({saved:original,request,readOnlyRefusal:true}),false);assert.equal(fenced,1);
 const failed=prove(original,{write:()=>false,archiveOrdinary:()=>assert.fail('stale prior draft incorrectly archived')},()=>true,same,[[6,2]]);assert.equal(failed({saved:original,request,localDraft:true},'old'),false);
 const draft={saved:original,request,localDraft:true};fn=prove(original,{write:()=>false,archiveOrdinary:()=>assert.fail('failed write archived')},()=>assert.fail('draft'),same,[]);assert.equal(fn(draft,'old'),false);
 const inB={...original,scene:'indoor',door:'A',level:0};fn=prove(foreign,{read:()=>({...record,saved:{...inB,door:'B'}}),archiveOrdinary:()=>assert.fail('wrong indoor archived')},()=>assert.fail('foreign'),same,[]);assert.equal(fn({saved:inB,request},'old'),false);
}
const make=new Function('original','request','same','recoverSource',`return (()=>{
 let candidate={saved:original,request},movementFault=candidate,saved=original,fault='original fault',locked=false,sending=false,retainedFlight=null,draftStored=false,steps=[[7,2]],queuedMotionDistance=2;
 let result='restore',p=original,readError=null,onRead=()=>{},lastAction='',persistCount=0,clearCount=0,retires=0;
 const preserveOriginalOrdinaryEvidence=()=>true,canRecoverMovement=()=>!!movementFault&&!!fault,visibleWalkRead=async()=>{await onRead();if(readError)throw readError;return {pose:p,journey:{clock:{}},ok:true}},verifiedMovementRead=q=>q.pose,movementRecovery=()=>result,temporaryMapFailure=e=>e?.code==='map-tmp',retireMovementFault=()=>{retires++;movementFault=null;fault='retired'},distanceAlong=(p,steps)=>steps.reduce((n,x)=>n+Math.abs(x[0]-p[0]),0),uniqueWalkPrefix=(list,p)=>{const a=list.map((x,i)=>same(x,p)?i:-1).filter(i=>i>=0);return a.length===1?a[0]:-1},persistDraft=()=>{persistCount++},outbox={clear(){clearCount++}},onChange=a=>lastAction=a,expectRevision=()=>{},restore=()=>{throw Error('forbidden restore')};
 const get=()=>({saved,fault,movementFault,steps,persistCount,clearCount,retires,lastAction,locked});
 return {get,config(x){if(x.result!==undefined)result=x.result;if(x.p)p=x.p;if(x.readError)readError=x.readError;if(x.readOnly)candidate.readOnlyRefusal=true;if(x.cold){candidate.coldObservation=true;candidate.awaitingCommit=true;}if(x.foreign)onRead=()=>{fault='foreign fault'};if(x.replaced)onRead=()=>{saved=x.replaced};if(x.otherCandidate)onRead=()=>{movementFault={saved:original,request}}},run:eval('( '+recoverSource+' )')};
})()`);
{
 let h=make(original,request,same,recover);assert.equal(await h.run(),false);assert.deepEqual(h.get().steps,[[7,2]]);assert.equal(h.get().clearCount,0);assert.equal(h.get().fault,'original fault');
 h=make(original,request,same,recover);h.config({result:'committed',p:{...original,seq:5,point:[5,2]}});assert.equal(await h.run(),true);assert.deepEqual(h.get().steps,[[7,2]]);assert.equal(h.get().saved.seq,5);assert.equal(h.get().persistCount,1);assert.equal(h.get().clearCount,0);
 h=make(original,request,same,recover);h.config({result:'restore',p:{...original,seq:5,point:[3,2]}});assert.equal(await h.run(),true);assert.deepEqual(h.get().steps,[[5,2],[7,2]]);
 h=make(original,request,same,recover);h.config({result:'committed',p:{...original,seq:5,point:[5,2]},foreign:true});assert.equal(await h.run(),false);assert.equal(h.get().fault,'foreign fault');assert.equal(h.get().saved,original);
 h=make(original,request,same,recover);const replaced={...original,seq:8,point:[50,50]};h.config({result:'committed',p:{...original,seq:5,point:[5,2]},replaced});assert.equal(await h.run(),false);assert.equal(h.get().saved,replaced);assert.equal(h.get().retires,0);
 h=make(original,request,same,recover);h.config({otherCandidate:true});assert.equal(await h.run(),false);assert.equal(h.get().fault,'original fault');assert.equal(h.get().retires,0);
 for(const e of [{code:'map-tmp'},{status:429},{status:500},new Error('actor map window superseded')]){h=make(original,request,same,recover);h.config({readError:e});assert.equal(await h.run(),false);assert.equal(h.get().retires,0);assert.equal(h.get().fault,'original fault')}
 h=make(original,request,same,recover);h.config({readOnly:true});assert.equal(await h.run(),false);assert.equal(h.get().retires,0);assert.equal(h.get().clearCount,0);
 h=make(original,request,same,recover);h.config({cold:true});assert.equal(await h.run(()=>true,true),false);assert.equal(h.get().retires,0);assert.equal(h.get().clearCount,0);assert.deepEqual(h.get().steps,[[7,2]]);
}
// Actual extracted outbox serialization only; no game/client/network execution.
const outboxSource=segment('export function ordinaryOutbox(','\n// An ambiguous move').replace('export function','function');
const memory=new Map(),oldWindow=globalThis.window,oldStorage=globalThis.sessionStorage;
globalThis.window={};globalThis.sessionStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>{memory.set(k,v)},removeItem:k=>memory.delete(k)};
try{
 const makeBox=new Function('scope','pin','life','same',`const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),across=100,deep=100,streetTop=()=>100000,localTailPoints=4096,requirePin=p=>p,expectRevision=(a,b)=>{if(a.manifestDigest!==b.manifestDigest)throw Error('pin')};${outboxSource};return ordinaryOutbox(scope,pin,life)`);
 const pin={manifestDigest:'a'.repeat(64)},box=makeBox('b'.repeat(64),pin,'c'.repeat(64),same),before={...original,pin},req={...request,pin,action:'move'};
 assert.ok(box.write(before,req,[[7,2]],false,true));assert.equal(box.read().readOnlyRefusal,true);assert.equal(box.read().draft,undefined);
 assert.equal(box.write(before,req,[[7,2]],true,true),false);assert.equal(box.read().readOnlyRefusal,true);
 const reloaded=makeBox('b'.repeat(64),pin,'c'.repeat(64),same);assert.equal(reloaded.read().readOnlyRefusal,true);
 assert.match(out,/pending.readOnlyRefusal===true\?\{readOnlyRefusal:true\}:\{awaitingCommit:true,coldObservation:true\}/);assert.match(out,/else if\(pending.readOnlyRefusal===true\)/);assert.match(out,/saved.door===pending.saved.door&&saved.level===pending.saved.level/);assert.match(out,/prior.readOnlyRefusal===true\?\{readOnlyRefusal:true\}:\{awaitingCommit:true,coldObservation:true\}/);assert.match(out,/prior.draft!==true&&prior.readOnlyRefusal!==true&&p.seq===before.seq\+1/);
}finally{if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;if(oldStorage===undefined)delete globalThis.sessionStorage;else globalThis.sessionStorage=oldStorage}
const actualRetire=segment('  function retireMovementFault(','\n  // The original walk');
const retired=new Function('candidate','source','ok',`let movementFault=candidate,retainedFlight=null,draftStored=true,fault='old';let attempts=0;const preserveOriginalOrdinaryEvidence=()=>{attempts++;return ok};eval('('+source+')')(false);return {movementFault,fault,attempts,draftStored}`);
let retained=retired({saved:original,request},actualRetire,false);assert.equal(retained.movementFault.retainOnly,true);assert.equal(retained.attempts,1);assert.equal(retained.draftStored,true);assert.match(retained.fault,/自动恢复存储/);
retained=retired({saved:original,request},actualRetire,true);assert.equal(retained.movementFault,null);assert.equal(retained.draftStored,false);
assert.match(out,/if\(preserveFlight\|\|fault&&movementFault\?\.request!==request\)/);assert.match(out,/preserveOriginalOrdinaryEvidence\(original,archiveMoveReason\)/);assert.match(out,/if\(saved!==before\)\{paceNotBefore=/);assert.doesNotMatch(recover,/await restore\(/);
if(process.argv[3]){const v5=readFileSync(process.argv[3],'utf8');const v6=composeOrdinaryMovementEvidenceOnReviewedLeaf(v5);assert.ok(v6.includes('commitMetro=null'));assert.ok(v6.includes('ownMovementCurrent'));}
console.log('Ordinary movement pure source contracts passed: owner-bound archive, storage failures, stale scene, original full/prefix/unchanged, foreign async owner and fault, transient reads, old and reviewed composition. No game runtime.');
if(process.argv[4]){
 const {composeR1260OrdinaryMovementEvidenceEntry}=await import('./compose-r1260-ordinary-movement-evidence.mjs');
 const p=composeR1260OrdinaryMovementEvidenceEntry(readFileSync(process.argv[4],'utf8'));
 assert.equal(p.sha,'fbfed5cea2a8f79b8436bc58daf8a6190b93c7eb10968d1ff0d2d10b3a3ba845');assert.deepEqual(p.cacheEdges,[1,2]);assert.ok(p.inverseExact);assert.equal(p.session,out);
}
