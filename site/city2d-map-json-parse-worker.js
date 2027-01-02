// Dormant source candidate for the original authenticated map reader.
// Pure JSON decoding of bytes supplied by that reader; no fetch, import,
// credentials, map owner, storage, gameplay or server transaction access.
const protocol='xile-signed-initial-json-v1';
const limits=Object.freeze({'manifest.json':4*1024*1024,'directory.json':32*1024*1024});
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const idShape=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const keys=(x,list)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===list.length&&list.every(k=>Object.hasOwn(x,k));
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
async function parseInitialMapMessage(data){
 if(!keys(data,['protocol','id','path','pinDigest','rawDigest','byteLength','bytes'])||
    data.protocol!==protocol||!idShape(data.id)||typeof data.path!=='string'||!Object.hasOwn(limits,data.path)||
    !hex(data.pinDigest)||!hex(data.rawDigest)||!Number.isSafeInteger(data.byteLength)||
    data.byteLength<1||data.byteLength>limits[data.path]||!(data.bytes instanceof ArrayBuffer)||
    data.bytes.byteLength!==data.byteLength||data.path==='manifest.json'&&data.rawDigest!==data.pinDigest)return null;
 const {id,path,pinDigest,rawDigest,byteLength}=data,reply={protocol,id,path,pinDigest,rawDigest,byteLength};
 try{
  const bytes=new Uint8Array(data.bytes);
  if(await digest(bytes)!==rawDigest)return {...reply,ok:false};
  const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return {...reply,ok:true,value};
 }catch{return {...reply,ok:false}}
}
if(typeof DedicatedWorkerGlobalScope!=='function'||!(globalThis instanceof DedicatedWorkerGlobalScope))
 throw Error('dedicated initial map parser only');
let consumed=false;
globalThis.addEventListener('message',event=>{
 if(consumed)return;
 consumed=true;
 void parseInitialMapMessage(event.data).then(reply=>{if(reply)globalThis.postMessage(reply)}).catch(()=>{});
});
