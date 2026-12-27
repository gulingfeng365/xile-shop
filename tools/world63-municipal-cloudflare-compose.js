// Read-only Cloudflare Execute template. Substitute the one input JSON token.
// Output reversible UTF16 patch; optional packed exact candidate for local VM.
// Never stages, deploys, creates bindings, writes a game record or changes routes.
async()=>{
 const input=__MUNICIPAL_COMPOSE_INPUT__,path='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
 const enc=new TextEncoder(),dec=new TextDecoder(),hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s)),x=>x.toString(16).padStart(2,'0')).join('');
 const active=async()=>{const r=await cloudflare.request({method:'GET',path:path+'/deployments'}),d=(r.result?.deployments??r.result)?.[0];if(d?.versions?.length!==1||d.versions[0].percentage!==100||d.versions[0].version_id!==input.activeVersion)throw Error('active deployment changed');return d.id};
 const dep=await active(),q=await cloudflare.request({method:'GET',path:path+'/content/v2'}),raw=typeof q==='string'?q:dec.decode(q),boundary=raw.slice(0,raw.indexOf('\r\n'));
 const modules={},texts={};for(const part of raw.split(boundary)){const n=part.match(/name="([^"]+)"/)?.[1];if(n){if(n in texts)throw Error('duplicate module');texts[n]=part.slice(part.indexOf('\r\n\r\n')+4,-2);modules[n]=await hash(texts[n])}}
 if(Object.keys(modules).length!==Object.keys(input.expectedModules).length||Object.entries(modules).some(([k,v])=>v!==input.expectedModules[k]))throw Error('exact module mismatch');
 const main=texts['worker.js'],old=modules['worker.js'];if(old!==input.expectedMain||main.includes('XileFormalMunicipal')||main.includes('municipal-duty'))throw Error('unexpected source');
 const patches=[],replace=(old,next,label)=>{if(main.split(old).length!==2)throw Error('anchor '+label);patches.push({offset:main.indexOf(old),length:old.length,old,next,label})},once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('asset anchor '+a.slice(0,90));return s.replace(a,()=>b)};
 const anchor='return {share,settleHome,homeMarketView,housingAccess}})(X0,M1);';
 replace(anchor,anchor+input.inline,'formal isolated host factory');
 const works='case"works":[b,w]=Us(e,c,n,o,Y);break;';
 replace(works,'case"works":if(XileFormalMunicipal.municipalAction(n)){Y(l,"市政正式办件只能在全国正式世界使用");[b,w]=XileFormalMunicipal.municipalFormalAct(e,t,n,o,Y)}else [b,w]=Us(e,c,n,o,Y);break;','formal model action only');
 const scope='if(e[u2]&&n?.type==="homeMarket"){';
 replace(scope,'if(XileFormalMunicipal.municipalAction(n)){const scope=e[u2]&&t?await H3(A,t,f.state.people[t]):null;if(!scope||scope!==n.scope)throw new d0("正式角色已变化，请重新核对办件");}'+scope,'same existing formal scope');
 const privateField='farmTrial:w,policeCall:x,offer:B,...H}=e';
 replace(privateField,'farmTrial:w,policeCall:x,municipalCases:_xlPrivateMunicipalCases,offer:B,...H}=e','private cases stripped from generic public projection');
 const post='let T=k7(h,t,r);if(XileHighway518.highwayEnabled';
 replace(post,'let T=k7(h,t,r);if(t&&e[u2]===!0)T.municipal=XileFormalMunicipal.municipalView(h,t,r?.length?r:[0]);if(XileHighway518.highwayEnabled','signed POST projected cases');
 const get='d=k7(l,t,f?.length?f:[0]),u=l.people[t];if(r===!0';
 replace(get,'d=k7(l,t,f?.length?f:[0]),u=l.people[t];if(s)d.municipal=XileFormalMunicipal.municipalView(l,t,f?.length?f:[0]);if(r===!0','signed GET projected cases');
 const feed='return result?Response.json({occupationReadout:result},{headers:X1}):d4()}let{state:l,version:c}=await d2(e.XILE_DB);';
 replace(feed,'return result?Response.json({occupationReadout:result},{headers:X1}):d4()}if(n.searchParams.get("feed")==="municipal-duty"){if(!s)return L7("未开放正式市政岗位读取。",404);const q=XileFormalMunicipal.municipalDutyRequest(n);if(!q)return L7("无效市政岗位查询。",400);const result=await XileFormalMunicipal.readAuthorizedMunicipalDutyCoverage(e.XILE_DB,{uid:t,city:q.city,worldVersion:A.world.version,processedMs:A.world.processedMs},{},XileFormalMunicipal.municipalDutyReadAuthority);return result?Response.json({municipalDutyCoverage:result},{headers:X1}):d4()}let{state:l,version:c}=await d2(e.XILE_DB);','signed sibling municipal feed; retain population/other feeds');
 const guard='_xileOccupationFeeds.includes("occupation-population-index"))';
 replace(guard,'_xileOccupationFeeds.includes("occupation-population-index")||_xileOccupationFeeds.includes("municipal-duty"))','GET-only exact route guard');
 const assets=s=>new Map([...s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const unpack=async b=>dec.decode(new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(b),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
 const pack=async text=>{const z=new Uint8Array(await new Response(new Blob([enc.encode(text)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<z.length;i+=16384)s+=String.fromCharCode(...z.slice(i,i+16384));return btoa(s)};
 const before=assets(main),changed=['/open-world.html','/city2d.js','/city2d-society.js'],newPath='/city2d-municipal-panel.js',outText={};
 if(before.has(newPath)||changed.some(p=>!before.has(p)))throw Error('unexpected asset inventory');
 const suffix=(s,rx)=>{const m=[...s.matchAll(rx)];if(m.length!==1)throw Error('cache anchor changed');return once(s,m[0][0],m[0][0]+'-municipal649v2')};
 for(const p of changed){const a=await unpack(before.get(p));let z;
  if(p==='/open-world.html')z=suffix(a,/(\/world63-assets\/city2d\.js\?v=[^"]+)(?=")/g);
  else if(p==='/city2d.js')z=suffix(a,/(\.\/city2d-society\.js\?v=[^']+)(?=')/g);
  else {z="import {municipalPanel} from './city2d-municipal-panel.js?v=municipal649v2';\n"+a;
   z=once(z,' let currentListing=null;',' let municipalDutySnapshot=null;\n let currentListing=null;');
   z=once(z,' function resetPersonalView(){\n  clearListing();',' function resetPersonalView(){\n  clearListing();\n  municipalDutySnapshot=null;');
   z=once(z,' function render(){',input.load+' function render(){');
   z=once(z,'    s.jobs.forEach((_,i)=>{',input.render+'    s.jobs.forEach((_,i)=>{');
   const restored=once(once(once(once(z,input.render+'    s.jobs.forEach((_,i)=>{','    s.jobs.forEach((_,i)=>{'),input.load+' function render(){',' function render(){'),' function resetPersonalView(){\n  clearListing();\n  municipalDutySnapshot=null;',' function resetPersonalView(){\n  clearListing();'),' let municipalDutySnapshot=null;\n let currentListing=null;',' let currentListing=null;');
   if(restored.slice("import {municipalPanel} from './city2d-municipal-panel.js?v=municipal649v2';\n".length)!==a)throw Error('unrelated society source changed');
  }
  outText[p]=z;replace(JSON.stringify(p)+':'+JSON.stringify(before.get(p)),JSON.stringify(p)+':'+JSON.stringify(await pack(z)),p)
 }
 outText[newPath]=input.panel;
 replace('var fp={','var fp={'+JSON.stringify(newPath)+':'+JSON.stringify(await pack(input.panel))+',','one new static asset existing route wildcard');
 patches.sort((a,b)=>b.offset-a.offset);let out=main,previous=main.length;for(const p of patches){if(p.offset+p.length>previous||main.slice(p.offset,p.offset+p.length)!==p.old)throw Error('patch overlap');out=out.slice(0,p.offset)+p.next+out.slice(p.offset+p.length);previous=p.offset}
 const next=assets(out);if(next.size!==before.size+1)throw Error('asset count mismatch');for(const [p,v] of before)if(!changed.includes(p)&&next.get(p)!==v)throw Error('unrelated asset '+p);
 for(const p of [...changed,newPath])if(await unpack(next.get(p))!==outText[p])throw Error('asset roundtrip '+p);
 let reverse=out;for(const p of patches.slice().reverse()){if(reverse.slice(p.offset,p.offset+p.next.length)!==p.next)throw Error('reverse delta');reverse=reverse.slice(0,p.offset)+p.old+reverse.slice(p.offset+p.next.length)}if(reverse!==main)throw Error('base byte mismatch');
 if(await active()!==dep)throw Error('deployment changed');
 const target=await hash(out),delta={source:old,target,offsetEncoding:'UTF-16',delta:patches.map(({offset,length,next})=>({offset,length,next}))},proof={deployment:dep,activeVersion:input.activeVersion,base:modules,main:target,oldAssets:before.size,newAssets:next.size,changedAssets:[...changed,newPath],unchangedAssets:before.size-changed.length,sourceBytes:enc.encode(main).length,targetBytes:enc.encode(out).length,reversible:true,patches:await Promise.all(patches.map(async({label,offset,length,old,next})=>({label,offset,length,oldSha:await hash(old),newSha:await hash(next)})))};
 return {proof,encodedDelta:await pack(JSON.stringify(delta)),...(input.includeCandidate?{encodedCandidate:await pack(out)}:{})};
}
