// Independent reversible household-history client patch. Never changes Worker main, routes, bindings, or D1.
import {oldMount,nextMount,oldSHA,nextSHA} from './fixtures/g10-r783-household-history-reference.mjs';
const hash=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)))].map(n=>n.toString(16).padStart(2,'0')).join('');
export async function composeHouseholdHistory(source,pin=oldSHA){
 if(pin!==oldSHA||await hash(source)!==pin)throw Error('exact current R783 household module required');
 if(source.split(oldMount).length!==2)throw Error('missing or ambiguous original mount');
 const runtime=source.replace(oldMount,()=>nextMount);
 if(await hash(runtime)!==nextSHA)throw Error('candidate digest mismatch');
 async function rollback(now){
  if(now!==runtime||await hash(now)!==nextSHA||now.split(nextMount).length!==2)throw Error('changed candidate');
  const prior=now.replace(nextMount,()=>oldMount);
  if(prior!==source||await hash(prior)!==oldSHA)throw Error('inexact rollback');
  return prior;
 }
 await rollback(runtime);
 return {runtime,rollback,report:{source:oldSHA,candidate:nextSHA,changedModules:1,changedAnchors:1,serverWrites:0,mainChanged:false}};
}
