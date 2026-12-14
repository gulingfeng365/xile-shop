
import {WorkflowEntrypoint} from 'cloudflare:workers';
export class StationV3ReferenceWorkflow extends WorkflowEntrypoint{
 async run(event,step){
  const p=typeof event.payload==='string'?JSON.parse(event.payload):event.payload;
  if(p?.kind!=='2080-reference-dec14'||!['probe','complete'].includes(p.mode))throw Error('unexpected reference projection purpose');
  const options={retries:{limit:1,delay:'8 seconds',backoff:'constant'},timeout:'4 minutes'};
  const one=part=>step.do('Read and assign signed reference part '+part,options,()=>this.env.PROJECTOR.project(part));
  if(p.mode==='probe')return one(0);
  for(let i=0;i<500;i+=20){
   const results=await Promise.allSettled(Array.from({length:Math.min(20,500-i)},(_,j)=>one(i+j)));
   if(results.some(x=>x.status!=='fulfilled'))throw Error('reference part verification incomplete; resume without repeating persisted parts');
  }
  return step.do('Verify full 2080 reference coverage',async()=>{
   const q=await this.env.ELECTIONS.prepare(`WITH p AS(SELECT part,registered,station_counts FROM xile_station_v3_reference_part WHERE reference_id='2080-reference-dec14'),
      s AS (SELECT j.key station,SUM(CAST(j.value AS INTEGER)) n FROM p JOIN json_each(p.station_counts) j GROUP BY j.key)
     SELECT (SELECT COUNT(*) FROM p) parts,(SELECT SUM(registered) FROM p) registration,COUNT(*) stations,MIN(n) smallest,MAX(n) largest,SUM(n) repartitioned FROM s`).first();
   if(q.parts!==500||q.stations!==2080||q.smallest<=0||q.registration!==19176433||q.repartitioned!==q.registration)throw Error('reference coverage failed final proof');
   return q;
  });
 }
}
export default {fetch(){return new Response(null,{status:404});}};
