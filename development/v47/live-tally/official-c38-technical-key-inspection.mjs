import {WorkerEntrypoint} from 'cloudflare:workers';
export {default,C38Counter} from './official-c38-count-entry.mjs';
const H=/^302e020100300506032b657004220420[0-9a-f]{64}$/,ID=/^[a-f0-9-]{36}$/;
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export class C38TechnicalKeyInspection extends WorkerEntrypoint{
 async fetch(){return new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});}
 // No caller-provided bytes; only the public component and fixed statement.
 async prove(){
  const e=this.env,scope=e.SCOPE,version=e.CF_VERSION_METADATA?.id,secret=e.CUSTODY_ED25519_PKCS8;
  if(arguments.length!==0||!['player','political-npc','certifier'].includes(scope)||!ID.test(version??'')||typeof secret!=='string'||!H.test(secret))
   throw Error('invalid-c38-key-inspection');
  const der=Uint8Array.from(secret.match(/../g),x=>parseInt(x,16));let key;
  try{key=await crypto.subtle.importKey('pkcs8',der,'Ed25519',true,['sign']);}finally{der.fill(0);}
  const x=(await crypto.subtle.exportKey('jwk',key)).x;
  if(typeof x!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(x))throw Error('missing-ed25519-public-key');
  const pub=hex(Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0)));
  const keyId='c38-'+scope+'-live-01';
  const wire=new TextEncoder().encode(JSON.stringify(['xile-C38-technical-key-possession/1',scope,keyId,version,pub]));
  return {scope,keyId,version,publicKey:pub,signature:hex(await crypto.subtle.sign('Ed25519',key,wire))};
 }
}