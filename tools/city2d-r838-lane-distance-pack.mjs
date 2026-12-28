// Pure exact R838 packed source transform; no production writes.
const changes=[
 [
  "      const [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];",
  "      const [dx,dy]=world63OwnerPlay\n       ?driveSurface(road,x,y)==='paved'?laneStepWithinDistance(stepX,stepY,\n        (a,b)=>followLane(road,x-road.x,y-road.y,a,b)):[stepX,stepY]\n       :followLane(road,x-road.x,y-road.y,stepX,stepY);"
 ],
 [
  "import {streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference} from './city2d-steering.js?v=w63-r310-auto-transmission-v1-r834-user-ui-e8005066b65e';",
  "import {streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference,laneStepWithinDistance} from './city2d-steering.js?v=w63-r310-auto-transmission-v1-r834-user-ui-e8005066b65e-r838-lane-distance';"
 ]
],helper="\n// The planar speed integrator grants a distance, not a longitudinal\n// coordinate plus a free lateral shift. Re-sample the existing lane assist\n// at a shorter input distance on a bend/taper; preserve its same road path.\n// Straight, off-lane, and already within-budget moves take the fast path.\nexport function laneStepWithinDistance(dx,dy,sample){\n const budget=Math.hypot(dx,dy);\n if(!Number.isFinite(budget)||budget===0)return [0,0];\n const direct=[dx,dy],valid=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);\n const full=sample(dx,dy);\n if(!valid(full))return direct; // only normal static/dynamic checks may allow this move\n const length=Math.hypot(...full);\n if(length<=budget+1e-9)return full;\n const tolerance=Math.min(.0005,budget*.0001),under=1-5e-5;\n let lo=0,hi=1,best=[0,0],f=budget/length*under;\n // First proportional trial is nearly exact on a smooth taper. Bound\n // subsequent trials; never accept an overshooting/invalid projection.\n for(let i=0;i<12;i++){\n  const p=sample(dx*f,dy*f),len=valid(p)?Math.hypot(...p):Infinity;\n  if(len<=budget+1e-9){lo=f;best=p;if(budget-len<tolerance)return best}\n  else hi=f;\n  if(hi-lo<1e-6)break;\n  const refine=Number.isFinite(len)&&len>0?f*budget/len*under:NaN;\n  f=i<4&&refine>lo+1e-7&&refine<hi-1e-7?refine:(lo+hi)/2;\n }\n return Math.hypot(...best)>0?best:direct;\n}\n";
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838LaneDistancePin={
 "mainSha": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
 "assetCount": 266,
 "assets": {
  "/city2d-steering.js": "e8005066b65eaa6a5b4557acf6e5a6bbad58242bf58a83488893b64c0e4bcb62",
  "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
  "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719"
 }
};
export async function composeR838LaneDistance(main,pin=r838LaneDistancePin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 let next=main;const pairs=[],assets={};
 for(const path of ['/city2d-steering.js','/city2d.js','/open-world.html']){
  const entries=at.filter(x=>x[1]===path);if(entries.length!==1)throw Error(path);const a=entries[0];
  const t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(t)!==pin.assets[path])throw Error('asset baseline mismatch '+path);let n=t;
  if(path==='/city2d-steering.js'){if(n.includes('export function laneStepWithinDistance'))throw Error('already applied');n+=helper}
  else if(path==='/city2d.js'){for(const [x,y]of changes){if(n.split(x).length!==2)throw Error('city anchor '+x.slice(0,80));n=n.replace(x,y)}}
  else{const r=/\/world63-assets\/city2d\.js\?v=[^"']+/g;if([...n.matchAll(r)].length!==1)throw Error('shell ref');n=n.replace(r,x=>x+'-r838-lane-distance')}
  const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';
  for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));
  const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot');next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[path]={before:await sha(t),after:await sha(n)};
 }
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse mismatch');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets}};
}