// Independent anonymous economic checkpoint CAS. No producer/route/durable
// queue registered. Only a release owner with separately verified physical R2
// isolation may bind it; this code doesn't assert namespace isolation itself.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {compactCurrentEconomicCheckpoint,restoreCompactCurrentEconomicCheckpoint,compactEconomicAuthority} from './compact-checkpoint.mjs';
export const currentCompactEconomicArchiveAuthority=Symbol('isolated compact current-model economic archive');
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
 let put;try{put=await bucket.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'}})}catch(e){if(e?.name==='BudgetExceeded')throw e}
 if(put===null||put===undefined){const old=await get(bucket,key,bytes.length);check(old&&old.bytes.length===bytes.length&&await fingerprint(old.bytes)===sha,'immutable archive object conflict')}
 else check(put.size===bytes.length,'archive write result');
}
export async function createCurrentCompactEconomicArchive({archive,manifest,enabled,loadDistrict,publicationGuard,bindingProof,phaseBinding=null,foodBinding=null}={},authority){
 check(authority===currentCompactEconomicArchiveAuthority&&typeof archive?.get==='function'&&typeof archive?.put==='function'&&typeof enabled==='function'&&typeof loadDistrict==='function'&&typeof publicationGuard==='function'&&bindingProof?.verified===true&&bindingProof?.modelOnly===true&&bindingProof?.distinctFromInputAndOpeningAndFormal===true,'private archive authority required');
 const {manifestHash,...body}=manifest;check(manifest.complete===true&&manifest.modelOnly===true&&manifest.formalWrites===0&&manifest.executedEvents===0&&manifest.priorHistoryReplayed===false&&H(manifestHash)&&await hash(body)===manifestHash&&manifest.entries.length===296,'verified opening manifest required');
 if(phaseBinding!==null)check(typeof phaseBinding.prepare==='function'&&typeof phaseBinding.confirm==='function'&&typeof phaseBinding.replayAllowed==='function','trusted sealed phase binding');
 if(foodBinding!==null)check(phaseBinding&&typeof foodBinding.prepare==='function','combined food requires sealed phase owner');
 const scope=(foodBinding?'current-model-economic-food-phase-bound-v1/':phaseBinding?'current-model-economic-phase-bound-v1/':'current-model-economic-compact-v3/')+manifestHash+'/',rows=new Map(manifest.entries.map(x=>[x.district,x]));
 check(rows.size===296&&[...rows.values()].every(x=>D(x.district)&&H(x.sha)),'manifest district proof');
 const opening=manifest.anchor[3],base=d=>scope+d+'/';
 async function readHead(d){
  check(enabled()&&rows.has(d),'inactive district');const row=rows.get(d),o=await get(archive,base(d)+'head.json',16384);
  if(!o)return {head:null,etag:null};
  const h=parse(o.bytes);check(h.kind==='current-model-economic-compact-head-v1'&&h.modelOnly===true&&h.formalWrites===0&&h.manifestHash===manifestHash&&h.district===d&&h.openingSha===row.sha&&N(h.sequence)&&h.sequence>0&&N(h.through)&&h.through>opening&&H(h.stateDigest)&&H(h.compactManifestSha)&&H(h.parent)&&(!phaseBinding||H(h.phaseEnvelopeSha)&&h.phaseProof?.modelOnly===true&&h.phaseProof.formalWrites===0&&h.phaseProof.authorizesPay===false&&h.phaseProof.economicStateDigest===h.stateDigest&&h.phaseProof.through===h.through&&h.phaseProof.phaseCountsVerified===true)&&(!foodBinding||H(h.foodDigest)&&H(h.foodBlobSha)&&H(h.foodAccountStageDigest)&&N(h.modelFoodClearing)),'archive head');
  return {head:h,etag:o.etag};
 }
 async function loadFrame(h,v){
  if(!h)return {checkpoint:null,previous:null,previousFood:null};
  const lane=base(h.district),key=(phaseBinding?h.phaseEnvelopeSha:h.compactManifestSha)+'.json',o=await get(archive,lane+key,131072);check(o,'compact frame manifest unavailable');
  if(phaseBinding)check(await fingerprint(o.bytes)===h.phaseEnvelopeSha,'phase envelope proof');
  let m=parse(o.bytes),previousFood=null;
  if(phaseBinding){check(m.kind==='current-model-economic-phase-envelope-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.manifestHash===manifestHash&&m.district===h.district&&m.stateDigest===h.stateDigest&&JSON.stringify(m.phaseProof)===JSON.stringify(h.phaseProof)&&H(m.parentEnvelopeSha),'phase envelope proof');
   if(foodBinding){const record=m.food;check(record?.modelOnly===true&&record.formalWrites===0&&record.foodDigest===h.foodDigest&&record.sha===h.foodBlobSha&&record.accountStageDigest===h.foodAccountStageDigest&&record.combinedModelHead===h.stateDigest,'combined food envelope proof');const b=await get(archive,lane+record.sha+'.food',CHUNK);check(b&&await fingerprint(b.bytes)===record.sha,'combined food object digest');previousFood={record,bytes:b.bytes,head:h}}
   else check(!m.food,'unexpected separate food state');m=m.compact}
  check(m.manifestSha===h.compactManifestSha&&m.district===h.district&&m.sequence===h.sequence&&m.through===h.through&&m.stateDigest===h.stateDigest,'compact head/frame mismatch');
  const checkpoint=await restoreCompactCurrentEconomicCheckpoint({manifest:m,verifiedOpening:v,getPart:async sha=>(await get(archive,lane+sha+'.part',CHUNK))?.bytes},compactEconomicAuthority);
  return {checkpoint,previous:m,previousFood};
 }
 async function inspectDistrict(d){const old=await readHead(d);return old.head?{...old.head}: {district:d,openingSha:rows.get(d).sha,sequence:0,through:opening,modelOnly:true,formalWrites:0}}
 async function continueDistrict({district:d,expectedSequence,through}={}){
  check(N(expectedSequence)&&N(through)&&through>=opening&&enabled(),'invalid continuation request');
  const row=rows.get(d);check(row,'invalid district');const before=await readHead(d),seq=before.head?.sequence??0;
  if(expectedSequence!==seq&&!(before.head&&expectedSequence===seq-1&&through===before.head.through))return {ok:false,code:'head-conflict',sequence:seq,through:before.head?.through??opening,modelOnly:true,formalWrites:0};
  const replayRequest=before.head&&expectedSequence===seq-1&&through===before.head.through;
  if(phaseBinding&&replayRequest)check(await phaseBinding.replayAllowed({head:before.head,district:d,through})===true,'unapproved phase-bound replay');
  const phaseTicket=phaseBinding&&!replayRequest?await phaseBinding.prepare({priorHead:before.head,district:d,through}):null;
  if(phaseBinding&&!replayRequest)check(phaseTicket,'phase source ticket unavailable');
  const district=await loadDistrict(row);check(district?.verifiedOpening?.verified===true&&district.verifiedOpening.openingSha===row.sha&&typeof district.createOwner==='function','verified district source');
  const {checkpoint,previous,previousFood}=await loadFrame(before.head,district.verifiedOpening),owner=await district.createOwner(checkpoint),initial=owner.inspect();
  check(initial.modelOnly===true&&initial.formalWrites===0&&initial.sequence===seq&&initial.through===(before.head?.through??opening)&&initial.openingSha===row.sha&&(!before.head||initial.digest===before.head.stateDigest),'unverified archive resume');
  let r=await owner.advance({expectedSequence,through});
  if(!r.ok||r.replayed||r.zeroDelta)return r;
  check(r.sequence===seq+1&&r.parent===initial.digest&&r.through===through&&r.formalWrites===0&&r.authorizesPay===false&&r.modelOnly===true&&r.actualWages===null&&r.actualPurchases===null&&r.actualRent===null,'economic contract');
  let cp=await owner.exportPrivateCheckpoint();
  check(cp.sequence===r.sequence&&cp.through===through&&cp.stateDigest===r.digest&&cp.bytes instanceof Uint8Array&&cp.bytes.length<=MAX&&H(cp.sha)&&await fingerprint(cp.bytes)===cp.sha,'checkpoint contract');
  let foodPrepared=null;
  if(foodBinding){foodPrepared=await foodBinding.prepare({district,owner,receipt:r,checkpoint:cp,previousFood});check(foodPrepared?.receipt?.foodStageCombined===true&&foodPrepared.checkpoint?.stateDigest===foodPrepared.receipt.digest&&foodPrepared.foodRecord?.combinedModelHead===foodPrepared.receipt.digest&&H(foodPrepared.foodRecord.sha)&&foodPrepared.foodBytes instanceof Uint8Array&&foodPrepared.foodBytes.length<=CHUNK&&await fingerprint(foodPrepared.foodBytes)===foodPrepared.foodRecord.sha&&typeof foodPrepared.complete==='function','combined food stage contract');r=foodPrepared.receipt;cp=foodPrepared.checkpoint;check(r.foodModelDigest===foodPrepared.foodRecord.foodDigest&&N(r.modelFoodClearing),'combined food state alignment')}
  const phaseProof=phaseBinding?await phaseBinding.confirm({ticket:phaseTicket,receipt:r,checkpoint:cp}):null;
  if(phaseBinding)check(phaseProof?.modelOnly===true&&phaseProof.formalWrites===0&&phaseProof.authorizesPay===false&&phaseProof.through===through&&phaseProof.economicStateDigest===r.digest&&phaseProof.phaseCountsVerified===true,'phase model receipt mismatch');
  const lane=base(d),packed=await compactCurrentEconomicCheckpoint({checkpoint:cp,verifiedOpening:district.verifiedOpening,verifiedPrevious:previous},compactEconomicAuthority);
  for(const [sha,bytes] of packed.objects){check(enabled(),'archive paused');await insertImmutable(archive,lane+sha+'.part',bytes,sha)}
  if(foodPrepared&&previousFood?.record?.sha!==foodPrepared.foodRecord.sha)await insertImmutable(archive,lane+foodPrepared.foodRecord.sha+'.food',foodPrepared.foodBytes,foodPrepared.foodRecord.sha);
  const envelope=phaseBinding?{kind:'current-model-economic-phase-envelope-v1',modelOnly:true,formalWrites:0,manifestHash,district:d,stateDigest:r.digest,phaseProof,parentEnvelopeSha:before.head?.phaseEnvelopeSha??manifestHash,compact:packed.manifest,...(foodPrepared?{food:foodPrepared.foodRecord}:{})}:null;
  const fbytes=json(envelope??packed.manifest),frameSha=await fingerprint(fbytes);await insertImmutable(archive,lane+(phaseBinding?frameSha:packed.manifest.manifestSha)+'.json',fbytes,frameSha);
  // Separate application owner verifies live elapsed clock once more immediately
  // before CAS. Failed CAS leaves only immutable unreachable content, no
  // account head advance and no financial effect outside this model.
  check(enabled()&&await publicationGuard({district:d,from:r.from,through,receipt:r})===true,'publication guard');
  if(phaseBinding)check(JSON.stringify(await phaseBinding.confirm({ticket:phaseTicket,receipt:r,checkpoint:cp}))===JSON.stringify(phaseProof),'sealed phase scope changed before CAS');
  const head={kind:'current-model-economic-compact-head-v1',modelOnly:true,formalWrites:0,manifestHash,openingSha:row.sha,district:d,sequence:r.sequence,through,stateDigest:r.digest,compactManifestSha:packed.manifest.manifestSha,parent:r.parent,...(phaseBinding?{phaseEnvelopeSha:frameSha,phaseProof}:{}),...(foodPrepared?{foodDigest:foodPrepared.foodRecord.foodDigest,foodBlobSha:foodPrepared.foodRecord.sha,foodAccountStageDigest:foodPrepared.foodRecord.accountStageDigest,modelFoodClearing:r.modelFoodClearing}:{})};
  const cond=before.head?{etagMatches:before.etag}:{etagDoesNotMatch:'*'};
  let result;try{result=await archive.put(lane+'head.json',json(head),{onlyIf:cond})}catch(e){if(e?.name==='BudgetExceeded')throw e}
  if(!result){const after=await readHead(d);if(after.head?.sequence===r.sequence&&after.head.stateDigest===r.digest&&after.head.compactManifestSha===packed.manifest.manifestSha&&(!phaseBinding||after.head.phaseEnvelopeSha===frameSha))return {...r,replayed:true};return {ok:false,code:'head-conflict',sequence:after.head?.sequence??0,through:after.head?.through??opening,modelOnly:true,formalWrites:0}}
  let foodFinalizeVerified=null;
  if(foodPrepared){try{const observed=await readHead(d);check(observed.head&&observed.head.phaseEnvelopeSha===head.phaseEnvelopeSha&&observed.head.stateDigest===head.stateDigest,'combined head readback');const done=await foodPrepared.complete(observed.head);foodFinalizeVerified=done?.foodDigest===head.foodDigest}catch{foodFinalizeVerified=false}}
  return {...r,compactMetrics:packed.metrics,...(phaseBinding?{phaseProof}:{} ),...(foodPrepared?{foodBlobBytes:foodPrepared.foodBytes.length,foodFinalizeVerified}:{})};
 }
 return Object.freeze({inspectDistrict,continueDistrict});
}
