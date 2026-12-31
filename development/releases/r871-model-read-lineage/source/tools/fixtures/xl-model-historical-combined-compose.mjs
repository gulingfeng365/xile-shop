// Optional historical anonymous-model clock is a separate candidate.
// Phase 1 returns original history-only host/core, not combined read surfaces.
// Phase 2 uses combinedHost only after actual approved same-epoch seal.
import {prepareHistoricalModelHostPatch} from './xl10-original-model-historical-clock-patch.mjs';
import {hostAppend} from './xl5-model-economy-host-append.mjs';
import {routineHostAppend} from './xl10-model-routine-host-append.mjs';
export const historicalCombinedPin=Object.freeze({"core":"f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6","owner":"36d94228f30e6d518fafa630f438f95b9a99fa86ca8862568e3f3cfe01c243ac","combined":"56cf97a881bf7317c84dedb494324c7182b2358c73cae30020f263f9767b4a34","bytes":325903});
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export async function prepareHistoricalCombinedOwner({core,owner}){
 const p=await prepareHistoricalModelHostPatch({core,owner}),bytes=new TextEncoder();
 if(p.coreSHA!==historicalCombinedPin.core||p.ownerSHA!==historicalCombinedPin.owner)throw Error('historical role source changed');
 const rt=new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(routineHostAppend.appendGzipBase64),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(rt.byteLength!==routineHostAppend.appendBytes||await digest(rt)!==routineHostAppend.appendSHA)throw Error('routine append changed');
 const combinedHost=p.host+hostAppend+new TextDecoder('utf-8',{fatal:true}).decode(rt);
 if(bytes.encode(combinedHost).byteLength!==historicalCombinedPin.bytes||await digest(bytes.encode(combinedHost))!==historicalCombinedPin.combined)throw Error('combined historical pin mismatch');
 return {...p,combinedHost,combinedOwnerSHA:historicalCombinedPin.combined,activation:'first historical-only host, then separate read RPC after actual seal; acceleration not in this candidate'};
}
