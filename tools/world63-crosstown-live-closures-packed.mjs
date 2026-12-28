// #421: same-document crosstown reuse must check current public closure first.
const oldFast="  if(ride.serviceRevision===revision&&!ride.routeGroundProof&&!ride.routeGroundNeedsProof)return identity;\n";
const checked="  const routeGroundProof=checkedRouteGround(w,r,revision);\n";
const newFast="  // The same-document fast path may reuse static ground only, never\n  // dynamic closure state (which can change without a ground revision).\n"+oldFast;
const suffix="-live-closure-v1";
const paths=['/city2d-crosstown.js','/city2d.js','/open-world.html'];
const sourceKeys=['cross','city','shell'];
const enc=new TextEncoder();const dec=new TextDecoder('utf-8',{fatal:true});
const shaBytes=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
const shaText=s=>shaBytes(enc.encode(s));
const from64=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const to64=b=>{let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.slice(i,i+16384));return btoa(s)};
async function unpack(b){return dec.decode(await new Response(new Blob([from64(b)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
async function pack(s){return to64(new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()))}
function once(s,a,b){if(s.split(a).length!==2)throw Error('unique source anchor missing: '+a.slice(0,90));return s.replace(a,()=>b)}
function cache(s,re,reverse){const m=[...s.matchAll(re)];if(m.length!==1)throw Error('unique cache token expected');const old=m[0][2];if(reverse?!old.endsWith(suffix):old.includes(suffix))throw Error('unexpected cache token');return once(s,m[0][0],m[0][1]+(reverse?old.slice(0,-suffix.length):old+suffix)+m[0][3])}
export function patchCrosstownClosure(source,{reverse=false}={}){
 const guard='if(!Array.isArray(closures)||closures.some(c=>!c||![c.l,c.r,c.t,c.b].every(Number.isFinite)||';
 if(!source.includes(guard)||source.split(guard).length!==2)throw Error('closure guard drift');
 if(reverse){if(!(source.indexOf(guard)<source.indexOf(newFast)&&source.indexOf(newFast)<source.indexOf(checked)))throw Error('order drift');return once(once(source,newFast+checked,checked),'  // Event closures are time-varying and must not be hidden by the\n',oldFast+'  // Event closures are time-varying and must not be hidden by the\n')}
 if(!(source.indexOf(oldFast)<source.indexOf(guard)&&source.indexOf(guard)<source.indexOf(checked)))throw Error('order drift');return once(once(source,oldFast,''),checked,newFast+checked);
}
function assets(main){const m=new Map();for(const z of main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+\/=]+)"/g)){if(m.has(z[1]))throw Error('duplicate asset');m.set(z[1],{literal:z[0],b64:z[2]})}return m}
export function undoCrossClosure(main,undo){if(!Array.isArray(undo)||undo.length!==3||!paths.every(p=>undo.some(x=>x.path===p)))throw Error('bad inverse');let result=main;const m=assets(main);for(const p of undo){if(m.get(p.path)?.literal!==p.after)throw Error('rollback drift '+p.path);result=once(result,p.after,p.before)}return result}
export async function composeCrossClosure(main,{expectedMainSha,expectedAssetCount,expectedSourceHashes}){
 const mainSha=await shaText(main);if(!expectedMainSha||mainSha!==expectedMainSha)throw Error('main pin drift');const original=assets(main);
 if(original.size!==expectedAssetCount)throw Error('asset count drift');
 const src={};for(let i=0;i<paths.length;i++){const p=paths[i],a=original.get(p);if(!a)throw Error('asset absent '+p);src[sourceKeys[i]]=await unpack(a.b64);if(!expectedSourceHashes[p]||await shaText(src[sourceKeys[i]])!==expectedSourceHashes[p])throw Error('source drift '+p)}
 const cRe=/(\.\/city2d-crosstown\.js\?v=)([^']+)(')/g,hRe=/(\/world63-assets\/city2d\.js\?v=)([^"]+)(")/g;
 const next={cross:patchCrosstownClosure(src.cross),city:cache(src.city,cRe,false),shell:cache(src.shell,hRe,false)};
 if(patchCrosstownClosure(next.cross,{reverse:true})!==src.cross||cache(next.city,cRe,true)!==src.city||cache(next.shell,hRe,true)!==src.shell)throw Error('source inverse');
 let candidate=main;const changed=[],undo=[];
 for(let i=0;i<paths.length;i++){const p=paths[i],k=sourceKeys[i],a=original.get(p),b64=await pack(next[k]);if(await unpack(b64)!==next[k])throw Error('gzip roundtrip');const literal=once(a.literal,a.b64,b64);candidate=once(candidate,a.literal,literal);undo.push({path:p,before:a.literal,after:literal});changed.push({path:p,before:await shaText(src[k]),after:await shaText(next[k]),beforePacked:await shaBytes(from64(a.b64)),afterPacked:await shaBytes(from64(b64))})}
 const ca=assets(candidate),diff=[...original.keys()].filter(p=>original.get(p).literal!==ca.get(p)?.literal);if(ca.size!==original.size||[...ca.keys()].join('\n')!==[...original.keys()].join('\n')||diff.length!==3||!paths.every(p=>diff.includes(p)))throw Error('unexpected diff');
 if(undoCrossClosure(candidate,undo)!==main)throw Error('main inverse');
 return {main:candidate,undo,proof:{mainSha,candidate:await shaText(candidate),assets:original.size,unchanged:original.size-3,changed,inverse:true}};
}
