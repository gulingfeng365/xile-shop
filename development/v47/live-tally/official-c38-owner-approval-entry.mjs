// Production owner approval configuration. Signing remains gated by the
// existing live owner-session decision logic and independently verified roll.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {bindOwnerApprovalWorkerV2} from './official-owner-vetted-source.mjs';
const H=/^[a-f0-9]{64}$/,K=/^[A-Za-z0-9_-]{1,64}$/,D=/^[a-f0-9-]{36}$/;
const raw=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const need=(x,c)=>{if(!x)throw Error('c38-owner-config:'+c);};
const textPins=x=>{need(typeof x==='string'&&x.length<=16000,'pins');return JSON.parse(x);};
async function resolve(env){
 const e=env.XILE_C38_ROLL_EVIDENCE,v=env.XILE_PLAYER_ROLL_HMAC_HEX,p=env.XILE_C38_UNIQUENESS_PUB;
 need(['readPendingPackage','readPrivatePackage','readUniquenessCertificate'].every(k=>typeof e?.[k]==='function')&&
  typeof v==='string'&&H.test(v)&&typeof p==='string'&&H.test(p),'private-roll-bindings');
 const bytes=raw(v);let playerRollKey;
 try{playerRollKey=await crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);}finally{bytes.fill(0);}
 const trustedUniquenessKey=await crypto.subtle.importKey('raw',raw(p),'Ed25519',true,['verify']);
 return {publicPins:textPins(env.XILE_C38_CUSTODY_PINS),buildDigest:env.BUILD_DIGEST,
   playerRollKey,trustedUniquenessKey,approvers:textPins(env.XILE_C38_SNAPSHOT_PINS),
   readPendingPackage:id=>e.readPendingPackage(id),readPrivatePackage:d=>e.readPrivatePackage(d),
   readUniquenessCertificate:(id,root)=>e.readUniquenessCertificate(id,root)};
}
export default bindOwnerApprovalWorkerV2(resolve);
export class C38OwnerKeyInspection extends WorkerEntrypoint {
 async fetch(){return new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});}
 // A fixed, non-approval-domain possession statement. No caller data and no
 // private export leaves this Worker. This does not approve or start any poll.
 async prove(){
  const e=this.env,p=e.OWNER_APPROVAL_ED25519_PKCS8,keyId=e.XILE_C38_OWNER_KEY_ID,version=e.CF_VERSION_METADATA?.id;
  need(arguments.length===0&&typeof keyId==='string'&&K.test(keyId)&&D.test(version??'')&&
   typeof p==='string'&&/^302e020100300506032b657004220420[a-f0-9]{64}$/.test(p),'owner-key-probe');
  const bytes=raw(p);let key;
  try{key=await crypto.subtle.importKey('pkcs8',bytes,'Ed25519',true,['sign']);}finally{bytes.fill(0);}
  const x=(await crypto.subtle.exportKey('jwk',key)).x;
  need(typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x),'ed25519-public-component');
  const pub=hex(Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0)));
  const wire=new TextEncoder().encode(JSON.stringify(['xile-C38-owner-key-possession/1',keyId,version,pub]));
  return Object.freeze({keyId,version,publicKey:pub,signature:hex(await crypto.subtle.sign('Ed25519',key,wire))});
 }
}
