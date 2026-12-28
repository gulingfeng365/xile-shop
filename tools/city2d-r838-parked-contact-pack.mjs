// Pure exact R838 packed source change; no production writes.
const old=" roadContactEpisodes.observe(from,roadBodies);\n roadContactEpisodes.observe(from,roadWalkers);\n return roadVehicleContact(roadBodies,from,to,{ignoreSelfParked:true})||roadVehicleContact(roadWalkers,from,to)",replacement=" // A parked NPC or recovery vehicle is still a real road body. Exclude\n // only the already driven vehicle's own previous paint, by its exact key.\n const ownDepot=car&&typeof drivingRegistered==='string'&&drivingRegistered||null;\n const ownStreet=car&&!ownDepot&&hijackedCar&&!hijackedCar.parked&&\n  typeof hijackedCar.route==='string'&&hijackedCar.route||null;\n const others=roadBodies.filter(body=>!(body?.kind==='car'&&(\n  ownDepot&&body.depotKey===ownDepot||ownStreet&&body.route===ownStreet)));\n roadContactEpisodes.observe(from,others);\n roadContactEpisodes.observe(from,roadWalkers);\n return roadVehicleContact(others,from,to)||roadVehicleContact(roadWalkers,from,to)";
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838ParkedContactPin={
 "mainSha": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
 "assetCount": 266,
 "assets": {
  "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
  "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719"
 }
};
export async function composeR838ParkedContact(main,pin=r838ParkedContactPin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 let next=main;const pairs=[],assets={};
 for(const path of ['/city2d.js','/open-world.html']){
  const entries=at.filter(x=>x[1]===path);if(entries.length!==1)throw Error(path);const a=entries[0];
  const t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(t)!==pin.assets[path])throw Error('asset baseline mismatch '+path);let n=t;
  if(path==='/city2d.js'){if(n.split(old).length!==2)throw Error('carContactAt anchor');n=n.replace(old,replacement)}
  else{const r=/\/world63-assets\/city2d\.js\?v=[^"']+/g;if([...n.matchAll(r)].length!==1)throw Error('shell ref');n=n.replace(r,x=>x+'-r838-parked-contact')}
  const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';
  for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));
  const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot');next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[path]={before:await sha(t),after:await sha(n)};
 }
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse mismatch');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets}};
}