// Combined candidate from exact original #1482 host, pending any later clock-authority patch.
// The original routing/scheduling and model module remain byte-identical.
// Routine append source pinned from autonomous group commit c2cd2a3536d125ec69bf6e8acf4c0f2cb9b61950.
import {composeHost,originalHostSha,candidateHostSha} from './xl5-model-economy-host-append.mjs';
import {routineHostAppend} from './xl10-model-routine-host-append.mjs';
export const modelOwnerCombined=Object.freeze({original:originalHostSha,economyOnly:candidateHostSha,routineOnly:routineHostAppend.candidateSHA,
 candidate:"1bfc16904f3967456e580cbd3c501be3ba5861552fda510fa43019293356fab1",candidateBytes:321028,
 originalModel:routineHostAppend.coreSHA,namedEntrypoints:['NationalLifeEconomy','NationalLifeRoutineReferences'],
 activation:'separate explicit gates; no compute, storage, epoch or deployment changes'});
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export async function composeCombinedOwner(original){
 const bytes=new TextEncoder(),input=bytes.encode(original);
 if(input.byteLength!==routineHostAppend.originalBytes||await digest(input)!==modelOwnerCombined.original)throw Error('original host changed');
 const routineBytes=new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(routineHostAppend.appendGzipBase64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(routineBytes.byteLength!==routineHostAppend.appendBytes||await digest(routineBytes)!==routineHostAppend.appendSHA)throw Error('routine append changed');
 const rt=new TextDecoder('utf-8',{fatal:true}).decode(routineBytes);
 if(await digest(bytes.encode(original+rt))!==routineHostAppend.candidateSHA)throw Error('routine-only pin mismatch');
 const econ=await composeHost(original),combined=econ+rt;
 if(combined.slice(0,original.length)!==original||combined.slice(0,econ.length)!==econ||bytes.encode(combined).byteLength!==modelOwnerCombined.candidateBytes||
  await digest(bytes.encode(combined))!==modelOwnerCombined.candidate)throw Error('combined owner pin mismatch');
 return combined;
}
