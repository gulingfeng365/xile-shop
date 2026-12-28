// Pure exact R838 worker candidate transform; no production write.
const patches={
 "traffic": [
  [
   "// Keep the boarding gate anchored to exactly the same aperture/ground\n",
   "// Passenger visuals and the physical gate share the same open right-side\n// aperture and cleared standing point. A terminal unloading hold is evidence\n// for drawing/alighting only: it can never become a boarding stop.\nexport function streetBusPassengerDoor(bus){\n if(!bus?.bus||bus.doors!=null&&(!Number.isFinite(bus.doors)||bus.doors<.6))return null;\n let witness=bus,alightOnly=bus.alightOnly===true;\n const held=bus.passengerLayover;\n if(held&&!(Number.isFinite(held.elapsed)&&held.elapsed>=2400&&\n    bus.alightOnly===true&&bus.stopped===true&&bus.atStop)){\n  if(![held.elapsed,held.x,held.y,held.footX,held.footY,held.doorX,held.doorY,\n       bus.x,bus.y,bus.angle].every(Number.isFinite)||held.elapsed<0||held.elapsed>=2400||\n     typeof held.name!=='string'||!held.name||![1,-1].includes(held.d)||\n     Math.hypot(bus.x-held.x,bus.y-held.y)>.01||Math.abs(Math.sin(bus.angle))>.002||\n     Math.cos(bus.angle)*held.d<.999)return null;\n  witness={...bus,stopped:true,atStop:held.name,footX:held.footX,footY:held.footY,\n   doorX:held.doorX,doorY:held.doorY};\n  alightOnly=true;\n }\n const door=streetBusAccess(witness,busMode(bus));\n const standing=streetBusStandingPoint(witness,door);\n return door&&standing?{door,standing,alightOnly}:null;\n}\n// Keep the boarding gate anchored to exactly the same aperture/ground\n"
  ],
  [
   " const mode=busMode(bus),door=streetBusAccess(bus,mode),shown=streetBusAccess(rendered,busMode(rendered));\n if(!door||!shown||door.side!==shown.side||",
   " const access=streetBusPassengerDoor(bus),painted=streetBusPassengerDoor(rendered);\n if(!access||!painted||access.alightOnly||painted.alightOnly)return false;\n const mode=busMode(bus),{door}=access,shown=painted.door;\n if(door.side!==shown.side||"
  ],
  [
   " const {x:a,y:b}=streetBusStandingPoint(bus,door);",
   " const {x:a,y:b}=access.standing;"
  ],
  [
   "   const door=streetBusAccess(a,mode);\n   const standing=streetBusStandingPoint(a,door);",
   "   const access=streetBusPassengerDoor(a),door=access?.door,standing=access?.standing;"
  ],
  [
   "c.fillText(a.alightOnly?'下车侧':'车门侧',0,-40)",
   "c.fillText(access.alightOnly?'下车侧':'车门侧',0,-40)"
  ]
 ],
 "npc": [
  [
   "import {colors} from './city2d-fleet.js?v=w63owner2-r149-pr71';",
   "import {colors} from './city2d-fleet.js?v=w63owner2-r149-pr71';\nimport {streetBusPassengerDoor} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r838-shared-passenger-door';"
  ],
  [
   "   const {elapsed,name,footX,footY,doorX,doorY}=held;\n   if(elapsed>=0&&elapsed<2400&&[footX,footY,doorX,doorY].every(Number.isFinite))\n    people.push({...rider(phase-elapsed,name),travel:'下车',step:walkStep(phase),\n     x:lerp(doorX,footX,elapsed/2400),y:lerp(doorY,footY,elapsed/2400)});",
   "   const {elapsed,name}=held,access=streetBusPassengerDoor(b);\n   if(elapsed>=0&&elapsed<2400&&access?.alightOnly)\n    people.push({...rider(phase-elapsed,name),travel:'下车',step:walkStep(phase),\n     x:lerp(access.door.thresholdX,access.standing.x,elapsed/2400),\n     y:lerp(access.door.thresholdY,access.standing.y,elapsed/2400)});"
  ],
  [
   "  if(!b.atStop||b.doors<.6||![b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite))continue;\n  const place=(person,u,travel)=>people.push({...person,travel,\n   x:lerp(b.footX,b.doorX,u),y:lerp(b.footY,b.doorY,u),step:travel==='候车'?0:walkStep(phase)});\n  if(!b.departureOnly&&t<2400&&phase-t>0)place(rider(phase-t,b.atStop),1-t/2400,'下车');\n  if(!b.alightOnly&&t>=2400)place(next,Math.max(0,(t-4000)/2400),t<4000?'候车':'上车');",
   "  const access=streetBusPassengerDoor(b);\n  if(!access)continue;\n  const {standing,door}=access;\n  const place=(person,u,travel)=>people.push({...person,travel,\n   x:lerp(standing.x,door.thresholdX,u),y:lerp(standing.y,door.thresholdY,u),step:travel==='候车'?0:walkStep(phase)});\n  if(!b.departureOnly&&t<2400&&phase-t>0)place(rider(phase-t,b.atStop),1-t/2400,'下车');\n  if(!access.alightOnly&&t>=2400)place(next,Math.max(0,(t-4000)/2400),t<4000?'候车':'上车');"
  ],
  [
   " const stopBuses=(buses||[]).filter(b=>!scheduled.handled.has(b)&&b?.stopped&&b.atStop&&(b.doors==null||b.doors>=.6)&&\n  [b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite));",
   " const stopBuses=(buses||[]).filter(b=>!scheduled.handled.has(b)&&b?.stopped&&b.atStop)\n  .map(bus=>({bus,access:streetBusPassengerDoor(bus)})).filter(b=>b.access);"
  ],
  [
   "  const bus=stopBuses.find(b=>owns(b.footX,b.footY));",
   "  const heldBus=stopBuses.find(b=>owns(b.access.standing.x,b.access.standing.y));\n  const bus=heldBus?.bus,busAccess=heldBus?.access;"
  ],
  [
   "  const platform=bus?{x:bus.footX,y:bus.footY,mode:'公交',vehicle:bus}",
   "  const platform=bus?{...busAccess.standing,mode:'公交',vehicle:bus}"
  ],
  [
   "   ?!!bus\n   :platform.mode",
   "   ?!!bus&&!busAccess.alightOnly\n   :platform.mode"
  ],
  [
   "   const vx=bus?.doorX??platform.vehicle.x??platform.x,vy=bus?.doorY??platform.vehicle.y??platform.y;",
   "   const vx=busAccess?.door.thresholdX??platform.vehicle.x??platform.x,vy=busAccess?.door.thresholdY??platform.vehicle.y??platform.y;"
  ]
 ]
};
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838PassengerDoorPin={
 "mainSha": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
 "assetCount": 266,
 "assets": {
  "/city2d-npc-street-mobility.js": "48a0a5c0fcba87e0cb2c3418903f501844655520cdeda18c01ad81da712812b6",
  "/city2d-traffic.js": "71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f",
  "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
  "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719"
 }
};
export async function composeR838PassengerDoor(main,pin=r838PassengerDoorPin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];
 if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 let next=main;const old=[],assets={};
 const paths=['/city2d-traffic.js','/city2d-npc-street-mobility.js','/city2d.js','/open-world.html'],texts={};
 for(const path of paths){
 const entries=at.filter(x=>x[1]===path);if(entries.length!==1)throw Error('asset '+path);const a=entries[0];
 const t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 if(await sha(t)!==pin.assets[path])throw Error('asset baseline mismatch '+path);texts[path]={a,t}
 }
 const trafficRef=[...texts['/city2d.js'].t.matchAll(/city2d-traffic\.js\?v=[^'"]+/g)];if(trafficRef.length!==1)throw Error('city traffic ref');
 const trafficNext=trafficRef[0][0]+'-r838-shared-passenger-door';
 for(const path of paths){
 const {a,t}=texts[path];let n=t;
 if(path==='/city2d-traffic.js'||path==='/city2d-npc-street-mobility.js'){
  for(const [x,y] of patches[path==='/city2d-traffic.js'?'traffic':'npc']){
    const count=n.split(x).length-1;if(count!==1&&!(count===2&&x.includes('const vx=bus?.doorX')))throw Error('anchor '+x.slice(0,60));
    const replacement=y.includes("import {streetBusPassengerDoor}")?y.replace(/city2d-traffic\.js\?v=[^'"]+/,trafficNext):y;
    n=n.split(x).join(replacement);
  }
 }else if(path==='/city2d.js'){
  n=n.replace(trafficRef[0][0],trafficNext);const r=/city2d-npc-street-mobility\.js\?v=[^'"]+/g;
  if([...n.matchAll(r)].length!==1)throw Error('NPC ref');n=n.replace(r,x=>x+'-r838-shared-passenger-door');
 }else{
  const r=/\/world63-assets\/city2d\.js\?v=[^"']+/g;
  if([...n.matchAll(r)].length!==1)throw Error('shell ref');n=n.replace(r,x=>x+'-r838-shared-passenger-door');
 }
 const data=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';
 for(let i=0;i<data.length;i+=30000)b+=String.fromCharCode(...data.slice(i,i+30000));
 const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot');next=next.replace(a[0],slot);old.push([slot,a[0]]);assets[path]={before:await sha(t),after:await sha(n)};
 }
 let inverse=next;for(const [a,b] of old.reverse())inverse=inverse.replace(a,b);
 if(inverse!==main)throw Error('inverse mismatch');return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets}};
}
