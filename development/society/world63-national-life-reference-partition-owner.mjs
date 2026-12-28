// Read-only private bridge. One owner-signed deployment scope covers all
// eligible initialized original 600k coordinates; not per-person grants.
import {modelReferenceSource,verifyDenseAnonymousReferenceManifest,readDenseAnonymousReferenceChunks} from './world63-national-life-reference-directory.mjs';
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
import {lifeNamespace,readSealedLifeReport} from './world63-national-life-report.mjs';
import {validLifeProgress} from './world63-national-life-closure.mjs';
export const modelReferencePartitionAuthority=Symbol('private formal/model reference partition');
const mode='owner-approved-anonymous-600k-reference-v1',H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b,K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,160}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),keys=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const grantKeys=['mode','modelSource','root','directoryRoot','planHash',...pins,'approvalReceipt','issuedRealMs','expiresRealMs','modelOnly','authorizesIdentityAssignment','authorizesActualActivity'];
const data=x=>new TextEncoder().encode(JSON.stringify(x)),hex=x=>Uint8Array.from(x.match(/../g),s=>parseInt(s,16)),sha=x=>fingerprint(data(x));
const flags=Object.freeze({modelOnly:true,authorizesIdentityAssignment:false,authorizesActualActivity:false,authorizesAttendance:false,authorizesPay:false,writes:0}),fail=code=>Object.freeze({ok:false,code,...flags});
export function modelReferenceGrantBytes(g){if(!keys(g,grantKeys)||g.mode!==mode||g.modelSource!==modelReferenceSource||!['root','directoryRoot','planHash',...pins.slice(2)].every(k=>H(g[k]))||!/^national-initial-world\.formal\.v[12]$/.test(g.epochId)||!N(g.epochAt,1)||!K(g.approvalReceipt)||!N(g.issuedRealMs)||!N(g.expiresRealMs,g.issuedRealMs+1)||g.expiresRealMs-g.issuedRealMs>12*3600000||g.modelOnly!==true||g.authorizesIdentityAssignment!==false||g.authorizesActualActivity!==false)throw Error('reference-grant-invalid');return data([mode,...grantKeys.map(k=>g[k])]);}
export async function readModelReferenceGrant(env,now=Date.now()){
 if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_FORMAL_MODEL_REFERENCE!==mode)return null;
 try{
  const raw=env.WORLD63_FORMAL_MODEL_REFERENCE_SCOPE,pk=env.WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY;if(typeof raw!=='string'||raw.length>3000||!H(pk))return null;
  const v=JSON.parse(raw),g=v?.grant;if(!keys(v,['grant','signature'])||typeof v.signature!=='string'||!/^[a-f0-9]{128}$/.test(v.signature)||!N(now,g?.issuedRealMs)||now>=g.expiresRealMs)return null;
  const bytes=modelReferenceGrantBytes(g),key=await crypto.subtle.importKey('raw',hex(pk),{name:'Ed25519'},false,['verify']);
  if(!await crypto.subtle.verify('Ed25519',key,hex(v.signature),bytes))return null;
  return Object.freeze({...g,grantDigest:await fingerprint(bytes)});
 }catch{return null}
}
const requestKeys=['grantDigest','receiptId','stateHash','overlayDigest','district','firstOrdinal','count','coordinates'];
const legalRequest=(q,g)=>keys(q,requestKeys)&&q.grantDigest===g.grantDigest&&H(q.receiptId)&&H(q.stateHash)&&H(q.overlayDigest)&&K(q.district)&&N(q.firstOrdinal,1,25000000)&&N(q.count,1,512)&&q.firstOrdinal+q.count-1<=25000000&&Array.isArray(q.coordinates)&&q.coordinates.length<=q.count&&q.coordinates.every((o,i)=>N(o,q.firstOrdinal,q.firstOrdinal+q.count-1)&&(i===0||q.coordinates[i-1]<o));
const mappingDigest=(q,g,result)=>sha(['anonymous-reference-partition-v1',g.grantDigest,g.directoryRoot,g.root,q.receiptId,q.stateHash,q.overlayDigest,q.district,q.firstOrdinal,q.count,result.sealedDay,result.sealDigest,result.shardDigest,result.references.map(x=>[x.referenceCoordinate,x.anonymousModelSlot])]);
export function createSealedAnonymousReferenceModelOwner({readClock,now=Date.now}={}){
 let busy=false;
 return async function read(env,q,authority){
  if(authority!==modelReferencePartitionAuthority||busy||typeof readClock!=='function')return fail('private-model-owner-required');
  busy=true;
  try{
   const g=await readModelReferenceGrant(env,now()),archive=env.WORLD63_NATIONAL_LIFE_ARCHIVE,directory=env.WORLD63_NATIONAL_LIFE_REFERENCE_DIRECTORY,inputs=env.WORLD63_NATIONAL_LIFE_INPUTS;
   if(!g||!legalRequest(q,g)||!archive?.get||!directory?.get||!inputs?.get||g.root!==env.WORLD63_NATIONAL_LIFE_SOURCE||g.epochId!==env.WORLD63_NATIONAL_LIFE_EPOCH_ID||String(g.epochAt)!==env.WORLD63_NATIONAL_LIFE_EPOCH_AT||env.WORLD63_NATIONAL_LIFE_VIEW!=='owner-approved-model-aggregate-v1')return fail('private-model-scope-unavailable');
   const initialRaw=env.WORLD63_FORMAL_MODEL_REFERENCE_SCOPE,initialKey=env.WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY,active=()=>env.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_FORMAL_MODEL_REFERENCE===mode&&env.WORLD63_FORMAL_MODEL_REFERENCE_SCOPE===initialRaw&&env.WORLD63_FORMAL_MODEL_REFERENCE_PUBLIC_KEY===initialKey&&env.WORLD63_NATIONAL_LIFE_ARCHIVE===archive&&env.WORLD63_NATIONAL_LIFE_REFERENCE_DIRECTORY===directory&&env.WORLD63_NATIONAL_LIFE_INPUTS===inputs&&env.WORLD63_NATIONAL_LIFE_SOURCE===g.root&&env.WORLD63_NATIONAL_LIFE_EPOCH_ID===g.epochId&&String(g.epochAt)===env.WORLD63_NATIONAL_LIFE_EPOCH_AT&&env.WORLD63_NATIONAL_LIFE_VIEW==='owner-approved-model-aggregate-v1'&&now()<g.expiresRealMs;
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
   const after=await progress(),fresh=await readClock(env),freshGrant=await readModelReferenceGrant(env,now());
   if(!after||!same(after,p,['day','closedHash','reportHash'])||after.offset<p.offset||!clockValid(fresh)||fresh.worldVersion<clock.worldVersion||fresh.processedWorldMs<clock.processedWorldMs||fresh.clockRevision!==clock.clockRevision||freshGrant?.grantDigest!==g.grantDigest||!active())return fail('model-seal-or-grant-changed');
   const result={ok:true,source:'sealed-anonymous-reference-partition-v1',sealedDay:seal.day,sealDigest:seal.seal,shardDigest:row.digest,references,...flags};result.mappingDigest=await mappingDigest(q,g,result);
   return Object.freeze(result);
  }catch{return fail('private-model-reference-unavailable')}finally{busy=false}
 }
}
// Reuse original current admitted initialized-partition owner. No source PN,
// CID or overlay state sent to the model worker. No per-member formal DB reads.
export function createFormalAnonymousReferencePartitionOwner({populationState,formalPopulationStateAuthority,now=Date.now}={}){
 const busy=new Set(),issued=new WeakMap();
 const bit=(a,i)=>!!(a[i>>3]&(1<<(i&7)));
 function project(p,q,g){
  if(p?.ok!==true||p.contract!=='formal-population-simulation-partition-v1'||p.rightsAuthority!==false||!same(p,g,pins)||p.receiptId!==q.receiptId||!H(p.stateHash)||!H(p.stateId)||!H(p.currentOverlayDigest)||!K(p.originDistrict)||!N(p.firstOrdinal,1,25000000)||!N(p.count,1,512)||p.lastOrdinal!==p.firstOrdinal+p.count-1)return null;
  const b=p.activityBitmap,init=p.initializedBitmap,overlay=p.currentOverlayBitmap,reserved=p.reservedOverlayBitmap;
  if(![b,init,overlay,reserved].every(v=>v instanceof Uint8Array&&v.length===Math.ceil(p.count/8)))return null;
  const coords=[];for(let i=0;i<p.count;i++){if(bit(b,i)!==(bit(init,i)&&!bit(overlay,i))||bit(init,i)&&bit(reserved,i))return null;if(bit(b,i))coords.push(p.firstOrdinal+i)}
  if(coords.length!==p.activeSimulatedActors)return null;
  return {grantDigest:g.grantDigest,receiptId:p.receiptId,stateHash:p.stateHash,overlayDigest:p.currentOverlayDigest,district:p.originDistrict,firstOrdinal:p.firstOrdinal,count:p.count,coordinates:coords};
 }
 async function read(env,q,authority){
  if(authority!==modelReferencePartitionAuthority||!keys(q,['receiptId'])||!H(q.receiptId)||!populationState?.readInitializedPartition||!formalPopulationStateAuthority||busy.size>=3||busy.has(q.receiptId))return fail('private-formal-owner-required');
  busy.add(q.receiptId);
  try{
   const g=await readModelReferenceGrant(env,now()),service=env.WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE;
   if(!g||typeof service?.readReferencePartition!=='function')return fail('reference-scope-not-open');
   const query={...Object.fromEntries(pins.map(k=>[k,g[k]])),receiptId:q.receiptId},a=await populationState.readInitializedPartition(env,query,formalPopulationStateAuthority),before=project(a,q,g);
   if(!before)return fail('formal-partition-not-verified');
   if(!before.coordinates.length)return Object.freeze({ok:true,source:'no-eligible-model-coordinate',eligible:0,withheld:before.count,...flags});
   const m=await service.readReferencePartition(before);
   if(m?.ok!==true||m.source!=='sealed-anonymous-reference-partition-v1'||!N(m.sealedDay,1)||!H(m.sealDigest)||!H(m.shardDigest)||!H(m.mappingDigest)||!same(m,flags,Object.keys(flags))||!Array.isArray(m.references)||m.references.length!==before.coordinates.length||m.references.some((x,i)=>!keys(x,['referenceCoordinate','anonymousModelSlot'])||x.referenceCoordinate!==before.coordinates[i]||!N(x.anonymousModelSlot,1,25000000))||new Set(m.references.map(x=>x.anonymousModelSlot)).size!==m.references.length||await mappingDigest(before,g,m)!==m.mappingDigest)return fail('sealed-model-reference-unverified');
   const b=await populationState.readInitializedPartition(env,query,formalPopulationStateAuthority),after=project(b,q,g),fresh=await readModelReferenceGrant(env,now());
   if(!after||JSON.stringify(after)!==JSON.stringify(before)||fresh?.grantDigest!==g.grantDigest||env.WORLD63_NATIONAL_LIFE_REFERENCE_SERVICE!==service)return fail('formal-approval-or-overlay-changed');
   // Never expose the private mapping. Same-instance internal selector may
   // request one anonymous view only after a fresh formal read; not identity.
   const result=Object.freeze({ok:true,source:'formal-admitted-anonymous-reference-partition-v1',eligible:m.references.length,withheld:before.count-m.references.length,sealedDay:m.sealedDay,sealDigest:m.sealDigest,...flags});
   issued.set(result,{q,before,query,grant:g,value:m});return result;
  }catch{return fail('private-reference-partition-unavailable')}finally{busy.delete(q.receiptId)}
 }
 read.select=async(env,result,coordinate,authority)=>{
  if(authority!==modelReferencePartitionAuthority||!N(coordinate,1,25000000))return null;const v=issued.get(result);if(!v)return null;issued.delete(result);const g=await readModelReferenceGrant(env,now());
  if(g?.grantDigest!==v.grant.grantDigest)return null;
  const current=project(await populationState.readInitializedPartition(env,v.query,formalPopulationStateAuthority),v.q,g);
  if(!current||JSON.stringify(current)!==JSON.stringify(v.before))return null;
  const r=v.value.references.find(x=>x.referenceCoordinate===coordinate);if(!r)return null;
  return Object.freeze({source:'anonymous-opening-coordinate-reference-not-person-v1',referenceCoordinate:r.referenceCoordinate,modelSlot:r.anonymousModelSlot,sealedDay:v.value.sealedDay,sealDigest:v.value.sealDigest,mappingDigest:v.value.mappingDigest,...flags});
 };
 return Object.freeze(read);
}
