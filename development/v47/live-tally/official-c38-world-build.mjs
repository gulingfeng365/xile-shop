// Node only. Static build input is the exact verified Pages _worker.js.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {emitPinnedC38ServerModule} from '../voting-model/private-profile-source.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export async function buildLockedWorldOrigin({workerPath}={}){
 const workerSource=await readFile(workerPath??new URL('../../../site/_worker.js',import.meta.url),'utf8');
 const catalog=await emitPinnedC38ServerModule({workerSource});
 const names=['official-c38-world-entry.mjs','official-c38-world-origin.mjs','verified-c38-origin-catalog.mjs',
  'publication-gate.mjs','npc-v2-snapshot-authority.mjs','official-r-launch-lifecycle.mjs','c38-world-event-publisher.mjs',
  'c38-eligibility-freeze.mjs','npc-v2-frozen-profile-source.mjs','npc-political-v2-receipt.mjs','npc-political-profile.mjs','official-c38-world-commands.mjs'];
 const modules=[];
 for(const name of names){
  const source=name===names[2]?catalog:await readFile(new URL(name,import.meta.url),'utf8');
  for(const match of source.matchAll(/^import\s+.*?from\s+['"]([^'"]+)['"]/gm))
   if(match[1]!=='cloudflare:workers'&&!names.some(k=>'./'+k===match[1]))throw Error('unexpected import');
  modules.push({name,mime:'application/javascript+module',source,sha256:sha(source)});
 }
 return {service:'xile-private-c38-world-origin',scriptMetadata:{main_module:names[0],compatibility_date:'2026-12-14',
  observability:{enabled:false},bindings:[{type:'plain_text',name:'ENVIRONMENT',text:'disabled'}]},modules,
  packageSha256:sha(JSON.stringify(modules.map(x=>[x.name,x.sha256]))),subdomain:{enabled:false,previews_enabled:false}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await buildLockedWorldOrigin({workerPath:process.env.C38_WORKER_SOURCE_PATH})));
