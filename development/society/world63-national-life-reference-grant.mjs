// Read-only private bridge. One owner-signed deployment scope covers all
// eligible initialized original 600k coordinates; not per-person grants.
export const modelReferenceSource='79767f5394c1d64939ad17af81202a39cef624ec';
import {fingerprint} from './world63-national-life-checkpoint.mjs';
export const modelReferencePartitionAuthority=Symbol('private formal/model reference partition');
const mode='owner-approved-anonymous-600k-reference-v1',H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b,K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,160}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),keys=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const grantKeys=['mode','modelSource','root','directoryRoot','planHash',...pins,'approvalReceipt','issuedRealMs','expiresRealMs','modelOnly','authorizesIdentityAssignment','authorizesActualActivity'];
const data=x=>new TextEncoder().encode(JSON.stringify(x)),hex=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16)),sha=x=>fingerprint(data(x));
const flags=Object.freeze({modelOnly:true,authorizesIdentityAssignment:false,authorizesActualActivity:false,authorizesAttendance:false,authorizesPay:false,writes:0}),fail=code=>Object.freeze({ok:false,code,...flags});
export function modelReferenceGrantBytes(g){if(!keys(g,grantKeys)||g.mode!==mode||g.modelSource!==modelReferenceSource||!['root','directoryRoot','planHash',...pins.slice(2)].every(k=>H(g[k]))||!/^national-initial-world\.formal\.v[12]$/.test(g.epochId)||!N(g.epochAt,1)||!K(g.approvalReceipt)||!N(g.issuedRealMs)||!N(g.expiresRealMs,g.issuedRealMs+1)||g.expiresRealMs-g.issuedRealMs>12*3600000||g.modelOnly!==true||g.authorizesIdentityAssignment!==false||g.authorizesActualActivity!==false)throw Error('reference-grant-invalid');return data([mode,...grantKeys.map(k=>g[k])]);}
// One private operation observes a monotonic real-time floor; rollback is sticky.
export function monotonicReferenceClock(now=Date.now,floor=0){
 let last=floor,failed=!N(floor);
 const read=()=>{if(failed)return NaN;try{const v=now();if(!N(v,last)){failed=true;return NaN}last=v;return v}catch{failed=true;return NaN}};
 read.last=()=>failed?NaN:last;
 return Object.freeze(read);
}
export async function readModelReferenceGrant(env,now=Date.now){
 if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_FORMAL_MODEL_REFERENCE!==mode)return null;
 try{
  const realNow=typeof now==='function'?now:()=>now,raw=env.WORLD63_FORMAL_MODEL_REFERENCE_SCOPE,pk=env.WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY;if(typeof raw!=='string'||raw.length>3000||!H(pk))return null;
  const active=()=>env.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_FORMAL_MODEL_REFERENCE===mode&&env.WORLD63_FORMAL_MODEL_REFERENCE_SCOPE===raw&&env.WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY===pk;
  const v=JSON.parse(raw),g=v?.grant;const started=realNow();if(!keys(v,['grant','signature'])||typeof v.signature!=='string'||!/^[a-f0-9]{128}$/.test(v.signature)||!N(started,g?.issuedRealMs)||started>=g.expiresRealMs)return null;
  const bytes=modelReferenceGrantBytes(g),key=await crypto.subtle.importKey('raw',hex(pk),{name:'Ed25519'},false,['verify']);
  if(!await crypto.subtle.verify('Ed25519',key,hex(v.signature),bytes))return null;
  const grantDigest=await fingerprint(bytes),finished=realNow();
  if(!active()||!N(finished,started)||finished>=g.expiresRealMs)return null;
  return Object.freeze({...g,grantDigest});
 }catch{return null}
}
const requestKeys=['grantDigest','receiptId','stateHash','overlayDigest','district','firstOrdinal','count','coordinates'];
const legalRequest=(q,g)=>keys(q,requestKeys)&&q.grantDigest===g.grantDigest&&H(q.receiptId)&&H(q.stateHash)&&H(q.overlayDigest)&&K(q.district)&&N(q.firstOrdinal,1,25000000)&&N(q.count,1,512)&&q.firstOrdinal+q.count-1<=25000000&&Array.isArray(q.coordinates)&&q.coordinates.length<=q.count&&q.coordinates.every((o,i)=>N(o,q.firstOrdinal,q.firstOrdinal+q.count-1)&&(i===0||q.coordinates[i-1]<o));
const mappingDigest=(q,g,result)=>sha(['anonymous-reference-partition-v1',g.grantDigest,g.directoryRoot,g.root,q.receiptId,q.stateHash,q.overlayDigest,q.district,q.firstOrdinal,q.count,result.sealedDay,result.sealDigest,result.shardDigest,result.references.map(x=>[x.referenceCoordinate,x.anonymousModelSlot])]);
export {mode,H,N,K,same,keys,pins,flags,fail,legalRequest,mappingDigest};
