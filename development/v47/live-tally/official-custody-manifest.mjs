// Local packaging only. No credentials, account API, writes or deployment.
// CLI emits three self-contained locked module/config descriptors, no bindings.
import {readFileSync} from 'node:fs';
import {scopes,service,binding,digest,bytes} from './official-custody-wire.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
export async function lockedCustodyManifestV2(){
 const source=read('official-custody-wire.mjs').replace(/^export /gm,'')+'\n'+
  read('official-custody-worker.mjs').replace(/^import [^\n]+$/m,'');
 if(/\bimport\s+|\bexport\s+(?!default)/m.test(source))throw Error('unexpected-module-dependency');
 const sha256=await digest(new TextEncoder().encode(source));
 const services=scopes.map(scope=>{
  const config={name:service(scope),main:'custody.mjs',compatibility_date:'2026-12-14',workers_dev:false,preview_urls:false,
   routes:[],vars:{ENVIRONMENT:'disabled',SCOPE:scope},observability:{enabled:false}};
  return {scope,config,scriptMetadata:{main_module:config.main,compatibility_date:config.compatibility_date,
   bindings:Object.entries(config.vars).map(([name,text])=>({type:'plain_text',name,text})),observability:config.observability},
   subdomain:{enabled:false,previews_enabled:false},futureBindingName:binding(scope)};
 });
 return {schema:'xile-private-role-workers/2',state:'disabled',main:'custody.mjs',sha256,
  manifestDigest:await digest(bytes([sha256,services])),services,source};
}
if(process.argv[1]&&import.meta.url===(await import('node:url')).pathToFileURL(process.argv[1]).href)
 process.stdout.write(JSON.stringify(await lockedCustodyManifestV2(),null,2)+'\n');
