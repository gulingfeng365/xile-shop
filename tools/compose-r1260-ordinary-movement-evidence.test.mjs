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
 let calls=[];const candidate={saved:original,request};let fn=prove(original,{archiveOrdinary:x=>calls.push(['archive',x])},q=>{calls.push(['persist',q]);return true},same,[[6,2]]);
 assert.equal(fn(candidate,'real-other-scene'),true);assert.deepEqual(calls,[['persist',candidate],['archive','real-other-scene']]);
 calls=[];fn=prove(original,{archiveOrdinary:x=>calls.push(x)},()=>false,same,[]);assert.equal(fn(candidate,'reason'),false);assert.deepEqual(calls,[]);
 const record={saved:original,request,tail:[[6,2]]};const foreign={seq:9,point:[50,50],scene:'indoor',door:'b',level:2,motionMs:400};
 fn=prove(foreign,{read:()=>record,archiveOrdinary:x=>calls.push(x)},()=>assert.fail('foreign steps merged'),same,[[70,80]]);
 assert.equal(fn(candidate,'old'),true);assert.deepEqual(calls,['old']);
 fn=prove(foreign,{read:()=>({...record,saved:{...original,motionMs:121}}),archiveOrdinary:()=>assert.fail('wrong record archived')},()=>assert.fail('foreign'),same,[]);assert.equal(fn(candidate,'old'),false);
 const draft={saved:original,request,localDraft:true};fn=prove(original,{write:()=>false,archiveOrdinary:()=>assert.fail('failed write archived')},()=>assert.fail('draft'),same,[]);assert.equal(fn(draft,'old'),false);
 const inB={...original,scene:'indoor',door:'A',level:0};fn=prove(foreign,{read:()=>({...record,saved:{...inB,door:'B'}}),archiveOrdinary:()=>assert.fail('wrong indoor archived')},()=>assert.fail('foreign'),same,[]);assert.equal(fn({saved:inB,request},'old'),false);
}
const make=new Function('original','request','same','recoverSource',`return (()=>{
 let candidate={saved:original,request},movementFault=candidate,saved=original,fault='original fault',locked=false,sending=false,retainedFlight=null,draftStored=false,steps=[[7,2]],queuedMotionDistance=2;
 let result='restore',p=original,readError=null,onRead=()=>{},lastAction='',persistCount=0,clearCount=0,retires=0;
 const canRecoverMovement=()=>!!movementFault&&!!fault,visibleWalkRead=async()=>{await onRead();if(readError)throw readError;return {pose:p,journey:{clock:{}},ok:true}},verifiedMovementRead=q=>q.pose,movementRecovery=()=>result,temporaryMapFailure=e=>e?.code==='map-tmp',retireMovementFault=()=>{retires++;movementFault=null;fault='retired'},distanceAlong=(p,steps)=>steps.reduce((n,x)=>n+Math.abs(x[0]-p[0]),0),uniqueWalkPrefix=(list,p)=>{const a=list.map((x,i)=>same(x,p)?i:-1).filter(i=>i>=0);return a.length===1?a[0]:-1},persistDraft=()=>{persistCount++},outbox={clear(){clearCount++}},onChange=a=>lastAction=a,expectRevision=()=>{},restore=()=>{throw Error('forbidden restore')};
 const get=()=>({saved,fault,movementFault,steps,persistCount,clearCount,retires,lastAction,locked});
 return {get,config(x){if(x.result!==undefined)result=x.result;if(x.p)p=x.p;if(x.readError)readError=x.readError;if(x.readOnly)candidate.readOnlyRefusal=true;if(x.foreign)onRead=()=>{fault='foreign fault'};if(x.replaced)onRead=()=>{saved=x.replaced};if(x.otherCandidate)onRead=()=>{movementFault={saved:original,request}}},run:eval('( '+recoverSource+' )')};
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
}
assert.match(out,/if\(preserveFlight\|\|fault&&movementFault\?\.request!==request\)/);assert.match(out,/preserveOriginalOrdinaryEvidence\(ordinaryFlight,archiveMoveReason\)/);assert.match(out,/if\(saved!==before\)\{paceNotBefore=/);assert.doesNotMatch(recover,/await restore\(/);
if(process.argv[3]){const v5=readFileSync(process.argv[3],'utf8');const v6=composeOrdinaryMovementEvidenceOnReviewedLeaf(v5);assert.ok(v6.includes('commitMetro=null'));assert.ok(v6.includes('ownMovementCurrent'));}
console.log('Ordinary movement pure source contracts passed: owner-bound archive, storage failures, stale scene, original full/prefix/unchanged, foreign async owner and fault, transient reads, old and reviewed composition. No game runtime.');
if(process.argv[4]){
 const {composeR1260OrdinaryMovementEvidenceEntry}=await import('./compose-r1260-ordinary-movement-evidence.mjs');
 const p=composeR1260OrdinaryMovementEvidenceEntry(readFileSync(process.argv[4],'utf8'));
 assert.equal(p.sha,'9d892d8a9b7919dff3e84bf0b6de1513bbffc2f3511128d48f25da91909c2d45');assert.deepEqual(p.cacheEdges,[1,2]);assert.ok(p.inverseExact);assert.equal(p.session,out);
}
