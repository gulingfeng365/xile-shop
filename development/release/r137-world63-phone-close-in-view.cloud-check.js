async () => {
const spec={"version":"27efe3b1-0af4-4424-87c1-084dc7b28824","deployment":"85ff505e-c678-416e-9c90-ee28110fbe23","sha256":"cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3","unchangedMap":"c9c7a55ea469d3fdeba540a20bebb40dbf1b9b246f064d73fbfebd7a4163c6e4","unchangedPocket":"a3f7e8684851528dc84ad7a8b46eae539c4ca7c379c00f043e8ff74d4e40e32f","hunks":[{"path":"/city2d.css","old":"#world63PolicePanel a{display:inline-flex;align-items:center}","next":"#world63PolicePanel a{display:inline-flex;align-items:center}\n\n@media (max-height:480px){\n body[data-world63-owner-play] #streetPhoneDialog[open]:has(> #world63PolicePanel){\n  display:flex;flex-direction:column;overflow:hidden\n }\n body[data-world63-owner-play] #streetPhoneDialog[open]:has(> #world63PolicePanel)>form[method=\"dialog\"]{\n  position:sticky;inset-block-start:0;flex:none\n }\n body[data-world63-owner-play] #streetPhoneDialog[open]:has(> #world63PolicePanel)>form[method=\"dialog\"]>button{\n  margin-block-start:0\n }\n body[data-world63-owner-play] #streetPhoneDialog[open]>#world63PolicePanel{\n  min-block-size:0;overflow-y:auto\n }\n}","sha256":"49bcb0a94a2aed7650735b6a1f31ad29882d0f66884d207da42819f14136e8e1"},{"path":"/open-world.html","old":"/world63-assets/city2d.css?v=w63owner2-bridge-walk\">","next":"/world63-assets/city2d.css?v=w63owner2-bridge-walk-r137-phone-close-in-view-v1\">","sha256":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1"}]};
const insist=(v,m)=>{if(!v)throw Error(m)};
const row=await cloudflare.request({method:'GET',path:'/accounts/'+accountId+'/workers/workers/xile-world63-official/versions/'+spec.version,query:{include:'modules'}});
insist(row.result.id===spec.version&&row.result.modules.length===1&&row.result.modules[0].name==='worker.mjs','immutable worker');
const dec=new TextDecoder(),enc=new TextEncoder(),b64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const hash=async(s)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s))).map(x=>x.toString(16).padStart(2,'0')).join('');
const deczip=async s=>await new Response(new Blob([b64(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const zip=async s=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());return btoa(Array.from(a,c=>String.fromCharCode(c)).join(''))};
const w=dec.decode(b64(row.result.modules[0].content_base64));insist(await hash(w)===spec.sha256,'different worker');
const all=s=>new Map([...s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],{raw:m[0],gz:m[2]}]));
const old=all(w),report=[];let next=w;const trips=[];
const count=(s,needle)=>s.split(needle).length-1;
for(const h of spec.hunks){
 const a=old.get(h.path);insist(a&&count(w,a.raw)===1,'asset '+h.path);
 const orig=await deczip(a.gz);insist(await hash(orig)===h.sha256&&count(orig,h.old)===1,'before '+h.path);
 const changed=orig.replace(h.old,h.next);
 insist(count(changed,h.next)===1&&changed.replace(h.next,h.old)===orig,'text inverse '+h.path);
 if(h.path==='/open-world.html'){
  const script=/<script type="module" src="[^"]+"><\/script>/;
  const tag=orig.match(script)?.[0];insist(tag&&tag.includes('-intercity-e6e2d98')&&tag===changed.match(script)?.[0],'E6 hash unchanged');
  const close=orig.split('\n').find(s=>s.includes('id="streetPhoneDialog"'));insist(close&&changed.includes(close),'close form unchanged');
 }
 const gz=await zip(changed);insist(await deczip(gz)===changed,'gzip roundtrip '+h.path);const repl=a.raw.replace(a.gz,gz);
 next=next.replace(a.raw,repl);trips.push([repl,a.raw]);report.push({path:h.path,old:await hash(orig),new:await hash(changed),oneAnchor:true,byteExactTextRollback:true});
}
const after=all(next),changes=[...old].filter(([p,x])=>x.gz!==after.get(p)?.gz).map(([p])=>p);
insist(after.size===old.size&&changes.length===2&&spec.hunks.every(h=>changes.includes(h.path)),'foreign asset changed');
insist(await hash(await deczip(after.get('/city2d.js').gz))===spec.unchangedMap,'map changed');
insist(await hash(await deczip(after.get('/city2d-pocket.js').gz))===spec.unchangedPocket,'pocket changed');
let inverse=next;for(const [to,from] of trips){insist(count(inverse,to)===1,'one restore');inverse=inverse.replace(to,from)}
insist(inverse===w,'whole inverse');
return {version:spec.version,original:spec.sha256,new:await hash(next),rollback:await hash(inverse),nAssets:after.size,unchanged:after.size-2,report,unchangedMap:spec.unchangedMap,unchangedPocket:spec.unchangedPocket,changedHeadLinksOnly:true,sentRequests:0};
}
