// Cloudflare connector helper. Supply the exact Git candidate and proof JSON.
// Only GET requests are performed. The returned FormData is for the root's
// separately authorized version upload. No values of bindings or secrets
// are inspected, printed, hashed, serialized or copied into metadata.
export async function prepareR863DealerCloudflareUpload(cloudflare,accountId,candidate,proof){
 const enc=s=>new TextEncoder().encode(s),bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof a==='string'?enc(a):a)),n=>n.toString(16).padStart(2,'0')).join('');
 // Read each external value once before comparing or awaiting anything.
 proof=JSON.parse(JSON.stringify(proof));
 candidate={candidateGzip:candidate.candidateGzip};
 if(typeof candidate.candidateGzip!=='string')throw Error('R863 expected gzip text');
 // A caller-supplied proof must match the reviewed R863 artifact.
 const manifest=JSON.stringify([proof.parentVersion,proof.parentMainSha,proof.candidateMainSha,proof.parentAssetSha,proof.candidateAssetSha,proof.parentGzipSha,proof.candidateGzipSha,proof.bindings,proof.assetCount,proof.modules]);
 if(await sha(manifest)!=='7baf7a56cf52989181353cd9bb162485d913119a40a3f383fab82a469290d1a1')throw Error('R863 unknown manifest');
 const root='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
 const get=async(path,query)=>cloudflare.request({method:'GET',path:root+path,...(query?{query}:{})});
 const active=async()=>{const d=(await get('/deployments')).result?.deployments?.[0];return d?.versions??[]};
 const latest=async()=>((await get('/versions',{per_page:2})).result?.items??[])[0];
 const sameParent=async()=>{
  const a=await active(),l=await latest();
  return a.length===1&&a[0].percentage===100&&a[0].version_id===proof.parentVersion&&l?.id===proof.parentVersion&&l.number===863;
 };
 if(!await sameParent())throw Error('R863 active/latest version changed');
 const version=(await get('/versions/'+proof.parentVersion)).result,settings=(await get('/settings')).result;
 if(version?.id!==proof.parentVersion||version.number!==863||version.resources?.bindings?.length!==proof.bindings||settings?.bindings?.length!==proof.bindings)
  throw Error('R863 exact version/runtime missing');
 // Only name and type are ever accessed. The API's inherit binding type
 // preserves actual encrypted secrets and current opaque service/D1 values.
 const names=x=>x.map(({name,type})=>[name,type]).sort((a,b)=>a[0].localeCompare(b[0]));
 const parentNames=names(version.resources.bindings);
 if(new Set(parentNames.map(x=>x[0])).size!==80||JSON.stringify(parentNames)!==JSON.stringify(names(settings.bindings)))throw Error('R863 name/type bindings changed');
 const rt=version.resources.script_runtime;
 if(rt?.compatibility_date!=='2026-12-12'||rt.usage_model!=='standard'||settings.compatibility_date!==rt.compatibility_date||
  settings.usage_model!==rt.usage_model||!Array.isArray(settings.compatibility_flags)||settings.compatibility_flags.length!==0)throw Error('R863 compatibility changed');
 const media=await get('/content/v2'),raw=typeof media==='string'?media:new TextDecoder().decode(media),boundary=raw.slice(0,raw.indexOf('\r\n'));
 if(!raw.includes('\r\n')||!boundary.startsWith('--')||boundary.length>128||!raw.trimEnd().endsWith(boundary+'--'))throw Error('R863 multipart malformed');
 const chunks=raw.split(boundary);
 if(chunks[0]!==''||chunks.at(-1).trimEnd()!=='--')throw Error('R863 multipart incomplete');
 const parts=chunks.slice(1,-1).map(p=>{
  const i=p.indexOf('\r\n\r\n'),headers=p.slice(0,i);
  const name=headers.match(/(?:^|;\s*)name="([^"]+)"/)?.[1],filename=headers.match(/(?:^|;\s*)filename="([^"]+)"/)?.[1],type=headers.match(/Content-Type: ([^\r\n]+)/i)?.[1];
  if(i<0||!name||filename!==name||type!=='application/javascript+module'||!p.endsWith('\r\n'))throw Error('R863 module metadata mismatch');
  return {name,filename,type,src:p.slice(i+4,-2)};
 });
 const ungzip=async s=>new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const modulePins=new Map(proof.modules),byName=new Map(parts.map(p=>[p.name,p]));
 if(parts.length!==57||byName.size!==57||modulePins.size!==57)throw Error('R863 module set mismatch');
 for(const p of parts)if(await sha(p.src)!==modulePins.get(p.name))throw Error('R863 changed module '+p.name);
 const original=byName.get('worker.js').src;
 if(await sha(original)!==proof.parentMainSha)throw Error('R863 parent main mismatch');
 const assets=s=>[...s.matchAll(/"([^"]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]),old=assets(original);
 const key='/city2d-society.js',from=old.find(x=>x[0]===key)?.[1],to=candidate.candidateGzip;
 if(old.length!==267||new Set(old.map(x=>x[0])).size!==267||typeof from!=='string'||typeof to!=='string'||
  await sha(bytes(from))!==proof.parentGzipSha||await sha(await ungzip(from))!==proof.parentAssetSha||
  await sha(bytes(to))!==proof.candidateGzipSha||await sha(await ungzip(to))!==proof.candidateAssetSha)throw Error('R863 dealer asset mismatch');
 const a=JSON.stringify(key)+':'+JSON.stringify(from),b=JSON.stringify(key)+':'+JSON.stringify(to);
 if(original.split(a).length!==2)throw Error('R863 ambiguous asset anchor');
 const output=original.replace(a,()=>b),next=assets(output);
 if(output.split(b).length!==2||output.replace(b,()=>a)!==original||next.length!==267||
  old.some(([k,g],i)=>next[i][0]!==k||k!==key&&next[i][1]!==g)||await sha(output)!==proof.candidateMainSha||
  !original.includes('X1={"Cache-Control":"private, no-store"')||!output.includes('X1={"Cache-Control":"private, no-store"'))throw Error('R863 inverse or unrelated source change');
 // Script versions accepts only "latest", not a concrete version UUID.
 // The deployment and latest upload are double-checked immediately before
 // returning. Root must retain queue exclusivity and recheck before POST.
 if(!await sameParent())throw Error('R863 changed before upload preparation');
 const metadata={main_module:'worker.js',compatibility_date:rt.compatibility_date,compatibility_flags:[],usage_model:rt.usage_model,
  bindings:parentNames.map(([name])=>({type:'inherit',name,version_id:'latest'})),
  annotations:{'workers/message':'R864 original dealer readiness #1511; single asset, source-only'}};
 const form=new FormData();form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));
 for(const p of parts)form.append(p.name,new Blob([p.name==='worker.js'?output:p.src],{type:p.type}),p.filename);
 return {form,uploadPath:root+'/versions',rollbackVersion:proof.parentVersion,candidateMainSha:proof.candidateMainSha,
  moduleCount:57,unchangedModules:56,assetCount:267,unchangedAssets:266,bindingCount:80,inheritance:'latest exact active pinned',writePerformed:false};
}
