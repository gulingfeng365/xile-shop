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
  need(!x.expired&&!['errored','terminated','unknown'].includes(x.status),tag+' did not complete: '+String(x.error?.message??x.status));
  await step.sleep(tag+' check '+i,'15 seconds');
 }
 throw Error(tag+' observation window ended');
}
export class C38V3OriginalFormPublicationFlow extends WorkflowEntrypoint{
 async run(event,step){
  const x=typeof event.payload==='string'?JSON.parse(event.payload):event.payload;
  need(Object.keys(x??{}).sort().join(',')==='closesAt,id,opensAt,requestDigest'&&ID.test(x.id??'')&&H.test(x.requestDigest??'')&&
   new Date(Date.parse(x.opensAt)).toISOString()===x.opensAt&&new Date(Date.parse(x.closesAt)).toISOString()===x.closesAt&&x.opensAt<x.closesAt,'one exact authenticated submission');
  const {id}=x;
  const station=await step.do('Start signed station index preparation',retry,()=>start(this.env.STATIONS,id+'-station-proof',{id}));
  const approved=await boundedWait(step,this.env.STATIONS,station,'Station certification',Date.parse(x.opensAt));
  need(approved?.id===id&&approved.status==='independently-certified-station-plan','no official station attestation');
  // This seal is written only after verifying both independent station keys.
  // The original form completion message must be based on dispatch readback.
  const seal=await step.do('Commit the exact verified and still unopened native release',retry,()=>this.env.NATIVE_SEAL.seal(id,{...approved,requestDigest:x.requestDigest}));
  need(seal?.verified===true&&seal.id===id&&seal.opens_at===x.opensAt&&seal.closes_at===x.closesAt,'signed publication readback drift');
  const [turnout,results]=await step.do('Dispatch mixed turnout and certified results',retry,async()=>await Promise.all([
   start(this.env.TURNOUT,id+'-turnout-v3',{id,parts:seal.totalParts}),
   start(this.env.RESULTS,id+'-results-v3',{id})
  ]));
  return {id,published:true,version:'xile-national-station-policy-v3',station,turnout,results,opensAt:x.opensAt,closesAt:x.closesAt};
 }
}
export default {fetch(){return new Response(null,{status:404});}};
