// Independent anonymous economic checkpoint CAS. No producer/route/durable
// queue registered. Only a release owner with separately verified physical R2
// isolation may bind it; this code doesn't assert namespace isolation itself.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const currentEconomicArchiveAuthority=Symbol('isolated current-model economic archive');
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const D=x=>typeof x==='string'&&/^YD-[A-Z0-9-]{3,40}$/.test(x);
const enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),json=x=>enc.encode(JSON.stringify(x));
const hash=async x=>fingerprint(json(x)),check=(x,t)=>{if(!x)throw Error(t)};
const CHUNK=4*1024*1024,MAX=96*1024*1024;
async function get(bucket,key,max){
 const o=await bucket.get(key);if(!o)return null;
 check(N(o.size)&&o.size>0&&o.size<=max&&typeof o.etag==='string'&&typeof o.arrayBuffer==='function','archive object');
 const b=new Uint8Array(await o.arrayBuffer());check(b.length===o.size,'truncated archive object');return{bytes:b,etag:o.etag};
}
function parse(x){return JSON.parse(dec.decode(x))}
async function insertImmutable(bucket,key,bytes,sha){
 let put;try{put=await bucket.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'}})}catch{}
 if(put===null||put===undefined){const old=await get(bucket,key,bytes.length);check(old&&old.bytes.length===bytes.length&&await fingerprint(old.bytes)===sha,'immutable archive object conflict')}
 else check(put.size===bytes.length,'archive write result');
}
export async function createCurrentEconomicArchive({archive,manifest,enabled,loadOwner,publicationGuard,bindingProof}={},authority){
 check(authority===currentEconomicArchiveAuthority&&typeof archive?.get==='function'&&typeof archive?.put==='function'&&typeof enabled==='function'&&typeof loadOwner==='function'&&typeof publicationGuard==='function'&&bindingProof?.verified===true&&bindingProof?.modelOnly===true&&bindingProof?.distinctFromInputAndOpeningAndFormal===true,'private archive authority required');
 const {manifestHash,...body}=manifest;check(manifest.complete===true&&manifest.modelOnly===true&&manifest.formalWrites===0&&manifest.executedEvents===0&&manifest.priorHistoryReplayed===false&&H(manifestHash)&&await hash(body)===manifestHash&&manifest.entries.length===296,'verified opening manifest required');
 const scope='current-model-economic-v3/'+manifestHash+'/',rows=new Map(manifest.entries.map(x=>[x.district,x]));
 check(rows.size===296&&[...rows.values()].every(x=>D(x.district)&&H(x.sha)),'manifest district proof');
 const opening=manifest.anchor[3],base=d=>scope+d+'/';
 async function readHead(d){
  check(enabled()&&rows.has(d),'inactive district');const row=rows.get(d),o=await get(archive,base(d)+'head.json',16384);
  if(!o)return {head:null,etag:null};
  const h=parse(o.bytes);check(h.kind==='current-model-economic-head-v1'&&h.modelOnly===true&&h.formalWrites===0&&h.manifestHash===manifestHash&&h.district===d&&h.openingSha===row.sha&&N(h.sequence)&&h.sequence>0&&N(h.through)&&h.through>opening&&H(h.stateDigest)&&H(h.frameSha)&&H(h.frameManifestSha)&&H(h.parent),'archive head');
  return {head:h,etag:o.etag};
 }
 async function loadFrame(h){
  if(!h)return null;const lane=base(h.district),o=await get(archive,lane+h.frameManifestSha+'.json',32768);
  check(o&&await fingerprint(o.bytes)===h.frameManifestSha,'frame manifest digest');
  const m=parse(o.bytes);check(m.kind==='current-model-economic-frame-manifest-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.manifestHash===manifestHash&&m.openingSha===h.openingSha&&m.district===h.district&&m.sequence===h.sequence&&m.through===h.through&&m.stateDigest===h.stateDigest&&m.frameSha===h.frameSha&&N(m.bytes)&&m.bytes>0&&m.bytes<=MAX&&Array.isArray(m.parts)&&m.parts.length===Math.ceil(m.bytes/CHUNK),'frame manifest');
  const frame=new Uint8Array(m.bytes);let at=0;
  for(const [i,p] of m.parts.entries()){check(H(p.sha)&&p.bytes===Math.min(CHUNK,m.bytes-at),'frame part');const b=await get(archive,lane+p.sha+'.part',CHUNK);check(b&&b.bytes.length===p.bytes&&await fingerprint(b.bytes)===p.sha,'frame part digest');frame.set(b.bytes,at);at+=b.bytes.length}
  check(at===m.bytes&&await fingerprint(frame)===h.frameSha,'full frame digest');return{bytes:frame,sha:h.frameSha};
 }
 async function inspectDistrict(d){const old=await readHead(d);return old.head?{...old.head}: {district:d,openingSha:rows.get(d).sha,sequence:0,through:opening,modelOnly:true,formalWrites:0}}
 async function continueDistrict({district:d,expectedSequence,through}={}){
  check(N(expectedSequence)&&N(through)&&through>=opening&&enabled(),'invalid continuation request');
  const row=rows.get(d);check(row,'invalid district');const before=await readHead(d),seq=before.head?.sequence??0;
  if(expectedSequence!==seq&&!(before.head&&expectedSequence===seq-1&&through===before.head.through))return {ok:false,code:'head-conflict',sequence:seq,through:before.head?.through??opening,modelOnly:true,formalWrites:0};
  const checkpoint=await loadFrame(before.head),owner=await loadOwner(row,checkpoint),initial=owner.inspect();
  check(initial.modelOnly===true&&initial.formalWrites===0&&initial.sequence===seq&&initial.through===(before.head?.through??opening)&&initial.openingSha===row.sha&&(!before.head||initial.digest===before.head.stateDigest),'unverified archive resume');
  const r=await owner.advance({expectedSequence,through});
  if(!r.ok||r.replayed||r.zeroDelta)return r;
  check(r.sequence===seq+1&&r.parent===initial.digest&&r.through===through&&r.formalWrites===0&&r.authorizesPay===false&&r.modelOnly===true&&r.actualWages===null&&r.actualPurchases===null&&r.actualRent===null,'economic contract');
  const cp=await owner.exportPrivateCheckpoint();
  check(cp.sequence===r.sequence&&cp.through===through&&cp.stateDigest===r.digest&&cp.bytes instanceof Uint8Array&&cp.bytes.length<=MAX&&H(cp.sha)&&await fingerprint(cp.bytes)===cp.sha,'checkpoint contract');
  const lane=base(d),parts=[];
  for(let offset=0;offset<cp.bytes.length;offset+=CHUNK){check(enabled(),'archive paused');const bytes=cp.bytes.subarray(offset,offset+CHUNK),sha=await fingerprint(bytes);await insertImmutable(archive,lane+sha+'.part',bytes,sha);parts.push({sha,bytes:bytes.length})}
  const frame={kind:'current-model-economic-frame-manifest-v1',modelOnly:true,formalWrites:0,manifestHash,openingSha:row.sha,district:d,sequence:r.sequence,through,stateDigest:r.digest,frameSha:cp.sha,bytes:cp.bytes.length,parts};
  const fbytes=json(frame),fsha=await fingerprint(fbytes);await insertImmutable(archive,lane+fsha+'.json',fbytes,fsha);
  // Separate application owner verifies live elapsed clock once more immediately
  // before CAS. Failed CAS leaves only immutable unreachable content, no
  // account head advance and no financial effect outside this model.
  check(enabled()&&await publicationGuard({district:d,from:r.from,through,receipt:r})===true,'publication guard');
  const head={kind:'current-model-economic-head-v1',modelOnly:true,formalWrites:0,manifestHash,openingSha:row.sha,district:d,sequence:r.sequence,through,stateDigest:r.digest,frameSha:cp.sha,frameManifestSha:fsha,parent:r.parent};
  const cond=before.head?{etagMatches:before.etag}:{etagDoesNotMatch:'*'};
  let result;try{result=await archive.put(lane+'head.json',json(head),{onlyIf:cond})}catch{}
  if(!result){const after=await readHead(d);if(after.head?.sequence===r.sequence&&after.head.stateDigest===r.digest&&after.head.frameSha===cp.sha)return {...r,replayed:true};return {ok:false,code:'head-conflict',sequence:after.head?.sequence??0,through:after.head?.through??opening,modelOnly:true,formalWrites:0}}
  return r;
 }
 return Object.freeze({inspectDistrict,continueDistrict});
}
