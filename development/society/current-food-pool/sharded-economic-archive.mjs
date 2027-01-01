// Independent sharded anonymous economic persistence. Candidate lane pages
// are immutable and have no financial head. A single district envelope CAS
// commits wages, food, shared accounts, outstanding demand and final per-lane
// phase/accrual/experience together. No routes, bindings or queue registered.
import {splitElapsedEconomicWindow} from './economic-elapsed-window.mjs';
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {makeEconomicLanePages,openVerifiedEconomicLanePages,economicLanePageAuthority} from './economic-lane-pages.mjs';
import {reduceEconomicDistrictCandidates,economicDistrictReducerAuthority} from './economic-district-reducer.mjs';
export const shardedEconomicArchiveAuthority=Symbol('private exact anonymous sharded economic archive');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),json=x=>enc.encode(JSON.stringify(x)),dig=x=>fingerprint(json(x)),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const LANE=65536,CHUNK=262144,MAX_JSON=524288,types={cash:Float64Array,funds:Float64Array,pantry:Uint16Array,served16:Uint16Array,served32:Uint32Array,payroll:Uint32Array,queue:Uint16Array};
const zip=async raw=>new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
async function unzip(data,size){const raw=new Uint8Array(size),reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let at=0;try{for(;;){const x=await reader.read();if(x.done)break;check(at+x.value.length<=size,'sharded frame expansion');raw.set(x.value,at);at+=x.value.length}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}check(at===size,'sharded raw length');return raw}
export async function createShardedEconomicArchive({archive,manifestHash,scope,enabled,guard,verifyOpeningSource,loadOpening,quote,closePayroll,bindingProof}={},authority){
 check(authority===shardedEconomicArchiveAuthority&&H(manifestHash)&&scope?.modelOnly===true&&scope.formalWrites===0&&H(scope.openingSha)&&H(scope.phaseDigest)&&H(scope.phaseParentDigest)&&N(scope.sequence)&&scope.sequence>0&&N(scope.population)&&scope.population>0&&N(scope.households)&&N(scope.units)&&typeof scope.district==='string'&&/^YD-[A-Z0-9-]+$/.test(scope.district)&&typeof enabled==='function'&&typeof guard==='function'&&typeof verifyOpeningSource==='function'&&typeof loadOpening==='function'&&typeof quote==='function'&&typeof closePayroll==='function'&&bindingProof?.verified===true&&bindingProof.modelOnly===true&&bindingProof.distinctFromInputAndOpeningAndFormal===true,'private sharded economic scope');
 const rawCache=new Map();
 const s=Object.freeze({...scope,phaseCounts:Object.freeze([...scope.phaseCounts])}),segments=splitElapsedEconomicWindow(s),root='current-model-economic-sharded-v1/'+manifestHash+'/'+s.district+'/',stage=root+'candidate/'+s.sequence+'/'+s.phaseDigest+'/',objects=root+'objects/',headKey=root+'head.json';
 const stageKey=(first,index=0)=>stage+(segments.length>1?'segment-'+index+'/':'')+first+'.json';
 async function get(k,max){const x=await archive.get(k);if(!x)return null;check(N(x.size)&&x.size>0&&x.size<=max&&typeof x.etag==='string','bounded sharded archive read');const b=new Uint8Array(await x.arrayBuffer());check(b.length===x.size,'archive truncation');return{bytes:b,etag:x.etag}}
 async function immutable(k,b,sha){check(enabled()&&b instanceof Uint8Array&&b.length>0&&H(sha)&&await fingerprint(b)===sha,'immutable content guard');let x;try{x=await archive.put(k,b,{onlyIf:{etagDoesNotMatch:'*'}})}catch(e){if(e?.name==='BudgetExceeded')throw e}if(!x){const old=await get(k,b.length);check(old&&await fingerprint(old.bytes)===sha,'immutable content conflict')}else check(x.size===b.length,'immutable content size');return true}
 async function rawObject(raw,prior=null){check(raw.length>0&&raw.length<=LANE*8+8192,'raw segment bound');const rawSha=await fingerprint(raw);if(prior?.rawSha===rawSha&&prior.raw===raw.length)return prior;if(rawCache.has(rawSha))return rawCache.get(rawSha);const z=await zip(raw),sha=await fingerprint(z);await immutable(objects+sha+'.gz',z,sha);const record={sha,rawSha,raw:raw.length,bytes:z.length};rawCache.set(rawSha,record);return record}
 async function readRaw(x){check(H(x.sha)&&H(x.rawSha)&&N(x.raw)&&x.raw>0&&x.raw<=LANE*8+8192&&N(x.bytes)&&x.bytes>0&&x.bytes<=x.raw+8192,'compressed segment proof');const z=await get(objects+x.sha+'.gz',x.bytes);check(z&&z.bytes.length===x.bytes&&await fingerprint(z.bytes)===x.sha,'compressed segment hash');const raw=await unzip(z.bytes,x.raw);check(await fingerprint(raw)===x.rawSha,'raw segment hash');return raw}
 async function readHead(){const x=await get(headKey,8192);if(!x)return{head:null,etag:null,envelope:null};const h=JSON.parse(dec.decode(x.bytes));check(h.kind==='anonymous-sharded-economic-head-v1'&&h.modelOnly===true&&h.formalWrites===0&&h.manifestHash===manifestHash&&h.district===s.district&&h.openingSha===s.openingSha&&N(h.sequence)&&H(h.phaseDigest)&&H(h.stateDigest)&&H(h.envelopeSha),'sharded head');const e=await get(objects+h.envelopeSha+'.json',MAX_JSON);check(e&&await fingerprint(e.bytes)===h.envelopeSha,'sharded envelope hash');const envelope=JSON.parse(dec.decode(e.bytes));check(envelope.kind==='anonymous-sharded-economic-envelope-v1'&&envelope.modelOnly===true&&envelope.formalWrites===0&&envelope.stateDigest===h.stateDigest&&envelope.phaseDigest===h.phaseDigest&&envelope.sequence===h.sequence&&envelope.through===h.through&&envelope.openingSha===h.openingSha&&envelope.district===s.district&&envelope.lanes.length===Math.ceil(s.population/LANE)&&envelope.receipt?.actualWages===null&&envelope.receipt?.actualSales===null&&envelope.receipt?.formalWrites===0,'sharded envelope scope');return{head:h,etag:x.etag,envelope}}
 function priorValid(old){if(!old.head)return s.sequence===1&&s.from===s.opening;return old.head.sequence===s.sequence-1&&old.head.through===s.from&&old.head.phaseDigest===s.phaseParentDigest}
 async function loadPriorLane(first,segmentIndex=0){
  check(N(segmentIndex)&&segmentIndex<segments.length,'segment index');const old=await readHead();check(priorValid(old),'prior district economic head');if(!old.head&&segmentIndex===0)return null;
  const l=segmentIndex?await laneStage(first,segmentIndex-1):old.envelope.lanes[first/LANE];check(l?.first===first&&l.count===Math.min(LANE,s.population-first)&&H(l.candidateDigest),'prior lane coverage');
  const [phase,raw,experience]=await Promise.all([readRaw(l.phase),readRaw(l.accrued),readRaw(l.experience)]),accrued=new Float64Array(l.count);bytes(accrued).set(raw);
  check(phase.length===l.count&&raw.length===l.count*8&&experience.length===l.count,'prior lane state shape');
  return {first,count:l.count,through:segmentIndex?segments[segmentIndex].from:old.head.through,phaseDigest:segmentIndex?s.phaseDigest:old.head.phaseDigest,phase,accrued,experience,candidateDigest:l.candidateDigest,experienceSha:l.experience.rawSha,modelOnly:true,formalWrites:0}
 }
 async function stageLane({candidate:c,source,baseExperience,previousCandidateDigest=null}={}){
  const segmentIndex=source?.segmentIndex??0,segment=segments[segmentIndex];check(segment&&(source?.segmentCount??1)===segments.length,'exact elapsed segment');
  check(await guard({scope:s,stage:'lane'})===true&&enabled()&&source&&source.first%LANE===0&&source.count===Math.min(LANE,s.population-source.first)&&source.district===s.district&&source.openingSha===s.openingSha&&source.from===segment.from&&source.through===segment.through&&source.phaseDigest===s.phaseDigest&&baseExperience instanceof Uint8Array&&baseExperience.length===source.count,'candidate lane scope');
  const old=await readHead();check(priorValid(old),'candidate parent district');
  if(old.head||segmentIndex){const p=segmentIndex?await laneStage(source.first,segmentIndex-1):old.envelope.lanes[source.first/LANE];check(p.first===source.first&&p.candidateDigest===previousCandidateDigest&&c.meta.priorLaneStateDigest===await dig([segmentIndex?s.phaseDigest:old.head.phaseDigest,segment.from,p.phase.rawSha,p.accrued.rawSha])&&await fingerprint(baseExperience)===p.experience.rawSha,'same previous lane experience')}
  else check(previousCandidateDigest===null&&!c.meta.priorLaneStateDigest&&await verifyOpeningSource({source,baseExperience,candidate:c})===true,'trusted exact original lane source');
  if(old.head||segmentIndex)check(await verifyOpeningSource({source,baseExperience:null,candidate:c})===true,'trusted static source');
  check(c.meta.phaseParentDigest===s.phaseParentDigest&&c.meta.phaseSequence===s.sequence&&(c.meta.segmentIndex??0)===segmentIndex&&(c.meta.segmentCount??1)===segments.length,'candidate phase parent');
  const paged=await makeEconomicLanePages({candidate:c,source,putPage:p=>immutable(objects+p.sha+'.page',p.bytes,p.sha)},economicLanePageAuthority);
  const [phase,accrued,exp]=await Promise.all([rawObject(paged.phase),rawObject(bytes(paged.accrued)),rawObject(baseExperience)]);
  const body={kind:'anonymous-sharded-lane-stage-v1',modelOnly:true,formalWrites:0,scopeDigest:await dig(s),source,first:source.first,count:source.count,candidateDigest:c.digest,previousCandidateDigest,pageManifest:paged.manifest,pageManifestSha:paged.manifestSha,phase,accrued,experience:exp};
  const raw=json(body),sha=await fingerprint(raw);check(raw.length<=MAX_JSON,'lane stage size');await immutable(objects+sha+'.json',raw,sha);
  // Immutable candidate-ready pointer, NOT an economic head or monetary effect.
  const marker=json({sha,first:source.first,count:source.count,modelOnly:true,formalWrites:0}),key=stageKey(source.first,segmentIndex);await immutable(key,marker,await fingerprint(marker));
  return {modelOnly:true,formalWrites:0,first:source.first,count:source.count,candidateDigest:c.digest,stageSha:sha}
 }
 async function laneStage(first,segmentIndex=0){
  const marker=await get(stageKey(first,segmentIndex),1024);if(!marker)return null;const p=JSON.parse(dec.decode(marker.bytes));check(H(p.sha)&&p.first===first&&p.modelOnly===true&&p.formalWrites===0,'lane ready marker');
  const raw=await get(objects+p.sha+'.json',MAX_JSON);check(raw&&await fingerprint(raw.bytes)===p.sha,'lane stage seal');const l=JSON.parse(dec.decode(raw.bytes));check(l.kind==='anonymous-sharded-lane-stage-v1'&&l.scopeDigest===await dig(s)&&l.modelOnly===true&&l.formalWrites===0&&l.first===first&&l.count===Math.min(LANE,s.population-first)&&(l.source.segmentIndex??0)===segmentIndex&&(l.source.segmentCount??1)===segments.length&&l.candidateDigest===l.pageManifest.candidateDigest,'lane stage scope');return l
 }
 async function restoreState(e){
  const st={stock:e.state.stock,sold:e.state.sold,capacityNumerator:e.state.capacityNumerator,clearing:e.state.clearing};
  for(const col of e.state.columns){const type=types[col.type];check(type&&N(col.length)&&col.length>0&&Array.isArray(col.parts)&&col.parts.every(p=>N(p.raw)&&p.raw<=CHUNK),'state column');const expected=col.type==='funds'||col.type==='payroll'?s.units:s.households;check(col.length===expected,'exact restored column dimension');const a=new type(col.length),b=bytes(a);let off=0;
   for(const p of col.parts){const r=await readRaw(p);check(off+r.length<=b.length,'state column overflow');b.set(r,off);off+=r.length}check(off===b.length,'state column length');const key=col.type.startsWith('served')?'served':col.type;check(!st[key],'duplicate state column');st[key]=a
  }
  check(Object.keys(st).length===10,'all shared state columns');return st
 }
 async function packState(st,prior){
  const cols=[];for(const [k,type] of [['cash','cash'],['funds','funds'],['pantry','pantry'],['served',st.served instanceof Uint16Array?'served16':'served32'],['payroll','payroll'],['queue','queue']]){const a=st[k],b=bytes(a),parts=[];for(let i=0;i<b.length;i+=CHUNK)parts.push(await rawObject(b.subarray(i,Math.min(b.length,i+CHUNK)),prior?.columns?.find(c=>c.type===type)?.parts?.[i/CHUNK]));cols.push({type,length:a.length,parts})}
  return {stock:st.stock,sold:st.sold,capacityNumerator:st.capacityNumerator,clearing:st.clearing,columns:cols}
 }
 async function settleDistrict(){
  check(enabled()&&await guard({scope:s,stage:'reduce'})===true,'sharded settlement paused');
  const old=await readHead();if(old.head?.sequence===s.sequence&&old.head.phaseDigest===s.phaseDigest&&old.head.through===s.through)return {...old.envelope.receipt,replayed:true,envelopeSha:old.head.envelopeSha,headVerified:true};
  check(priorValid(old),'district phase parent mismatch');
  // First verify every required lane marker in every elapsed subsegment.
  const allPrepared=[];
  for(const seg of segments){const prepared=[];for(let first=0;first<s.population;first+=LANE){const l=await laneStage(first,seg.segmentIndex);if(!l)return{ok:false,code:'lane-not-ready',first,segmentIndex:seg.segmentIndex,modelOnly:true,formalWrites:0};if(seg.segmentIndex)check(l.previousCandidateDigest===allPrepared[seg.segmentIndex-1][first/LANE].candidateDigest,'internal segment candidate lineage');else if(old.head)check(l.previousCandidateDigest===old.envelope.lanes[first/LANE].candidateDigest,'lane previous candidate mismatch');else check(l.previousCandidateDigest===null,'initial candidate lineage');prepared.push(l)}allPrepared.push(prepared)}
  const prepared=allPrepared.at(-1),expPages=prepared.map(()=>[]),expBuffer=prepared.map(()=>[]);
  async function flush(i){const q=expBuffer[i];if(!q.length)return;const b=new Uint8Array(q.length*3),d=new DataView(b.buffer);for(let k=0;k<q.length;k++){d.setUint16(k*3,q[k][0],true);d.setUint8(k*3+2,q[k][1])}expBuffer[i]=[];expPages[i].push(await rawObject(b))}
  function onExperience({actor,increment}){check(N(actor)&&actor<s.population&&N(increment)&&increment>0&&increment<=255,'model experience event');const i=Math.floor(actor/LANE);expBuffer[i].push([actor%LANE,increment]);if(expBuffer[i].length>=1024)return flush(i)}
  let previous=old.head?{sequence:old.head.sequence,through:old.head.through,state:await restoreState(old.envelope)}:null,result=null;
  const subsegments=[];
  for(const seg of segments){
   const candidates=allPrepared[seg.segmentIndex],lanes=[],counts=new Array(12).fill(0);
   for(const p of candidates){const l=await openVerifiedEconomicLanePages({manifest:p.pageManifest,manifestSha:p.pageManifestSha,expected:{...p.source,phaseParentDigest:s.phaseParentDigest,phaseSequence:s.sequence},authorizeManifest:async x=>x.manifestSha===p.pageManifestSha,getPage:async x=>(await get(objects+x.sha+'.page',x.bytes))?.bytes},economicLanePageAuthority);lanes.push(l);for(let j=0;j<12;j++)counts[j]+=l.meta.counts[j]}
   if(seg.segmentIndex===segments.length-1)check(JSON.stringify(counts)===JSON.stringify(s.phaseCounts),'exact final sealed phase counts');
   const opening=await loadOpening({scope:s,previous:!!previous}),subScope={...s,from:seg.from,through:seg.through,phaseCounts:counts,...(segments.length>1?{segmentIndex:seg.segmentIndex,segmentCount:seg.segmentCount}:{})};
   result=await reduceEconomicDistrictCandidates({scope:subScope,lanes,verifyLane:async l=>lanes.includes(l),opening,previous,verifyPrevious:async p=>p===previous,quote,closePayroll,onExperience,enabled,exclusiveBufferProof:async x=>x.lease===(previous?.state??opening)},economicDistrictReducerAuthority);
   const {state:ignored,...publicResult}=result;subsegments.push(publicResult);previous=result;
  }
  const finalLanes=[];
  for(let i=0;i<prepared.length;i++){await flush(i);const l=prepared[i],exp=await readRaw(l.experience);for(const page of expPages[i]){const b=await readRaw(page),d=new DataView(b.buffer);check(b.length%3===0,'experience page shape');for(let q=0;q<b.length;q+=3){const local=d.getUint16(q,true),inc=d.getUint8(q+2);check(local<exp.length&&inc>0,'experience row');exp[local]=Math.min(255,exp[local]+inc)}}finalLanes.push({first:l.first,count:l.count,candidateDigest:l.candidateDigest,phase:l.phase,accrued:l.accrued,experience:await rawObject(exp)})}
  const state=await packState(result.state,old.envelope?.state),{state:privateState,...r}=result;
  if(subsegments.length>1){
   const wage=Object.fromEntries(Object.keys(r.wage).map(k=>[k,subsegments.reduce((n,x)=>n+x.wage[k],0)])),food=Object.fromEntries(Object.keys(r.food).map(k=>[k,k==='unservedByNewPool'?r.food[k]:subsegments.reduce((n,x)=>n+x.food[k],0)]));
   r.wage=wage;r.food=food;r.eventDigest=await dig(subsegments.map(x=>x.eventDigest));r.foodSaleDigest=await dig(subsegments.map(x=>x.foodSaleDigest));r.stateDigest=await dig([r.stateDigest,subsegments.map(x=>x.stateDigest),r.eventDigest,r.foodSaleDigest]);r.elapsedSubsegments=subsegments.map(x=>({segmentIndex:x.segmentIndex,through:x.through,stateDigest:x.stateDigest,eventDigest:x.eventDigest,foodSaleDigest:x.foodSaleDigest,wage:x.wage,food:x.food}));delete r.segmentIndex;delete r.segmentCount;
  }
  const receipt={...r,ok:true,replayed:false,stageOnly:false,committedModelOnly:true};
  const envelope={kind:'anonymous-sharded-economic-envelope-v1',modelOnly:true,formalWrites:0,district:s.district,manifestHash,openingSha:s.openingSha,sequence:s.sequence,through:s.through,phaseDigest:s.phaseDigest,phaseParentDigest:s.phaseParentDigest,parentEnvelopeSha:old.head?.envelopeSha??manifestHash,stateDigest:r.stateDigest,lanes:finalLanes,state,receipt};
  const b=json(envelope),sha=await fingerprint(b);check(b.length<=MAX_JSON,'district envelope size');await immutable(objects+sha+'.json',b,sha);
  check(enabled()&&await guard({scope:s,stage:'commit',receipt})===true,'district commit guard');
  const head={kind:'anonymous-sharded-economic-head-v1',modelOnly:true,formalWrites:0,manifestHash,district:s.district,openingSha:s.openingSha,sequence:s.sequence,through:s.through,phaseDigest:s.phaseDigest,stateDigest:r.stateDigest,envelopeSha:sha};
  let put;try{put=await archive.put(headKey,json(head),{onlyIf:old.head?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}})}catch(e){if(e?.name==='BudgetExceeded')throw e}
  const after=await readHead();if(after.head?.envelopeSha===sha&&after.head.stateDigest===r.stateDigest)return{...receipt,replayed:!put,envelopeSha:sha,headVerified:true};return{ok:false,code:'head-conflict',modelOnly:true,formalWrites:0}
 }
 return Object.freeze({stageLane,loadPriorLane,settleDistrict,inspect:async()=>{const x=await readHead();return x.head??{sequence:0,through:s.opening,modelOnly:true,formalWrites:0}}});
}
