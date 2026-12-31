// Independent candidate only. No router, binding, R2 write, world mutation,
// person/ordinal response, or actual activity authority.
export const nationalOpeningReadAuthority=Symbol('owner-only sealed anonymous model reader');
export const currentOpeningPin=Object.freeze({
 prefix:'current-opening/v6590/4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831/',
 manifestHash:'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd',
 sourceRoot:'a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',
 sourceKernel:'163849c9ec42f9432bee7b2a3bc369534042f2f59d55a0e83743c4453eb02f2e',
 plannerHash:'4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831',
 anchor:Object.freeze(['national-initial-world.formal.v2',1802479753842,6590,1805043030409])
});
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const D=x=>typeof x==='string'&&/^YD-[A-Z0-9-]{3,40}$/.test(x);
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const assert=(x)=>{if(!x)throw Error('sealed opening unavailable')};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
const phaseKeys=['home','plannedOutbound','plannedWork','plannedReturn','rest','plannedStudy','seeking','retired','inactive','unreachable'];
const totalKeys=['population','households','assignedModelPosts','openingModelCash','openingModelBusinessFunds','openingModelInventory'];
function phases(x,n){
 assert(x&&Object.keys(x).length===phaseKeys.length&&phaseKeys.every(k=>N(x[k]))&&phaseKeys.reduce((s,k)=>s+x[k],0)===n);
 return Object.fromEntries(phaseKeys.map(k=>[k,x[k]]));
}
function noFormal(x){return x.modelOnly===true&&x.actualAttendance===null&&x.actualWages===null&&x.actualAssets===null&&
 x.formalWrites===0&&x.executedEvents===0&&x.priorHistoryReplayed===false}
function totals(x){
 assert(totalKeys.every(k=>N(x[k]))&&x.households<=x.population&&x.assignedModelPosts<=x.population);
 return {...Object.fromEntries(totalKeys.map(k=>[k,x[k]])),phaseCounts:phases(x.phaseCounts,x.population)};
}
async function bytes(bucket,key,max,wanted){
 const object=await bucket.get(key);
 assert(object&&N(object.size)&&object.size>0&&object.size<=max&&(wanted===undefined||wanted===object.size)&&typeof object.arrayBuffer==='function');
 const b=new Uint8Array(await object.arrayBuffer());assert(b.length===object.size);return b;
}
async function manifest(bucket,confirmedClosureHash){
 // The seal is written by the separate authorized uploader only after all
 // 296 remote content SHA verifications. Never treat an incomplete progress
 // checkpoint or an unverified arbitrary manifest as a published seal.
 const pin=currentOpeningPin;
 const m=JSON.parse(dec.decode(await bytes(bucket,pin.prefix+'manifest.json',100000)));
 const {manifestHash,...body}=m;
 assert(manifestHash===pin.manifestHash&&await sha(enc.encode(JSON.stringify(body)))===manifestHash&&
  m.kind==='national-current-model-opening-manifest-v1'&&m.complete===true&&m.activationReady===false&&
  noFormal(m)&&m.streetVisibleCount===null&&m.sourceRoot===pin.sourceRoot&&m.sourceKernel===pin.sourceKernel&&
  m.plannerHash===pin.plannerHash&&eq(m.anchor,pin.anchor)&&N(m.day)&&N(m.minute)&&m.minute<1440&&
  Array.isArray(m.entries)&&m.entries.length===296);
 const idx=new Map(),hashes=new Set(),sum={people:0,households:0,partitions:0,bytes:0,raw:0};
 for(const e of m.entries){
  assert(D(e.district)&&!idx.has(e.district)&&H(e.sha)&&!hashes.has(e.sha)&&H(e.phaseDigest)&&
   ['bytes','raw','partitions','people','households'].every(k=>N(e[k])&&e[k]>0)&&
   e.bytes<=5000000&&e.raw<=21000000&&e.households<=e.people&&e.partitions<=e.people);
  idx.set(e.district,e);hashes.add(e.sha);
  for(const k of Object.keys(sum))sum[k]+=e[k];
 }
 const t=totals(m.totals);
 assert(t.population===25000000&&t.households===13227834&&sum.people===t.population&&sum.households===t.households&&
  sum.partitions===m.totals.partitions&&sum.bytes===m.totals.compressedBytes&&sum.raw===m.totals.rawBytes);
 const c=m.formalControlCounts;
 assert(c.population===25000000&&c.modelOnly===24400000&&c.initialized===599999&&c.reserved===1&&
  c.initializedCandidate+c.unresolvedInitialized===c.initialized&&c.partitions===sum.partitions&&
  c.ownerPartitions===1322&&N(c.unresolvedPartitions)&&c.unresolvedPartitions<=c.ownerPartitions);
 const cseal=JSON.parse(dec.decode(await bytes(bucket,pin.prefix+'storage-closure.json',200000)));
 const {closureHash,...closureBody}=cseal;
 assert(closureHash===confirmedClosureHash&&await sha(enc.encode(JSON.stringify(closureBody)))===closureHash&&
  cseal.kind==='national-current-model-storage-closure-v1'&&cseal.complete===true&&cseal.plannerHash===pin.plannerHash&&
  cseal.modelManifestHash===pin.manifestHash&&cseal.modelManifestKey===pin.prefix+'manifest.json'&&
  cseal.verifiedLogicalObjects===296&&cseal.verifiedPhysicalObjects===297&&Array.isArray(cseal.entries)&&cseal.entries.length===296);
 const physical=new Set(),mapping=new Map();
 for(const c of cseal.entries){
  const e=idx.get(c.district);assert(e&&!mapping.has(c.district)&&c.sha===e.sha&&c.bytes===e.bytes&&
    Array.isArray(c.parts)&&[1,2].includes(c.parts.length));
  let size=0;
  for(const part of c.parts){
   assert(H(part.sha)&&N(part.bytes)&&part.bytes>0&&part.bytes<=4194304&&!physical.has(part.key)&&
    (c.parts.length===1?part.key===pin.prefix+e.sha+'.gz'&&part.sha===e.sha:part.key===pin.prefix+part.sha+'.part'));
   physical.add(part.key);size+=part.bytes;
  }
  assert(size===e.bytes);mapping.set(c.district,c.parts);
 }
 assert(physical.size===297&&mapping.size===296);
 return {m,idx,t,mapping,closureHash};
}
// Only the aggregate header is inflated. The compressed district hash is
// verified first; cancel streaming gzip when the small header is complete.
async function headerOnly(compressed){
 const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 let buf=new Uint8Array(0),needed=4;
 try{
  while(buf.length<needed){
   const q=await reader.read();assert(!q.done&&q.value instanceof Uint8Array);
   const part=q.value.subarray(0,Math.min(q.value.length,needed-buf.length));
   const next=new Uint8Array(buf.length+part.length);next.set(buf);next.set(part,buf.length);buf=next;
   if(buf.length===4&&needed===4){
    const size=new DataView(buf.buffer).getUint32(0,true);assert(size>0&&size<=8192);needed=4+size;
    if(q.value.length>part.length){
     const extra=q.value.subarray(part.length,part.length+Math.min(q.value.length-part.length,needed-buf.length));
     const more=new Uint8Array(buf.length+extra.length);more.set(buf);more.set(extra,buf.length);buf=more;
    }
   }
  }
  return JSON.parse(dec.decode(buf.subarray(4)));
 }finally{try{await reader.cancel()}catch{}}
}
async function districtAggregate(bucket,seal,district){
 const e=seal.idx.get(district);assert(e);
 const compressed=new Uint8Array(e.bytes);let offset=0;
 for(const part of seal.mapping.get(district)){
  const b=await bytes(bucket,part.key,4194304,part.bytes);assert(await sha(b)===part.sha);
  compressed.set(b,offset);offset+=b.length;
 }
 assert(offset===e.bytes);
 assert(await sha(compressed)===e.sha);
 const h=await headerOnly(compressed),m=seal.m;
 assert(h.kind==='national-current-model-opening-v1'&&noFormal(h)&&h.sourceRoot===m.sourceRoot&&h.plannerHash===m.plannerHash&&
  h.district===e.district&&eq(h.anchor,m.anchor)&&h.day===m.day&&h.minute===m.minute&&h.partitionPhaseDigest===e.phaseDigest&&
  h.population===e.people&&h.households===e.households&&h.partitions===e.partitions);
 // Explicit allowlist, never return compressed bytes, fields, internal proofs,
 // roster, addresses, person ordinals, identity hashes or partition layouts.
 return {district,...totals(h)};
}
const ORIGIN='https://xn--fjqs1p.shop';
const checkHead=h=>h?.ok===true&&h.source==='formal-committed-processed-clock-v1'&&h.epochId===currentOpeningPin.anchor[0]&&
 h.epochAt===currentOpeningPin.anchor[1]&&N(h.worldVersion)&&h.worldVersion>=currentOpeningPin.anchor[2]&&N(h.processedWorldMs)&&
 h.processedWorldMs>=currentOpeningPin.anchor[3]&&N(h.clockRevision)&&N(h.authoritativeWorldMs)&&h.authoritativeWorldMs>=h.processedWorldMs&&
 h.lagMs===h.authoritativeWorldMs-h.processedWorldMs&&typeof h.paused==='boolean'&&
 h.maxActualEventWorldMs===h.processedWorldMs&&h.authorizesPay===false&&h.clockWrites===0&&h.writes===0;
const pins=['epochId','epochAt','worldVersion','processedWorldMs','clockRevision','paused'];
function ownerRequest(r,env,actor,report){
 const u=new URL(r.url),p=u.searchParams,origin=r.headers.get('origin'),site=r.headers.get('sec-fetch-site');
 return u.origin===ORIGIN&&u.pathname==='/api/world/world63/society'&&!u.hash&&r.method==='GET'&&
  (!origin||origin===u.origin)&&(!site||site==='same-origin')&&r.headers.get('X-Xile-Map-Mode')==='national-63'&&
  !r.headers.get('Accept')?.includes('text/html')&&[...p.keys()].length===2&&p.getAll('feed').length===1&&p.getAll('section').length===1&&
  p.get('feed')==='national-statistics'&&p.get('section')==='economy'&&env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&
  typeof actor==='string'&&actor!==''&&actor===env.XILE_OWNER_UID&&report?.ok===true&&report.readOnly===true&&
  report.schema==='world63-statistics-v1'&&report.section==='economy';
}
// Activation must be explicitly selected by trusted integration after remote
// seal verification. The candidate creates no such setting/binding itself.
export function createNationalOpeningOwnerReader({authorize,readProcessedHead,confirmedRemoteSeal}={},authority){
 assert(authority===nationalOpeningReadAuthority&&typeof authorize==='function'&&typeof readProcessedHead==='function');
 return Object.freeze({async forStatistics({request,env,actor,report,selectedDistrict}={}){
  try{
   if(!confirmedRemoteSeal||confirmedRemoteSeal.manifestHash!==currentOpeningPin.manifestHash||!H(confirmedRemoteSeal.closureHash)||!ownerRequest(request,env,actor,report)||
      await authorize(request,env)!==actor||!env.XILE_CURRENT_LIFE_R2||selectedDistrict!==undefined&&!D(selectedDistrict))return null;
   const h=await readProcessedHead(env);assert(checkHead(h));
   assert(report.asOf?.version===h.worldVersion&&report.asOf?.worldMs===h.processedWorldMs&&
    report.asOf?.elapsedMs===h.processedWorldMs-h.epochAt&&report.asOf?.paused===h.paused);
   const seal=await manifest(env.XILE_CURRENT_LIFE_R2,confirmedRemoteSeal.closureHash);
   const d=selectedDistrict===undefined?null:await districtAggregate(env.XILE_CURRENT_LIFE_R2,seal,selectedDistrict);
   const fresh=await readProcessedHead(env);
   assert(checkHead(fresh)&&pins.every(k=>h[k]===fresh[k])&&fresh.authoritativeWorldMs>=h.authoritativeWorldMs&&
    await authorize(request,env)===actor&&actor===env.XILE_OWNER_UID);
   const anchor=currentOpeningPin.anchor;
   return {ok:true,modelOnly:true,staticOpening:true,manifestHash:currentOpeningPin.manifestHash,storageClosureHash:seal.closureHash,
    baseline:{version:anchor[2],elapsedMs:anchor[3]-anchor[1],modelDay:seal.m.day,modelMinute:seal.m.minute},
    observedCurrent:{version:h.worldVersion,elapsedMs:h.processedWorldMs-h.epochAt,baselineLagMs:h.processedWorldMs-anchor[3]},
    national:seal.t,district:d,coverage:{districts:296,completeSeal:true,requestedDistrictHashVerified:d!==null},
    actual:{attendance:null,wages:null,assets:null,streetVisibleCount:null,formalActivity:null},
    formalWrites:0,executedEvents:0,priorHistoryReplayed:false,activationReady:false};
  }catch{return null}
 }});
}
