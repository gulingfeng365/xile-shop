// Read-only Cloudflare exact version and in-memory patch verification. Does not publish.
async()=>{
const config=[{"path":"/city2d-scene-condition.js","sha":"c802986735b09d6a1e66fa7a6607466de679447ea1fa28eb228f7a736dad5d0c","hunk":{"before":"   if(meter.value!==value)meter.value=value;\n   if(count&&count.textContent!==text)count.textContent=text;","after":"   if(meter.value!==value)meter.value=value;\n   if(count&&count.textContent!==text)count.textContent=text;\n   if(key==='health'||key==='shield'){\n    // Keep the absolute readout available to screen readers that format meters as percentages.\n    const spoken=bar?'当前 '+bar.value+'，满值 '+bar.max:null;\n    if(meter.getAttribute('aria-valuetext')!==spoken){\n     if(spoken===null)meter.removeAttribute('aria-valuetext');\n     else meter.setAttribute('aria-valuetext',spoken);\n    }\n   }","line":29}},{"path":"/city2d.js","sha":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4","hunk":{"before":"'./city2d-scene-condition.js?v=w63owner2-bridge-walk'","after":"'./city2d-scene-condition.js?v=w63owner2-bridge-walk-r137-vital-absolute-read-v1'","line":91}},{"path":"/open-world.html","sha":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1","hunk":{"before":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98\"","after":"src=\"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98-r137-vital-absolute-read-v1\"","line":5}}],pin={"version":"27efe3b1-0af4-4424-87c1-084dc7b28824","sha":"cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3","script":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98"};
const a='/accounts/'+accountId+'/workers', [r,traffic]=await Promise.all([
 cloudflare.request({method:'GET',path:a+'/workers/xile-world63-official/versions/'+pin.version,query:{include:'modules'}}),
 cloudflare.request({method:'GET',path:a+'/scripts/xile-world63-official/deployments'})
]);
const v=r.result;if(v?.id!==pin.version||v.modules?.length!==1||v.modules[0].name!=='worker.mjs')throw Error('wrong pinned immutable version');
const d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),enc=new TextEncoder(),dec=new TextDecoder();
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),c=>c.toString(16).padStart(2,'0')).join('');
const original=d(v.modules[0].content_base64),worker=dec.decode(original);
if(await sha(original)!==pin.sha||await sha(enc.encode(worker))!==pin.sha)throw Error('wrong immutable SHA');
const assets=s=>Array.from(s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g),m=>[m[1],m[2]]);
const get=(s,name)=>{const m=assets(s).filter(([p])=>p===name);if(m.length!==1)throw Error('unique source missing '+name);return m[0][1]};
const un=async x=>new Uint8Array(await new Response(new Blob([d(x)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const zip=async s=>new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique exact anchor '+a.slice(0,100));return s.replace(a,b);};
const undo=[],proof=[],contrast={};let changed=worker;
for(const x of config){
 const packed=get(worker,x.path),orig=await un(packed),before=dec.decode(orig);
 if(await sha(orig)!==x.sha)throw Error('wrong pinned static asset '+x.path);
 const after=once(before,x.hunk.before,x.hunk.after);
 if(once(after,x.hunk.after,x.hunk.before)!==before)throw Error('failed textual rollback');
 if(x.path==='/city2d-scene-condition.js'){contrast.base=before;contrast.candidate=after;}
 if(x.path==='/open-world.html'){
  contrast.markup=before.match(/<section hidden id="world63Condition"[\s\S]*?<\/section>/)?.[0];
  if(!contrast.markup||!after.includes(contrast.markup)||!pin.script.endsWith('-intercity-e6e2d98'))throw Error('existing user-visible markup or E6 absent');
 }
 const z=await zip(after);let payload='';for(const c of z)payload+=String.fromCharCode(c);payload=btoa(payload);
 const verified=await un(payload);if(dec.decode(verified)!==after)throw Error('gz round trip '+x.path);
 changed=once(changed,packed,payload);undo.push({packed,payload});
 proof.push({path:x.path,original:x.sha,candidate:await sha(verified),line:1+before.slice(0,before.indexOf(x.hunk.before)).split('\n').length-1});
}
const b=assets(worker),c=assets(changed),only=b.flatMap(([p,g],i)=>g!==c[i]?.[1]?[p]:[]);
if(b.length!==c.length||b.some(([p],i)=>c[i][0]!==p)||only.length!==3||config.some(x=>!only.includes(x.path)))throw Error('changed asset set differs');
let reverse=changed;for(const h of [...undo].reverse())reverse=once(reverse,h.payload,h.packed);if(reverse!==worker)throw Error('whole bundle not recovered');
const linked=[];
for(const [name,value] of b){
 if(!name.endsWith('.js')||name==='/city2d-scene-condition.js')continue;
 const t=dec.decode(await un(value));
 const found=t.split('\n').filter(l=>/import |from /.test(l)&&l.includes('city2d-scene-condition.js'));
 if(found.length)linked.push({name,canonicalAssetPreserved:name==='/city2d.js'||get(changed,name)===value,imports:found});
}
const t=traffic.result?.deployments?.[0];
return {version:pin.version,traffic:{deployment:t?.id,versions:t?.versions},original:pin.sha,candidate:await sha(enc.encode(changed)),reverted:await sha(enc.encode(reverse)),proof,only,untouched:b.length-only.length,linked,contrast};
}
