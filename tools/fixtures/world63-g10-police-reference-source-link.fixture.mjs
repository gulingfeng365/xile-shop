// Canonical official worker and existing preview entry dependency-link regression.
// Actual worker, preview, model, armory and exact new helper are parsed and linked.
// Unchanged external dependencies are synthetic export placeholders, deliberately never evaluated;
// this is a changed dependency-path check, not a complete production bundle or preview server run.
import vm from 'node:vm';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {posix as path} from 'node:path';import {createHash} from 'node:crypto';
const file=n=>readFileSync(n,'utf8'),blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\x00'+s).digest('hex');
const worker=file('worker-original.mjs'),preview=file('preview-original.mjs'),helper=file('helper.mjs');
assert.equal(blob(worker),'1578dee170379514e54f53f0ad7efbe69409b6e0');assert.equal(blob(preview),'eadb2ef562eafac9c11ad5b7c25cf60faf39010e');assert.equal(blob(helper),'0126252fbdd260d22b5f3ff0de9cb345b0f8be16');
const root='/development/society/',entry=root+'worker.mjs',previewPath=root+'preview.mjs',model=root+'model.mjs',armory=root+'armory.mjs',helperPath=root+'world63-g10-police-reference-display.mjs';
const resolve=(from,spec)=>spec.startsWith('.')?path.normalize(path.join(path.dirname(from),spec)):spec;
function importNames(clause){
 const out=new Set(),matched=clause.match(/\{([^}]+)\}/);
 if(matched)for(const raw of matched[1].split(',')){const x=raw.trim().split(/\s+as\s+/)[0];if(x)out.add(x)}
 const prefix=clause.split(/[\{*]/)[0].trim().replace(/,$/,'').trim();if(prefix)out.add('default');
 return out;
}
async function link(candidate){
 const sources=new Map([[entry,worker],[previewPath,preview],[model,file(candidate?'model-candidate.mjs':'model-original.mjs')],[armory,file(candidate?'armory-candidate.mjs':'armory-original.mjs')],...(candidate?[[helperPath,helper]]:[])]);
 const ctx=vm.createContext({}),mods=new Map(),stubs=new Map(),edges=[];
 for(const [id,source]of sources){mods.set(id,new vm.SourceTextModule(source,{context:ctx,identifier:id}));
  for(const m of source.matchAll(/^import\s+([\s\S]*?)\s+from\s+(['"])(.*?)\2\s*;/gm)){
   const to=resolve(id,m[3]);
   if(!sources.has(to)){
    if(!stubs.has(to))stubs.set(to,new Set());
    for(const name of importNames(m[1]))stubs.get(to).add(name);
   }
  }
 }
 for(const [id,names]of stubs){const keys=[...names];mods.set(id,new vm.SyntheticModule(keys,function(){for(const k of keys)this.setExport(k,undefined)},{context:ctx,identifier:id}));}
 await mods.get(previewPath).link((spec,ref)=>{
  const to=resolve(ref.identifier,spec),target=mods.get(to);assert.ok(target,'dependency missing '+to);
  if(sources.has(to))edges.push([ref.identifier,to]);return target;
 });
 for(const n of sources.keys())assert.equal(mods.get(n).status,'linked',n);
 const edge=(a,b)=>edges.some(x=>x[0]===a&&x[1]===b);
 assert.ok(edge(previewPath,entry)&&edge(entry,model)&&edge(model,armory));
 assert.equal(edge(model,helperPath),candidate);assert.equal(edge(armory,helperPath),candidate);
 return {candidate,actualModules:sources.size,unchangedExternalModules:stubs.size,actualEdges:edges.map(e=>e.map(x=>path.basename(x))),executed:false};
}
const before=await link(false),after=await link(true);
assert.equal(before.unchangedExternalModules,after.unchangedExternalModules,'other imports changed');
console.log(JSON.stringify({before,after,completeProductionBuild:false}));
