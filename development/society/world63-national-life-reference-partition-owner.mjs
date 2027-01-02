// Isolated model owner; separate from formal state and offline roster builder.
import {verifyDenseAnonymousReferenceManifest,readDenseAnonymousReferenceChunks} from './world63-national-life-reference-read.mjs';
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
import {lifeNamespace,readSealedLifeReport} from './world63-national-life-report.mjs';
import {validLifeProgress} from './world63-national-life-closure.mjs';
import {modelReferencePartitionAuthority,readModelReferenceGrant,monotonicReferenceClock,mode,H,N,K,same,keys,pins,flags,fail,legalRequest,mappingDigest} from './world63-national-life-reference-grant.mjs';
export function createSealedAnonymousReferenceModelOwner({readClock,now=Date.now}={}){
 let busy=false;
 return async function read(env,q,authority){
  if(authority!==modelReferencePartitionAuthority||busy||typeof readClock!=='function')return fail('private-model-owner-required');
  busy=true;
  const requestNow=monotonicReferenceClock(now);
  try{
   const initialRaw=env?.WORLD63_FORMAL_MODEL_REFERENCE_SCOPE,initialKey=env?.WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY,g=await readModelReferenceGrant(env,requestNow),archive=env.WORLD63_NATIONAL_LIFE_ARCHIVE,directory=env.WORLD63_NATIONAL_LIFE_REFERENCE_DIRECTORY,inputs=env.WORLD63_NATIONAL_LIFE_INPUTS;
   if(!g||!legalRequest(q,g)||!archive?.get||!directory?.get||!inputs?.get||g.root!==env.WORLD63_NATIONAL_LIFE_SOURCE||g.epochId!==env.WORLD63_NATIONAL_LIFE_EPOCH_ID||String(g.epochAt)!==env.WORLD63_NATIONAL_LIFE_EPOCH_AT||env.WORLD63_NATIONAL_LIFE_VIEW!=='owner-approved-model-aggregate-v1')return fail('private-model-scope-unavailable');
   const active=()=>env.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_FORMAL_MODEL_REFERENCE===mode&&env.WORLD63_FORMAL_MODEL_REFERENCE_SCOPE===initialRaw&&env.WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY===initialKey&&env.WORLD63_NATIONAL_LIFE_ARCHIVE===archive&&env.WORLD63_NATIONAL_LIFE_REFERENCE_DIRECTORY===directory&&env.WORLD63_NATIONAL_LIFE_INPUTS===inputs&&env.WORLD63_NATIONAL_LIFE_SOURCE===g.root&&env.WORLD63_NATIONAL_LIFE_EPOCH_ID===g.epochId&&String(g.epochAt)===env.WORLD63_NATIONAL_LIFE_EPOCH_AT&&env.WORLD63_NATIONAL_LIFE_VIEW==='owner-approved-model-aggregate-v1'&&(()=>{const real=requestNow();return N(real,g.issuedRealMs)&&real<g.expiresRealMs})();
   const clock=await readClock(env),prefix=lifeNamespace(g,g.root);
   const clockValid=c=>c?.ok===true&&c.source==='formal-committed-processed-clock-v1'&&same(c,g,['epochId','epochAt'])&&N(c.worldVersion,1)&&N(c.processedWorldMs,g.epochAt)&&N(c.clockRevision)&&c.writes===0&&c.clockWrites===0&&c.authorizesPay===false;
   if(!clockValid(clock)||!prefix||!active())return fail('model-clock-unverified');
   async function raw(store,key,limit,digest=null){if(!active())return null;const f=await store.get(key);if(!f||!N(f.size,1,limit)||!active())return null;const b=new Uint8Array(await f.arrayBuffer());if(b.byteLength!==f.size||!active())return null;const h=await fingerprint(b);return digest&&h!==digest?null:{b,h,f};}
   async function progress(){const p=await raw(archive,prefix+'progress',2048);if(!p||p.h!==p.f.customMetadata?.digest)return null;const v=parseBytes(p.b);return validLifeProgress(v,g)&&v.day>=2&&v.clockRevision<=clock.clockRevision&&v.worldVersion<=clock.worldVersion&&v.processedWorldMs<=clock.processedWorldMs?v:null;}
   const p=await progress();if(!p)return fail('model-complete-seal-unavailable');
   // Original sealed closure + report verification remains authoritative.
   // Offset may advance within the following day; immutable last closed
   // seal and report must remain exactly pinned. No mutable checkpoint read.
   const seal=await readSealedLifeReport(archive,{...g,...clock,root:g.root},p,active);if(seal?.modelOnly!==true||seal.actualAssignment!==false||seal.seal!==p.closedHash||seal.day!==p.day-1)return fail('model-seal-unverified');
   const d=await raw(directory,g.directoryRoot+'/manifest.json',262144,g.directoryRoot),manifest=d&&await verifyDenseAnonymousReferenceManifest(d.b,g);if(!manifest)return fail('anonymous-reference-directory-unverified');
   const row=manifest.districts.find(x=>x.district===q.district),cat=await raw(inputs,'national-life-inputs/'+g.root+'/catalogue.json',512*1024,g.root),original=cat&&parseBytes(cat.b)?.rows?.find(x=>x.district===q.district);
   if(!row||!original||row.inputDigest!==original.digest||row.first!==original.ordinalFirst||row.last!==original.ordinalLast||q.firstOrdinal<row.first||q.firstOrdinal+q.count-1>row.last)return fail('reference-district-mismatch');
   const index=await raw(directory,g.directoryRoot+'/districts/'+q.district+'.index.json',131072,row.indexDigest),references=index&&await readDenseAnonymousReferenceChunks(index.b,row,q.coordinates,async(offset,length)=>{if(!active())return null;const f=await directory.get(g.directoryRoot+'/districts/'+q.district+'.bin',{range:{offset,length}});if(!f||!active()||f.size!==row.bytes||f.range?.offset!==offset||f.range?.length!==length)return null;const b=new Uint8Array(await f.arrayBuffer());return active()&&b.byteLength===length?b:null;});
   if(!references)return fail('reference-coordinates-unavailable');
   const after=await progress(),fresh=await readClock(env),freshGrant=await readModelReferenceGrant(env,requestNow);
   if(!after||!same(after,p,['day','closedHash','reportHash'])||after.offset<p.offset||!clockValid(fresh)||fresh.worldVersion<clock.worldVersion||fresh.processedWorldMs<clock.processedWorldMs||fresh.clockRevision!==clock.clockRevision||freshGrant?.grantDigest!==g.grantDigest||!active())return fail('model-seal-or-grant-changed');
   const result={ok:true,source:'sealed-anonymous-reference-partition-v1',sealedDay:seal.day,sealDigest:seal.seal,shardDigest:row.digest,references,...flags};result.mappingDigest=await mappingDigest(q,g,result);
   if(!active())return fail('model-seal-or-grant-changed');
   return Object.freeze(result);
  }catch{return fail('private-model-reference-unavailable')}finally{busy=false}
 }
}
export {modelReferencePartitionAuthority,modelReferenceGrantBytes,readModelReferenceGrant} from './world63-national-life-reference-grant.mjs';
