// Read-only immutable source check. No login, gameplay or deployment.
async()=>{
const pin={"version":"27efe3b1-0af4-4424-87c1-084dc7b28824","worker":"cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3"},plan=[{"path":"/city2d.css","before":"body[data-world63-map-loading] :is(#routeCard,.directions,#play,#keys){visibility:hidden;pointer-events:none}","after":"body[data-world63-map-loading] :is(#routeCard,.directions,#play,#keys,#errand){visibility:hidden;pointer-events:none}","line":614,"sha":"49bcb0a94a2aed7650735b6a1f31ad29882d0f66884d207da42819f14136e8e1"},{"path":"/open-world.html","before":"href=\"/world63-assets/city2d.css?v=w63owner2-bridge-walk\"","after":"href=\"/world63-assets/city2d.css?v=w63owner2-bridge-walk-r137-errand-loading-mask-v1\"","line":5,"sha":"54b194eae45624b23634b35e5199cc40dcce1eeab9f51a70b72e495f93c17da1"}];
const p='/accounts/'+accountId+'/workers',r=await cloudflare.request({method:'GET',path:p+'/workers/xile-world63-official/versions/'+pin.version,query:{include:'modules'}});
const v=r.result;if(v?.id!==pin.version||v.modules?.length!==1||v.modules[0].name!=='worker.mjs')throw Error('wrong immutable module');
const dec=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),txt=new TextDecoder(),enc=new TextEncoder();
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),c=>c.toString(16).padStart(2,'0')).join('');
const bytes=dec(v.modules[0].content_base64),worker=txt.decode(bytes);
if(await sha(bytes)!==pin.worker||await sha(enc.encode(worker))!==pin.worker)throw Error('wrong R137 archive');
const list=s=>Array.from(s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g),m=>[m[1],m[2]]);
const pick=(s,p)=>{const m=list(s).filter(([n])=>n===p);if(m.length!==1)throw Error(p);return m[0][1]};
const unzip=async v=>new Uint8Array(await new Response(new Blob([dec(v)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const zip=async s=>new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique '+a);return s.replace(a,b)};
let candidate=worker;const hashes=[],inverse=[],sources={};
for(const x of plan){
 const gzip=pick(worker,x.path),old=await unzip(gzip);
 if(await sha(old)!==x.sha)throw Error('wrong embedded asset');
 const orig=txt.decode(old),next=once(orig,x.before,x.after);
 if(once(next,x.after,x.before)!==orig)throw Error('bad inverse');
 if(x.path==='/open-world.html'){
  const pattern=/src="(\/world63-assets\/city2d\.js[^"]+)"/;
  if(!orig.match(pattern)?.[1].endsWith('-intercity-e6e2d98')||orig.match(pattern)[1]!==next.match(pattern)?.[1])throw Error('E6 tag lost');
  const start=orig.indexOf('<section hidden id="errand"');const worldEnd=orig.lastIndexOf('</section>',start);
  if(start<0||worldEnd<0||orig.indexOf('<section id="play"',start)<0)throw Error('fixture source not proven');
  sources.html=orig.slice(worldEnd,start+orig.slice(start).indexOf('</section>')+10);
 }
 const z=await zip(next);let raw='';for(const c of z)raw+=String.fromCharCode(c);const gz=btoa(raw);
 const round=await unzip(gz);if(txt.decode(round)!==next)throw Error('bad gzip');
 hashes.push({path:x.path,before:x.sha,after:await sha(round),line:orig.slice(0,orig.indexOf(x.before)).split('\n').length});
 candidate=once(candidate,gzip,gz);inverse.push({gzip,gz});
}
const old=list(worker),now=list(candidate);const touched=old.flatMap(([p,g],i)=>g!==now[i]?.[1]?[p]:[]);
if(old.length!==now.length||old.some(([p],i)=>now[i][0]!==p)||touched.length!==2||plan.some(x=>!touched.includes(x.path)))throw Error('more than the intended assets');
let restored=candidate;for(const {gzip,gz} of inverse.reverse())restored=once(restored,gz,gzip);
if(restored!==worker)throw Error('whole Worker reverse');
for(const p of ['/city2d.js','/city2d-trades.js','/city2d-jobs.js']){
 const p0=pick(worker,p);if(p0!==pick(candidate,p))throw Error('other JS changed');
 const a=await unzip(p0),s=txt.decode(a);sources[p]={sha:await sha(a)};
 if(p==='/city2d-trades.js')sources.trades=s;
 if(p==='/city2d-jobs.js'){const i=s.indexOf('export const industries='); const j=s.indexOf('\nexport ',i+21);
 if(i<0||j<0)throw Error('original job catalog bounds');sources.industries=s.slice(i,j);}
}
return {version:pin.version,before:pin.worker,candidate:await sha(enc.encode(candidate)),reverted:await sha(enc.encode(restored)),unchanged:old.length-2,hashes,sources,mask:{before:plan[0].before,after:plan[0].after}};
}
