import {WorkerEntrypoint} from 'cloudflare:workers';
import {createCurrentPhaseWorkerServices} from './current-phase-worker.mjs';
// No public URL, no default scheduled event. Release must bind this private
// entrypoint only to the authorized owner host, and verify no public routes.
export class CurrentPhaseControl extends WorkerEntrypoint {
 async start(options){const service=createCurrentPhaseWorkerServices(this.env);return service.coordinator.start({allowPartial:options?.allowPartial===true,windowMs:options?.windowMs??14400000})}
 async status(){return createCurrentPhaseWorkerServices(this.env).coordinator.status()}
 // Standalone/manual flow without queue: caller uses exact returned tasks;
 // use only through the authorized internal private binding.
 async pending(options){return createCurrentPhaseWorkerServices(this.env).coordinator.pending(options)}
 async step(task){return createCurrentPhaseWorkerServices(this.env).coordinator.handle(task)}
}
export default {
 fetch(){return new Response('not found',{status:404})},
 async queue(batch,env){
  if(env.WORLD63_CURRENT_PHASE_QUEUE_MODE!=='dedicated-v1'||env.WORLD63_CURRENT_PHASE_QUEUE_NAME!=='xile-national-current-phase-wide-v1-1h'||batch.queue!==env.WORLD63_CURRENT_PHASE_QUEUE_NAME)throw Error('queue scope mismatch');
  const service=createCurrentPhaseWorkerServices(env);
  for(const msg of batch.messages){
   if(!service.enabled()){msg.ack();continue}
   try{const result=await service.coordinator.handle(msg.body);if(result.ok)msg.ack();else msg.retry({delaySeconds:15})}catch{msg.retry({delaySeconds:30})}
  }
 }
};
