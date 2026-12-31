// Pure exact R838 control-to-brake-lamp candidate; no production writes.
const patches={
  "city": [
    [
      "function update(dt){\n  if(motionModalActive())return;",
      "function update(dt){\n  // A new frame without lawful street control is not a held brake input.\n  streetControlBrake=false;\n  if(motionModalActive())return;"
    ],
    [
      "    const braking=heldBrake||control?.brake;\n    if(world63OwnerPlay&&drivingRegistered",
      "    const braking=heldBrake||control?.brake;\n    streetControlBrake=Boolean(braking);\n    if(world63OwnerPlay&&drivingRegistered"
    ],
    [
      "var brakePointer=null;\nlet operating=false,reverse=false",
      "var brakePointer=null;\nvar streetControlBrake=false;\nlet operating=false,reverse=false"
    ],
    [
      "function clearInput(){brakePointer=null;cab?.stop();gear?.release();release();down.clear()}",
      "function clearInput(){brakePointer=null;streetControlBrake=false;cab?.stop();gear?.release();release();down.clear()}"
    ],
    [
      " streetTransmission.reset();syncTransmissionMode();",
      " streetTransmission.reset();streetControlBrake=false;syncTransmissionMode();"
    ],
    [
      "addEventListener('blur',()=>streetTransmission.reset());\ndocument.addEventListener('visibilitychange',()=>streetTransmission.reset());",
      "addEventListener('blur',()=>{streetTransmission.reset();streetControlBrake=false});\ndocument.addEventListener('visibilitychange',()=>{streetTransmission.reset();streetControlBrake=false});"
    ],
    [
      " streetTransmission.reset();resetRamp();throttle=0;reverse=!reverse;",
      " streetTransmission.reset();streetControlBrake=false;resetRamp();throttle=0;reverse=!reverse;"
    ],
    [
      "  streetTransmission.reset();resetRamp();bodyYaw=heading;reverse=false;wheelTurn=0;$('dashboard').hidden=!on;drivingDashboard?.driving(on);",
      "  streetTransmission.reset();streetControlBrake=false;resetRamp();bodyYaw=heading;reverse=false;wheelTurn=0;$('dashboard').hidden=!on;drivingDashboard?.driving(on);"
    ],
    [
      " return vehicleLights(lamp,{driving:car,reverse,brake:roadBrake||brakePointer!==null||(world63OwnerPlay&&down.has('KeyS'))||down.has('Space')||t<brakeUntil,",
      " // On automatic street gears S may demand traction in R, while W or\n // the opposite joystick direction may demand braking. Use the same\n // frame decision that actually fed streetMotion; highway stays legacy.\n return vehicleLights(lamp,{driving:car,reverse,brake:roadBrake||brakePointer!==null||(world63OwnerPlay&&(roadTrip?down.has('KeyS'):streetControlBrake))||down.has('Space')||t<brakeUntil,"
    ]
  ]
};
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838BrakeFeedbackPin={
 "mainSha": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
 "assetCount": 266,
 "assets": {
  "/city2d-traffic.js": "71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f",
  "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
  "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719"
 }
};
export async function composeR838BrakeFeedback(main,pin=r838BrakeFeedbackPin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 let next=main;const pairs=[],assets={};
 for(const path of ['/city2d.js','/open-world.html']){
  const entries=at.filter(x=>x[1]===path);if(entries.length!==1)throw Error(path);const a=entries[0];
  const t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(t)!==pin.assets[path])throw Error('asset baseline mismatch '+path);let n=t;
  if(path!='/open-world.html'){
   for(const [x,y]of patches.city){if(n.split(x).length!==2)throw Error('anchor '+x.slice(0,70));n=n.replace(x,y)}
   if(path==='/city2d.js'){if(n===t)throw Error('city not changed')}
  }else{const r=/\/world63-assets\/city2d\.js\?v=[^"']+/g;if([...n.matchAll(r)].length!==1)throw Error('shell ref');n=n.replace(r,x=>x+'-r838-control-brake-light')}
  const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';
  for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));
  const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot');next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[path]={before:await sha(t),after:await sha(n)};
 }
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse mismatch');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets}};
}