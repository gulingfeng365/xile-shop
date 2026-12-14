// Node-only packaging. Emits both private Workers; the source graph and
// political catalog bytes are checked before sending to Cloudflare.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {emitPinnedC38ServerModule} from '../voting-model/private-profile-source.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const entry='official-c38-roll-worker.mjs',name='verified-c38-origin-catalog.mjs';
const filename=/^[A-Za-z0-9_.-]+[.]mjs$/;
export async function buildLockedRollWorkers({workerPath}={}){
 const workerSource=await readFile(workerPath??new URL('../../../site/_worker.js',import.meta.url),'utf8');
 const catalog=await emitPinnedC38ServerModule({workerSource});
 const todo=[entry],map=new Map();
 for(let i=0;i<todo.length;i++){
  const n=todo[i];if(map.has(n))continue;
  if(!filename.test(n)||map.size>=64)throw Error('unapproved release graph');
  const source=n===name?catalog:await readFile(new URL(n,import.meta.url),'utf8');
  for(const hit of source.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(?:[^"';]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)){
   if(hit[1]==='cloudflare:workers')continue;
   if(!hit[1].startsWith('./')||!filename.test(hit[1].slice(2)))throw Error('unexpected release dependency');
   todo.push(hit[1].slice(2));
  }
  if(/\bimport\s*\(/.test(source))throw Error('dynamic release dependency');
  map.set(n,{name:n,mime:'application/javascript+module',source,sha256:sha(source)});
 }
 const modules=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'en'));
 return {services:{prep:'xile-private-c38-roll-preparation',audit:'xile-private-c38-roll-audit'},
  scriptMetadata:{main_module:entry,compatibility_date:'2026-12-14',observability:{enabled:false},
   bindings:[{type:'plain_text',name:'ENVIRONMENT',text:'disabled'}]},
  modules,packageSha256:sha(JSON.stringify(modules.map(x=>[x.name,x.sha256]))),subdomain:{enabled:false,previews_enabled:false}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await buildLockedRollWorkers({workerPath:process.env.C38_WORKER_SOURCE_PATH})));
