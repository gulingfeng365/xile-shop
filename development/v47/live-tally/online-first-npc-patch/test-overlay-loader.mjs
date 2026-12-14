// Node-only fixture loader. The deployed Cloudflare bundles do not use this.
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const overlay=new URL('.',import.meta.url),root=new URL('../',overlay);
const cloudflare='data:text/javascript,export class WorkerEntrypoint{};export class WorkflowEntrypoint{};';
registerHooks({resolve(spec,context,next){
 if(spec==='cloudflare:workers')return {url:cloudflare,shortCircuit:true};
 if(spec.startsWith('./')&&context.parentURL?.startsWith(overlay.href)){
  const local=new URL(spec,context.parentURL);
  if(!existsSync(fileURLToPath(local))){
   const fallback=new URL(spec,root);
   if(existsSync(fileURLToPath(fallback)))return {url:fallback.href,shortCircuit:true};
  }
 }
 return next(spec,context);
}});
