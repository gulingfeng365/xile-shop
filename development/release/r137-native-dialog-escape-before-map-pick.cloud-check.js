async()=>{
const s={"version":"27efe3b1-0af4-4424-87c1-084dc7b28824","deployment":"85ff505e-c678-416e-9c90-ee28110fbe23","sha256":"cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3","pocket":"a3f7e8684851528dc84ad7a8b46eae539c4ca7c379c00f043e8ff74d4e40e32f","css":"49bcb0a94a2aed7650735b6a1f31ad29882d0f66884d207da42819f14136e8e1","hunks":[{"path":"/city2d.js","before":"  if(pickingDestination&&e.code==='Escape'){\n   if($('inventory').open)return; // Let the native dialog close before handling map selection.\n   e.preventDefault();pickingDestination=false;openDestinationFinder();return\n  }","after":"  if(pickingDestination&&e.code==='Escape'){\n   if($('inventory').open||$('streetPhoneDialog')?.open||talk?.open)return; // Let the native dialog close before handling map selection.\n   e.preventDefault();pickingDestination=false;openDestinationFinder();return\n  }","sha":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4"},{"path":"/open-world.html","before":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98\">","after":"/world63-assets/city2d.js?v=w63owner2-bridge-walk-c4086f1-dayjob-unit-preview-053876b-federal-market-card-db0e20e-intercity-e6e2d98-r137-native-dialog-escape-v1\">","sha":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1"}]},require=(ok,s)=>{if(!ok)throw Error(s)};
const row=await cloudflare.request({method:'GET',path:'/accounts/'+accountId+'/workers/workers/xile-world63-official/versions/'+s.version,query:{include:'modules'}});
require(row.result.id===s.version&&row.result.modules.length===1&&row.result.modules[0].name==='worker.mjs','immutable source');
const td=new TextDecoder(),te=new TextEncoder(),raw=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const w=td.decode(raw(row.result.modules[0].content_base64));
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(v)))).map(n=>n.toString(16).padStart(2,'0')).join('');
require(await hash(w)===s.sha256,'baseline changed');
const parse=s=>new Map([...s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],{decl:m[0],gz:m[2]}]));
const gun=async s=>await new Response(new Blob([raw(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const zip=async s=>btoa(Array.from(new Uint8Array(await new Response(new Blob([te.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()),x=>String.fromCharCode(x)).join(''));
const once=(text,needle)=>text.split(needle).length===2;
const a=parse(w),hunks=[],inverse=[];let next=w;
for(const h of s.hunks){
 const e=a.get(h.path);require(e&&once(w,e.decl),'literal '+h.path);
 const content=await gun(e.gz);require(once(content,h.before)&&await hash(content)===h.sha,'original '+h.path);
 const newContent=content.replace(h.before,h.after);
 require(once(newContent,h.after)&&newContent.replace(h.after,h.before)===content,'asset reversibility '+h.path);
 if(h.path==='/open-world.html'){
  const css='<link rel="stylesheet" href="/world63-assets/city2d.css?v=w63owner2-bridge-walk">';
  require(once(content,css)&&once(newContent,css),'style pointer unchanged');
 }
 const comp=await zip(newContent);require(await gun(comp)===newContent,'gzip '+h.path);
 const replacement=e.decl.replace(e.gz,comp);
 next=next.replace(e.decl,replacement);inverse.push([replacement,e.decl]);
 hunks.push({path:h.path,old:await hash(content),new:await hash(newContent),uniqueAnchor:true});
}
const b=parse(next),delta=[...a].filter(([key,value])=>value.gz!==b.get(key)?.gz).map(([key])=>key);
require(b.size===a.size&&delta.length===2&&s.hunks.every(h=>delta.includes(h.path)),'foreign assets changed');
require(await hash(await gun(b.get('/city2d-pocket.js').gz))===s.pocket,'phone code changed');
require(await hash(await gun(b.get('/city2d.css').gz))===s.css,'phone CSS not independent');
let rollback=next;for(const [n,o] of inverse){require(once(rollback,n),'reverse literal');rollback=rollback.replace(n,o)}require(rollback===w,'whole rollback');
return {base:s.version,worker:await hash(next),rollback:await hash(rollback),assetCount:b.size,untouched:b.size-2,hunks,cssUnchanged:s.css,phoneModuleUnchanged:s.pocket};}
