// Pure, in-memory composition. The authenticated publisher supplies a pinned
// module inventory and retrieves no source code from this function's context.
import {addCombat,removeCombat} from './combat-bridge.mjs';
import {applyBrowserDelta,relocateBrowserReferences} from './browser-delta.mjs';
export async function compose({parts,mainSha,assets,sha,unpack,pack,mainPinned,bundleDigest,handoff,scene64,additions,ops,names,live,parse}){
const enc=new TextEncoder();

const assert=(ok,m)=>{if(!ok)throw Error(m)};
assert(mainSha===mainPinned&&parts.length===67&&assets.size===271&&await sha(JSON.stringify(handoff)+'\n')===bundleDigest,'predecessor or bundle drift');
const runtime=await unpack(scene64);
const patched={...additions},diff=[],relocated=[];
const browserRoot=handoff.browser.prefix;
assert(browserRoot==='/world63-assets/national/'+handoff.pin.revision+'/','browser revision');
for(const p of Object.keys(ops))assert(assets.has(p)&&ops[p].length>0,'missing original');
for(const p of [...assets.keys()].sort()){
 if(!/\.(?:m?js|css)$/.test(p))continue;
 const plan=ops[p];
 const prev=await unpack(assets.get(p));
 const edited=plan?applyBrowserDelta(p,prev,plan):prev;
 const {code:next,count}=relocateBrowserReferences(p,edited,browserRoot);
 if(!plan&&!count)continue;
 if(count)relocated.push([p,count]);
 patched[p]=await pack(next);
 assert((await unpack(patched[p]))===next,'browser packing mismatch');
 diff.push([p,plan?.length??0,await sha(prev),await sha(next)]);
}
const mainBrowser=await unpack(patched['/city2d.js']);
assert(mainBrowser.includes(browserRoot+'city2d-art.js')&&patched['/city2d-art.js']&&
 (await unpack(patched['/city2d-art.js'])).includes('block.rebuild.paint('),'unversioned map painter');
for(const [p,data] of Object.entries(additions)){
 const code=await unpack(data);
 assert(!code.replaceAll(browserRoot,'').includes('/world63-assets/'),'mixed new asset '+p);
}
const prevDigest=async parts=>await sha(JSON.stringify(await Promise.all([...parts].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0).map(async p=>[p.name,p.type,await sha(p.body)]))));
const baseDigest=await prevDigest(parts);
const workerModule=parts.find(p=>p.name==='worker.js');
assert(workerModule&&await sha(workerModule.body)===mainPinned,'unpinned private owner');
const source=removeCombat(workerModule.body),sourceDigest=await sha(source);
assert(sourceDigest==='e5bbe4b49c2aa307563e3a5011e9868d9169d604be0c0bcb96f6f7fd7c9f3bff','owner changed outside reviewed insertion');
const patchedWorker=addCombat(source,parse),workerDigest=await sha(patchedWorker);
assert(workerDigest==='3ad3aefd2662e2cb2199e56ff3e7fab7523fc9163de3aad16bc43c8e3d400ba2'&&removeCombat(patchedWorker)===source,'unexpected composition');
assert(workerModule.body===source||workerModule.body===patchedWorker,'unreviewed owner extension');
assert(runtime.includes('nationalCombat')&&runtime.includes('attachNational'),'runtime exports');
const originalParts=parts.map(p=>p===workerModule?{...p,body:source}:p);
const originalDigest=await prevDigest(originalParts);
assert(originalDigest==='7ba37e885b2ce2a9122cbe73b15d77d99e81bd5236e8c270bb5cd9aebfe1ee00','original modules drifted');
const liveParts=parts.map(p=>p===workerModule?{...p,body:patchedWorker}:p);
const retainedDigest=await prevDigest(liveParts);
for(const k of Object.keys(additions))assert(!assets.has(k),'duplicate static asset');
const deltaAssets=await sha(JSON.stringify(patched)),runtimeDigest=await sha(runtime);
const releaseDigest=await sha(JSON.stringify([live.versions[0].version_id,live.id,baseDigest,retainedDigest,bundleDigest,deltaAssets,runtimeDigest,await sha(names)]));
const prior=[...assets.keys()].sort();
const options={bundle:handoff,bundleDigest,releaseDigest,names,prior,patched};
const entry='import prior from "./worker.js";\nimport {attachNational} from "./world63-map296-runtime.mjs";\nconst releaseDigest="'+releaseDigest+'";\nexport default attachNational(prior,{...'+JSON.stringify(options)+',readRelease:()=>releaseDigest});\n';
const nextParts=[...liveParts,{name:"world63-map296-runtime.mjs",body:runtime,type:'application/javascript+module'},
 {name:"world63-map296-entry.mjs",body:entry,type:'application/javascript+module'}];
const total=nextParts.reduce((n,p)=>n+enc.encode(p.body).byteLength,0);
const evidence={baseDigest,mainSha,sourceDigest,originalDigest,workerDigest,retainedDigest,releaseDigest,bundleDigest,deltaAssets,runtimeDigest,added:Object.keys(additions).length,modified:diff.length,changes:diff.reduce((n,x)=>n+x[1],0),relocated, total,modules:nextParts.length,tree:await prevDigest(nextParts)};
assert(total<64*1024*1024&&new Set(nextParts.map(p=>p.name)).size===69,'module budget or collision');

return {evidence,diff,nextParts,entry:'world63-map296-entry.mjs'};
}
