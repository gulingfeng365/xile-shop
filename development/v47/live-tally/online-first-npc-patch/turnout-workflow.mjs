
import {WorkflowEntrypoint} from 'cloudflare:workers';
import {stationIdsV3,PHYSICAL_V3} from './official-national-station-v3.mjs';
const idRE=/^c38-ref-[0-9a-f-]{36}$/;
const options={retries:{limit:2,delay:'10 seconds',backoff:'exponential'},timeout:'5 minutes'};
function ensure(v,m){if(!v)throw Error(m);}
export class C38V3ActualTurnoutWorkflow extends WorkflowEntrypoint{
 async run(event,step){
  const x=typeof event.payload==='string'?JSON.parse(event.payload):event.payload;
  ensure(x&&idRE.test(x.id)&&Number.isInteger(x.parts)&&x.parts>=500&&x.parts<=2000,'exact scheduled owner-approved new contest required');
  const parts=Array.from({length:x.parts},(_,i)=>i),ids=stationIdsV3();
  async function advance(label,inputs,width,op,good){
   for(let i=0;i<inputs.length;i+=width){
    await step.do(label+' '+i,options,async()=>{
     const response=await Promise.allSettled(inputs.slice(i,i+width).map(op));
     const failed=response.filter(r=>r.status!=='fulfilled'||!good(r.value));
     ensure(!failed.length,label+' unavailable under the signed runtime authority');
     return {done:response.length};
    });
   }
  }
  await advance('Prepare authorized V3 NPC roster part group',parts,16,i=>this.env.TURNOUT.preparePart(x.id,i),v=>Number.isInteger(v?.part));
  await advance('Prepare independent staffed-station time series',ids,20,s=>this.env.TURNOUT.prepareStation(x.id,s),v=>v?.status==='prepared');
  return step.do('Seal actual V3 participation for the original fixed ballot window',options,async()=>{
   const result=await this.env.TURNOUT.sealAttendance(x.id);
   ensure(result.status==='sealed'&&result.physical===PHYSICAL_V3,'verified polling-station coverage not available under signed authority');
   return {electionId:x.id,physicalStations:PHYSICAL_V3,status:'private verified time series prepared'};
  });
 }
}
export default {fetch(){return new Response(null,{status:403,headers:{'cache-control':'no-store'}});}};