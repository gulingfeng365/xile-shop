// Read-only Cloudflare Execute template. Replace the single JSON input token
// using the source-equivalent #667 panel and publisher-verified active release.
async()=>{
 const input=__LEGACY_POP_COMPOSE_INPUT__;
 const runtimeName="pop-formal-legacy-runtime.mjs",runtimeSha="c7cddd06ab523da80429735d64ca85be6ac44afec9909976956fe95ca3f1d918",schemaSha="d0f3f9624837b29e424c3fb04c884205560f1f7fffdc16d6d53aec2b233f9ce0";
 if(!input||!/^[a-f0-9]{64}$/.test(input.expectedMain)||!input.activeVersion||!input.expectedModules||
 input.expectedModules["worker.js"]!==input.expectedMain||typeof input.panel!=="string")throw Error("explicit active release and source required");
 const path="/accounts/"+accountId+"/workers/scripts/xile-world63-official";
 const verifyActive=async()=>{
  const d=await cloudflare.request({method:"GET",path:path+"/deployments"}),latest=(d.result?.deployments??d.result)?.[0];
  if(latest?.versions?.length!==1||latest.versions[0].percentage!==100||latest.versions[0].version_id!==input.activeVersion)throw Error("active deployment changed or split; never compose staged bytes");
  return latest.id;
 };
 const deployment=await verifyActive();
 const q=await cloudflare.request({method:"GET",path:path+"/content/v2"}),dec=new TextDecoder(),enc=new TextEncoder();
 const raw=typeof q==="string"?q:dec.decode(q),boundary=raw.slice(0,raw.indexOf("\r\n"));
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
 const modules={},moduleBytes={};let main;
 for(const p of raw.split(boundary)){const name=p.match(/name="([^"]+)"/)?.[1];if(!name)continue;
  if(Object.hasOwn(modules,name))throw Error("duplicate module "+name);
  const s=p.slice(p.indexOf("\r\n\r\n")+4,-2);modules[name]=await hash(s);moduleBytes[name]=enc.encode(s).length;if(name==="worker.js")main=s;
 }
 if(!main||modules["worker.js"]!==input.expectedMain||Object.keys(modules).length!==Object.keys(input.expectedModules).length||Object.entries(modules).some(([k,v])=>v!==input.expectedModules[k]))throw Error("content is not exact authorized active baseline; stage cannot be used");
 if(Object.hasOwn(modules,runtimeName)||main.includes(runtimeName)||main.includes("/api/world/world63/pop-legacy-register")||!main.includes("async function A2(")||!main.includes("XileFormalPop657"))throw Error("unexpected existing route or host");
 const patches=[];
 function replace(old,next,label){if(main.split(old).length!==2)throw Error("ambiguous "+label);patches.push({offset:main.indexOf(old),length:old.length,old,next,label})}
 const route='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);',
 routeInsert='if(i.pathname==="/api/world/world63/pop-legacy-register"){try{const M=await import("./pop-formal-legacy-runtime.mjs");return await M.world63LegacyNpcRegistration(r,o,A2)}catch{return j0("正式人口关联暂不可用。",503)}}';
 replace(route,routeInsert+route,"exact owner dispatcher");
 const read='return result?Response.json({formalPopulationRegistry:result},{headers:X1}):d4()',
 readInsert='if(result){let legacy=null;try{const M=await import("./pop-formal-legacy-runtime.mjs");legacy=await M.readLegacyNpcRegistryCounts(e.XILE_DB,{epochId:result.epochId,epochAt:result.epochAt,expectedVersion:result.worldVersion},M.legacyNpcRegistryAuthority)}catch{}result={...result,formal:{...result.formal,legacyRegistry:legacy?.sourceRecords===result.formal.npcs.records?legacy:null}}}';
 replace(read,readInsert+read,"formal aggregate coverage");
 const map=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const unbase=b=>Uint8Array.from(atob(b),k=>k.charCodeAt(0));
 const unpack=async b=>dec.decode(new Uint8Array(await new Response(new Blob([unbase(b)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()));
 const pack=async s=>{const gz=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());let b="";for(let k=0;k<gz.length;k+=32768)b+=String.fromCharCode(...gz.slice(k,k+32768));return btoa(b)};
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error("nonunique asset anchor "+a.slice(0,100));return s.replace(a,()=>b)};
 const suffix=(s,r)=>{const m=[...s.matchAll(r)];if(m.length!==1)throw Error("cache anchor changed");return once(s,m[0][0],m[0][0]+"-legacyregistry667v1")};
 const old=map(main),changed=["/open-world.html","/city2d.js","/city2d-society.js","/city2d-occupation-panel.js","/city2d-formal-population-panel.js"],nextText={};
 if(changed.some(p=>!old.has(p)))throw Error("existing packed UI missing");
 const marker="  add(doc,node,'small','经济槽位不等于实际到岗；正式身份与生成基础人口不能相加。本人任职：'",
 start="  const legacy=r.formal.legacyRegistry;",a=input.panel.indexOf(start),b=input.panel.indexOf(marker);
 if(a<0||b<=a||input.panel.split(start).length!==2||input.panel.split(marker).length!==2)throw Error("new UI source mismatch");
 const insert=input.panel.slice(a,b);
 for(const p of changed){
  const before=await unpack(old.get(p));let after;
  if(p==="/open-world.html")after=suffix(before,/(\/world63-assets\/city2d\.js\?v=[^"]+)(?=")/g);
  if(p==="/city2d.js")after=suffix(before,/(\.\/city2d-society\.js\?v=[^']+)(?=')/g);
  if(p==="/city2d-society.js")after=once(before,"world63-pop-ui-v3","world63-pop-ui-v4");
  if(p==="/city2d-occupation-panel.js")after=once(before,"world63-formal-pop-v1","world63-formal-pop-v2");
  if(p==="/city2d-formal-population-panel.js"){if(before.includes(start))throw Error("legacy UI already present");after=once(before,marker,insert+marker);if(after!==input.panel)throw Error("actual base panel differs from tested source");}
  nextText[p]=after;replace(JSON.stringify(p)+":"+JSON.stringify(old.get(p)),JSON.stringify(p)+":"+JSON.stringify(await pack(after)),p);
 }
 patches.sort((a,b)=>b.offset-a.offset);let candidate=main,previous=main.length;
 for(const d of patches){if(d.offset+d.length>previous||main.slice(d.offset,d.offset+d.length)!==d.old)throw Error("overlap");candidate=candidate.slice(0,d.offset)+d.next+candidate.slice(d.offset+d.length);previous=d.offset}
 const next=map(candidate);if(old.size!==next.size)throw Error("asset count changed");
 for(const [p,v] of old)if(!changed.includes(p)&&next.get(p)!==v)throw Error("unrelated asset changed "+p);
 for(const p of changed)if(await unpack(next.get(p))!==nextText[p])throw Error("decompressed source mismatch");
 let reversed=candidate;
 for(const d of patches.slice().reverse()){if(reversed.slice(d.offset,d.offset+d.next.length)!==d.next)throw Error("reverse patch mismatch");reversed=reversed.slice(0,d.offset)+d.old+reversed.slice(d.offset+d.next.length)}
 if(reversed!==main)throw Error("reverse not byte exact");
 if(await verifyActive()!==deployment)throw Error("active deployment changed while composing");
 const target=await hash(candidate),delta={source:input.expectedMain,target,offsetEncoding:"UTF-16",delta:patches.map(({offset,length,next})=>({offset,length,next}))},text=JSON.stringify(delta),compressed=await pack(text);
 if(await unpack(compressed)!==text)throw Error("compressed delta roundtrip");
 return {encoded:compressed,proof:{activeVersion:input.activeVersion,deployment,base:modules,baseBytes:moduleBytes,main:target,targetBytes:enc.encode(candidate).length,
  addedModule:{name:runtimeName,sha:runtimeSha},schemaSha,changedAssets:changed,assets:next.size,unchangedAssets:next.size-changed.length,
  deltaSha:await hash(text),deltaBytes:enc.encode(text).length,reversible:true,patches:await Promise.all(patches.map(async d=>({label:d.label,offset:d.offset,length:d.length,oldSha:await hash(d.old),newSha:await hash(d.next)}))),
  assetTextSha:Object.fromEntries(await Promise.all(Object.entries(nextText).map(async([p,v])=>[p,await hash(v)])))}};
}
