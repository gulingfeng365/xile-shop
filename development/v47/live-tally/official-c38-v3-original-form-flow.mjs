import {WorkflowEntrypoint} from 'cloudflare:workers';
const ID=/^c38-ref-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/,H=/^[a-f0-9]{64}$/;
const need=(x,m)=>{if(!x)throw Error('native-v3-release:'+m);};
const retry={retries:{limit:3,delay:'10 seconds',backoff:'exponential'},timeout:'3 minutes'};
async function start(binding,id,params){
 try{await binding.create({id,params});}catch(e){const x=await (await binding.get(id)).status();need(x?.status&&x.status!=='unknown','workflow dispatch rejected: '+String(e).slice(0,160));}
 return id;
}
async function boundedWait(step,binding,instanceId,tag,deadline){
 for(let i=0;i<160;i++){
  const x=await step.do(tag+' progress '+i,retry,async()=>{
   const progress=await (await binding.get(instanceId)).status();
   return {status:progress.status,output:progress.output,error:progress.error,expired:Date.now()>=deadline};
  });
  if(x.status==='complete')return x.output;
  const remaining=deadline-Date.now();
  need(!x.expired&&remaining>0,tag+' preparation missed scheduled opening');
  need(!['errored','terminated','unknown'].includes(x.status),tag+' did not complete: '+String(x.error?.message??x.status));
  // Short idle intervals at first and immediately before the deadline avoid
  // losing a valid window just because the completed proof was polled late.
  await step.sleep(tag+' check '+i,Math.min(remaining,i<12?2000:15000));
 }
 throw Error(tag+' observation window ended');
}
export class C38V3OriginalFormPublicationFlow extends WorkflowEntrypoint{
 async run(event,step){
  const x=typeof event.payload==='string'?JSON.parse(event.payload):event.payload;
  need(Object.keys(x??{}).sort().join(',')==='closesAt,id,opensAt,requestDigest'&&ID.test(x.id??'')&&H.test(x.requestDigest??'')&&
   new Date(Date.parse(x.opensAt)).toISOString()===x.opensAt&&new Date(Date.parse(x.closesAt)).toISOString()===x.closesAt&&x.opensAt<x.closesAt,'one exact authenticated submission');
  const {id}=x;
  // The private endpoint reads the real atomic official seal, not a status
  // supplied from the browser. If present, station work is no longer timed
  // by player opening; immutable voting dates are still enforced downstream.
  const online=await step.do('Check exact independently authorized player release',retry,()=>this.env.NATIVE_SEAL.readOnlineRelease(id,x.requestDigest));
  if(online)need(online.verified===true&&online.id===id&&online.opens_at===x.opensAt&&online.closes_at===x.closesAt
    &&Number.isSafeInteger(online.expiresAtUtcMs)&&online.expiresAtUtcMs>Date.parse(x.closesAt),'online first readback does not match official schedule');
  const earlyResults=online?await step.do('Schedule independent native player cutoff',retry,()=>start(this.env.RESULTS,id+'-results-v3',{id})):null;
  const station=await step.do('Start signed station index preparation',retry,()=>start(this.env.STATIONS,id+'-station-proof',online?{id,online:true}:{id}));
  const approved=await boundedWait(step,this.env.STATIONS,station,'Station certification',online?.expiresAtUtcMs??Date.parse(x.opensAt));
  need(approved?.id===id&&approved.status==='independently-certified-station-plan','no official station attestation');
  // This seal is written only after verifying both independent station keys.
  // The original form completion message must be based on dispatch readback.
  const seal=online??await step.do('Commit the exact verified and still unopened native release',retry,()=>this.env.NATIVE_SEAL.seal(id,{...approved,requestDigest:x.requestDigest}));
  need(seal?.verified===true&&seal.id===id&&seal.opens_at===x.opensAt&&seal.closes_at===x.closesAt,'signed publication readback drift');
  const [turnout,results]=await step.do('Dispatch mixed turnout and certified results',retry,async()=>await Promise.all([
   start(this.env.TURNOUT,id+'-turnout-v3',{id,parts:seal.totalParts}),
   earlyResults??start(this.env.RESULTS,id+'-results-v3',{id})
  ]));
  return {id,published:true,version:'xile-national-station-policy-v3',station,turnout,results,opensAt:x.opensAt,closesAt:x.closesAt};
 }
}
export default {fetch(){return new Response(null,{status:404});}};