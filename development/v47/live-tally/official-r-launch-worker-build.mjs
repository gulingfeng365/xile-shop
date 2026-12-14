// Node build step. Do NOT emit to site/. No compiler/eval is present at runtime.
import {emitPinnedC38ServerModule} from '../voting-model/private-profile-source.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {gzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
const need=(x,m)=>{if(!x)throw Error('private-c38-worker:'+m)};
const name='xile-private-c38-national',main='c38-national.mjs';
const date='2026-12-14';
export async function buildLockedNationalWorker({workerSource}){
 const source=await emitPinnedC38ServerModule({workerSource});
 const seen=new Map(),chunks=[],hashes={};
 // Small closed subset of local ESM: named imports, named declarations, no
 // dynamic loads, renames allowed. Reject anything else; this is not a JS parser.
 async function build(file){
  need(/^[a-z0-9-]+\.mjs$/.test(file),'invalid-file');
  if(seen.has(file)){need(seen.get(file)!==null,'cycle');return seen.get(file);}
  seen.set(file,null);
  let code=file==='private-c38-source.mjs'?source:await readFile(new URL(file,import.meta.url),'utf8');
  hashes[file]=sha(code);
  const imports=[];
  for(const m of code.matchAll(/^import\s*\{([\w, \t\n]+)\}\s*from\s*['"]\.\/([a-z0-9-]+\.mjs)['"];[ \t]*$/gm)){
   const alias=await build(m[2]);
   const names=m[1].split(',').map(v=>v.trim()).filter(Boolean).map(v=>{
    need(/^\w+(?: as \w+)?$/.test(v),'import');return v.replace(' as ',':');
   });
   imports.push('const {'+names.join(',')+'}='+alias+';');code=code.replace(m[0],'');
  }
  const names=[];
  if(file==='private-c38-source.mjs')code=code.replace('export default Object.freeze({pins,read,range});','');
  code=code.replace(/^export ((?:async )?function|const) (\w+)/gm,(_,type,k)=>{names.push(k);return type+' '+k;});
  need(names.length&&!/^(?:import|export)\s|\b(?:import|eval|Function)\s*\(|\b(?:process|require|Buffer)\./m.test(code),'unsupported-module:'+file);
  const alias='__xile'+chunks.length;
  chunks.push('const '+alias+'=(()=>{\n'+imports.join('\n')+'\n'+code+'\nreturn Object.freeze({'+names.join(',')+'});\n})();');
  seen.set(file,alias);return alias;
 }
 const input=await build('private-c38-source.mjs'),entry=await build('official-r-launch-world.mjs');
 // No public URL, tokens, bindings, Cron, or automatic enabled path. An
 // internal binding can only inspect policy/version; no user data or ballots.
 const bundle="import {WorkerEntrypoint} from 'cloudflare:workers';\n"+chunks.join('\n')+
 `\nexport default class NationalC38 extends WorkerEntrypoint {
  async fetch(){return new Response(null,{status:403,headers:{'cache-control':'no-store'}});}
  async policy(){
   const p=${input}.pins;
   return {...await ${entry}.nationalRulePins(),schema:p.schema,manifestDigest:p.manifestDigest,adapterSha256:p.adapterSha256,
    censusSize:p.total,officialVoting:false,authority:'disabled'};
  }
 }\n`;
 const config={name,main,compatibility_date:date,workers_dev:false,preview_urls:false,routes:[],observability:{enabled:false}};
 const scriptMetadata={main_module:main,compatibility_date:date,bindings:[],observability:{enabled:false}};
 return {manifest:{name,main,authority:'disabled',sourceSha256:sha(bundle),bytes:Buffer.byteLength(bundle),gzipBytes:gzipSync(bundle).length,
  modules:hashes,scriptMetadata,subdomain:{enabled:false,previews_enabled:false}},config,bundle};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [input,out,...extra]=process.argv.slice(2);
 need(input&&out&&!extra.length&&!/(?:^|[\\/])site(?:[\\/]|$)/.test(resolve(out)),'private-output-only');
 const {manifest,config,bundle}=await buildLockedNationalWorker({workerSource:await readFile(input,'utf8')});
 await mkdir(out,{recursive:false,mode:0o700});
 for(const [f,s] of [[main,bundle],['wrangler.json',JSON.stringify(config,null,2)],['locked.json',JSON.stringify(manifest,null,2)]])
  await writeFile(join(out,f),s,{flag:'wx',mode:0o600});
 console.log(manifest.sourceSha256,manifest.bytes,manifest.gzipBytes);
}
