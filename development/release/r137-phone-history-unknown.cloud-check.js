async()=>{
 const s={"version":"27efe3b1-0af4-4424-87c1-084dc7b28824","deployment":"85ff505e-c678-416e-9c90-ee28110fbe23","worker":"cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3","asset":"/city2d-pocket.js","before":"   fallback||(data.call?'可查看上一次提交的正式记录。':'暂无你的接警记录。');","after":"   fallback||(data.call?'可查看上一次提交的正式记录。':'本次未读取到可显示的游戏内接警记录。');","oldAsset":"a3f7e8684851528dc84ad7a8b46eae539c4ca7c379c00f043e8ff74d4e40e32f","map":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4","html":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1"},assert=(b,e)=>{if(!b)throw Error(e)},bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const r=await cloudflare.request({method:'GET',path:'/accounts/'+accountId+'/workers/workers/xile-world63-official/versions/'+s.version,query:{include:'modules'}});
 assert(r.result.id===s.version&&r.result.modules.length===1&&r.result.modules[0].name==='worker.mjs','immutable source');
 const td=new TextDecoder(),te=new TextEncoder(),base=td.decode(bytes(r.result.modules[0].content_base64)),hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(text)))).map(c=>c.toString(16).padStart(2,'0')).join('');
 const parse=w=>new Map([...w.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],{line:m[0],gz:m[2]}]));
 const unzip=async s=>await new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const gzip=async s=>btoa(Array.from(new Uint8Array(await new Response(new Blob([te.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()),n=>String.fromCharCode(n)).join(''));
 const one=(text,needle)=>text.split(needle).length===2;
 assert(await hash(base)===s.worker,'baseline SHA');
 assert(base.includes('b1={"Cache-Control":"private, no-store"')&&base.includes('g.pathname.startsWith(bs)?"/"+g.pathname.slice(bs.length)')&&base.includes('new Response(D,{headers:{...b1,"Content-Security-Policy":B,"Content-Type":y+"; charset=utf-8"'),'exact same-URL no-store route');
 const before=parse(base),entry=before.get(s.asset);
 const org=entry&&await unzip(entry.gz);assert(org&&await hash(org)===s.oldAsset&&one(org,s.before)&&one(base,entry.line),'before resource');
 const a=org.replace(s.before,s.after);assert(one(a,s.after)&&a.replace(s.after,s.before)===org,'plain inverse');
 const gz=await gzip(a);assert(await unzip(gz)===a,'codec roundtrip');
 const changed=entry.line.replace(entry.gz,gz),newWorker=base.replace(entry.line,changed),newAssets=parse(newWorker);
 const changedPaths=[...before].filter(([n,e])=>newAssets.get(n)?.gz!==e.gz).map(([n])=>n);
 assert(newAssets.size===before.size&&changedPaths.length===1&&changedPaths[0]===s.asset,'only one asset');
 assert(await hash(await unzip(newAssets.get('/city2d.js').gz))===s.map&&await hash(await unzip(newAssets.get('/open-world.html').gz))===s.html,'map and HTML exact');
 assert(one(newWorker,changed)&&newWorker.replace(changed,entry.line)===base,'whole gzip inverse');
 return {version:s.version,newWorker:await hash(newWorker),rollback:await hash(newWorker.replace(changed,entry.line)),asset:s.asset,assetSHA:await hash(a),changedPaths,totalAssets:newAssets.size,unchangedAssets:newAssets.size-1,map:s.map,html:s.html,assetPolicy:'private, no-store; reopen document for next module read'};
}
