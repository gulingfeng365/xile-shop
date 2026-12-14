// Node only. Multi-module private Worker; never commit secrets, pins or live bindings.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
export async function buildLockedNationalDrafts(){
 const names=['official-r-launch-drafts-worker.mjs','official-r-launch-authoring.mjs','player-proof.mjs','publication-gate.mjs','receipt-auth.mjs'];
 const modules=[];
 for(const name of names){
  const source=await readFile(new URL(name,import.meta.url),'utf8');
  for(const match of source.matchAll(/^import\s+.*?from\s+['"]([^'"]+)['"]/gm)){
   if(match[1]!=='cloudflare:workers'&&!names.some(k=>'./'+k===match[1]))throw Error('unexpected import');
  }
  modules.push({name,mime:'application/javascript+module',source,sha256:sha(source)});
 }
 return {service:'xile-private-c38-owner-drafts',scriptMetadata:{main_module:names[0],compatibility_date:'2026-12-14',
  observability:{enabled:false},bindings:[{type:'plain_text',name:'ENVIRONMENT',text:'disabled'}]},modules,
  packageSha256:sha(JSON.stringify(modules.map(x=>[x.name,x.sha256]))),subdomain:{enabled:false,previews_enabled:false}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await buildLockedNationalDrafts()));
