import {WorkflowEntrypoint} from 'cloudflare:workers';
const idOk=id=>typeof id==='string'&&/^ref-[0-9a-f-]{36}$/.test(id);
const qs=(d,s,...v)=>d.prepare(s).bind(...v);
export class MixedReferendumWorkflow extends WorkflowEntrypoint {
 async run(event,step){
  const id=event.payload?.id; if(!idOk(id)||event.instanceId!==id)throw Error('mixed-id');
  const row=await step.do('Read published mixed referendum',async()=>{
   const r=await qs(this.env.ELECTIONS,`SELECT e.opens_at,b.total_parts FROM xile_mixed_ref_binding b JOIN civic_elections e ON e.id=b.election_id JOIN civic_publications p ON p.election_id=e.id WHERE e.id=?`,id).first();
   if(!r||!Number.isInteger(r.total_parts)||r.total_parts<1||r.total_parts>2000)throw Error('mixed-published-binding');
   return r;
  });
  if(Date.parse(row.opens_at)>Date.now())await step.sleepUntil('Wait for actual voting window',new Date(row.opens_at));
  for(let g=0;g<row.total_parts;g+=10){
   await Promise.allSettled(Array.from({length:Math.min(10,row.total_parts-g)},(_,i)=>{
    const p=g+i;
    return step.do('Count registered NPC part '+p,{retries:{limit:3,delay:'70 seconds',backoff:'constant'},timeout:'3 minutes'},async()=>{
     const d=await qs(this.env.ELECTIONS,"SELECT state FROM xile_mixed_ref_parts WHERE election_id=? AND part=?",id,p).first();
     if(d?.state==='done')return {part:p,status:'done'};
     const f=await this.env.COUNTER.count(id,p);
     if(f?.status==='done')return {part:p,status:'done'};
     throw Error(typeof f?.reason==='string'?f.reason:'counter-not-ready');
    });
   }));
  }
  return await step.do('Read verified mixed counting coverage',async()=>{
   const q=await qs(this.env.ELECTIONS,"SELECT count(*) total, sum(CASE WHEN state='done' THEN 1 ELSE 0 END) counted FROM xile_mixed_ref_parts WHERE election_id=?",id).first();
   return {id,total:q.total,counted:q.counted,complete:q.total===q.counted};
  });
 }
}
export default {fetch(){return new Response(null,{status:404});},scheduled(_c,env,ctx){ctx.waitUntil((async()=>{
 const now=Date.now();
 const rows=await qs(env.ELECTIONS,`SELECT p.election_id id,p.part FROM xile_mixed_ref_parts p JOIN civic_elections e ON e.id=p.election_id JOIN civic_publications c ON c.election_id=e.id WHERE p.state<>'done' AND p.lease_until<=? AND p.attempts<6 AND e.opens_at<=? ORDER BY p.attempts,e.opens_at,p.part LIMIT 8`,now,new Date(now).toISOString()).all();
 if(rows.success)await Promise.allSettled(rows.results.map(x=>env.COUNTER.count(x.id,x.part)));
})());}};
export class MixedLaunchReadback extends WorkflowEntrypoint {
 async run(event,step){
  const id='ref-0fdd478a-4707-403d-9799-46f222f51564';
  if(event.instanceId!=='actual-mixed-preflight-1915')throw Error('only actual published contest');
  return step.do('Verify one published historical shard read-only',{retries:{limit:0,delay:'10 seconds'},timeout:'3 minutes'},async()=>{
   const r=await this.env.COUNTER.verifyPublishedPart(id,0);
   if(r?.rosterRootMatched!==true||r?.arithmeticVerified!==true||r?.readOnly!==true)throw Error('production one-shard check failed');
   return r;
  });
 }
}
