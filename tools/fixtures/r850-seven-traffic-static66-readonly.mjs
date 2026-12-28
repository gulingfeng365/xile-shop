// QA-only exact R850 physical transport candidate; does not deploy, sign, register, or write production. Returned test chunks are public assets.
export default async()=>{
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
      "function createRoadContactEpisodes(){\n const touching=new Set();\n const key=b=>b?.route?JSON.stringify([b.kind,b.route]):b?.id!=null?JSON.stringify([b.kind,b.id]):null;\n return {\n  reset:()=>touching.clear(),\n  observe(mover,bodies){\n   if(!touching.size||!mover)return;\n   const separated={...mover,halfLength:mover.halfLength+6,halfWidth:mover.halfWidth+6};\n   for(const body of bodies){\n    const k=key(body);\n    if(touching.has(k)&&!stationaryRoadOverlap(separated,body))touching.delete(k);\n   }\n  },\n  enter(body){\n   const k=key(body);\n   if(!k)return null;\n   if(touching.has(k)||touching.size>=64)return false;\n   touching.add(k);return true\n  }\n }\n}",
      "function createRoadContactEpisodes(){\n const touching=new Map();\n const key=b=>b?.route?JSON.stringify([b.kind,b.route]):b?.id!=null?JSON.stringify([b.kind,b.id]):null;\n const pose=b=>b&&[b.x,b.y,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>=0&&b.halfWidth>=0?\n  {x:b.x,y:b.y,radius:Math.hypot(b.halfLength,b.halfWidth)}:null;\n return {\n  reset:()=>touching.clear(),\n  observe(mover,bodies){\n   if(!touching.size||!mover)return;\n   const separated={...mover,halfLength:mover.halfLength+6,halfWidth:mover.halfWidth+6},seen=new Set();\n   for(const body of bodies){\n    const k=key(body);\n    if(!touching.has(k))continue;\n    seen.add(k);\n    if(!stationaryRoadOverlap(separated,body))touching.delete(k);\n    else if(pose(body))touching.set(k,pose(body));\n   }\n   // A missing render sample alone never re-arms a cue. If the driver\n   // has actually travelled well beyond that last observed local body,\n   // however, it no longer belongs to this local contact episode.\n   const here=pose(mover);\n   if(here)for(const [k,last] of touching){\n    if(!seen.has(k)&&last&&Math.hypot(here.x-last.x,here.y-last.y)>here.radius+last.radius+600)touching.delete(k);\n   }\n  },\n  enter(body){\n   const k=key(body);\n   if(!k)return null;\n   if(touching.has(k)||touching.size>=64)return false;\n   touching.set(k,pose(body));return true\n  }\n }\n}"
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
const r849TrafficQAOriginalPRs=[1342,1346,1349,1364,1369,1375,1386];
const r849TrafficQAPin={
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
function transformR849TrafficQA(input,{cacheSuffix='-r849-transport-qa-v1',canonical=false}={}){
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
async function composeR849TrafficQA(main,pin=r849TrafficQAPin){
 if(await sha(main)!==pin.mainSha)throw Error('main not pinned R849');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset count');
 const input={},entries={};for(const [p,d]of Object.entries(pin.assets)){const a=at.filter(x=>x[1]===p);if(a.length!==1)throw Error(p);const t=await new Response(new Blob([Uint8Array.from(atob(a[0][2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();if(await sha(t)!==d)throw Error('asset pin '+p);input[p]=t;entries[p]=a[0]}
 const {out,counts,referenceChanges,tokens}=transformR849TrafficQA(input);
 let next=main;const pairs=[],assets={};
 for(const [p,n]of Object.entries(out)){const a=entries[p];if(n===input[p])throw Error('unchanged planned slot '+p);const bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot '+p);next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[p]={before:await sha(input[p]),after:await sha(n)}}
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),assetCount:pin.assetCount,assets,counts,referenceChanges,tokens,staticAffected:Object.keys(assets).filter(p=>staticNames.includes(p)),unchanged:at.length-Object.keys(assets).length,inverse:true,groupPRs:r849TrafficQAOriginalPRs,qaOnly:true}};
}

const expected={"mainSha":"884241e8a791df49a3da105ae9573b6a3e4d1567caae771f7c14dfb625946c47","assetCount":267,"assets":{"/city2d-traffic.js":"71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f","/city2d-npc-street-mobility.js":"48a0a5c0fcba87e0cb2c3418903f501844655520cdeda18c01ad81da712812b6","/city2d.js":"6b8cc5fef749b81bbdc74ddf09996ec038ecf48042fdd644304d5dbee79874d4","/open-world.html":"4d1b0afb740af6ff20d3042166b747d63385c07b0d67349aefe2c2e7dfcd8bba","/city2d-vehicles.js":"b8be59655c2c66887aa7308686d06ed89accb84d24e4e7bb235284d82b656c86","/city2d-apricot-network.js":"ea67d8b5f2eec18ab48bdea522b3788178a9e95c2e77d3d8374649a9c9395ea6","/city2d-apricot-previous.js":"f9875dd153ccd15e1bb8f11ff9913f16ca56626b17bd27ed3d8b264e2c4a6fdd","/city2d-regional-bus.js":"fa7f337c3fb0f18d4d85def2c40c209d7ef71ca5ffcd77059ef6b92fe2ec72df","/city2d-road-view.js":"f15aaa7ad1274eabcb6e9c768e8e6a719420ea43b6864e26b5693fc15725772d","/city2d-highway.js":"caf07de39746b4014d8cdb36691df87e7bdd090a095b7224d407a41286b7b561","/city2d-drive-practice.js":"85fffe96199789ccabbfb7a5bc2c20945e4df76e64444a4870de48c7c4f3a97d","/city2d-art.js":"a8d5e8e03dbd47012d1692a4fe379bdabb99a80c84e508ce70a5334299ed95f5","/city2d-incident.js":"36d0e1c8d22ba6ec12d10f691fbde7c042031297cbcfef5442d055868626e318","/city2d-road-camera.js":"427776fd04df510420f0b11a37b51c809e1bdc75a5a8f39e99f653269d324ff5","/city2d-society.js":"d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407","/city2d-traffic-desk.js":"937781edd5ecbbb09c7fd3bef8baf10b819929fe1134213de844734f60a8bfeb","/city2d-transit.js":"6de62fc2b58a50ce3e8703fc466926197f293cdab4773a2ca626b0a4b7c34f34"}},release='d4aa88ac-1245-489f-9188-4ae794feb1ec',path='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
const deployment=await cloudflare.request({method:'GET',path:path+'/deployments'});const active=deployment.result.deployments[0];
if(active.versions.length!==1||active.versions[0].version_id!==release||active.versions[0].percentage!==100)throw Error('not exact R850');
const x=await cloudflare.request({method:'GET',path:path+'/content/v2'}),t=typeof x==='string'?x:new TextDecoder().decode(x),boundary=t.slice(0,t.indexOf('\r\n'));
const parts=t.split(boundary).filter(q=>/name="[^"]+"/.test(q)).map(q=>{const i=q.indexOf('\r\n\r\n');return{name:q.slice(0,i).match(/name="([^"]+)"/)[1],code:q.slice(i+4,-2)}});
const main=parts.find(q=>q.code.includes('"/city2d.js":"H4sI'));if(parts.length!==43||!main||await sha(main.code)!==expected.mainSha)throw Error('exact main');
const actual=await composeR849TrafficQA(main.code,expected);
const slotsOf=m=>new Map([...m.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const before=slotsOf(main.code),after=slotsOf(actual.main),changed=[...before.keys()].filter(n=>before.get(n)!==after.get(n));if(before.size!==267||after.size!==267||changed.length!==Object.keys(expected.assets).length||changed.some(n=>!Object.hasOwn(expected.assets,n)))throw Error('unrelated slot');
const unpack=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const rows=[];for(const n of staticNames){const a=before.get(n),b=after.get(n);if(!a||!b)throw Error('missing signed slot');rows.push({path:n,beforeRaw:await sha(await unpack(a)),afterRaw:await sha(await unpack(b)),beforeGzip:await sha(a),afterGzip:await sha(b),identical:a===b&&await unpack(a)===await unpack(b)})}
const changedStatic=rows.filter(q=>!q.identical);if(rows.length!==66||changedStatic.length!==2||!changedStatic.some(q=>q.path==='/city2d-traffic.js')||!changedStatic.some(q=>q.path==='/city2d-vehicles.js'))throw Error('signed scope divergence');
const modulesBefore=await Promise.all(parts.map(async q=>({name:q.name,sha:await sha(q.code)}))),modulesAfter=await Promise.all(parts.map(async q=>({name:q.name,sha:await sha(q===main?actual.main:q.code)})));const owner=modulesBefore.find(q=>q.name==='world63-address-inventory-control.mjs');if(owner?.sha!=='326a50b37df5eb2a5bf64999a736ef9082a934cabb60e19477a50d97b292265e')throw Error('owner changed');
const oldCity=await unpack(before.get('/city2d.js')),newCity=await unpack(after.get('/city2d.js'));const rideBlocks={};const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<i)throw Error('ride block '+a);return s.slice(i,j)};
for(const[a,b] of [['function canEnterSilver(','function matchingBusLine('],['let autoNavTimer=null,lastAutoNavAdvance=null;','function cancelAutoTrip(']]){const o=slice(oldCity,a,b),n=slice(newCity,a,b);if(o!==n)throw Error('ride flow conflict '+a);rideBlocks[a]=await sha(n)}
const expectedChangedByRide=['/city2d-auto-nav-progress.js','/city2d-apricot-transfer.js','/city2d-apricot-civic-bus.js','/city2d-xuelin-bus.js','/city2d-pocket.js','/city2d-visual-return.js'];if(expectedChangedByRide.some(n=>before.get(n)!==after.get(n)))throw Error('ride/pocket/lake unexpected overlap');
const changedRaw={};for(const n of changed){changedRaw[n]={before:await sha(await unpack(before.get(n))),after:await sha(await unpack(after.get(n))),beforeGzip:await sha(before.get(n)),afterGzip:await sha(after.get(n))}}
const verRefs={};for(const f of ['city2d-auto-nav-progress.js','city2d-apricot-transfer.js','city2d-apricot-civic-bus.js','city2d-xuelin-bus.js','city2d-pocket.js','city2d-visual-return.js']){const names=[...oldCity.matchAll(refRe(f))].map(v=>v[0]),newNames=[...newCity.matchAll(refRe(f))].map(v=>v[0]);if(names.length!==newNames.length||names.some((n,i)=>n!==newNames[i]))throw Error('existing ride/police/lake cache ref conflict '+f);verRefs[f]=names.length;}
const oldShell=await unpack(before.get('/open-world.html')),newShell=await unpack(after.get('/open-world.html'));if(newShell!==oldShell.replace(oneRef(oldShell,'city2d.js'),oneRef(oldShell,'city2d.js')+'-r849-transport-qa-v1'))throw Error('shell cache normalized mismatch');
const oldScope={"/city2d-traffic.js":{"before":"71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f","after":"96d69f3fe5bd90ebf5f75da4782314f65968747e27f12a851a78c26879ec23b7"},"/city2d-npc-street-mobility.js":{"before":"48a0a5c0fcba87e0cb2c3418903f501844655520cdeda18c01ad81da712812b6","after":"224f482d609fba09ff32d94e92c827ded0e5a6cd026e0dced880531b73a3f3d1"},"/city2d.js":{"before":"d66c9d0f8275e701f1442903f1b002ac4df0de3e8482b8648f96c9dacac3d34a","after":"7b880e4edf755c3ca4a7c63204fa29c4ff68bc64dd0e9647587a21362095136b"},"/open-world.html":{"before":"acdd623db859e3a4c8b97c344e36f404b18f0bed217ea25f06aa5b1c7280b3d2","after":"2af1445b6e691a01cd930fb9482bb2b28db908753883f39175a5e47b8c1d3d14"},"/city2d-vehicles.js":{"before":"b8be59655c2c66887aa7308686d06ed89accb84d24e4e7bb235284d82b656c86","after":"4c89ce267b35d665aba1e418fce675c6606cee8cbbf9db5fc89d93d684a25527"},"/city2d-apricot-network.js":{"before":"ea67d8b5f2eec18ab48bdea522b3788178a9e95c2e77d3d8374649a9c9395ea6","after":"536219a93d29d6e5224a8eb5477d8f9f3782b04f664fbd7424c2d264d307eb87"},"/city2d-apricot-previous.js":{"before":"f9875dd153ccd15e1bb8f11ff9913f16ca56626b17bd27ed3d8b264e2c4a6fdd","after":"15b165a571d32d01e46aeba22aa6fff28b3e74aa7c3ccfa6e02ec169dbe95f91"},"/city2d-regional-bus.js":{"before":"fa7f337c3fb0f18d4d85def2c40c209d7ef71ca5ffcd77059ef6b92fe2ec72df","after":"1abb2249290d8eb9b65e68950180e1c4eb967c5a7c3cc09726b40b9ba19d9521"},"/city2d-road-view.js":{"before":"f15aaa7ad1274eabcb6e9c768e8e6a719420ea43b6864e26b5693fc15725772d","after":"1f3dbfddb4db8a31d9ac8535d0df4f14dc8b2bf3188956506276ccfa9180c86a"},"/city2d-highway.js":{"before":"caf07de39746b4014d8cdb36691df87e7bdd090a095b7224d407a41286b7b561","after":"92b5c5b7e18db9ce158b7790756f69cbae40165831728362135c4ab5290689ef"},"/city2d-drive-practice.js":{"before":"85fffe96199789ccabbfb7a5bc2c20945e4df76e64444a4870de48c7c4f3a97d","after":"9f0537b85a5cc227bbbdd9e48013048578d50cf39750536918d3a6edaa43174a"},"/city2d-art.js":{"before":"a8d5e8e03dbd47012d1692a4fe379bdabb99a80c84e508ce70a5334299ed95f5","after":"49b9bd68ec225d1234bf4b64e60568deba24e76673983de60e0bb6619a9ecab9"},"/city2d-incident.js":{"before":"36d0e1c8d22ba6ec12d10f691fbde7c042031297cbcfef5442d055868626e318","after":"385e19f54b85e3860a1843967e8fdf5c28a60381114f541ee714130681d21a2c"},"/city2d-road-camera.js":{"before":"427776fd04df510420f0b11a37b51c809e1bdc75a5a8f39e99f653269d324ff5","after":"9ae528e2d159bbed5068ae0d952bd9903a27ad15aeb6f68d15f1b1c878d7af03"},"/city2d-society.js":{"before":"d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407","after":"7174a120202c4c3a0565f643f586199529684ab169ce220e0ebcd03562cefea3"},"/city2d-traffic-desk.js":{"before":"937781edd5ecbbb09c7fd3bef8baf10b819929fe1134213de844734f60a8bfeb","after":"38537ef0ea6650ba91eabf59148ef0b93073bf53868708504424b750a7983d10"},"/city2d-transit.js":{"before":"6de62fc2b58a50ce3e8703fc466926197f293cdab4773a2ca626b0a4b7c34f34","after":"cf683f6856278f545a5de01eda83fe2a90c98dcb7d4a9c573a4daf85f8dbe38c"}};
const equalAssets=Object.keys(actual.proof.assets).filter(n=>oldScope[n]?.before===actual.proof.assets[n]?.before&&oldScope[n]?.after===actual.proof.assets[n]?.after);
if(equalAssets.length!==15||equalAssets.includes('/city2d.js')||equalAssets.includes('/open-world.html'))throw Error('old traffic evidence drift');
const prevOwner={"name":"world63-address-inventory-control.mjs","sha":"326a50b37df5eb2a5bf64999a736ef9082a934cabb60e19477a50d97b292265e"};if(owner.sha!==prevOwner.sha)throw Error('owner evidence drift');
return {proof:{release,dep:active.id,parent:expected.mainSha,...actual.proof,moduleCount:parts.length,unchangedModules:parts.length-1,modulesBefore,modulesAfter,owner,changedRaw,signed:{count:rows.length,unchanged:64,changed:changedStatic,rows},rideBlocks,retainedRideAndPocketAndNoLake:true,retainedExistingCityCacheRefs:verRefs,priorShellCachePrefixPreserved:true,priorTrafficExactAssets:equalAssets,oldNineReapplication:0,productionWrites:0},test:{traffic:await unpack(after.get('/city2d-traffic.js')),npc:await unpack(after.get('/city2d-npc-street-mobility.js')),vehicles:await unpack(after.get('/city2d-vehicles.js')),ride:slice(newCity,'function canEnterSilver(','function matchingBusLine('),background:slice(newCity,'let autoNavTimer=null,lastAutoNavAdvance=null;','function cancelAutoTrip(')}};
}
