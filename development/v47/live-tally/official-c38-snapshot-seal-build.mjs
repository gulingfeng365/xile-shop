// Package the private prepublication roles without source assets or secrets.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname,posix} from 'node:path';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
const entry='live-tally/official-c38-snapshot-seal-worker.mjs';
export async function buildLockedSnapshotSealer(){
 const files=new Map(),todo=[entry];
 for(let i=0;i<todo.length;i++){
  const path=todo[i];if(files.has(path))continue;
  if(files.size>=32||!(/^(live-tally|voting-model)\/[A-Za-z0-9_.-]+\.mjs$/).test(path))throw Error('unexpected snapshot dependency');
  const source=await readFile(new URL('../'+path,import.meta.url),'utf8');
  for(const m of source.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(?:[^"';]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)){
   const x=m[1];if(x==='cloudflare:workers')continue;
   if(!/^\.\.?\//.test(x))throw Error('nonlocal snapshot dependency');
   todo.push(posix.normalize(posix.join(dirname(path),x)));
  }
  if(/\bimport\s*\(/.test(source))throw Error('dynamic snapshot dependency');
  files.set(path,{name:path,mime:'application/javascript+module',source,sha256:sha(source)});
 }
 const modules=[...files.values()].sort((a,b)=>a.name.localeCompare(b.name,'en'));
 return {services:{assembly:'xile-private-c38-snapshot-assembly',curator:'xile-private-c38-snapshot-curator',
  auditor:'xile-private-c38-snapshot-auditor'},scriptMetadata:{main_module:entry,compatibility_date:'2026-12-14',
  observability:{enabled:false},bindings:[{type:'plain_text',name:'ENVIRONMENT',text:'disabled'}]},
 modules,packageSha256:sha(JSON.stringify(modules.map(m=>[m.name,m.sha256]))),subdomain:{enabled:false,previews_enabled:false}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await buildLockedSnapshotSealer()));
