// Optional historical anonymous-model clock is a separate candidate.
// Phase 1 returns original history-only host/core, not combined read surfaces.
// Phase 2 uses combinedHost only after actual approved same-epoch seal.
import {prepareHistoricalModelHostPatch} from './xl10-original-model-historical-clock-final-patch.mjs';
import {hostAppend} from './xl5-model-economy-host-append.mjs';
import {routineHostAppend} from './xl10-model-routine-host-append.mjs';
export const historicalCombinedPin=Object.freeze({"core":"f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6","owner":"61d7709f49b48a3384e3cd1e154ff31a538f3b8d7050a5a0504027551b5c3d9e","combined":"0baed048e34b742ce4d03a855bc8205404c2387359689fdc635936885d2ac7e5","bytes":326472});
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
