// Reproducible, offline-only composer. It performs no networking, deployment,
// database operation, permission/binding edit, or production write. The
// caller supplies the authorized exact current module texts privately.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const patch=JSON.parse(readFileSync(new URL('./r1033-exact-patch.json',import.meta.url)));
export const sha=x=>createHash('sha256').update(x).digest('hex');
const check=(v,why)=>{if(!v)throw Error(why)};
function one(source,old,next){check(source.split(old).length===2,'non-unique exact anchor');return source.replace(old,next)}
export function composeSchoolPreflight(modules,{shared=readFileSync(new URL('./world63-school-scene-atomic-shared.mjs',import.meta.url),'utf8')}={}){
 check(modules instanceof Map,'exact private module Map required');
 check(typeof shared==='string'&&sha(shared)===patch.newShared.sha,'new shared artifact mismatch');
 check(!modules.has(patch.newShared.name),'candidate already present or naming collision');
 for(const item of patch.retainedShared)check(sha(modules.get(item.name))===item.sha,'unreviewed existing shared owner '+item.name);
 const out=new Map(modules),changed=[];
 for(const f of patch.files){
  const original=modules.get(f.name);check(typeof original==='string'&&sha(original)===f.oldSha,'base module changed '+f.name);
  const next=f.hunks.reduce((s,h)=>one(s,h.old,h.new),original);
  const reverse=[...f.hunks].reverse().reduce((s,h)=>one(s,h.new,h.old),next);
  check(reverse===original&&sha(next)===f.newSha,'candidate hash or reverse proof mismatch '+f.name);
  out.set(f.name,next);changed.push({module:f.name,old:f.oldSha,next:f.newSha,anchors:f.hunks.length});
 }
 out.set(patch.newShared.name,shared);
 const untouched=[...modules.keys()].filter(n=>!patch.files.some(f=>f.name===n));
 check(untouched.every(n=>out.get(n)===modules.get(n)),'unrelated module changed');
 // The current entry/browser bundle is deliberately retained. A future
 // publication owner must generate its NEW release digest after reviewing
 // the exact current entry; never install a school provider under an old
 // release ID. No old entry or cached map asset is implicitly replaced.
 return {modules:out,changed,untouched:untouched.length,added:patch.newShared.name,authorizesDeployment:false,needsFreshEntryReleaseDigest:true};
}
export async function buildSchoolShared(esbuild){
 check(esbuild?.version==='0.25.12','exact esbuild version required');
 const {fileURLToPath}=await import('node:url');
 const entry=fileURLToPath(new URL('../school-scene-shared-entry.mjs',import.meta.url));
 const r=await esbuild.build({entryPoints:[entry],outfile:'world63-school-scene-atomic-shared.mjs',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,metafile:true,write:false});
 const bytes=r.outputFiles[0].contents;
 check(Object.keys(r.metafile.inputs).length===4&&bytes.length===patch.newShared.bytes&&sha(bytes)===patch.newShared.sha,'shared source build differs');
 return bytes;
}
