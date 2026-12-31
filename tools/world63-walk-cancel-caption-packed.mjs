// Presentation-only cancellation fix, one exact click-handler slot. No movement or persistence writes.
const old=" if(waypoint?.transit){\n  if(!cancelAutoTrip())transitGuide?.cancel();\n }else setWaypoint(null);\n if(focused&&$('bearing').hidden)canvas.focus({preventScroll:true});\n};\nfunction compass(){";
const replacement=" if(waypoint?.transit){\n  const previousWalkCopy=waypoint.mode==='步行'?journeyStatus.textContent:'';\n  if(!cancelAutoTrip()&&transitGuide?.cancel()&&previousWalkCopy&&!waypoint&&$('status').textContent===previousWalkCopy)\n   tell('已取消步行导航，可继续手动操作。');\n }else setWaypoint(null);\n if(focused&&$('bearing').hidden)canvas.focus({preventScroll:true});\n};\nfunction compass(){";
const marker='walk-cancel-caption-v1';
const cityName='/city2d.js',shellName='/open-world.html',guideName='/city2d-journey-guide.js';
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
export const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
function assert(x,why){if(!x)throw Error(why)}
function once(s,a,b){assert(s.includes(a)&&s.indexOf(a)===s.lastIndexOf(a),'unique slot drift');return s.replace(a,b)}
export function patchWalkCancelCaption(city){assert(!city.includes(replacement),'already patched');return once(city,old,replacement)}
export function undoWalkCancelCaption(city){return once(city,replacement,old)}
const dec=async s=>new TextDecoder().decode(await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const enc=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let out='';for(let i=0;i<b.length;i+=8192)out+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(out)};
const scriptRef=s=>{const hits=[...s.matchAll(/src="(\/world63-assets\/city2d\.js\?v=[^"]+)"/g)];assert(hits.length===1,'shell script reference drift');return hits[0][1]};
export async function composeWalkCancelCaption(parts,pin){
 assert(parts instanceof Map&&parts.size===pin.moduleCount,'module count drift');const before=parts.get('worker.js');assert(typeof before==='string'&&await sha(before)===pin.mainSha,'main pin drift');
 const assets=new Map([...before.matchAll(pat)].map(m=>[m[1],m[2]]));assert(assets.size===pin.assetCount,'asset count drift');
 const oldCity=await dec(assets.get(cityName)),oldShell=await dec(assets.get(shellName)),guide=await dec(assets.get(guideName));assert(await sha(oldCity)===pin.citySha&&await sha(oldShell)===pin.shellSha&&await sha(guide)===pin.guideSha,'asset pin drift');
 const ref=scriptRef(oldShell);assert(!ref.includes(marker),'shell already patched');
 const city=patchWalkCancelCaption(oldCity),shell=once(oldShell,ref,ref+'-'+marker);
 const changes=[{name:cityName,before:assets.get(cityName),after:await enc(city),oldSha:pin.citySha,newSha:await sha(city)},{name:shellName,before:assets.get(shellName),after:await enc(shell),oldSha:pin.shellSha,newSha:await sha(shell)}];
 let main=before;for(const c of changes)main=once(main,JSON.stringify(c.name)+':'+JSON.stringify(c.before),JSON.stringify(c.name)+':'+JSON.stringify(c.after));
 const next=new Map(parts);next.set('worker.js',main);const inverse=undoWalkCancelPacked(next,changes);
 assert(undoWalkCancelCaption(city)===oldCity&&once(shell,ref+'-'+marker,ref)===oldShell&&[...parts].every(([n,s])=>inverse.get(n)===s),'exact inverse drift');
 const nowAssets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));
 assert(nowAssets.size===assets.size&&[...assets].every(([n,b])=>n===cityName||n===shellName||nowAssets.get(n)===b),'unrelated asset drift');
 return {next,changes,proof:{mother:pin.mainSha,candidate:await sha(main),inverse:await sha(inverse.get('worker.js')),changed:changes.map(({name,oldSha,newSha})=>({name,oldSha,newSha})),unchangedAssets:assets.size-2,unchangedModules:parts.size-1,guideSha:pin.guideSha}}
}
export function undoWalkCancelPacked(parts,changes){const next=new Map(parts);let main=next.get('worker.js');for(const c of [...changes].reverse())main=once(main,JSON.stringify(c.name)+':'+JSON.stringify(c.after),JSON.stringify(c.name)+':'+JSON.stringify(c.before));next.set('worker.js',main);return next}
