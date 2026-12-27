// Read-only exact R529 packed Worker composer for the formal 600k range UI.
// Reuse the existing XileFormalPop657 frozen resolver; no new data writes,
// no new bindings, and no change to any existing auxiliary module.
async()=>{
 const input=__FORMAL600K_INPUT__;
 const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official',enc=new TextEncoder(),dec=new TextDecoder(),runtimeName='pop-formal-generated-runtime.mjs';
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
 const active=async()=>{const r=await cloudflare.request({method:'GET',path:p+'/deployments'}),d=(r.result.deployments??r.result)[0];if(d.id!==input.deployment||d.versions?.length!==1||d.versions[0].percentage!==100||d.versions[0].version_id!==input.activeVersion)throw Error('active deployment changed');return d.id;};
 await active();
 const rawResult=await cloudflare.request({method:'GET',path:p+'/content/v2'}),raw=typeof rawResult==='string'?rawResult:dec.decode(rawResult),boundary=raw.slice(0,raw.indexOf('\r\n'));
 const modules={},moduleBytes={};let main;for(const x of raw.split(boundary)){const n=x.match(/name="([^"]+)"/)?.[1];if(!n)continue;if(Object.hasOwn(modules,n))throw Error('duplicate module');const s=x.slice(x.indexOf('\r\n\r\n')+4,-2);modules[n]=await hash(s);moduleBytes[n]=enc.encode(s).length;if(n==='worker.js')main=s;}
 if(!main||Object.keys(modules).length!==Object.keys(input.expectedModules).length||Object.entries(modules).some(([k,v])=>input.expectedModules[k]!==v)||Object.hasOwn(modules,runtimeName)||main.includes('XileFormalPop600k'))throw Error('exact production baseline mismatch');
 if(typeof input.runtime!=='string'||!input.runtime.includes('createFormalGeneratedRangeRuntime')||!input.runtime.includes('attachAdmittedPopulationIndex')||!input.runtime.includes('ensureAdmittedGeneratedMember'))throw Error('tested runtime absent');
 const assets=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const unpack=async data=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const pack=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let t='';for(let i=0;i<b.length;i+=16384)t+=String.fromCharCode(...b.slice(i,i+16384));return btoa(t);};
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique source anchor '+a.slice(0,120));return s.replace(a,()=>b);};
 const patches=[];const replace=(old,next,label)=>{if(main.split(old).length!==2)throw Error('nonunique main '+label);patches.push({offset:main.indexOf(old),length:old.length,old,next,label});};
 const helper='async function Gh(e,t,n,r,o,i,s,a)';replace(helper,'let XileFormalPop600kPromise;const XileFormalPop600k=()=>XileFormalPop600kPromise??=import("./pop-formal-generated-runtime.mjs").then(M=>M.createFormalGeneratedRangeRuntime(XileFormalPop657));\n'+helper,'separate runtime factory');
 const read='const read=()=>XileFormalPop657.readAuthorizedPopulationIndex(e.XILE_DB,{uid:t,version:A.world.version,processedMs:A.world.processedMs,query:q})';
 replace(read,'const read=async()=>{const result=await XileFormalPop657.readAuthorizedPopulationIndex(e.XILE_DB,{uid:t,version:A.world.version,processedMs:A.world.processedMs,query:q});if(!result)return null;try{const M=await XileFormalPop600k();return await M.attachAdmittedPopulationIndex(e.XILE_DB,result,M.generatedAdmissionAuthority)}catch{return null}}','read-only authorized ordinary population feed');
 const dispatcher='if(i.pathname==="/api/world/world63/pop-legacy-register")';
 replace(dispatcher,'if(i.pathname==="/api/world/world63/pop-generated-admit"){try{const M=await XileFormalPop600k();return await M.world63GeneratedAdmissionOwner(r,o,A2)}catch{return j0("正式人口准入暂不可用。",503)}}'+dispatcher,'default-off owner replay route');
 const old=assets(main),changed=['/open-world.html','/city2d.js','/city2d-society.js','/city2d-occupation-panel.js','/city2d-formal-population-panel.js'],nextText={};const suffix='-formal600k-admission-v1';
 for(const path of changed){if(!old.has(path))throw Error('missing asset '+path);const before=await unpack(old.get(path));if(await hash(before)!==input.assetSha[path])throw Error('asset source changed '+path);let after;
  if(path==='/open-world.html'||path==='/city2d.js'){const pattern=path==='/open-world.html'?/(\/world63-assets\/city2d\.js\?v=[^"]+)(?=")/g:/(\.\/city2d-society\.js\?v=[^']+)(?=')/g;const a=[...before.matchAll(pattern)];if(a.length!==1)throw Error('cache anchor');after=once(before,a[0][0],a[0][0]+suffix)}
  else if(path==='/city2d-society.js')after=once(before,'world63-pop-ui-v4','world63-pop-ui-v5');
  else if(path==='/city2d-occupation-panel.js')after=once(before,'world63-formal-pop-v2','world63-formal-pop-v3');
  else{if(before!==input.basePanel)throw Error('R529 packed panel differs from tested source');after=input.panel;if(!after.includes('首批已准入总身份')||!after.includes('正式 CID：'))throw Error('new panel absent');}
  nextText[path]=after;replace(JSON.stringify(path)+':'+JSON.stringify(old.get(path)),JSON.stringify(path)+':'+JSON.stringify(await pack(after)),path);
 }
 patches.sort((a,b)=>b.offset-a.offset);let candidate=main,end=main.length;for(const x of patches){if(x.offset+x.length>end||main.slice(x.offset,x.offset+x.length)!==x.old)throw Error('overlap');candidate=candidate.slice(0,x.offset)+x.next+candidate.slice(x.offset+x.length);end=x.offset;}
 const next=assets(candidate);if(next.size!==old.size)throw Error('asset inventory changed');for(const [key,v] of old)if(!changed.includes(key)&&next.get(key)!==v)throw Error('unrelated asset changed '+key);for(const p of changed)if(await unpack(next.get(p))!==nextText[p])throw Error('asset roundtrip');
 let restored=candidate;for(const x of patches.slice().reverse()){if(restored.slice(x.offset,x.offset+x.next.length)!==x.next)throw Error('reverse mismatch');restored=restored.slice(0,x.offset)+x.old+restored.slice(x.offset+x.next.length)}if(restored!==main)throw Error('unrelated main bytes altered');await active();
 const target=await hash(candidate),runtimeSha=await hash(input.runtime),delta={source:modules['worker.js'],target,offsetEncoding:'UTF-16',delta:patches.map(({offset,length,next})=>({offset,length,next}))},json=JSON.stringify(delta),encoded=await pack(json);
 if(await unpack(encoded)!==json)throw Error('compressed delta mismatch');
 const proof={baseDeployment:input.deployment,baseVersion:input.activeVersion,baseModules:modules,baseModuleBytes:moduleBytes,targetMain:target,targetBytes:enc.encode(candidate).length,newModule:runtimeName,newModuleSha:runtimeSha,newModuleBytes:enc.encode(input.runtime).length,assets:old.size,changedAssets:changed,unchangedAssets:old.size-changed.length,deltaSha:await hash(json),deltaBytes:enc.encode(json).length,encodedLength:encoded.length,reversible:true,patches:await Promise.all(patches.map(async x=>({label:x.label,offset:x.offset,length:x.length,oldSha:await hash(x.old),newSha:await hash(x.next)}))),newAssetSha:Object.fromEntries(await Promise.all(changed.map(async p=>[p,await hash(nextText[p])])))};
 return {proof,encoded:input.chunk?encoded.slice(input.chunk[0],input.chunk[0]+input.chunk[1]):encoded};
}
