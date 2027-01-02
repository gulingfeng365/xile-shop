import {requirePin,sameRevision} from './city2d-map-contract.js';

// Source-only preparation: this build literal is deliberately false.
// No document, URL parameter, caller or player can activate the parser.
const ENABLE_OFF_THREAD_INITIAL_JSON=false;
const protocol='xile-signed-initial-json-v1';
const workerVersion='893cc2f61623caafeb39f7866a63d5b4ec77a40d9ced90a68683a50c70f97bf1';
const limits=Object.freeze({'manifest.json':4*1024*1024,'directory.json':32*1024*1024});
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const keys=(x,list)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===list.length&&list.every(k=>Object.hasOwn(x,k));
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const originalJSON=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
const abortReason=signal=>signal?.reason??new DOMException('Map read aborted','AbortError');
function checkAbort(signal){if(signal?.aborted)throw abortReason(signal)}
export const initialMapWorkerCandidateEnabled=()=>ENABLE_OFF_THREAD_INITIAL_JSON;
export const isInitialMapJSON=path=>typeof path==='string'&&Object.hasOwn(limits,path);

// Exact fixed same-origin asset under the current approved national pin.
// The page binding is only an additional gate, never a source of map
// authorization: the existing owner has already supplied bytes/pin/ref.
function approvedWorkerURL(pin){
 if(!ENABLE_OFF_THREAD_INITIAL_JSON||typeof globalThis.Worker!=='function'||
   typeof window==='undefined'||typeof document==='undefined'||!globalThis.isSecureContext)return null;
 try{
  if(!/^xl-map-02-[a-f0-9]{24}$/.test(pin.revision))return null;
  const page=new URL(globalThis.location.href),module=new URL(import.meta.url);
  const prefix='/world63-assets/national/'+pin.revision+'/';
  if(page.protocol!=='https:'||page.origin!==module.origin||module.pathname!==prefix+'city2d-map-initial-json.js')return null;
  const raw=document.getElementById('nationalMapBinding')?.textContent;
  if(typeof raw!=='string'||raw.length>4096)return null;
  const binding=JSON.parse(raw);
  if(binding.mode!=='approved'||!sameRevision(binding.pin,pin)||binding.reviewedManifestDigest!==pin.manifestDigest)return null;
  const url=new URL('./city2d-map-json-parse-worker.js?v=map-json-'+workerVersion,module);
  if(url.origin!==page.origin||url.pathname!==prefix+'city2d-map-json-parse-worker.js'||
     url.search!=='?v=map-json-'+workerVersion||url.hash||url.username||url.password)return null;
  return url;
 }catch{return null}
}

function tryWorker(url,request,copy,signal){
 return new Promise((resolve,reject)=>{
  let worker=null,timer=null,finished=false;
  const finish=(result,aborted=false)=>{
   if(finished)return;finished=true;
   if(timer!==null)clearTimeout(timer);
   signal?.removeEventListener?.('abort',onAbort);
   if(worker){
    worker.onmessage=worker.onerror=worker.onmessageerror=null;
    try{worker.terminate()}catch{}
   }
   if(aborted||signal?.aborted)reject(abortReason(signal));
   else resolve(result);
  };
  const onAbort=()=>finish(null,true);
  if(signal?.aborted)return onAbort();
  try{
   worker=new globalThis.Worker(url.href,{type:'module',name:'xile-signed-initial-map-json'});
   worker.onmessage=event=>{
    const data=event.data;
    if(!keys(data,['protocol','id','path','pinDigest','rawDigest','byteLength','ok','value'])||
       data.ok!==true||data.protocol!==request.protocol||data.id!==request.id||
       data.path!==request.path||data.pinDigest!==request.pinDigest||data.rawDigest!==request.rawDigest||
       data.byteLength!==request.byteLength||data.value===undefined||
       (request.path==='manifest.json'?!(data.value&&Object.getPrototypeOf(data.value)===Object.prototype):!Array.isArray(data.value)))return finish(null);
    finish({value:data.value});
   };
   worker.onerror=event=>{event?.preventDefault?.();finish(null)};
   worker.onmessageerror=()=>finish(null);
   signal?.addEventListener?.('abort',onAbort,{once:true});
   if(signal?.aborted)return onAbort();
   timer=setTimeout(()=>finish(null),4000);
   // Retain the private exact digest-checked copy for the original
   // native parser on timeout or Worker failure. Transfer only a copy.
   const transfer=copy.buffer.slice(copy.byteOffset,copy.byteOffset+copy.byteLength);
   worker.postMessage({...request,bytes:transfer},[transfer]);
  }catch{finish(null)}
 });
}

// Prospective original-reader helper only. It does not fetch, expose,
// activate, register, cache or verify the map schema. The current reader
// must still perform its original owner/pin/manifest/directory validation.
export async function parseCheckedInitialMapJSON(bytes,{pin,path,ref,nextTurn,signal}={}){
 const pinned=Object.freeze({...requirePin(pin)});checkAbort(signal);
 const expectedDigest=ref?.digest,expectedBytes=ref?.bytes;
 if(!isInitialMapJSON(path))throw Error('invalid initial map asset path');
 if(!(bytes instanceof ArrayBuffer||bytes instanceof Uint8Array)||!bytes.byteLength||
    bytes.byteLength>limits[path]||expectedBytes!=null&&bytes.byteLength!==expectedBytes)
   throw Error('invalid map data length');
 const copy=new Uint8Array(bytes instanceof ArrayBuffer?bytes.slice(0):bytes);
 if(!hex(expectedDigest)||path==='manifest.json'&&expectedDigest!==pinned.manifestDigest||await digest(copy)!==expectedDigest)
   throw Error('map data digest mismatch');
 checkAbort(signal);
 if(typeof nextTurn==='function')await nextTurn();
 checkAbort(signal);
 const url=approvedWorkerURL(pinned);
 if(url&&typeof crypto.randomUUID==='function'){
  const request={protocol,id:crypto.randomUUID(),path,pinDigest:pinned.manifestDigest,
    rawDigest:expectedDigest,byteLength:copy.byteLength};
  const result=await tryWorker(url,request,copy,signal);
  checkAbort(signal);
  // A changing document/owner binding must never use the old result.
  // The exact verified native parser remains the original fallback.
  if(result&&approvedWorkerURL(pinned)?.href===url.href)return result.value;
 }
 return originalJSON(copy);
}
