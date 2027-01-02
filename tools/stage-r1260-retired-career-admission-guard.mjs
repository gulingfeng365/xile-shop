import {createHash} from 'node:crypto';
// Static exact-source composer only, never imported by the running game.
const hash=s=>createHash('sha256').update(s).digest('hex');
export const originalWorkerSHA256='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b';
const legacyReceiptConflict='if(R&&R.command!==JSON.stringify(n))throw new d0("\\u8BF7\\u6C42\\u7F16\\u53F7\\u5DF2\\u88AB\\u4F7F\\u7528");';
const failure='正式新工资报价、合同及预算尚未核实，本次未登记单位或新增任用。原任职、考核及已赚工资不受影响。';
// Only formal legacy commands, never the separate verified career owner.
// First guard before elapsed-state calculation and all business mutations.
// The authoritative original receipt read below remains the replay owner.
const early='if(f2(i)&&n?.type==="continueLife")throw new d0(I3);';
const preflight='if(e[u2]===!0&&(n?.type==="registry"||n?.type==="apply")){const __xlRetiredCareerReceipt=await l("SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?",t,n.request).first();if(!__xlRetiredCareerReceipt)throw new d0('+JSON.stringify(failure)+');if(__xlRetiredCareerReceipt.command!==JSON.stringify(n))throw new d0("请求编号已被使用");}';
const finalFence='if(e[u2]===!0&&!R&&(n.type==="registry"||n.type==="apply"))throw new d0('+JSON.stringify(failure)+');';
export const originalEdits=Object.freeze([
 Object.freeze({start:2369259,end:2369259+early.length,old:early,replacement:early+preflight}),
 Object.freeze({start:2371131,end:2371131+legacyReceiptConflict.length,old:legacyReceiptConflict,replacement:legacyReceiptConflict+finalFence})
]);
export function stageR1260RetiredCareerAdmission(original){
 if(typeof original!=='string'||hash(original)!==originalWorkerSHA256)throw Error('wrong original worker');
 let candidate=original;
 for(const e of [...originalEdits].reverse()){
  if(original.slice(e.start,e.end)!==e.old||original.indexOf(e.old)!==e.start||original.lastIndexOf(e.old)!==e.start)throw Error('nonunique original span');
  candidate=candidate.slice(0,e.start)+e.replacement+candidate.slice(e.end);
 }
 let inverse=candidate;
 for(const e of originalEdits){
  // previous inverse operations have already restored original offsets.
  if(inverse.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('bad inverse span');
  inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length);
 }
 if(inverse!==original)throw Error('inverse mismatch');
 return {candidate,sourceSHA256:hash(original),candidateSHA256:hash(candidate),inverseSHA256:hash(inverse),edits:originalEdits.map(e=>({start:e.start,end:e.end,originalSHA256:hash(e.old),replacementSHA256:hash(e.replacement),replacement:e.replacement}))};
}
