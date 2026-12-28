// Read-only exact R850 Worker candidate composition. No upload/deploy/write.
// Input contains independently tested small module, UI helper and exact owner
// source edits. Existing bindings and 66 signed geometry files stay intact.
async()=>{
 const i=__G07_INPUT__,p='/accounts/'+accountId+'/workers/scripts/xile-world63-official',enc=new TextEncoder(),dec=new TextDecoder(),get=path=>cloudflare.request({method:'GET',path});
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
 const active=async()=>{const r=await get(p+'/deployments'),d=(r.result.deployments??r.result)[0];if(d.id!==i.deployment||d.versions?.length!==1||d.versions[0].version_id!==i.version||d.versions[0].percentage!==100)throw Error('R850 deployment changed');return d.id};
 const bindingProof=async()=>{const r=await get(p+'/settings'),b=r.result?.bindings;if(!Array.isArray(b)||b.length!==76)throw Error('binding inventory changed');return {count:b.length,sha:await hash(JSON.stringify(b))}};
 await active();const bindings=await bindingProof(),q=await get(p+'/content/v2'),raw=typeof q==='string'?q:dec.decode(q),boundary=raw.slice(0,raw.indexOf('\r\n')),modules=new Map;
 for(const v of raw.split(boundary)){const n=v.match(/name="([^"]+)"/)?.[1];if(!n)continue;if(modules.has(n))throw Error('duplicate module');modules.set(n,v.slice(v.indexOf('\r\n\r\n')+4,-2))}
 const main=modules.get('worker.js'),runtime=modules.get('public-services-runtime.mjs'),owner=modules.get('world63-address-inventory-control.mjs');
 if(modules.size!==43||await hash(main)!==i.mainSha||await hash(runtime)!==i.delta.runtime.before||await hash(owner)!==i.ownerSha||modules.has(i.newModuleName))throw Error('actual packed module pin mismatch');
 if(await hash(i.newModule)!==i.newModuleSha||await hash(i.newPanel)!==i.newPanelSha||!i.newModule.includes('readPackedPublicFacilityGeometryCatalog'))throw Error('new source pin mismatch');
 const apply=async(source,proof)=>{if(await hash(source)!==proof.before)throw Error('owner before pin');let result=source;
  for(const {offset,old,next} of proof.replacements){if(result.slice(offset,offset+old.length)!==old||result.split(old).length!==2)throw Error('owner source anchor');result=result.slice(0,offset)+next+result.slice(offset+old.length)}
  if(await hash(result)!==proof.after)throw Error('owner after pin');
  let restored=result;for(const {offset,old,next} of proof.replacements.slice().reverse()){if(restored.slice(offset,offset+next.length)!==next)throw Error('owner inverse anchor');restored=restored.slice(0,offset)+old+restored.slice(offset+next.length)}if(restored!==source)throw Error('owner inverse failed');return result};
 const newRuntime=await apply(runtime,i.delta.runtime);
 const assets=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const unpack=async s=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const pack=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let t='';for(let j=0;j<b.length;j+=16384)t+=String.fromCharCode(...b.subarray(j,j+16384));return btoa(t)};
 const old=assets(main),panelPath='/city2d-public-service-panel.js',newPath='/city2d-g07-public-geometry-panel.js',changed=[panelPath,'/city2d-occupation-panel.js','/city2d-society.js','/city2d.js','/open-world.html'];
 if(old.size!==267||old.has(newPath)||changed.some(x=>!old.has(x))||i.static66.length!==66||i.static66.some(x=>!old.has(x)||changed.includes(x)))throw Error('asset/signed inventory');
 const newText={},edits=[],assetProof={};
 const oldPanel=await unpack(old.get(panelPath));newText[panelPath]=await apply(oldPanel,i.delta.panel);
 const parents=[['/city2d-occupation-panel.js','city2d-public-service-panel.js'],['/city2d-society.js','city2d-occupation-panel.js'],['/city2d.js','city2d-society.js'],['/open-world.html','city2d.js']];
 for(const [path,name] of parents){
  const before=await unpack(old.get(path)),escaped=name.replaceAll('.','\\.'),prefix=path==='/open-world.html'?'/world63-assets/':'\\.\\/';
  const rx=new RegExp(prefix+escaped+'\\?v=[^\'"\\s]+','g'),matches=[...before.matchAll(rx)];
  if(matches.length!==1||matches[0][0].includes(i.cacheSuffix))throw Error('cache import anchor '+path+' '+matches.length);
  const anchor=matches[0][0],at=matches[0].index,newOne=anchor+i.cacheSuffix,after=before.slice(0,at)+newOne+before.slice(at+anchor.length);
  if(after.slice(0,at)+anchor+after.slice(at+newOne.length)!==before)throw Error('cache inverse '+path);
  newText[path]=after;
 }
 const newPacked=await pack(i.newPanel);if(await unpack(newPacked)!==i.newPanel)throw Error('helper round trip');
 for(const path of changed){const before=await unpack(old.get(path)),after=newText[path],b64=await pack(after);if(await unpack(b64)!==after)throw Error('asset roundtrip');
  const previous=JSON.stringify(path)+':'+JSON.stringify(old.get(path)),pair=JSON.stringify(path)+':'+JSON.stringify(b64),next=path===panelPath?pair+','+JSON.stringify(newPath)+':'+JSON.stringify(newPacked):pair;
  if(main.split(previous).length!==2)throw Error('main asset duplicate '+path);edits.push({offset:main.indexOf(previous),old:previous,next,path});assetProof[path]={sourceBefore:await hash(before),sourceAfter:await hash(after),compressedBefore:await hash(old.get(path)),compressedAfter:await hash(b64)};
 }
 edits.sort((a,b)=>b.offset-a.offset);let candidate=main,end=main.length;for(const x of edits){if(x.offset+x.old.length>end||main.slice(x.offset,x.offset+x.old.length)!==x.old)throw Error('main overlap');candidate=candidate.slice(0,x.offset)+x.next+candidate.slice(x.offset+x.old.length);end=x.offset}
 const next=assets(candidate);if(next.size!==old.size+1||next.get(newPath)!==newPacked)throw Error('asset count');
 for(const [path,b64] of old)if(!changed.includes(path)&&next.get(path)!==b64)throw Error('unrelated asset changed '+path);
 let inverse=candidate;for(const x of edits.slice().reverse()){if(inverse.slice(x.offset,x.offset+x.next.length)!==x.next)throw Error('main inverse anchor');inverse=inverse.slice(0,x.offset)+x.old+inverse.slice(x.offset+x.next.length)}if(inverse!==main)throw Error('main inverse mismatch');
 const staticProof=[];for(const path of i.static66){const a=old.get(path),b=next.get(path);if(a!==b)throw Error('signed compressed change');const s=await unpack(a),t=await unpack(b);if(s!==t)throw Error('signed raw change');staticProof.push({path,gzipSha:await hash(a),sourceSha:await hash(s)})}
 const afterBindings=await bindingProof();if(afterBindings.sha!==bindings.sha)throw Error('binding changed during proof');await active();
 const modulesBefore={},modulesAfter={};for(const [name,source] of modules){modulesBefore[name]=await hash(source);modulesAfter[name]=name==='worker.js'?await hash(candidate):name==='public-services-runtime.mjs'?await hash(newRuntime):modulesBefore[name]}
 modulesAfter[i.newModuleName]=await hash(i.newModule);
 return {deployment:i.deployment,version:i.version,mainBefore:modulesBefore['worker.js'],mainAfter:modulesAfter['worker.js'],runtimeBefore:i.delta.runtime.before,runtimeAfter:await hash(newRuntime),newModule:{name:i.newModuleName,sha:i.newModuleSha,bytes:enc.encode(i.newModule).length},newAsset:{path:newPath,sourceSha:i.newPanelSha,gzipSha:await hash(newPacked)},modulesBefore,modulesAfter,moduleCountBefore:modules.size,moduleCountAfter:modules.size+1,unchangedModules:modules.size-2,assetsBefore:old.size,assetsAfter:next.size,assetUnchanged:old.size-changed.length,assetProof,signed66:{count:staticProof.length,rawAndCompressedByteIdentical:true,digest:await hash(JSON.stringify(staticProof))},owner:{name:'world63-address-inventory-control.mjs',sha:i.ownerSha,unchanged:true},bindings:{...bindings,unchanged:true},fullInverse:true,productionWrites:0};
}
