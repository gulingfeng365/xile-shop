// Optional explicitly authorized queue continuation. No queue, schedule or permissions
// created here. Every event triggers at most one original bounded calculation.
const message=Object.freeze({kind:'national-life-continue-v1'});
const approved=e=>e?.WORLD63_NATIONAL_LIFE_QUEUE==='owner-approved-model-continuation-v1'&&
 e.WORLD63_NATIONAL_LIFE_PROGRESS==='owner-approved-model-day-v1'&&e.WORLD63_NATIONAL_LIFE_SCHEDULED==='owner-approved-model-batches-v1'&&
 e.NATIONAL_LIFE_CONTINUATION_QUEUE?.send;
const matches=x=>x&&Object.keys(x).length===1&&x.kind===message.kind;
const more=r=>r?.ok===true&&['district-settled','national-day-closed'].includes(r.code);
export async function continueNationalLife(env,step){
 const r=await step(env);
 if(more(r)&&approved(env))await env.NATIONAL_LIFE_CONTINUATION_QUEUE.send(message);
 return r;
}
export async function consumeNationalLifeContinuation(batch,env,step){
 const input=Array.isArray(batch?.messages)?batch.messages:[];
 const valid=input.filter(m=>matches(m.body));
 for(const m of input.filter(m=>!matches(m.body)))m.ack();
 if(!approved(env)){for(const m of valid)m.ack();return}
 if(!valid.length)return;
 try{
  const result=await continueNationalLife(env,step);
  // Object-level and cursor CAS make redelivery safe after an uncertain response.
  // Bounded retry only for transport/lease contention, never status-only forever.
  for(const m of valid){
   if(!result?.ok&&['busy','lease-unconfirmed','clock-changed'].includes(result?.code)&&m.attempts<3)m.retry({delaySeconds:60});
   else m.ack();
  }
 }catch{
  for(const m of valid){if(m.attempts<3)m.retry({delaySeconds:60});else m.ack()}
 }
}

