// Current official R1260 phone UI only. Read-only receipt access, never submits a call.
import{createHash}from'node:crypto';const sha=x=>createHash('sha256').update(x).digest('hex');
export const originalPocketSha='2dc8a772b4a3439221d3ba8d2c6426e276629bb3528bc812f5c3514ad3c28f48';
const before=" function render(){\n  for(const choice of choices.children)choice.disabled=!!posting||!!pendingCall()||!data||data.paused||!same();\n  refresh.disabled=!!posting||!same();\n";
const after=" // A pending ordinary POST may already have committed. Allow only the existing\n // private read, not another call; keep pre-submit and officer locks unchanged.\n function syncCallReadControl(){\n  const readingPendingOrdinary=!!posting&&posting.scope===openedScope&&pendingCall()?.phase==='submission';\n  refresh.disabled=!same()||!!posting&&!readingPendingOrdinary;\n }\n function render(){\n  for(const choice of choices.children)choice.disabled=!!posting||!!pendingCall()||!data||data.paused||!same();\n  syncCallReadControl();\n";
const beforeMark="   if(attempt){attempt.phase='submission';unresolvedCalls.set(token.scope,attempt)}\n";
const afterMark="   if(attempt){attempt.phase='submission';unresolvedCalls.set(token.scope,attempt);if(posting===token&&same(n))syncCallReadControl()}\n";
export function stagePoliceCallReceiptRead(source,expectedParent=originalPocketSha){
 if(typeof source!=='string'||sha(source)!==expectedParent||! /^[a-f0-9]{64}$/.test(expectedParent))throw Error('exact current pocket source required');
 const begin=source.indexOf('export function installWorld63Phone('),read=source.indexOf(" async function read(fallback='')",begin),send=source.indexOf(' async function send(command)',read),end=source.indexOf('export function installCompactMapTools',send);
 if(begin<0||read<0||send<0||end<0||source.split(before).length!==2||source.split(beforeMark).length!==2||source.includes(after)||source.includes(afterMark))throw Error('actual phone anchors differ');
 const span=source.slice(begin,read);
 if(!span.includes(before)||!span.includes("const refresh=button('刷新接警记录',()=>read());")||!span.includes('choice.disabled=!!posting||!!pendingCall()||!data||data.paused||!same();')||!source.slice(read,send).includes("attempt.phase!=='submission'")||!source.slice(send,end).includes(beforeMark)||!source.slice(send,end).includes('if(dialog.open&&n!==sequence&&token.scope===openedScope&&same()&&(!data||attempt&&sent&&!readStarted))'))throw Error('original private read and write guards changed');
 const result=source.replace(before,()=>after).replace(beforeMark,()=>afterMark);
 if(result.split(after).length!==2||result.split(afterMark).length!==2||result.replace(afterMark,beforeMark).replace(after,before)!==source)throw Error('exact source inverse');
 return {source:result,original:expectedParent,candidate:sha(result),readOnly:true,mayDeploy:false,formalWriteAuthorized:false};
}
