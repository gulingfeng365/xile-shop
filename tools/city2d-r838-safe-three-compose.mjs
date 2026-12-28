// Only non-static-66 source slots #1354/#1379/#1384.
// Formal data, route geometry, all 66 signed static assets and authority unchanged.
const slots={
  "city": [
    [
      "      const [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];",
      "      const [dx,dy]=world63OwnerPlay\n       ?driveSurface(road,x,y)==='paved'?laneStepWithinDistance(stepX,stepY,\n        (a,b)=>followLane(road,x-road.x,y-road.y,a,b)):[stepX,stepY]\n       :followLane(road,x-road.x,y-road.y,stepX,stepY);"
    ],
    [
      "import {streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference} from './city2d-steering.js?v=w63-r310-auto-transmission-v1-r834-user-ui-e8005066b65e';",
      "import {streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference,laneStepWithinDistance} from './city2d-steering.js?v=w63-r310-auto-transmission-v1-r834-user-ui-e8005066b65e-r838-lane-distance';"
    ],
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
    ],
    [
      "  await online.refresh();\n  if(!car||drivingRegistered!==key||society?.visualReturnScope()!==scope)return false;\n  const result=await society.compete({type:'vehicleWater',op,plate:title.plate,purchased:title.purchased,revision:title.waterIncident?.revision??0,from,to,scope});",
      "  const refreshed=await online.refresh();\n  if(!car||drivingRegistered!==key||society?.visualReturnScope()!==scope)return false;\n  if(op==='stop'&&!refreshed){tell('涉水状态未刷新，请保留当前车辆后重试。');return false}\n  const result=await society.compete({type:'vehicleWater',op,plate:title.plate,purchased:title.purchased,revision:title.waterIncident?.revision??0,from,to,scope});"
    ],
    [
      "  const q=result.me.caravan?.waterIncident;\n  if(!q||drivingRegistered!==key||society?.visualReturnScope()!==scope)return false;\n  if(op!=='stop')",
      "  const returned=result.me.caravan,q=returned?.waterIncident;\n  if(!q||drivingRegistered!==key||society?.visualReturnScope()!==scope)return false;\n  // The existing server stop action advances exactly one incident revision\n  // and acknowledges a stalled vehicle with the same registered title.\n  if(op==='stop'&&(returned.plate!==title.plate||returned.purchased!==title.purchased||\n    q.stage!=='stalled'||!Number.isSafeInteger(title.waterIncident?.revision)||q.revision!==title.waterIncident.revision+1)){\n   tell('涉水停机回执未确认，请保留当前车辆后刷新重试。');return false\n  }\n  if(op!=='stop')"
    ],
    [
      " if(!on&&car&&wet?.stage==='wading'&&!revoked&&!confirmed&&!waterCommandPending){void submitVehicleWater('stop').finally(()=>{if(car)setCar(false,0,false,true)});return}",
      " if(!on&&car&&wet?.stage==='wading'&&!revoked&&!confirmed&&!waterCommandPending){\n  const key=drivingRegistered,scope=society?.visualReturnScope();\n  if(!scope||!key)return;\n  void submitVehicleWater('stop').then(ok=>{\n   if(ok&&car&&drivingRegistered===key&&society?.visualReturnScope()===scope)setCar(false,0,false,true);\n  },()=>{if(car&&drivingRegistered===key&&society?.visualReturnScope()===scope)tell('涉水停机操作未确认，请重试。')});\n  return\n }"
    ]
  ],
  "steering": "\n// The planar speed integrator grants a distance, not a longitudinal\n// coordinate plus a free lateral shift. Re-sample the existing lane assist\n// at a shorter input distance on a bend/taper; preserve its same road path.\n// Straight, off-lane, and already within-budget moves take the fast path.\nexport function laneStepWithinDistance(dx,dy,sample){\n const budget=Math.hypot(dx,dy);\n if(!Number.isFinite(budget)||budget===0)return [0,0];\n const direct=[dx,dy],valid=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);\n const full=sample(dx,dy);\n if(!valid(full))return direct; // only normal static/dynamic checks may allow this move\n const length=Math.hypot(...full);\n if(length<=budget+1e-9)return full;\n const tolerance=Math.min(.0005,budget*.0001),under=1-5e-5;\n let lo=0,hi=1,best=[0,0],f=budget/length*under;\n // First proportional trial is nearly exact on a smooth taper. Bound\n // subsequent trials; never accept an overshooting/invalid projection.\n for(let i=0;i<12;i++){\n  const p=sample(dx*f,dy*f),len=valid(p)?Math.hypot(...p):Infinity;\n  if(len<=budget+1e-9){lo=f;best=p;if(budget-len<tolerance)return best}\n  else hi=f;\n  if(hi-lo<1e-6)break;\n  const refine=Number.isFinite(len)&&len>0?f*budget/len*under:NaN;\n  f=i<4&&refine>lo+1e-7&&refine<hi-1e-7?refine:(lo+hi)/2;\n }\n return Math.hypot(...best)>0?best:direct;\n}\n"
};
export const staticAssetNames=["/city2d-roam.js","/city2d-rural-parcel-mount.js","/city2d-grid.js","/city2d-nation-data.js","/city2d-region.js","/city2d-geometry.js","/city2d-streets.js","/city2d-projection.js","/city2d-network.js","/city2d-cities.js","/city2d-territories.js","/city2d-corridors.js","/city2d-law.js","/city2d-reading.js","/city2d-g102-cabin.js","/city2d-rail-resume.js","/city2d-rail-time.js","/city2d-engine.mjs","/city2d-nation.js","/city2d-district-infill-geography.js","/city2d-district-infill-polygons.js","/city2d-rural-housing.js","/city2d-rural-interior.js","/city2d-rural-family-interior.js","/city2d-drive-ground.js","/city2d-junction.js","/city2d-associations.js","/city2d-jobs.js","/city2d-traffic.js","/city2d-fleet.js","/city2d-atlas.js","/city2d-catalog.js","/city2d-boulevard.js","/city2d-hubs.js","/city2d-rail-cover.js","/city2d-national-cover.js","/city2d-alignment.js","/city2d-vehicles.js","/city2d-vehicle-lights.js","/city2d-depot-title.js","/city2d-coachwork.js","/city2d-traffic-panic.js","/city2d-residential-units.js","/city2d-towers.js","/city2d-rural-feeder.js","/city2d-rural-feeder-mount.js","/city2d-rural-feeder-manifest.js","/city2d-market.js","/city2d-farm-sites.js","/city2d-works.js","/city2d-development.js","/city2d-parcels.js","/city2d-institutions.js","/city2d-landscape.js","/city2d-schools.js","/city2d-service.js","/city2d-district-infill.js","/city2d-district-infill-manifest.js","/city2d-rural-housing-mount.js","/city2d-rural-housing-manifest.js","/city2d-rural-existing.js","/city2d-rural-existing-manifest.js","/city2d-rail-land.js","/city2d-rural-district-shard-loader.js","/city2d-rural-terrain-gate.js","/city2d-rural-shard-index.js"];
export const releaseSafePRs=[1354,1379,1384];
export const r838SafeThreePin={mainSha:'1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d',assetCount:266,assets:{'/city2d-steering.js':'e8005066b65eaa6a5b4557acf6e5a6bbad58242bf58a83488893b64c0e4bcb62','/city2d.js':'3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719','/open-world.html':'8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6'}};
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const unpack=async a=>new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
export async function pinCurrentSafeThree(main){
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)],assets={};
 for(const p of Object.keys(r838SafeThreePin.assets)){const a=at.filter(x=>x[1]===p);if(a.length!==1)throw Error('asset '+p);assets[p]=await sha(await unpack(a[0]))}
 return {mainSha:await sha(main),assetCount:at.length,assets};
}
export function transformR838SafeThree(input,{cacheSuffix='-r838-safe-three-v1'}={}){
 const out={...input},counts={city:0};
 if(out['/city2d-steering.js'].includes('export function laneStepWithinDistance'))throw Error('already changed steering');
 out['/city2d-steering.js']+=slots.steering;
 let city=out['/city2d.js'];
 for(const [a,b]of slots.city){if(city.split(a).length!==2)throw Error('anchor '+a.slice(0,120));city=city.replace(a,b);counts.city++}
 const ref=(s,r)=>{const a=[...s.matchAll(r)];if(a.length!==1)throw Error('ref '+r);return a[0][0]};
 const steer=ref(city,/city2d-steering\.js\?v=[^'"]+/g);out['/city2d.js']=city.replace(steer,steer+cacheSuffix);
 const shell=out['/open-world.html'],shellRef=ref(shell,/\/world63-assets\/city2d\.js\?v=[^"']+/g);out['/open-world.html']=shell.replace(shellRef,shellRef+cacheSuffix);
 return {out,counts,cache:{steering:steer+cacheSuffix,shell:shellRef+cacheSuffix}};
}
export async function composeR838SafeThree(main,pin=r838SafeThreePin){
 if(await sha(main)!==pin.mainSha)throw Error('main pin mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('inventory');
 const touched=Object.keys(pin.assets);if(touched.length!==3||touched.some(p=>!Object.hasOwn(r838SafeThreePin.assets,p)||staticAssetNames.includes(p)))throw Error('unsafe scope');
 const staticSlots=staticAssetNames.map(p=>{const a=at.filter(x=>x[1]===p);if(a.length!==1)throw Error('static pin not found '+p);return a[0][0]});
 let next=main;const slotsByPath={},input={},pairs=[],assets={};
 for(const p of touched){const a=at.filter(x=>x[1]===p);if(a.length!==1)throw Error(p);const t=await unpack(a[0]);if(await sha(t)!==pin.assets[p])throw Error('asset pin '+p);input[p]=t;slotsByPath[p]=a[0]}
 const {out,counts,cache}=transformR838SafeThree(input);
 for(const [p,n]of Object.entries(out)){const a=slotsByPath[p];const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('slot '+p);next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[p]={before:await sha(input[p]),after:await sha(n)}}
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse');
 if(staticSlots.some(s=>next.split(s).length!==2))throw Error('static byte preservation');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),assetCount:pin.assetCount,assets,staticCount:staticSlots.length,staticBytesPreserved:true,unchanged:pin.assetCount-touched.length,inverse:true,counts,cache,releaseSafePRs}};
}
