// Pure R838 local collision-feedback episode candidate, no formal writes.
const patches={
  "traffic": [
    [
      "export function createRoadContactEpisodes(){\n const touching=new Set();\n const key=b=>b?.route?JSON.stringify([b.kind,b.route]):b?.id!=null?JSON.stringify([b.kind,b.id]):null;\n return {\n  reset:()=>touching.clear(),\n  observe(mover,bodies){\n   if(!touching.size||!mover)return;\n   const separated={...mover,halfLength:mover.halfLength+6,halfWidth:mover.halfWidth+6};\n   for(const body of bodies){\n    const k=key(body);\n    if(touching.has(k)&&!stationaryRoadOverlap(separated,body))touching.delete(k);\n   }\n  },\n  enter(body){\n   const k=key(body);\n   if(!k)return null;\n   if(touching.has(k)||touching.size>=64)return false;\n   touching.add(k);return true\n  }\n }\n}",
      "export function createRoadContactEpisodes(){\n const touching=new Map();\n const key=b=>b?.route?JSON.stringify([b.kind,b.route]):b?.id!=null?JSON.stringify([b.kind,b.id]):null;\n const pose=b=>b&&[b.x,b.y,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>=0&&b.halfWidth>=0?\n  {x:b.x,y:b.y,radius:Math.hypot(b.halfLength,b.halfWidth)}:null;\n return {\n  reset:()=>touching.clear(),\n  observe(mover,bodies){\n   if(!touching.size||!mover)return;\n   const separated={...mover,halfLength:mover.halfLength+6,halfWidth:mover.halfWidth+6},seen=new Set();\n   for(const body of bodies){\n    const k=key(body);\n    if(!touching.has(k))continue;\n    seen.add(k);\n    if(!stationaryRoadOverlap(separated,body))touching.delete(k);\n    else if(pose(body))touching.set(k,pose(body));\n   }\n   // A missing render sample alone never re-arms a cue. If the driver\n   // has actually travelled well beyond that last observed local body,\n   // however, it no longer belongs to this local contact episode.\n   const here=pose(mover);\n   if(here)for(const [k,last] of touching){\n    if(!seen.has(k)&&last&&Math.hypot(here.x-last.x,here.y-last.y)>here.radius+last.radius+600)touching.delete(k);\n   }\n  },\n  enter(body){\n   const k=key(body);\n   if(!k)return null;\n   if(touching.has(k)||touching.size>=64)return false;\n   touching.set(k,pose(body));return true\n  }\n }\n}"
    ]
  ],
  "city": []
};
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838ContactEpisodePin={
 "mainSha": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
 "assetCount": 266,
 "assets": {
  "/city2d-traffic.js": "71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f",
  "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
  "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719"
 }
};
export async function composeR838ContactEpisode(main,pin=r838ContactEpisodePin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 let next=main;const pairs=[],assets={};
 for(const path of ['/city2d-traffic.js','/city2d.js','/open-world.html']){
  const entries=at.filter(x=>x[1]===path);if(entries.length!==1)throw Error(path);const a=entries[0];
  const t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(t)!==pin.assets[path])throw Error('asset baseline mismatch '+path);let n=t;
  if(path!='/open-world.html'){
   for(const [x,y]of patches[path==='/city2d-traffic.js'?'traffic':'city']){if(n.split(x).length!==2)throw Error('anchor '+x.slice(0,70));n=n.replace(x,y)}
   if(path==='/city2d.js'){const r=/city2d-traffic\.js\?v=[^'"]+/g;if([...n.matchAll(r)].length!==1)throw Error('traffic ref');n=n.replace(r,x=>x+'-r838-contact-episode')}
  }else{const r=/\/world63-assets\/city2d\.js\?v=[^"']+/g;if([...n.matchAll(r)].length!==1)throw Error('shell ref');n=n.replace(r,x=>x+'-r838-contact-episode')}
  const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';
  for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));
  const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot');next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[path]={before:await sha(t),after:await sha(n)};
 }
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse mismatch');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets}};
}