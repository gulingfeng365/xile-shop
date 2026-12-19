// Cloudflare authorized read-only deployment/source check. No game traffic or mutation.
async()=>{
const expected={"worker":"cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3","version":"27efe3b1-0af4-4424-87c1-084dc7b28824","parts":{"/city2d.css":{"sha":"49bcb0a94a2aed7650735b6a1f31ad29882d0f66884d207da42819f14136e8e1"},"/open-world.html":{"sha":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1","main":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98","css":"/world63-assets/city2d.css?v=w63owner2-bridge-walk"},"/city2d.js":{"sha":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4"},"/city2d-scene-condition.js":{"sha":"c802986735b09d6a1e66fa7a6607466de679447ea1fa28eb228f7a736dad5d0c"},"/city2d-perspective.js":{"sha":"b07b585966178d0ffc1128df28474f1be1f324d01540f2f4c6c3ed1d4c8f0d95"}},"oldMain":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98"}, changes=[{"path":"/city2d.css","before":".eye-level :is(#tools,#useItem,#surrender,#orderHud,#breath){z-index:4}","after":".eye-level :is(#tools,#useItem,#surrender,#orderHud,#breath){z-index:4}\n.eye-level > #world63Condition{z-index:2}","line":363},{"path":"/open-world.html","line":5,"before":"href=\"/world63-assets/city2d.css?v=w63owner2-bridge-walk\"","after":"href=\"/world63-assets/city2d.css?v=w63owner2-bridge-walk-r137-first-eye-vitals-layer-e83e77e\""}];
const prefix='/accounts/'+accountId+'/workers';
const [reply,traffic]=await Promise.all([
 cloudflare.request({method:'GET',path:prefix+'/workers/xile-world63-official/versions/'+expected.version,query:{include:'modules'}}),
 cloudflare.request({method:'GET',path:prefix+'/scripts/xile-world63-official/deployments'})
]);
const v=reply.result;
if(v?.id!==expected.version||v.modules?.length!==1||v.modules[0]?.name!=='worker.mjs')throw Error('immutable R137 Worker missing');
const decode=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)), enc=new TextEncoder(),dec=new TextDecoder();
const hex=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)), b=>b.toString(16).padStart(2,'0')).join('');
const bytes=decode(v.modules[0].content_base64), source=dec.decode(bytes);
const hash=await hex(bytes);if(hash!==expected.worker||await hex(enc.encode(source))!==hash)throw Error('immutable R137 Worker does not match exact archive');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('non-unique original marker');return s.replace(a,b);};
const member=(src,p)=>{const m=[...src.matchAll(new RegExp('["]'+p.replaceAll('.','\\.')+'["]\\s*:\\s*["]([A-Za-z0-9+/=]+)["]','g'))];if(m.length!==1)throw Error(p+' not a unique embedded asset');return m[0]};
const unzip=async payload=>new Uint8Array(await new Response(new Blob([decode(payload)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const zip=async s=>new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const meta=[],inverse=[];
let next=source;
for(const edit of changes){
 const part=member(source,edit.path), old=await unzip(part[1]);
 const beforeSHA=await hex(old); if(beforeSHA!==expected.parts[edit.path].sha)throw Error('immutable asset original not reconciled '+edit.path);
 const before=dec.decode(old),after=once(before,edit.before,edit.after);
 if(once(after,edit.after,edit.before)!==before)throw Error('text inverse '+edit.path);
 if(edit.path==='/open-world.html'){
  const nextMain=[...after.matchAll(/src="(\/world63-assets\/city2d\.js[^"]+)"/g)];
  if(nextMain.length!==1||nextMain[0][1]!==expected.oldMain||!expected.oldMain.endsWith('-intercity-e6e2d98'))throw Error('R137 map cache stamp modified');
  if(after.split(edit.after).length!==2||after.includes(edit.before))throw Error('CSS cache not unique');
 }
 const compressed=await zip(after);let chars='';for(const b of compressed)chars+=String.fromCharCode(b);
 const packed=btoa(chars), roundtrip=await unzip(packed);
 if(dec.decode(roundtrip)!==after)throw Error('gzip round trip '+edit.path);
 next=once(next,part[0],once(part[0],part[1],packed));
 inverse.push({path:edit.path,old:part[1],packed});
 meta.push({path:edit.path,line:before.slice(0,before.indexOf(edit.before)).split('\n').length,before:beforeSHA,after:await hex(roundtrip)});
}
const assets=s=>Array.from(s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g),m=>[m[1],m[2]]);
const orig=assets(source),cand=assets(next);
if(orig.length!==cand.length||orig.some(([path],i)=>path!==cand[i][0]))throw Error('embedded object shape changed');
const changed=orig.flatMap(([path,blob],i)=>blob===cand[i][1]?[]:[path]);
if(changed.length!==2||changes.some(edit=>!changed.includes(edit.path)))throw Error('unexpected assets changed');
const preserved={};
for(const p of ['/city2d.js','/city2d-scene-condition.js','/city2d-perspective.js']){
 const a=member(source,p)[1],b=member(next,p)[1],s=await hex(await unzip(a));
 if(a!==b||s!==expected.parts[p].sha)throw Error('unmodified runtime not exact '+p);
 preserved[p]=s;
}
let reverted=next;
for(const {old,packed} of [...inverse].reverse())reverted=once(reverted,packed,old);
if(reverted!==source)throw Error('original two gzip literals do not reverse Worker byte-for-byte');
const d=traffic?.result?.deployments?.[0];
return {immutableVersion:v.id,archiveSource:hash,runningAtCheck:{deployment:d?.id??null,versions:d?.versions??[]},candidate:await hex(enc.encode(next)),originalBytes:bytes.length,
 candidateBytes:enc.encode(next).length,reverted:await hex(enc.encode(reverted)),onlyChanged:changed,embeddedCount:orig.length,unchanged:orig.length-changed.length,assets:meta,
 preserved,unchangedE6ScriptURL:expected.oldMain,
 uniqueNewCssURL:changes[1].after.slice(6,-1),browser:'not tested; no deployment or game/account access'};
}
