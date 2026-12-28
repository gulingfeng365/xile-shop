// QA-only R849 transport integration. Seven completed source PRs, no deploy.
// Signed formal 66 assets cannot be replaced while the housing batch runs.
const slots={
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
    ],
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
    ],
    [
      "    const held={...prior,brake:true};\n    tracked.set(v.route,{car:held,held:true,queueClamp:true,heldSince:entry.heldSince??time});output.push(held);continue",
      "    const held={...prior,brake:true};\n    // A red/closure queue clamp is not continued pedestrian contact.\n    // Keep the actual pose, but never carry yesterday's crossing/road cue.\n    delete held.yieldPrompt;\n    tracked.set(v.route,{car:held,held:true,queueClamp:true,heldSince:entry.heldSince??time});output.push(held);continue"
    ],
    [
      " if(v.bus||!world||!/^([ahv])\\d+\\//.test(v.route))return TRAFFIC_CRUISE;",
      " if(!world||!/^([ahv])\\d+\\//.test(v.route))return TRAFFIC_CRUISE;\n // Ordinary westbound street buses follow the same 2.5x motion clock as\n // cars. Match the downstream ambient solver's existing surface speed cap;\n // the 92u/s recovery pace permanently lagged their nominal street path.\n // Published scheduled services have their own clocks, not this route id.\n if(v.bus)return /^h\\d+\\//.test(v.route)?245:TRAFFIC_CRUISE;"
    ],
    [
      "export function createRoadContactEpisodes(){\n const touching=new Set();\n const key=b=>b?.route?JSON.stringify([b.kind,b.route]):b?.id!=null?JSON.stringify([b.kind,b.id]):null;\n return {\n  reset:()=>touching.clear(),\n  observe(mover,bodies){\n   if(!touching.size||!mover)return;\n   const separated={...mover,halfLength:mover.halfLength+6,halfWidth:mover.halfWidth+6};\n   for(const body of bodies){\n    const k=key(body);\n    if(touching.has(k)&&!stationaryRoadOverlap(separated,body))touching.delete(k);\n   }\n  },\n  enter(body){\n   const k=key(body);\n   if(!k)return null;\n   if(touching.has(k)||touching.size>=64)return false;\n   touching.add(k);return true\n  }\n }\n}",
      "export function createRoadContactEpisodes(){\n const touching=new Map();\n const key=b=>b?.route?JSON.stringify([b.kind,b.route]):b?.id!=null?JSON.stringify([b.kind,b.id]):null;\n const pose=b=>b&&[b.x,b.y,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>=0&&b.halfWidth>=0?\n  {x:b.x,y:b.y,radius:Math.hypot(b.halfLength,b.halfWidth)}:null;\n return {\n  reset:()=>touching.clear(),\n  observe(mover,bodies){\n   if(!touching.size||!mover)return;\n   const separated={...mover,halfLength:mover.halfLength+6,halfWidth:mover.halfWidth+6},seen=new Set();\n   for(const body of bodies){\n    const k=key(body);\n    if(!touching.has(k))continue;\n    seen.add(k);\n    if(!stationaryRoadOverlap(separated,body))touching.delete(k);\n    else if(pose(body))touching.set(k,pose(body));\n   }\n   // A missing render sample alone never re-arms a cue. If the driver\n   // has actually travelled well beyond that last observed local body,\n   // however, it no longer belongs to this local contact episode.\n   const here=pose(mover);\n   if(here)for(const [k,last] of touching){\n    if(!seen.has(k)&&last&&Math.hypot(here.x-last.x,here.y-last.y)>here.radius+last.radius+600)touching.delete(k);\n   }\n  },\n  enter(body){\n   const k=key(body);\n   if(!k)return null;\n   if(touching.has(k)||touching.size>=64)return false;\n   touching.set(k,pose(body));return true\n  }\n }\n}"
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
  ],
  "city": [
    [
      " roadContactEpisodes.observe(from,roadBodies);\n roadContactEpisodes.observe(from,roadWalkers);\n return roadVehicleContact(roadBodies,from,to,{ignoreSelfParked:true})||roadVehicleContact(roadWalkers,from,to)",
      " // A parked NPC or recovery vehicle is still a real road body. Exclude\n // only the already driven vehicle's own previous paint, by its exact key.\n const ownDepot=car&&typeof drivingRegistered==='string'&&drivingRegistered||null;\n const ownStreet=car&&!ownDepot&&hijackedCar&&!hijackedCar.parked&&\n  typeof hijackedCar.route==='string'&&hijackedCar.route||null;\n const others=roadBodies.filter(body=>!(body?.kind==='car'&&(\n  ownDepot&&body.depotKey===ownDepot||ownStreet&&body.route===ownStreet)));\n roadContactEpisodes.observe(from,others);\n roadContactEpisodes.observe(from,roadWalkers);\n return roadVehicleContact(others,from,to)||roadVehicleContact(roadWalkers,from,to)"
    ],
    [
      "   const scheduled=responseTraffic(manageQueues(traffic,rules,ambientTime??streetTime,world,\n    world63OwnerPlay?watchedRoadCar:undefined),scenes,closures);",
      "   const scheduled=responseTraffic(manageQueues(traffic,rules,ambientTime??streetTime,world,\n    world63OwnerPlay?watchedRoadCar:undefined,node=>streetInstruction(node,streetEventsNow,roadTime)),scenes,closures);"
    ]
  ],
  "vehicle": [
    [
      " const from=9,to=w-6,bottom=h-6,top=h-3;",
      " // The bright lens fits in the existing outer lamp seat [8,w-3]. A\n // narrow microcar (half-width 15) previously had from===to===9, so\n // the visible light vanished while its cone still had a 3-unit mouth.\n const seatWidth=Math.max(0,w-11),inset=Math.min(1,seatWidth/4),from=8+inset;\n const to=Math.max(from,Math.min(w-3-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;"
    ],
    [
      " const lens=coach?endLampStrip(width-6):carLampLens(width,h);\n // A raised lens",
      " const lens=coach?endLampStrip(width-6):carLampLens(width,h);\n const mouth=Math.min(1.5,Math.max(0,(lens.to-lens.from)/2));\n if(!mouth)return;\n // A raised lens"
    ],
    [
      "  c.beginPath();c.moveTo(...source(d*lens.v-1.5));c.lineTo(end,d*far-spread);c.lineTo(end,d*far+spread);c.lineTo(...source(d*lens.v+1.5));c.fill()",
      "  c.beginPath();c.moveTo(...source(d*lens.v-mouth));c.lineTo(end,d*far-spread);c.lineTo(end,d*far+spread);c.lineTo(...source(d*lens.v+mouth));c.fill()"
    ]
  ]
};
export const r849TrafficQAOriginalPRs=[1342,1346,1349,1364,1369,1375,1386];
export const r849TrafficQAPin={
  "mainSha": "cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518",
  "assetCount": 267,
  "assets": {
    "/city2d-traffic.js": "71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f",
    "/city2d-npc-street-mobility.js": "48a0a5c0fcba87e0cb2c3418903f501844655520cdeda18c01ad81da712812b6",
    "/city2d.js": "d66c9d0f8275e701f1442903f1b002ac4df0de3e8482b8648f96c9dacac3d34a",
    "/open-world.html": "acdd623db859e3a4c8b97c344e36f404b18f0bed217ea25f06aa5b1c7280b3d2",
    "/city2d-vehicles.js": "b8be59655c2c66887aa7308686d06ed89accb84d24e4e7bb235284d82b656c86",
    "/city2d-apricot-network.js": "ea67d8b5f2eec18ab48bdea522b3788178a9e95c2e77d3d8374649a9c9395ea6",
    "/city2d-apricot-previous.js": "f9875dd153ccd15e1bb8f11ff9913f16ca56626b17bd27ed3d8b264e2c4a6fdd",
    "/city2d-regional-bus.js": "fa7f337c3fb0f18d4d85def2c40c209d7ef71ca5ffcd77059ef6b92fe2ec72df",
    "/city2d-road-view.js": "f15aaa7ad1274eabcb6e9c768e8e6a719420ea43b6864e26b5693fc15725772d",
    "/city2d-highway.js": "caf07de39746b4014d8cdb36691df87e7bdd090a095b7224d407a41286b7b561",
    "/city2d-drive-practice.js": "85fffe96199789ccabbfb7a5bc2c20945e4df76e64444a4870de48c7c4f3a97d",
    "/city2d-art.js": "a8d5e8e03dbd47012d1692a4fe379bdabb99a80c84e508ce70a5334299ed95f5",
    "/city2d-incident.js": "36d0e1c8d22ba6ec12d10f691fbde7c042031297cbcfef5442d055868626e318",
    "/city2d-road-camera.js": "427776fd04df510420f0b11a37b51c809e1bdc75a5a8f39e99f653269d324ff5",
    "/city2d-society.js": "d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407",
    "/city2d-traffic-desk.js": "937781edd5ecbbb09c7fd3bef8baf10b819929fe1134213de844734f60a8bfeb",
    "/city2d-transit.js": "6de62fc2b58a50ce3e8703fc466926197f293cdab4773a2ca626b0a4b7c34f34"
  }
};
const staticNames=["/city2d-roam.js","/city2d-rural-parcel-mount.js","/city2d-grid.js","/city2d-nation-data.js","/city2d-region.js","/city2d-geometry.js","/city2d-streets.js","/city2d-projection.js","/city2d-network.js","/city2d-cities.js","/city2d-territories.js","/city2d-corridors.js","/city2d-law.js","/city2d-reading.js","/city2d-g102-cabin.js","/city2d-rail-resume.js","/city2d-rail-time.js","/city2d-engine.mjs","/city2d-nation.js","/city2d-district-infill-geography.js","/city2d-district-infill-polygons.js","/city2d-rural-housing.js","/city2d-rural-interior.js","/city2d-rural-family-interior.js","/city2d-drive-ground.js","/city2d-junction.js","/city2d-associations.js","/city2d-jobs.js","/city2d-traffic.js","/city2d-fleet.js","/city2d-atlas.js","/city2d-catalog.js","/city2d-boulevard.js","/city2d-hubs.js","/city2d-rail-cover.js","/city2d-national-cover.js","/city2d-alignment.js","/city2d-vehicles.js","/city2d-vehicle-lights.js","/city2d-depot-title.js","/city2d-coachwork.js","/city2d-traffic-panic.js","/city2d-residential-units.js","/city2d-towers.js","/city2d-rural-feeder.js","/city2d-rural-feeder-mount.js","/city2d-rural-feeder-manifest.js","/city2d-market.js","/city2d-farm-sites.js","/city2d-works.js","/city2d-development.js","/city2d-parcels.js","/city2d-institutions.js","/city2d-landscape.js","/city2d-schools.js","/city2d-service.js","/city2d-district-infill.js","/city2d-district-infill-manifest.js","/city2d-rural-housing-mount.js","/city2d-rural-housing-manifest.js","/city2d-rural-existing.js","/city2d-rural-existing-manifest.js","/city2d-rail-land.js","/city2d-rural-district-shard-loader.js","/city2d-rural-terrain-gate.js","/city2d-rural-shard-index.js"];
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const refRe=file=>new RegExp(file.replaceAll('.','[.]')+'(?:[?]v=[^\'"]+)?(?=[\'"])','g');
const oneRef=(s,f)=>{const a=[...s.matchAll(refRe(f))];if(a.length!==1)throw Error('ref '+f+' count '+a.length);return a[0][0]};
const withSuffix=(s,f,suffix)=>{const old=oneRef(s,f);return old+(old.includes('?v=')?suffix:'?v=qa'+suffix)};
export function transformR849TrafficQA(input,{cacheSuffix='-r849-transport-qa-v1',canonical=false}={}){
 const out={...input},counts={},referenceChanges=[];
 function apply(path,patches){let t=out[path];for(let [a,b]of patches){
  if(canonical&&path==='/city2d-npc-street-mobility.js'&&a.includes('import {colors}')){
   a=a.replace(/\.js\?v=[^'"]+/g,'.js');b=b.replace(/\.js\?v=[^'"]+/g,'.js');
  }
  const n=t.split(a).length-1,expected=path==='/city2d-npc-street-mobility.js'&&a.includes('const vx=bus?.doorX')?2:1;
  if(n!==expected)throw Error('slot '+path+' '+a.slice(0,95)+' count '+n);
  t=t.split(a).join(b);counts[path]=(counts[path]??0)+n;
 }out[path]=t;}
 apply('/city2d-traffic.js',slots.traffic);apply('/city2d-npc-street-mobility.js',slots.npc);apply('/city2d-vehicles.js',slots.vehicle);apply('/city2d.js',slots.city);
 const city='/city2d.js',traffic='city2d-traffic.js',vehicles='city2d-vehicles.js';
 const tokens={};
 const names=['city2d-traffic.js','city2d-vehicles.js','city2d-npc-street-mobility.js','city2d-apricot-network.js','city2d-apricot-previous.js','city2d-regional-bus.js','city2d-road-view.js','city2d-highway.js','city2d-drive-practice.js','city2d-art.js','city2d-incident.js','city2d-road-camera.js','city2d-society.js','city2d-traffic-desk.js','city2d-transit.js'];
 for(const f of names)tokens[f]=withSuffix(out[city],f,cacheSuffix);
 function change(path,file){const old=oneRef(out[path],file),next=tokens[file];out[path]=out[path].replace(old,next);referenceChanges.push({path,file});}
 // Shared gate/queue/draw callers of actual changed traffic exports.
 for(const path of ['/city2d-npc-street-mobility.js','/city2d-apricot-network.js','/city2d-apricot-previous.js','/city2d-regional-bus.js','/city2d-road-view.js'])change(path,traffic);
 // Only observed consumers of the actual changed automobile/beam renderer.
 for(const path of ['/city2d-highway.js','/city2d-drive-practice.js','/city2d-art.js','/city2d-incident.js','/city2d-road-camera.js','/city2d-traffic.js','/city2d-society.js'])change(path,vehicles);
 // Actual rendering intermediaries. Steering's highway roadMotion and
 // model/geometry-only vehicle consumers have unchanged exports.
 for(const [path,f]of [['/city2d-incident.js','city2d-art.js'],['/city2d-traffic-desk.js','city2d-road-camera.js'],['/city2d-transit.js','city2d-art.js'],['/city2d-society.js','city2d-art.js'],['/city2d-society.js','city2d-incident.js'],['/city2d-society.js','city2d-traffic-desk.js']])change(path,f);
 for(const f of names)change(city,f);
 const shell='/open-world.html',old=oneRef(out[shell],'city2d.js');out[shell]=out[shell].replace(old,old+cacheSuffix);referenceChanges.push({path:shell,file:'city2d.js'});
 return {out,counts,referenceChanges,tokens};
}
export async function composeR849TrafficQA(main,pin=r849TrafficQAPin){
 if(await sha(main)!==pin.mainSha)throw Error('main not pinned R849');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset count');
 const input={},entries={};for(const [p,d]of Object.entries(pin.assets)){const a=at.filter(x=>x[1]===p);if(a.length!==1)throw Error(p);const t=await new Response(new Blob([Uint8Array.from(atob(a[0][2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();if(await sha(t)!==d)throw Error('asset pin '+p);input[p]=t;entries[p]=a[0]}
 const {out,counts,referenceChanges,tokens}=transformR849TrafficQA(input);
 let next=main;const pairs=[],assets={};
 for(const [p,n]of Object.entries(out)){const a=entries[p];if(n===input[p])throw Error('unchanged planned slot '+p);const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot '+p);next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[p]={before:await sha(input[p]),after:await sha(n)}}
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),assetCount:pin.assetCount,assets,counts,referenceChanges,tokens,staticAffected:Object.keys(assets).filter(p=>staticNames.includes(p)),unchanged:at.length-Object.keys(assets).length,inverse:true,groupPRs:r849TrafficQAOriginalPRs,qaOnly:true}};
}
