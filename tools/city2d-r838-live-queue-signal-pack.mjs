// Pure exact R838 packed source transform; no production writes.
const patches={
 "traffic": [
  [
   " return function apply(cars,rules,time,world,track=()=>false){",
   " return function apply(cars,rules,time,world,track=()=>false,resolveRule=()=>null){"
  ],
  [
   "  for(const {node,lights,mode} of rules.values()){\n   if(mode!=='自动'||queues.has(node.key))visible.set(node.key,{node,lights})\n  }",
   "  for(const [tile,{node,lights,mode}] of rules){\n   if(mode!=='自动'||queues.has(node.key))visible.set(node.key,{tile,node,lights})\n  }"
  ],
  [
   "   if(prior&&lanes.some(lane=>lane.some(e=>!e.car.bus&&e.pose&&track(e.pose))))visible.set(key,prior);\n   else{queues.delete(key);priorRules.delete(key)}",
   "   if(prior&&lanes.some(lane=>lane.some(e=>!e.car.bus&&e.pose&&track(e.pose)))){\n    // The approach is still visible, even if its signal tile left this\n    // paint set. An old red/green is not a current signal instruction.\n    const fresh=typeof resolveRule==='function'?resolveRule(prior.node):null;\n    const rule=Array.isArray(fresh?.lights)&&fresh.lights.length===2&&fresh.lights.every(v=>[0,1,2].includes(v))?\n     fresh:{mode:'等待同步',lights:[0,0]};\n    visible.set(key,{tile:prior.tile,node:prior.node,lights:rule.lights});\n    // The downstream physical entry guard must receive the same current\n    // instruction for this retained approach, not lose the offscreen node.\n    if(prior.tile)rules.set(prior.tile,{...rule,node:prior.node});\n   }else{queues.delete(key);priorRules.delete(key)}"
  ],
  [
   "   const {node,lights}=visible.get(key);\n   priorRules.set(key,{node,lights});",
   "   const {tile,node,lights}=visible.get(key);\n   priorRules.set(key,{tile,node,lights});"
  ]
 ],
 "city": [
  [
   "   const scheduled=responseTraffic(manageQueues(traffic,rules,ambientTime??streetTime,world,\n    world63OwnerPlay?watchedRoadCar:undefined),scenes,closures);",
   "   const scheduled=responseTraffic(manageQueues(traffic,rules,ambientTime??streetTime,world,\n    world63OwnerPlay?watchedRoadCar:undefined,node=>streetInstruction(node,streetEventsNow,roadTime)),scenes,closures);"
  ]
 ]
};
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838LiveQueueSignalPin={
 "mainSha": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
 "assetCount": 266,
 "assets": {
  "/city2d-traffic.js": "71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f",
  "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
  "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719"
 }
};
export async function composeR838LiveQueueSignal(main,pin=r838LiveQueueSignalPin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 let next=main;const pairs=[],assets={};
 for(const path of ['/city2d-traffic.js','/city2d.js','/open-world.html']){
  const entries=at.filter(x=>x[1]===path);if(entries.length!==1)throw Error(path);const a=entries[0];
  const t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(t)!==pin.assets[path])throw Error('asset baseline mismatch '+path);let n=t;
  if(path!='/open-world.html'){
   for(const [x,y]of patches[path==='/city2d-traffic.js'?'traffic':'city']){if(n.split(x).length!==2)throw Error('anchor '+x.slice(0,70));n=n.replace(x,y)}
   if(path==='/city2d.js'){const r=/city2d-traffic\.js\?v=[^'"]+/g;if([...n.matchAll(r)].length!==1)throw Error('traffic ref');n=n.replace(r,x=>x+'-r838-live-queue-signal')}
  }else{const r=/\/world63-assets\/city2d\.js\?v=[^"']+/g;if([...n.matchAll(r)].length!==1)throw Error('shell ref');n=n.replace(r,x=>x+'-r838-live-queue-signal')}
  const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';
  for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));
  const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot');next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[path]={before:await sha(t),after:await sha(n)};
 }
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse mismatch');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets}};
}