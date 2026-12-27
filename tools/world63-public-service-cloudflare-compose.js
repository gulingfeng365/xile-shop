// Read-only exact packed candidate composer. Check active deployment AND staged
// content independently; never assume staged content is actively receiving.
// No changes to production, routes, settings, bindings or any DB.
async()=>{
 const i=__PUBLIC_SERVICE_COMPOSE_INPUT__,enc=new TextEncoder(),dec=new TextDecoder(),p='/accounts/'+accountId+'/workers/scripts/xile-world63-official',runtimeName='public-services-runtime.mjs';
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
 const active=async()=>{const a=await cloudflare.request({method:'GET',path:p+'/deployments'}),d=(a.result.deployments??a.result)[0];if(d.id!==i.deployment||d.versions?.length!==1||d.versions[0].version_id!==i.activeVersion||d.versions[0].percentage!==100)throw Error('active deployment changed')};
 await active();const q=await cloudflare.request({method:'GET',path:p+'/content/v2'}),raw=typeof q==='string'?q:dec.decode(q),boundary=raw.slice(0,raw.indexOf('\r\n'));
 const hashes={},moduleBytes={},texts={};for(const v of raw.split(boundary)){const n=v.match(/name="([^"]+)"/)?.[1];if(!n)continue;if(n in texts)throw Error('duplicate module');const s=v.slice(v.indexOf('\r\n\r\n')+4,-2);texts[n]=s;hashes[n]=await hash(s);moduleBytes[n]=enc.encode(s).length}
 if(Object.keys(hashes).length!==Object.keys(i.expectedModules).length||Object.entries(hashes).some(([k,v])=>i.expectedModules[k]!==v)||Object.hasOwn(hashes,runtimeName))throw Error('exact content mismatch');
 const main=texts['worker.js'];if(!main||main.includes('occupation-public-services')||!/^[a-f0-9]{64}$/.test(i.runtimeSha))throw Error('unexpected main/runtime');
 const assets=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const unpack=async s=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const pack=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let t='';for(let j=0;j<b.length;j+=16384)t+=String.fromCharCode(...b.slice(j,j+16384));return btoa(t)};
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique '+a.slice(0,100));return s.replace(a,()=>b)};
 const patches=[],replace=(a,b,label)=>{if(main.split(a).length!==2)throw Error('nonunique main '+label);patches.push({offset:main.indexOf(a),length:a.length,old:a,next:b,label})};
 const read='if(n.searchParams.get("feed")==="municipal-duty")';
 replace(read,'if(n.searchParams.get("feed")==="occupation-public-services"){if(!s)return L7("未开放正式公共服务。",404);try{const M=await import("./public-services-runtime.mjs");return M.readAuthorizedFormalPublicServices(e,t,A,n)}catch{return L7("正式公共服务暂不可用。",503)}}'+read,'authenticated sibling public services feed');
 const guard='_xileOccupationFeeds.includes("municipal-duty")';
 replace(guard,guard+'||_xileOccupationFeeds.includes("occupation-public-services")','GET-only exact feed gate');
 const old=assets(main),changed=['/open-world.html','/city2d.js','/city2d-society.js','/city2d-occupation-panel.js'],newPath='/city2d-public-service-panel.js',nextText={};
 if(old.has(newPath)||changed.some(a=>!old.has(a)))throw Error('static asset inventory');const suffix='-public-services707v1';
 for(const path of changed){const before=await unpack(old.get(path));if(await hash(before)!==i.assetSha[path])throw Error('asset hash '+path);let after=before;
 if(path==='/open-world.html'||path==='/city2d.js'||path==='/city2d-society.js'){
  const rx=path==='/open-world.html'?/(\/world63-assets\/city2d\.js\?v=[^"]+)(?=")/g:path==='/city2d.js'?/(\.\/city2d-society\.js\?v=[^']+)(?=')/g:/(\.\/city2d-occupation-panel\.js\?v=[^']+)(?=')/g;
  const a=[...before.matchAll(rx)];if(a.length!==1)throw Error('cache anchor '+path);after=once(before,a[0][0],a[0][0]+suffix);
  if(path==='/city2d-society.js')after=once(after,'city:selectedCity,cityName:towns[selectedCity],sector:selectedSector','city:selectedCity,cityName:towns[selectedCity],cityNames:towns,sector:selectedSector');
 }else{
  const a="  if(officialOnly)mountFormalPopulationPanel(host,{guard:()=>host.isConnected&&host.closest('details')?.open!==false&&host.closest('dialog')?.open!==false});";
  after="import {mountPublicServicePanel} from './city2d-public-service-panel.js?v=public-services707v1';\n"+once(before,a,a+"\n  if(officialOnly)mountPublicServicePanel(host,{guard:()=>host.isConnected&&host.closest('details')?.open!==false&&host.closest('dialog')?.open!==false,city,cityNames:params.cityNames});");
 }
 nextText[path]=after;const changedPair=JSON.stringify(path)+':'+JSON.stringify(await pack(after));
 replace(JSON.stringify(path)+':'+JSON.stringify(old.get(path)),path==='/city2d-occupation-panel.js'?changedPair+','+JSON.stringify(newPath)+':'+JSON.stringify(await pack(i.panel)):changedPair,path);
 }
 nextText[newPath]=i.panel;patches.sort((a,b)=>b.offset-a.offset);let candidate=main,end=main.length;for(const x of patches){if(x.offset+x.length>end||main.slice(x.offset,x.offset+x.length)!==x.old)throw Error('overlap');candidate=candidate.slice(0,x.offset)+x.next+candidate.slice(x.offset+x.length);end=x.offset}
 const next=assets(candidate);if(next.size!==old.size+1)throw Error('asset count');for(const [path,b] of old)if(!changed.includes(path)&&next.get(path)!==b)throw Error('unrelated asset changed');for(const path of [...changed,newPath])if(await unpack(next.get(path))!==nextText[path])throw Error('asset roundtrip');
 let restored=candidate;for(const x of patches.slice().reverse()){if(restored.slice(x.offset,x.offset+x.next.length)!==x.next)throw Error('reverse mismatch');restored=restored.slice(0,x.offset)+x.old+restored.slice(x.offset+x.next.length)}if(restored!==main)throw Error('unrelated main bytes changed');
 await active();const target=await hash(candidate),delta={source:hashes['worker.js'],target,offsetEncoding:'UTF-16',delta:patches.map(({offset,length,next})=>({offset,length,next}))},json=JSON.stringify(delta),encoded=await pack(json);
 if(await unpack(encoded)!==json)throw Error('delta roundtrip');
 const proof={baseDeployment:i.deployment,activeVersion:i.activeVersion,baselineDeclared:i.baselineDeclared,baseModules:hashes,baseModuleBytes:moduleBytes,targetMain:target,targetBytes:enc.encode(candidate).length,newModule:runtimeName,runtimeSha:i.runtimeSha,runtimeBytes:i.runtimeBytes,assetsBefore:old.size,assetsAfter:next.size,changedAssets:[...changed,newPath],unchangedAssets:old.size-changed.length,deltaSha:await hash(json),encodedLength:encoded.length,reversible:true,patches:await Promise.all(patches.map(async x=>({label:x.label,offset:x.offset,length:x.length,oldSha:await hash(x.old),newSha:await hash(x.next)}))),newAssetSha:Object.fromEntries(await Promise.all([...changed,newPath].map(async path=>[path,await hash(nextText[path])])))};return {proof,encoded:i.chunk?encoded.slice(i.chunk[0],i.chunk[0]+i.chunk[1]):encoded,...(i.includeCandidate?{candidate:await pack(candidate)}:{})};
}
