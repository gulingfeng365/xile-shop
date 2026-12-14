import {WorkflowEntrypoint,WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
import {createSourceStationWarmupRuntime} from './c38-v3-source-station-warmup-runtime.mjs';
import {runSourceStationWarmupWorkflow,startSourceStationWarmup} from './c38-v3-source-station-workflow.mjs';

const deny=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const safeId=/^[a-f0-9]{64}$/;
export class C38V3SourceStationWarmupWorkflow extends WorkflowEntrypoint{
 async run(event,step){
  return runSourceStationWarmupWorkflow({runId:event?.instanceId,event,step,readRuntime:createSourceStationWarmupRuntime(this.env,{source:catalog})});
 }
}
export class C38V3SourceStationWarmupControl extends WorkerEntrypoint{
 async fetch(){return deny();}
 async start(sourceManifest){
  if(arguments.length!==1||typeof sourceManifest!=='string'||!safeId.test(sourceManifest))throw Error('one exact private source manifest required');
  return startSourceStationWarmup({sourceManifest,readRuntime:createSourceStationWarmupRuntime(this.env,{source:catalog}),
   workflows:this.env.XILE_C38_V3_SOURCE_WARMUP_WORKFLOW});
 }
}
export default {fetch:deny};
