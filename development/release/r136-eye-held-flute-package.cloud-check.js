// Exact R136 HTML → map → passive ordinary first-person prop dependency, read-only packaging proof.
async()=>{
const cfg={"version":"8439e1bd-5569-402d-ba68-7b512e1b800c","deployment":"cbc9f634-6e1f-4020-978d-d850dc330298","workerSha":"7075b0c5a277cb1acec32c8ca2f78761deb3cb14b80d4e54270858327ac03e77","suffix":"-eye-flute-9c2d041","references":{"htmlBefore":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e","htmlAfter":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-eye-flute-9c2d041","dynamicBefore":"./city2d-perspective.js?v=w63owner2-bridge-walk","dynamicAfter":"./city2d-perspective.js?v=w63owner2-bridge-walk-eye-flute-9c2d041"},"artifacts":{"map":{"path":"/city2d.js","before":"8fb290ee808620662b80f0e36b6db9a247764fd4ef13b4d0c10094ecb1059e53","after":"93a63715d434cad47e074539710a44759e7a1757adc80752ca39851e914aa53f","rollback":"8fb290ee808620662b80f0e36b6db9a247764fd4ef13b4d0c10094ecb1059e53","beforeBytes":358830,"afterBytes":359577,"hunks":[{"line":2476,"before":"   perspective.frame({x,y,room:place,world,people,props,item:armory.held(),aiming:armory.aiming(),shot:combat.shots.get(alias),hit:ownHit,night,nightMix,t});","after":"   const primaryItem=armory.held();\n   const passiveFlute=world63OwnerPlay&&carried?.tool==='flute'&&!carried.packed&&Number.isSafeInteger(carried.ticket)&&carried.ticket>0&&\n    !document.hidden&&!primaryItem&&!car&&!cab&&!cycleRide&&!bridgeRide&&!passage&&!silverRide&&!coastRide&&!trainRide&&\n    !inDetention()&&!manualLakeFooting()&&!sports.active()&&society?.pedestrianIntentIdentity?.()&&gear?.pose()?.item==='flute';\n   perspective.frame({x,y,room:place,world,people,props,item:primaryItem,aiming:armory.aiming(),shot:combat.shots.get(alias),hit:ownHit,night,nightMix,t,\n    ordinaryHeld:passiveFlute?drawEyeHeldFlute:null});"},{"line":2497,"before":"function heightLabel(profile,top,color){","after":"// Passive borrowed instrument art only. No use, playback or equipment state.\nfunction drawEyeHeldFlute(c,w,h,t){\n const scale=Math.min(w,h)/128;\n c.save();c.translate(w*.71,h*.91);c.scale(scale,scale);\n renderItem(c,{y:0,item:'flute',playing:false},0,t);\n c.restore()\n}\nfunction heightLabel(profile,top,color){"}]},"eye":{"path":"/city2d-perspective.js","before":"b07b585966178d0ffc1128df28474f1be1f324d01540f2f4c6c3ed1d4c8f0d95","after":"77760c519514c1d64727f2c8614532da7c59d761de54c74822aac1a7b24b277c","rollback":"b07b585966178d0ffc1128df28474f1be1f324d01540f2f4c6c3ed1d4c8f0d95","beforeBytes":14235,"afterBytes":14316,"hunks":[{"line":63,"before":" function frameView({x,y,room,world,people,props,item,aiming,shot,hit,night,nightMix=Number(night),t}){","after":" function frameView({x,y,room,world,people,props,item,aiming,shot,hit,night,nightMix=Number(night),t,ordinaryHeld=null}){"},{"line":255,"before":"  for(const q of queue)q.draw();\n  if(hit&&hit.age<330){","after":"  for(const q of queue)q.draw();\n  if(typeof ordinaryHeld==='function')ordinaryHeld(ctx,w,h,t);\n  if(hit&&hit.age<330){"}]},"htmlBefore":"d48196b7d2d234edb1e32d5e83974aca8ff21b36cabe0923501a3d129c4946e4"},"deps":{"/city2d-pocket.js":"a3f7e8684851528dc84ad7a8b46eae539c4ca7c379c00f043e8ff74d4e40e32f","/city2d-jobs.js":"cef17afef5ed3dc02d6e036820d58b6ae9a47c28c301813ce95f619b152f8435"}};
const addr='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
const h=await cloudflare.request({method:'GET',path:addr+'/deployments'});
const present=h.result?.deployments?.[0]??h.result?.[0];
if(present?.id!==cfg.deployment||present?.versions?.length!==1||present.versions[0].version_id!==cfg.version||present.versions[0].percentage!==100)throw Error('not active exact R136');
const r=await cloudflare.request({method:'GET',path:addr+'/content/v2'});
const multipart=typeof r==='string'?r:r instanceof Uint8Array?new TextDecoder().decode(r):r.result;
if(typeof multipart!=='string')throw Error('unexpected module read result');
const boundary=multipart.slice(0,multipart.indexOf('\r\n'));
const start=multipart.indexOf('\r\n\r\n')+4,stop=multipart.lastIndexOf('\r\n'+boundary+'--');
if(!boundary.startsWith('--')||!multipart.slice(0,start).includes('filename="worker.mjs"')||start<4||stop<=start)throw Error('bad content framing');
const original=multipart.slice(start,stop);
const enc=new TextEncoder();
const asBytes=s=>typeof s==='string'?enc.encode(s):s;
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',asBytes(s)))].map(n=>n.toString(16).padStart(2,'0')).join('');
if(await sha(original)!==cfg.workerSha)throw Error('unexpected original Worker SHA');
const fromBase=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const toBase=b=>{
 let data='';for(let i=0;i<b.length;i+=32768)data+=String.fromCharCode(...b.subarray(i,i+32768));
 return btoa(data)
};
const gun=async b=>{const gz=fromBase(b);const plain=await new Response(new Response(gz).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return {text:new TextDecoder().decode(plain),bytes:plain.byteLength,hash:await sha(plain),gzip:await sha(gz),gzipLen:gz.byteLength}};
const zip=async w=>{const data=await new Response(new Response(w).body.pipeThrough(new CompressionStream('gzip'))).arrayBuffer();return toBase(new Uint8Array(data))};
const files=source=>[...source.matchAll(/("(\/[^"\r\n]+\.(?:m?js|html|css))"\s*:\s*")([A-Za-z0-9+/=]+)"/g)]
 .map(q=>({path:q[2],mark:q[0],prefix:q[1],base64:q[3]}));
const lookup=(rows,p)=>{const all=rows.filter(x=>x.path===p);if(all.length!==1)throw Error('ambiguous '+p);return all[0]};
const beforeFiles=files(original);
if(beforeFiles.length!==134||new Set(beforeFiles.map(x=>x.path)).size!==beforeFiles.length)throw Error('incomplete original script catalog');
const allPaths=beforeFiles.filter(x=>/(?:first-person|perspective)/.test(x.path)).map(t=>t.path);
if(JSON.stringify(allPaths)!=='["/city2d-perspective.js"]')throw Error('first-person module asset key set changed');
const readReferences=async all=>{
 const site=[];let scanned=0;
 for(const item of all){
  const q=await gun(item.base64);scanned+=q.bytes;
  for(const [i,line] of q.text.split('\n').entries()){
   const ref=line.match(/[A-Za-z0-9._/\-]*city2d-(?:perspective|first-person)\.js(?:\?[^'" )<>;\x60]*)?/g);
   if(ref)site.push({path:item.path,line:i+1,uris:ref});
   if(item.path==='/open-world.html'&&line.includes('src="/world63-assets/city2d.js?'))site.push({path:item.path,line:i+1,uris:[line.match(/src="(\/world63-assets\/city2d\.js\?[^"]+)"/)?.[1]]})
  }
 }
 return {site,scanned}
};
const beforeWalk=await readReferences(beforeFiles);
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('not exactly one '+a.slice(0,90));return s.replace(a,b)};
const apply=(s,list)=>list.reduce((t,step)=>one(t,step.before,step.after),s);
const revert=(s,list)=>apply(s,[...list].reverse().map(h=>({before:h.after,after:h.before})));
const welcome={line:5,before:'src="'+cfg.references.htmlBefore+'"',after:'src="'+cfg.references.htmlAfter+'"'};
const nested={line:632,before:"import('"+cfg.references.dynamicBefore+"')",after:"import('"+cfg.references.dynamicAfter+"')"};
const mapHunks=[...cfg.artifacts.map.hunks,nested],eyeHunks=cfg.artifacts.eye.hunks;
const todo=[
 {path:'/city2d.js',before:cfg.artifacts.map.before,artifactExpected:cfg.artifacts.map.after,hunks:mapHunks},
 {path:'/city2d-perspective.js',before:cfg.artifacts.eye.before,artifactExpected:cfg.artifacts.eye.after,hunks:eyeHunks},
 {path:'/open-world.html',before:cfg.artifacts.htmlBefore,hunks:[welcome]}
];
const out={};let rewritten=original;
for(const f of todo){
 const old=lookup(beforeFiles,f.path),data=await gun(old.base64);if(data.hash!==f.before||data.text.includes(cfg.suffix))throw Error('input checksum/query mismatch '+f.path);
 const next=apply(data.text,f.hunks),back=revert(next,f.hunks);
 if(back!==data.text)throw Error('not exactly reversible '+f.path);
 const canonical=f.path==='/city2d.js'?revert(next,[nested]):next;
 const h=await sha(canonical),nextHash=await sha(next);
 if(f.artifactExpected&&h!==f.artifactExpected)throw Error('changed tested product source '+f.path);
 const encoded=await zip(next);
 rewritten=one(rewritten,old.mark,old.prefix+encoded+'"');
 const check=await gun(lookup(files(rewritten),f.path).base64);
 if(check.hash!==nextHash||check.text!==next)throw Error('gzip verification drift '+f.path);
 out[f.path]={before:data.hash,packaged:nextHash,afterRemovingCacheOnly:h,rollback:await sha(back),beforeBytes:data.bytes,afterBytes:check.bytes,
 gzipBefore:data.gzip,gzipAfter:check.gzip,gzipBeforeBytes:data.gzipLen,gzipAfterBytes:check.gzipLen};
}
const newFiles=files(rewritten);
if(JSON.stringify(newFiles.map(f=>f.path))!==JSON.stringify(beforeFiles.map(f=>f.path)))throw Error('asset catalog changed');
const diff=newFiles.filter((f,i)=>f.base64!==beforeFiles[i].base64).map(f=>f.path).sort();
if(JSON.stringify(diff)!==JSON.stringify(todo.map(f=>f.path).sort()))throw Error('non-candidate changes');
for(const [p,h] of Object.entries(cfg.deps)){
 const prior=lookup(beforeFiles,p),newRef=lookup(newFiles,p);
 if(prior.base64!==newRef.base64||(await gun(prior.base64)).hash!==h)throw Error('unchanged dependency hash mismatch '+p);
}
const afterWalk=await readReferences(newFiles);
if(beforeWalk.site.length!==2||afterWalk.site.length!==2)throw Error('the first-person module has more reference paths');
const verified=(w,html,eye)=>w.site.filter(e=>e.path==='/open-world.html'&&e.line===5&&e.uris.length===1&&e.uris[0]===html).length===1&&
 w.site.filter(e=>e.path==='/city2d.js'&&e.uris.length===1&&e.uris[0]===eye).length===1;
if(!verified(beforeWalk,cfg.references.htmlBefore,cfg.references.dynamicBefore)||!verified(afterWalk,cfg.references.htmlAfter,cfg.references.dynamicAfter))throw Error('cache chain mismatch');
const origin='https://isolated.invalid',a=new URL(cfg.references.htmlAfter,origin),b=new URL(cfg.references.dynamicAfter,a);
if(a.pathname!=='/world63-assets/city2d.js'||b.pathname!=='/world63-assets/city2d-perspective.js'||!a.search.endsWith(cfg.suffix)||!b.search.endsWith(cfg.suffix))throw Error('changed public route');
const rollback=[...todo].reverse().reduce((s,f)=>one(s,lookup(newFiles,f.path).mark,lookup(beforeFiles,f.path).mark),rewritten);
if(rollback!==original)throw Error('whole original bytes not restored');
return {release:cfg.version,deployment:cfg.deployment,artifact:{before:await sha(original),packaged:await sha(rewritten),rollback:await sha(rollback),beforeBytes:enc.encode(original).length,afterBytes:enc.encode(rewritten).length},
 assets:out,replacementPaths:diff,otherOriginalGzipMembers:beforeFiles.length-todo.length,
 referenceAudit:{before:beforeWalk,after:afterWalk,assetNames:allPaths,resolvedPath:[a.pathname,b.pathname],onlyOneCurrentChain:true,cacheSuffix:cfg.suffix,aliasesAbsent:'/city2d-first-person.js is not an embedded R136 world asset and has no literal world bundle reference'},
 htmlHunk:welcome,dynamicHunk:nested,transport:'Read-only management GET and in-memory exact CompressionStream/gzip decode; no request to a live page or published route; not browser caching acceptance.'};
}
