// Source-only package; never put this archive signer or its deps in Pages.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {pathToFileURL} from 'node:url';
const entry='live-tally/official-c38-political-memory-worker.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export async function buildLockedPoliticalMemory(){
 const seen=new Map(),work=[entry];
 for(let i=0;i<work.length;i++){
  const n=work[i];if(seen.has(n))continue;
  if(seen.size>=40||!(/^(?:live-tally|voting-model)\/[A-Za-z0-9_.-]+\.mjs$/).test(n))throw Error('unsupported memory release dependency');
  const source=await readFile(new URL('../'+n,import.meta.url),'utf8');
  for(const hit of source.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(?:[^"';]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)){
   const k=hit[1];if(k==='cloudflare:workers')continue;
   if(!/^\.\.?\//.test(k))throw Error('nonlocal release dependency');
   work.push(posix.normalize(posix.join(posix.dirname(n),k)));
  }
  if(/\bimport\s*\(/.test(source))throw Error('dynamic memory release dependency');
  seen.set(n,{name:n,mime:'application/javascript+module',source,sha256:hash(source)});
 }
 const modules=[...seen.values()].sort((a,b)=>a.name.localeCompare(b.name,'en'));
 return {service:'xile-private-c38-political-memory',scriptMetadata:{main_module:entry,compatibility_date:'2026-12-14',
  observability:{enabled:false},bindings:[{type:'plain_text',name:'ENVIRONMENT',text:'disabled'}]},
  modules,packageSha256:hash(JSON.stringify(modules.map(x=>[x.name,x.sha256]))),subdomain:{enabled:false,previews_enabled:false}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await buildLockedPoliticalMemory()));
