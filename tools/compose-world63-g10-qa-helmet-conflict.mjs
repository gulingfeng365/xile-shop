// Exact additive, reversible integration for the existing default-off QA helmet
// scope. The old legal transaction, native receipt and all retry counts remain.
// No source mutation, filesystem writes, deployment, binding change, or secret I/O.
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const count=(s,k)=>s.split(k).length-1;
const ensure=(b,m)=>{if(!b)throw Error(m)};
export const gatePins=Object.freeze({prior:'80874c8e19d14d07b10ed600635352b0bc895e416b5b0d8a93a674ae36a8ac1c',candidate:'8bbe4288d6f2e8b7513fb448d37ccdbed40236824b52581e2da3bb9953015ca1'});
const imports=["import {stageQaHelmet,postValidateQaHelmet,qaHelmetAuthority} from './world63-qa-helmet-domain.mjs';","import {WALKING_PRESENCE_MS} from './presence.mjs';"];
const names=['formalQaHelmetEntry','gateQaHelmetWrite','qaHelmetCommand','checkQaHelmetCommand','applyQaHelmetStage','validateQaHelmetResult'];
const oldExports=['export const '+names[0],'export async function '+names[1],'export function '+names[2],'export async function '+names[3],'export function '+names[4],'export function '+names[5]];
function packedGate(src,extra=false){
 for(const imp of imports){ensure(count(src,imp)===1,'exact prior gate import required');src=src.replace(imp,'')}
 for(const exp of [...oldExports,...extra?['export async function describeQaHelmetCommitConflict']:[]]){ensure(count(src,exp)===1,'exact reviewed export required');src=src.replace(exp,exp.slice(7))}
 ensure(!/^\s*(?:import|export)\b/m.test(src),'unexpected module reference');
 return src;
}
const workerNames=names.filter(n=>n!=='gateQaHelmetWrite');
const oldImport="import {"+workerNames.join(',')+"} from './world63-qa-helmet-write-gate.mjs';";
const newImport="import {"+[...workerNames,'describeQaHelmetCommitConflict'].join(',')+"} from './world63-qa-helmet-write-gate.mjs';";
const oldSourceCatch='if(/society_conflict|UNIQUE constraint/.test(e.message))continue;';
const newSourceCatch="if(/society_conflict|UNIQUE constraint/.test(e.message)){\n     if(qaHelmetFence&&attempt===4)throw new RuleError(await describeQaHelmetCommitConflict(db,qaHelmetFence));\n     continue;\n    }";
const oldPackedReturn='return {'+names.join(',')+'};\n})(domain,hh);}';
const newPackedReturn='return {'+[...names,'describeQaHelmetCommitConflict'].join(',')+'};\n})(domain,hh);}';
const oldPackedCatch='if(/society_conflict|UNIQUE constraint/.test(j.message)){if(_orderCAS';
const newPackedCatch='if(/society_conflict|UNIQUE constraint/.test(j.message)){if(__g10QaArmorFence&&c===4)throw new d0(await __g10QaHelmetGate().describeQaHelmetCommitConflict(A,__g10QaArmorFence));if(_orderCAS';
function transform(value,steps,reverse=false){
 for(const x of reverse?[...steps].reverse():steps){
  const [a,b]=reverse?[x[1],x[0]]:x;
  ensure(count(value,a)===1&&count(value,b)===0,'exact original scoped CAS anchor differs');
  value=value.replace(a,()=>b);
 }
 return value;
}
function sourceSteps(){return [[oldImport,newImport],[oldSourceCatch,newSourceCatch]]}
async function packedSteps(prior,candidate){
 ensure(await sha(prior)===gatePins.prior&&await sha(candidate)===gatePins.candidate,'exact independently reviewed gate sources required');
 return [[packedGate(prior),packedGate(candidate,true)],[oldPackedReturn,newPackedReturn],[oldPackedCatch,newPackedCatch]]
}
export async function composeQaHelmetConflictSource(worker,pin){
 ensure(await sha(worker)===pin,'exact integrated source pin required');
 const next=transform(worker,sourceSteps());
 ensure(transform(next,sourceSteps(),true)===worker,'exact source inverse required');
 return {worker:next,priorSha:pin,candidateSha:await sha(next),anchors:2,restoredExact:true}
}
export async function restoreQaHelmetConflictSource(worker,proof){
 ensure(await sha(worker)===proof.candidateSha,'exact candidate source pin required');
 const prior=transform(worker,sourceSteps(),true);
 ensure(await sha(prior)===proof.priorSha,'exact original source hash mismatch');return prior
}
export async function composeQaHelmetConflictPacked(main,pin,prior,candidate){
 ensure(await sha(main)===pin,'exact active main pin required');
 const steps=await packedSteps(prior,candidate),next=transform(main,steps);
 ensure(transform(next,steps,true)===main,'exact packed inverse required');
 return {main:next,priorSha:pin,candidateSha:await sha(next),anchors:3,restoredExact:true,bindingChanges:0}
}
export async function restoreQaHelmetConflictPacked(main,proof,prior,candidate){
 ensure(await sha(main)===proof.candidateSha,'exact candidate packed pin required');
 const before=transform(main,await packedSteps(prior,candidate),true);
 ensure(await sha(before)===proof.priorSha,'exact original packed hash mismatch');return before
}
