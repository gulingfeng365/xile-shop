// Exact model namespace lease over existing R2 or D1 conditional primitives.
// Wall clock is ONLY for lease expiration, never a simulation/day selector.
import {fingerprint,textBytes,parseBytes} from './world63-national-life-checkpoint.mjs';
import {lifeNamespace} from './world63-national-life-report.mjs';
const leaseMs=16*60*1000; // scheduled invocation is bounded; expiry permits crash recovery.
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const off=code=>({ok:false,formal:false,code});
const tokenOk=t=>typeof t==='string'&&/^[a-f0-9-]{36}$/.test(t);
export async function withNationalLifeLease({archive,scope,active,run,now=Date.now}){
 const prefix=lifeNamespace(scope,scope.root);
 if(!prefix||!archive?.get||!archive.put||typeof active!=='function'||!active()||typeof run!=='function')return off('disabled');
 const key=prefix+'owner-lease',start=now(),token=crypto.randomUUID();
 if(!valid(start)||!valid(start+leaseMs))return off('lease-clock-invalid');
 async function read(){
  const object=await archive.get(key);
  if(!object)return null;
  if(!object.etag||!valid(object.size)||object.size>2048||object.size<1)throw Error('lease-object-invalid');
  const bytes=new Uint8Array(await object.arrayBuffer());
  if(bytes.length!==object.size||await fingerprint(bytes)!==object.customMetadata?.digest)throw Error('lease-integrity');
  const x=parseBytes(bytes);
  if(x.root!==scope.root||x.epochId!==scope.epochId||x.epochAt!==scope.epochAt||!tokenOk(x.token)||
   !valid(x.startedAt)||!valid(x.expiresAt)||x.expiresAt<x.startedAt||x.expiresAt-x.startedAt>leaseMs||
   !['held','free'].includes(x.state))throw Error('lease-scope');
  return {...x,etag:object.etag};
 }
 async function put(data,old){
  const bytes=textBytes(data);
  return archive.put(key,bytes,{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'},customMetadata:{digest:await fingerprint(bytes)}});
 }
 const data={root:scope.root,epochId:scope.epochId,epochAt:scope.epochAt,token,startedAt:start,expiresAt:start+leaseMs,state:'held'};
 let held=false;
 const current=async()=>{
  if(!held||!active()||now()>=data.expiresAt)return false;
  const p=await read();return active()&&now()<data.expiresAt&&p?.state==='held'&&p.token===token;
 };
 try{
  const old=await read();
  if(!active())return off('disabled');
  if(old?.state==='held'&&(old.expiresAt>start||old.startedAt>start))return off('busy');
  if(!await put(data,old))return off('busy');
  held=true;
  if(!await current())return off('lease-unconfirmed');
  const guard=async()=>{if(!await current())throw Error('model-lease-lost')};
  const local=()=>{if(!held||!active()||now()>=data.expiresAt)throw Error('model-lease-lost')};
  const scoped=Object.freeze({
   async get(k){local();const result=await archive.get(k);local();return result},
   async put(k,v,opts){await guard();if(k===key)throw Error('protected-model-lease');const result=await archive.put(k,v,opts);local();return result}
  });
  const result=await run(scoped);
  return await current()?result:off('lease-lost');
 }catch{return off('lease-unconfirmed')}
 finally{
  if(held)try{
   // Releasing after failure does not touch a checkpoint, and cannot release
   // a successor's lease. If unavailable expiry allows a future invocation.
   const old=await read();if(old?.token===token&&old.state==='held')
    await put({...data,state:'free'},old);
  }catch{}
 }
}

