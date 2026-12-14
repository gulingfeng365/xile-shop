/* Build and package only. Emits private Workers; do not place in site/. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {emitPinnedC38ServerModule} from '../voting-model/private-profile-source.mjs';
const dir=dirname(fileURLToPath(import.meta.url));
const dev=resolve(dir,'../..');
const check=(x,why)=>{if(!x)throw Error('c38-count-package:'+why);};
const hash=x=>createHash('sha256').update(x).digest('hex');
function closedMetadata(main,role,limits,bindings){
 return {name:'xile-private-c38-'+role,scriptMetadata:{main_module:main,compatibility_date:'2026-12-14',limits,
  bindings:[{type:'plain_text',name:'ENVIRONMENT',text:'disabled'},
   {type:'version_metadata',name:'CF_VERSION_METADATA'},...bindings],observability:{enabled:false}},
  subdomain:{enabled:false,previews_enabled:false},routes:[],schedules:[]};
}
export async function buildC38CountServices({workerSource}){
 const catalog=await emitPinnedC38ServerModule({workerSource});
 const generated='verified-c38-origin-catalog.mjs';
 const rule=/^(\s*(?:import|export)\s+(?:[\s\S]+?)\s+from\s*['"])([^'"]+)(['"];?[ \t]*\r?$)/gm;
 async function build(entry){
  const nodes=new Map(),names=new Map();
  async function walk(path){
   const name=basename(path);
   if(nodes.has(path))return;
   check(path.startsWith(dev+'/')&&/^[a-z0-9-]+\.mjs$/.test(name),'path');
   check(!names.has(name),'basename-collision:'+name);
   names.set(name,path);
   const text=name===generated?catalog:await readFile(path,'utf8');
   check(!/\b(?:import|eval|Function)\s*\(|\b(?:process|require|Buffer)\./m.test(text),'unsafe-runtime:'+name);
   const deps=[];
   const source=text.replace(rule,(match,before,spec,after)=>{
    if(spec==='cloudflare:workers')return match;
    check(/^\.\.?\/[a-z0-9/.\-]+\.mjs$/.test(spec),'dependency:'+name);
    const target=resolve(dirname(path),spec);
    deps.push(target);
    return before+'./'+basename(target)+after;
   });
   nodes.set(path,{name,source,sha256:hash(source),type:'application/javascript+module'});
   for(const next of deps)await walk(next);
  }
  await walk(resolve(dir,entry));
  return Object.fromEntries([...nodes.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(x=>[x.name,x]));
 }
 const count=await build('official-c38-count-entry.mjs');
 const schedule=await build('official-custody-scheduler.mjs');
 const recipients=['player','political-npc','certifier'];
 const roles=recipients.map(scope=>closedMetadata('official-c38-count-entry.mjs',scope,
  scope==='political-npc'?{cpu_ms:3000,subrequests:256}:{cpu_ms:1500,subrequests:80},[
   {type:'plain_text',name:'SCOPE',text:scope},{type:'inherit',name:'CUSTODY_ED25519_PKCS8'}
  ]));
 const scheduler=closedMetadata('official-custody-scheduler.mjs','scheduler',{cpu_ms:250,subrequests:32},[]);
 const namedServices=Object.fromEntries(recipients.map(scope=>['XILE_COUNTER_'+scope.toUpperCase().replaceAll('-','_'),
  {type:'service',service:'xile-private-c38-'+scope,entrypoint:'C38Counter'}]));
 const seal=pack=>hash(JSON.stringify(Object.values(pack).map(x=>[x.name,x.sha256])));
 return {format:'xile-c38-private-count-deployment/1',state:'closed',roles,scheduler,namedServices,
  hashes:{count:seal(count),scheduler:seal(schedule)},modules:{count,scheduler:schedule}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,out,...more]=process.argv.slice(2);
 check(input&&out&&!more.length&&!/(?:^|[\\/])site(?:[\\/]|$)/.test(resolve(out)),'private-output-only');
 const p=await buildC38CountServices({workerSource:await readFile(input,'utf8')});
 await writeFile(out,JSON.stringify(p),{flag:'wx',mode:0o600});
 console.log(JSON.stringify({hashes:p.hashes,modules:Object.fromEntries(Object.entries(p.modules).map(([k,v])=>[k,Object.keys(v).length]))}));
}
