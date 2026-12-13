// Dedicated source keys are configured server-side. No signer or write route is exported.
const FORMAT='xile-referendum-receipt/1';
const RULE='xile-next-referendum-equal-v1';
const MAX=100_000_000;
const SOURCES=new Set(['player','political-npc']);
const COUNT_KEYS=['registered','yes','no','invalid','blank'];
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const HASH=/^[a-f0-9]{64}$/;
const SIG=/^[a-f0-9]{128}$/;
const utf8=new TextEncoder();
const int=(x,max=MAX)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const valid=(x,regex)=>typeof x==='string'&&regex.test(x);
const fromHex=s=>Uint8Array.from(s.match(/../g),b=>parseInt(b,16));
const asHex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const digest=async input=>asHex(await crypto.subtle.digest('SHA-256',input));
function exact(obj,keys){
 return obj!==null&&typeof obj==='object'&&!Array.isArray(obj)
   &&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
}
function validate(b) {
 if(!exact(b,['electionId','source','part','registry','commitment','ballotRoot','counts'])) return null;
 if(!valid(b.electionId,ID)||!SOURCES.has(b.source)||!int(b.part,9999)||(b.source==='player'&&b.part!==0)
  ||![b.registry,b.commitment,b.ballotRoot].every(x=>valid(x,HASH))||!exact(b.counts,COUNT_KEYS)) return null;
 const c=Object.fromEntries(COUNT_KEYS.map(k=>[k,b.counts[k]]));
 if(!COUNT_KEYS.every(k=>int(c[k]))||c.yes+c.no+c.invalid+c.blank>c.registered)return null;
 return Object.freeze({electionId:b.electionId,source:b.source,part:b.part,registry:b.registry,commitment:b.commitment,ballotRoot:b.ballotRoot,counts:Object.freeze(c)});
}
function signedBytes(body,keyId) {
 return utf8.encode(JSON.stringify([FORMAT,RULE,keyId,body.electionId,body.source,body.part,
   body.registry,body.commitment,body.ballotRoot,...COUNT_KEYS.map(k=>body.counts[k])]));
}
export function referendumReceiptBytes(input,keyId){
 const b=validate(input);
 if(!b||!valid(keyId,ID))throw new TypeError('invalid referendum receipt');
 return signedBytes(b,keyId);
}
export function newReceiptVerifier(config) {
 if(!Array.isArray(config)||config.length<2||config.length>32)throw new TypeError('invalid trusted key list');
 const keys=new Map(), publicKeys=new Set();
 for(const row of config){
  if(!row||!valid(row.keyId,ID)||!SOURCES.has(row.source)||!valid(row.publicKey,HASH)
    ||keys.has(row.keyId)||publicKeys.has(row.publicKey))throw new TypeError('invalid or reused trusted key');
  publicKeys.add(row.publicKey);
  const key=crypto.subtle.importKey('raw',fromHex(row.publicKey),'Ed25519',false,['verify']);
  keys.set(row.keyId,{source:row.source,publicKey:row.publicKey,key});
 }
 if(new Set([...keys.values()].map(v=>v.source)).size!==SOURCES.size)throw new TypeError('missing source key');
 async function verifiedReceipt(envelope) {
  try{
   if(!exact(envelope,['format','keyId','signature','body'])||envelope.format!==FORMAT
    ||!valid(envelope.keyId,ID)||!valid(envelope.signature,SIG))return null;
   const body=validate(envelope.body), trusted=keys.get(envelope.keyId);
   if(!body||!trusted||trusted.source!==body.source)return null;
   const payload=signedBytes(body,envelope.keyId);
   if(!await crypto.subtle.verify('Ed25519',await trusted.key,fromHex(envelope.signature),payload))return null;
   const c=body.counts;
   const progressDigest=await digest(utf8.encode(JSON.stringify([body.electionId,body.source,body.part,body.registry,
    body.commitment,body.ballotRoot,...COUNT_KEYS.map(k=>c[k])])));
   return Object.freeze({body,evidence:Object.freeze({algorithm:'Ed25519',keyId:envelope.keyId,
    signature:envelope.signature,publicKey:trusted.publicKey,payloadDigest:await digest(payload),progressDigest,ballotRoot:body.ballotRoot})});
  }catch{return null;}
 }
 return Object.freeze({verifiedReceipt,authorizeReceipt:async envelope=>(await verifiedReceipt(envelope))?.body??null});
}
