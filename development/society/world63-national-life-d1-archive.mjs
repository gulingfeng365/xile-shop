// #1316 opaque checkpoint storage; preserves byte format, digest and conditional put.
// Distinct namespaces and manifest publication prevent read of incomplete staging data.
import {fingerprint} from './world63-national-life-checkpoint.mjs';
const block=256*1024,max=64*1024*1024;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const namespaceOk=x=>typeof x==='string'&&/^(inputs|archive):[a-f0-9]{64}$/.test(x);
const keyOk=x=>typeof x==='string'&&x.length<=280&&/^[a-zA-Z0-9._/-]+$/.test(x)&&!x.includes('..')&&!x.includes('//');
function bytes(x){if(x instanceof Uint8Array)return x;if(x instanceof ArrayBuffer)return new Uint8Array(x);if(Array.isArray(x))return Uint8Array.from(x);throw Error('bad-model-blob')}
const buf=x=>x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength);
const rowOk=r=>r&&hash(r.digest)&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&r.bytes<=max&&r.chunks===Math.ceil(r.bytes/block)&&typeof r.etag==='string'&&r.etag.length>0;
export function createD1ModelArchive(db,{namespace,enabled=()=>false,write=false}={}){
 if(!db?.prepare||!namespaceOk(namespace)||typeof enabled!=='function')return null;
 const scope=namespace.slice(namespace.indexOf(':')+1);
 const prefix=namespace.startsWith('inputs:')?'national-life-inputs/'+scope+'/':'national-life-v1/';
 const check=k=>{if(!enabled()||!keyOk(k)||!k.startsWith(prefix)||!k.includes('/'+scope+'/'))throw Error('model-storage-disabled-or-scope')};
 const session=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 async function get(key){
  check(key);const store=session();
  const r=await store.prepare('SELECT digest,bytes,chunks,etag FROM life_model_objects WHERE namespace=? AND object_key=?').bind(namespace,key).first();
  check(key);if(!r)return null;if(!rowOk(r))throw Error('model-manifest-invalid');
  return {size:r.bytes,etag:r.etag,customMetadata:{digest:r.digest},async arrayBuffer(){
   check(key);const out=new Uint8Array(r.bytes);
   // A manifest points at immutable content; a replacement cannot change its bytes.
   for(let i=0;i<r.chunks;i++){
    const v=await store.prepare('SELECT payload FROM life_model_chunks WHERE namespace=? AND digest=? AND part=?').bind(namespace,r.digest,i).first();
    check(key);if(!v)throw Error('model-chunk-missing');
    const data=bytes(v.payload);if(data.length!==Math.min(block,r.bytes-i*block))throw Error('model-chunk-length');
    out.set(data,i*block);
   }
   if(await fingerprint(out)!==r.digest)throw Error('model-chunk-integrity');
   check(key);return out.buffer;
  },async text(){return new TextDecoder('utf-8',{fatal:true}).decode(await this.arrayBuffer())}};
 }
 async function put(key,data,options={}){
  check(key);if(!write)throw Error('model-storage-readonly');
  const v=bytes(data),digest=await fingerprint(v),only=options.onlyIf;
  if(v.byteLength<1||v.byteLength>max||options.customMetadata?.digest!==digest||
   !only||Object.keys(only).length!==1||!(only.etagDoesNotMatch==='*'||typeof only.etagMatches==='string'&&only.etagMatches))throw Error('model-write-invalid');
  const store=session(),count=Math.ceil(v.length/block);
  // Reject stale conditional requests before any staging I/O; re-check CAS at publication.
  const current=await store.prepare('SELECT etag FROM life_model_objects WHERE namespace=? AND object_key=?').bind(namespace,key).first();
  check(key);
  if(only.etagDoesNotMatch==='*'?current!==null:current?.etag!==only.etagMatches)return null;
  for(let i=0;i<count;i++){
   check(key);const chunk=v.subarray(i*block,(i+1)*block);
   const saved=await store.prepare('INSERT OR IGNORE INTO life_model_chunks(namespace,digest,part,payload) VALUES(?,?,?,?)').bind(namespace,digest,i,buf(chunk)).run();
   if(!saved.success)throw Error('model-stage-failed');
   // Validate immutable existing chunks on retry to avoid publishing corrupted staged data.
   if(saved.meta?.changes===0){
    const old=await store.prepare('SELECT payload FROM life_model_chunks WHERE namespace=? AND digest=? AND part=?').bind(namespace,digest,i).first();
    if(!old||await fingerprint(bytes(old.payload))!==await fingerprint(chunk))throw Error('model-stage-collision');
   }
  }
  check(key);const etag=crypto.randomUUID();let result;
  if(only.etagDoesNotMatch==='*')
   result=await store.prepare('INSERT OR IGNORE INTO life_model_objects(namespace,object_key,digest,bytes,chunks,etag) VALUES(?,?,?,?,?,?)').bind(namespace,key,digest,v.length,count,etag).run();
  else result=await store.prepare('UPDATE life_model_objects SET digest=?,bytes=?,chunks=?,etag=? WHERE namespace=? AND object_key=? AND etag=?').bind(digest,v.length,count,etag,namespace,key,only.etagMatches).run();
  check(key);if(!result.success)throw Error('model-publish-failed');return result.meta?.changes===1?{etag}:null;
 }
 return write?Object.freeze({get,put}):Object.freeze({get});
}

