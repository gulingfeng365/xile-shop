// Dedicated current-model orchestration. Only the private release worker
// may supply the queue/runtime. No historical queue or formal ledger binding.
import {fingerprint} from './current-phase-owner.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const assert=(v,m)=>{if(!v)throw Error(m)},json=x=>enc.encode(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const minWindow=3600000,maxWindow=14400000;
export function createCurrentPhaseCoordinator({archive,manifestHash,openingWorldMs,throughLimit,districts,enabled,readModelClock,createRuntime,queue}){
 assert(H(manifestHash)&&N(openingWorldMs)&&N(throughLimit)&&throughLimit>openingWorldMs&&districts?.length===296&&new Set(districts).size===296&&typeof enabled==='function'&&typeof readModelClock==='function'&&typeof createRuntime==='function','coordinator setup');
 const key='current-phase-v3/'+manifestHash+'/wide-v1/control/run.json',known=new Set(districts);
 const initial=()=>({kind:'anonymous-current-run-v1',manifestHash,status:'sealed',sequence:0,lastThrough:openingWorldMs,runId:null,target:null,done:{}});
 async function state(){
  const got=await archive.get(key);if(!got)return {etag:null,value:initial()};
  assert(N(got.size)&&got.size>0&&got.size<=262144,'control object bound');
  const bytes=new Uint8Array(await got.arrayBuffer());assert(bytes.length===got.size,'control truncated');const value=JSON.parse(dec.decode(bytes));
  assert(value.kind==='anonymous-current-run-v1'&&value.manifestHash===manifestHash&&['sealed','active'].includes(value.status)&&N(value.sequence)&&N(value.lastThrough)&&value.lastThrough>=openingWorldMs&&value.done&&Object.keys(value.done).length<=296&&Object.entries(value.done).every(([d,r])=>known.has(d)&&r.district===d&&H(r.digest)&&r.target===value.target)&&((value.status==='sealed'&&value.runId===null&&value.target===null&&Object.keys(value.done).length===0)||(value.status==='active'&&H(value.runId)&&N(value.target)&&value.target>value.lastThrough&&value.target-value.lastThrough<=maxWindow)),'control integrity');
  return {etag:got.etag,value};
 }
 async function commit(old,next){
  assert(enabled(),'scope inactive');let p;try{p=await archive.put(key,json(next),{onlyIf:old.etag?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}})}catch{}
  const seen=await state();return same(seen.value,next)?true:false;
 }
 const send=async (task,delaySeconds)=>{assert(enabled(),'scope inactive');assert(queue?.send,'queue missing');await queue.send(task,delaySeconds?{delaySeconds}:undefined)};
 const clock=async()=>{const c=await readModelClock();return c?.ok===true&&c.source==='authoritative-anonymous-model-elapsed-v1'&&c.paused===false&&N(c.elapsedWorldMs)&&N(c.epochAt)&&[1.5,50].includes(c.rate)?c:null};
 async function start({allowPartial=false,windowMs=maxWindow}={}){
  if(!enabled())return {ok:false,stop:'disabled'};assert([minWindow,maxWindow].includes(windowMs),'window not authorized');
  const c=await clock();if(!c)return {ok:true,stop:'clock-inactive',noNewActivities:true};
  let old=await state(),v=old.value;
  if(v.status==='active'){assert(v.target<=throughLimit,'active target exceeds scope');
   if(queue)await send({op:Object.keys(v.done).length===296?'finalize':'dispatch',runId:v.runId,offset:0});
   return {ok:true,replayed:true,runId:v.runId,target:v.target,completed:Object.keys(v.done).length,queued:!!queue};
  }
  if(v.lastThrough>=throughLimit)return {ok:true,stop:'authorized-through-reached',queued:false};
  const target=Math.min(v.lastThrough+windowMs,c.epochAt+c.elapsedWorldMs,throughLimit),delta=target-v.lastThrough;
  if(delta<=0||(!allowPartial&&delta<minWindow&&target!==throughLimit)){
   if(queue){const delay=Math.min(3600,Math.max(1,Math.ceil((minWindow-Math.max(0,delta))/c.rate/1000)));await send({op:'start'},delay)}
   return {ok:true,stop:'within-window',delta,queued:!!queue};
  }
  const runId=await fingerprint(json([manifestHash,v.sequence,v.lastThrough,target]));
  const next={...v,status:'active',runId,target,done:{}};
  if(!await commit(old,next))return {ok:false,stop:'control-conflict-retry'};
  if(queue)await send({op:'dispatch',runId,offset:0});
  return {ok:true,runId,target,completed:0,queued:!!queue};
 }
 // A private manual caller can use this when no dedicated queue exists.
 // Return the exact incomplete district task; no polling of completed districts.
 async function pending({offset=0}={}){
  assert(enabled()&&N(offset)&&offset<=296,'pending offset');
  const {value:v}=await state();if(v.status!=='active')return {runId:null,nextOffset:null,items:[]};
  const items=[];let i=offset;
  for(;i<296&&items.length<16;i++)if(!v.done[districts[i]])items.push({op:'district',runId:v.runId,district:districts[i],first:0});
  return {runId:v.runId,target:v.target,items,nextOffset:i<296?i:null};
 }
 async function doneDistrict(runId,receipt){
  for(let attempt=0;attempt<6;attempt++){
   const old=await state(),v=old.value;
   if(v.status!=='active'||v.runId!==runId)return {ok:true,stale:true};
   if(v.done[receipt.district]){assert(same(v.done[receipt.district],receipt),'receipt conflict');return {ok:true,replayed:true,complete:Object.keys(v.done).length===296}}
   assert(known.has(receipt.district)&&receipt.target===v.target&&H(receipt.digest)&&receipt.modelOnly===true,'district receipt');
   const next={...v,done:{...v.done,[receipt.district]:receipt}};
   if(await commit(old,next))return {ok:true,complete:Object.keys(next.done).length===296};
  }return {ok:false,stop:'control-conflict-retry'};
 }
 async function handle(msg){
  if(!enabled())return {ok:true,stop:'disabled'};
  if(msg?.op==='start')return start();
  assert(msg&&H(msg.runId)&&['dispatch','district','finalize'].includes(msg.op),'invalid task');
  const {value:v}=await state();
  if(v.status!=='active'||v.runId!==msg.runId){
   // If a queue send failed after the final CAS, the retried finalize must
   // re-emit the next start event rather than quietly killing continuation.
   if(msg.op==='finalize'&&v.status==='sealed'&&v.lastRunId===msg.runId&&v.lastThrough<throughLimit&&queue&&await clock())await send({op:'start'});
   return {ok:true,stale:true};
  }
  if(v.target>throughLimit)return {ok:true,stop:'scope-target-exceeded',noNewActivities:true};
  if(!await clock())return {ok:true,stop:'clock-inactive',noNewActivities:true};
  if(msg.op==='dispatch'){
   assert(queue&&N(msg.offset)&&msg.offset<296,'dispatch scope');
   const p=await pending({offset:msg.offset});
   if(p.runId!==msg.runId)return {ok:true,stale:true};
   if(p.items.length)await queue.sendBatch(p.items.map(body=>({body})));
   if(p.nextOffset!==null)await send({op:'dispatch',runId:msg.runId,offset:p.nextOffset});
   if(!p.items.length&&p.nextOffset===null)await send({op:'finalize',runId:msg.runId});
   return {ok:true,queued:p.items.length,nextOffset:p.nextOffset};
  }
  if(msg.op==='district'){
   assert(known.has(msg.district)&&N(msg.first)&&msg.first%65536===0,'district task');
   if(v.done[msg.district]){if(queue&&Object.keys(v.done).length===296)await send({op:'finalize',runId:v.runId});return {ok:true,replayed:true}}
   const rt=await createRuntime(),step=await rt.continueBatch({district:msg.district,first:msg.first,limit:4,target:v.target});
   if(step.stop==='clock-inactive')return {ok:true,stop:step.stop,noNewActivities:true};
   if(step.stop==='unconfirmed'||step.results?.some(x=>x.ok===false))return {ok:false,stop:'lane-unconfirmed-retry'};
   if(step.nextFirst!==null){const next={op:'district',runId:v.runId,district:msg.district,first:step.nextFirst};if(queue)await send(next);return {ok:true,next}}
   if(!await clock())return {ok:true,stop:'clock-inactive',noNewActivities:true};
   const receipt=await rt.sealDistrict({district:msg.district,target:v.target}),done=await doneDistrict(v.runId,receipt);
   if(done.ok&&done.complete&&queue)await send({op:'finalize',runId:v.runId});
   return {...done,district:msg.district,sealed:done.ok};
  }
  if(Object.keys(v.done).length!==296)return {ok:true,stop:'districts-incomplete'};
  const rt=await createRuntime(),national=await rt.sealNational({target:v.target,expectedSequence:v.sequence,receipts:Object.values(v.done)});
  if(!national.ok)return {ok:false,stop:'national-unconfirmed-retry'};
  const old=await state();if(old.value.status==='sealed'&&old.value.sequence===national.sequence)return {ok:true,replayed:true,sequence:national.sequence};
  if(old.value.runId!==v.runId)return {ok:false,stop:'control-conflict-retry'};
  const next={...old.value,status:'sealed',sequence:national.sequence,lastThrough:v.target,lastRunId:v.runId,runId:null,target:null,done:{}};
  if(!await commit(old,next))return {ok:false,stop:'control-conflict-retry'};
  if(queue&&next.lastThrough<throughLimit)await send({op:'start'});
  return {ok:true,nationalSealed:true,sequence:national.sequence,through:v.target,population:25000000,counts:national.counts,modelOnly:true};
 }
 async function status(){const {value:v}=await state();return {status:v.status,sequence:v.sequence,lastThrough:v.lastThrough,target:v.target,completed:Object.keys(v.done).length,modelOnly:true,formalWrites:0}}
 return {start,handle,pending,status};
}

