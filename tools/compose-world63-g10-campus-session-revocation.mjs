// Exact source-only patch for two real shared society session-rejection
// paths. The six-campus panel already has its own idempotent remove.
// Do not apply from a stale host or to any nonmatching anchor.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const anchors=Object.freeze([
 'sessionRejected=true;workforceCapacityReadState.clear?.();ownerLease.revoke()',
 'sessionRejected=true;workforceCapacityReadState.clear?.();observePersonalScope(null)'
]);
const after=s=>s.replace('sessionRejected=true;','sessionRejected=true;clearCampusVocational();');
function once(s,old,next){if(s.split(old).length!==2)throw Error('unexpected campus revocation anchor');return s.replace(old,()=>next)}
export function composeCampusRevocation(host,expectedHash){
 if(!/^[a-f0-9]{64}$/.test(expectedHash)||sha(host)!==expectedHash)throw Error('wrong verified host');
 if(!host.includes('function clearCampusVocational(){campusVocationalPanel?.remove();campusVocationalTarget?.remove();campusVocationalPanel=campusVocationalTarget=campusVocationalLoading=null}')||!host.includes("dialog.addEventListener('close',clearCampusVocational)"))throw Error('existing disposal unavailable');
 let output=host;for(const old of anchors)output=once(output,old,after(old));
 return {output,before:expectedHash,after:sha(output)};
}
export function reverseCampusRevocation(host,afterHash,beforeHash){
 if(sha(host)!==afterHash)throw Error('wrong candidate host');let output=host;
 for(const old of anchors)output=once(output,after(old),old);
 if(sha(output)!==beforeHash)throw Error('invalid inverse');return output;
}
