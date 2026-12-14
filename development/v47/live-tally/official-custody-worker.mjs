// Deploy one copy per role, NO workers.dev/preview URL, route, DB or other service.
// The only signature produced is a fixed-purpose possession proof. It can never
// serve as a receipt, result certificate, key authorization, or release signature.
import {challengeBytes,endpoint,hash,hex,raw,epoch,need} from './official-custody-wire.mjs';
const deny=()=>new Response(null,{status:403,headers:{'cache-control':'no-store'}});
export default {
 async fetch(req,env){
  try{
   const {SCOPE,KEY_ID,TRUST_ROOT,NOT_BEFORE,NOT_AFTER,ENVIRONMENT,CUSTODY_ED25519_PKCS8}=env;
   const now=Date.now();
   if(req.url!==endpoint||req.method!=='POST'||req.headers.get('Content-Type')!=='application/json'||
      !req.body||ENVIRONMENT!=='production'||!hash(TRUST_ROOT)||
      !epoch(NOT_BEFORE)||!epoch(NOT_AFTER)||now<NOT_BEFORE||now>=NOT_AFTER)return deny();
   const r=req.body.getReader(),buf=new Uint8Array(512);let n=0;
   for(;;){
    const {done,value}=await r.read();if(done)break;
    if(!value.length||n+value.length>buf.length){await r.cancel();return deny();}
    buf.set(value,n);n+=value.length;
   }
   const text=new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)),q=JSON.parse(text);
   if(!Array.isArray(q)||q.length!==4||text.length!==n||JSON.stringify(q)!==text)return deny();
   const msg=challengeBytes(SCOPE,KEY_ID,TRUST_ROOT,...q);
   // Standard 48-byte Ed25519 PKCS#8 v1 DER, in lower-case hex, from one
   // per-Worker encrypted secret. Never include its value in config or logs.
   need(typeof CUSTODY_ED25519_PKCS8==='string'&&/^302e020100300506032b657004220420[a-f0-9]{64}$/.test(CUSTODY_ED25519_PKCS8),'missing');
   const der=raw(CUSTODY_ED25519_PKCS8);
   let key;
   try{key=await crypto.subtle.importKey('pkcs8',der,'Ed25519',false,['sign']);}finally{der.fill(0);}
   const signature=hex(await crypto.subtle.sign('Ed25519',key,msg));
   if(Date.now()>=NOT_AFTER)return deny();
   return new Response(signature,{headers:{'content-type':'text/plain','cache-control':'private,no-store'}});
  }catch{return deny();}
 }
};
