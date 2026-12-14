// Build-time assembly for Advanced Mode Pages. This changes only the legacy
// C38 quarantine and the final worker export. Public assets remain unchanged.
import {createHash} from 'node:crypto';
import {buildLegacyQuarantine} from './official-legacy-quarantine.mjs';
const fingerprint=x=>createHash('sha256').update(x,'utf8').digest('hex');
const tail=/export\s*{\s*pages_template_worker_default as default\s*};\s*$/;
export function assembleOfficialPages({legacySource,legacySha256,runtimeSource,runtimeSha256}={}){
 if(typeof runtimeSource!=='string'||!runtimeSource.includes('export async function resolveNationalPages')
  ||fingerprint(runtimeSource)!==runtimeSha256)throw Error('national-pages:runtime bytes or contract');
 const baseline=buildLegacyQuarantine({source:legacySource,expectedSha256:legacySha256});
 if(!tail.test(baseline.worker))throw Error('national-pages:legacy export');
 const modules={
  'index.js': baseline.worker.replace(tail,`const dispatchOfficialPages=createOfficialPagesDispatch({
   legacyFetch:(request,env,context)=>pages_template_worker_default.fetch(request,env,context),
   buildNationalRoute:async ({env,context,legacyEndpoint})=>createNationalWorkerRoute({
    ...await resolveNationalPages(env,context),env,legacyEndpoint,currentUser,sha256
   })
  });
  export default {fetch:dispatchOfficialPages};
  `),
  'official-pages-config.mjs':runtimeSource
 };
 modules['index.js']=`import {createOfficialPagesDispatch} from './official-pages-dispatch.mjs';
 import {createNationalWorkerRoute} from './official-r-launch-world.mjs';
 import {resolveNationalPages} from './official-pages-config.mjs';
 `+modules['index.js'];
 return Object.freeze({modules:Object.freeze(modules),legacySha256,quarantinedSha256:baseline.releaseSha256,
  releaseSha256:fingerprint(modules['index.js']+'\0'+runtimeSource)});
}

// Accept only source-controlled, relative module names. Return an exact module
// closure and a stable digest for packaging as _worker.js advanced mode files.
// All Wrangler/API operations and resource bindings happen outside this build.
export function packOfficialPagesGraph({assembled,readModule}={}){
 if(!assembled?.modules||typeof readModule!=='function')throw Error('national-pages:module loader');
 const pending=Object.keys(assembled.modules), files={...assembled.modules};
 const see=new Set();
 while(pending.length){
  const name=pending.shift();
  if(see.has(name))continue;
  if(see.size>=128)throw Error('national-pages:graph limit');
  see.add(name);
  const source=files[name];
  if(typeof source!=='string'||source.length>2_000_000)throw Error('national-pages:module size');
  for(const m of source.matchAll(/(?:^|[;\n])\s*(?:import|export)\s+(?:[^"';]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)){
   const spec=m[1];
   if(spec==='cloudflare:workers')continue;
   if(!/^\.\/[a-zA-Z0-9_.-]+\.(mjs|js)$/.test(spec))throw Error('national-pages:unapproved import');
   const target=spec.slice(2);
   if(!Object.hasOwn(files,target))files[target]=readModule(target);
   if(typeof files[target]!=='string')throw Error('national-pages:module missing '+target);
   if(!see.has(target))pending.push(target);
  }
 }
 const entries=Object.entries(files).sort(([a],[b])=>a.localeCompare(b,'en'));
 return Object.freeze({files:Object.freeze(Object.fromEntries(entries)),
  graphSha256:fingerprint(JSON.stringify(entries.map(([n,s])=>[n,fingerprint(s)])))});
}
