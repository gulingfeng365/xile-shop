async()=>{
 const input=__FORMAL_SCENE_INPUT__,enc=new TextEncoder(),dec=new TextDecoder(),p='/accounts/'+accountId+'/workers/scripts/xile-world63-official',runtimeName='pop-formal-local-scene-runtime.mjs';
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
 const active=async()=>{const a=await cloudflare.request({method:'GET',path:p+'/deployments'}),d=(a.result.deployments??a.result)[0];if(d.id!==input.deployment||d.versions?.length!==1||d.versions[0].version_id!==input.activeVersion||d.versions[0].percentage!==100)throw Error('active baseline changed');};
 const rawResult=await cloudflare.request({method:'GET',path:p+'/content/v2'}),raw=typeof rawResult==='string'?rawResult:dec.decode(rawResult),boundary=raw.slice(0,raw.indexOf('\r\n'));
 const modules={},moduleBytes={};let main;for(const item of raw.split(boundary)){const n=item.match(/name="([^"]+)"/)?.[1];if(!n)continue;if(Object.hasOwn(modules,n))throw Error('duplicate module');const s=item.slice(item.indexOf('\r\n\r\n')+4,-2);modules[n]=await hash(s);moduleBytes[n]=enc.encode(s).length;if(n==='worker.js')main=s}
 await active();if(!main||Object.keys(modules).length!==Object.keys(input.modules).length||Object.entries(modules).some(([k,v])=>input.modules[k]!==v)||Object.hasOwn(modules,runtimeName))throw Error('exact active content mismatch; might be another staged deployment');
 const assets=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const unpack=async data=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const pack=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let t='';for(let i=0;i<b.length;i+=16384)t+=String.fromCharCode(...b.slice(i,i+16384));return btoa(t);};
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique source anchor '+a.slice(0,100));return s.replace(a,()=>b)};
 const patches=[];const replace=(a,b,label)=>{if(main.split(a).length!==2)throw Error('nonunique Worker anchor '+label);patches.push({offset:main.indexOf(a),length:a.length,old:a,next:b,label})};
 replace(input.serverReadAnchor,input.serverReadNext,'signed existing GET feed dispatch');
 replace(input.ownerGuardAnchor,input.ownerGuardNext,'owner GET-only, single feed guard');
 const old=assets(main),changed=['/city2d.js','/open-world.html'],added=['/city2d-formal-local-scene-render.js','/city2d-formal-local-scene-overlay.js'],nextText={};
 if(added.some(x=>old.has(x))||changed.some(x=>!old.has(x)))throw Error('bad static inventory');
 const city=await unpack(old.get('/city2d.js')),html=await unpack(old.get('/open-world.html'));
 if(await hash(city)!==input.oldCitySha||await hash(html)!==input.oldHtmlSha)throw Error('exact old asset mismatch');
 let nextCity=once(city,input.cityImportAnchor,input.cityImportNext);
 nextCity=once(nextCity,input.cityInitAnchor,input.cityInitNext);nextCity=once(nextCity,input.cityDrawAnchor,input.cityDrawNext);
 const pattern=/(\/world63-assets\/city2d\.js\?v=[^"]+)(?=")/g,cache=[...html.matchAll(pattern)];
 if(cache.length!==1)throw Error('cache-buster anchor changed');
 nextText['/city2d.js']=nextCity;nextText['/open-world.html']=once(html,cache[0][0],cache[0][0]+'-formal-local-scene-v2');
 nextText[added[0]]=input.renderer;nextText[added[1]]=input.overlay;
 if(!input.overlay.includes("feed=formal-local-scene")||!input.renderer.includes("model-visual-only")||!nextCity.includes("canvas.dataset.formalLocalSceneCount"))throw Error('scene code missing');
 const pairs={};for(const path of [...changed,...added])pairs[path]=JSON.stringify(path)+':'+JSON.stringify(await pack(nextText[path]));
 replace(JSON.stringify(changed[0])+':'+JSON.stringify(old.get(changed[0])),[pairs[changed[0]],...added.map(x=>pairs[x])].join(','),'exact city2d independent visual-layer and two new assets');
 replace(JSON.stringify(changed[1])+':'+JSON.stringify(old.get(changed[1])),pairs[changed[1]],'exact open-world cache-bust');
 patches.sort((a,b)=>b.offset-a.offset);let candidate=main,end=main.length;for(const x of patches){if(x.offset+x.length>end||main.slice(x.offset,x.offset+x.length)!==x.old)throw Error('overlap');candidate=candidate.slice(0,x.offset)+x.next+candidate.slice(x.offset+x.length);end=x.offset;}
 const next=assets(candidate);if(next.size!==old.size+added.length)throw Error('asset inventory count changed');
 for(const [key,v] of old)if(!changed.includes(key)&&next.get(key)!==v)throw Error('unrelated asset changed '+key);
 for(const path of [...changed,...added])if(await unpack(next.get(path))!==nextText[path])throw Error('asset roundtrip');
 let restored=candidate;for(const x of patches.slice().reverse()){if(restored.slice(x.offset,x.offset+x.next.length)!==x.next)throw Error('reverse mismatch');restored=restored.slice(0,x.offset)+x.old+restored.slice(x.offset+x.next.length)}
 if(restored!==main)throw Error('unrelated main bytes altered');await active();
 const target=await hash(candidate),delta={source:modules['worker.js'],target,offsetEncoding:'UTF-16',delta:patches.map(({offset,length,next})=>({offset,length,next}))},json=JSON.stringify(delta),encoded=await pack(json);
 return {proof:{baseDeployment:input.deployment,baseVersion:input.activeVersion,modules,moduleBytes,targetMain:target,targetBytes:enc.encode(candidate).length,newModule:runtimeName,runtimeSha:input.runtimeSha,assetsBefore:old.size,changed,added,unchanged:old.size-changed.length,deltaSha:await hash(json),encodedLength:encoded.length,reversible:true,patches:await Promise.all(patches.map(async x=>({label:x.label,offset:x.offset,length:x.length,oldSha:await hash(x.old),nextSha:await hash(x.next)}))),newAssetSha:Object.fromEntries(await Promise.all([...changed,...added].map(async p=>[p,await hash(nextText[p])])))},encoded:input.chunk?encoded.slice(input.chunk[0],input.chunk[0]+input.chunk[1]):encoded};
}