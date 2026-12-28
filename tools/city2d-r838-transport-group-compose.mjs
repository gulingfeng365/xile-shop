// R838 transportation-only composition of nine saved independent candidates.
// No production write, data migration, deployment or integration-branch mutation.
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
      "      const [dx,dy]=!world63OwnerPlay||driveSurface(road,x,y)==='paved'\n       ?followLane(road,x-road.x,y-road.y,stepX,stepY):[stepX,stepY];",
      "      const [dx,dy]=world63OwnerPlay\n       ?driveSurface(road,x,y)==='paved'?laneStepWithinDistance(stepX,stepY,\n        (a,b)=>followLane(road,x-road.x,y-road.y,a,b)):[stepX,stepY]\n       :followLane(road,x-road.x,y-road.y,stepX,stepY);"
    ],
    [
      "import {streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference} from './city2d-steering.js?v=w63-r310-auto-transmission-v1-r834-user-ui-e8005066b65e';",
      "import {streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference,laneStepWithinDistance} from './city2d-steering.js?v=w63-r310-auto-transmission-v1-r834-user-ui-e8005066b65e-r838-lane-distance';"
    ],
    [
      "   const scheduled=responseTraffic(manageQueues(traffic,rules,ambientTime??streetTime,world,\n    world63OwnerPlay?watchedRoadCar:undefined),scenes,closures);",
      "   const scheduled=responseTraffic(manageQueues(traffic,rules,ambientTime??streetTime,world,\n    world63OwnerPlay?watchedRoadCar:undefined,node=>streetInstruction(node,streetEventsNow,roadTime)),scenes,closures);"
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
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838TransportGroupPin={
 mainSha:'1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d',assetCount:266,
 assets:{'/city2d-traffic.js':'71ef6a3c1944325d2d747c04d2c87c8898c03a6b94938974a6277133009c759f',
 '/city2d-npc-street-mobility.js':'48a0a5c0fcba87e0cb2c3418903f501844655520cdeda18c01ad81da712812b6',
 '/city2d-steering.js':'e8005066b65eaa6a5b4557acf6e5a6bbad58242bf58a83488893b64c0e4bcb62',
 '/city2d.js':'3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719',
 '/city2d-road-view.js':'f15aaa7ad1274eabcb6e9c768e8e6a719420ea43b6864e26b5693fc15725772d',
 '/city2d-apricot-network.js':'ea67d8b5f2eec18ab48bdea522b3788178a9e95c2e77d3d8374649a9c9395ea6',
 '/city2d-apricot-previous.js':'f9875dd153ccd15e1bb8f11ff9913f16ca56626b17bd27ed3d8b264e2c4a6fdd',
 '/city2d-regional-bus.js':'fa7f337c3fb0f18d4d85def2c40c209d7ef71ca5ffcd77059ef6b92fe2ec72df',
 '/open-world.html':'8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6'}};
export const groupPRs=[1346,1349,1354,1364,1369,1375,1379,1384,1386];
export function transformR838TransportGroup(input,{cacheSuffix='-r838-transport-group-v1'}={}){
 const out={...input},counts={};const apply=(path,changes)=>{
  let s=out[path];for(const [a,b] of changes){
   const count=s.split(a).length-1,expected=path==='/city2d-npc-street-mobility.js'&&a.includes('const vx=bus?.doorX')?2:1;
   if(count!==expected)throw Error('anchor count '+path+' '+a.slice(0,90)+' '+count);
   s=s.split(a).join(b);counts[path]=(counts[path]??0)+count;
  }out[path]=s;
 };
 apply('/city2d-traffic.js',slots.traffic);apply('/city2d-npc-street-mobility.js',slots.npc);apply('/city2d.js',slots.city);
 if(out['/city2d-steering.js'].includes('export function laneStepWithinDistance'))throw Error('steering already present');
 out['/city2d-steering.js']+=slots.steering;
 const ref=(s,re)=>{const a=[...s.matchAll(re)];if(a.length!==1)throw Error('cache ref '+String(re));return a[0][0]};
 const trafficRe=/city2d-traffic\.js\?v=[^'"]+/g,npcRe=/city2d-npc-street-mobility\.js\?v=[^'"]+/g;
 let city=out['/city2d.js'];const trafficOld=ref(city,trafficRe),trafficNew=trafficOld+cacheSuffix;
 city=city.replace(trafficOld,trafficNew);const npcOld=ref(city,npcRe);city=city.replace(npcOld,npcOld+cacheSuffix);
 const steerRe=/city2d-steering\.js\?v=[^'"]+/g,steerOld=ref(city,steerRe);city=city.replace(steerOld,steerOld+cacheSuffix);
 // R838 has four more real consumers of changed exports: three actual
 // physical boarding/platform gates and the road replay's queue/paint solver.
 // Update references only; keep all original route and replay logic.
 const dependentCaches={};
 for(const path of ['/city2d-apricot-network.js','/city2d-apricot-previous.js','/city2d-regional-bus.js','/city2d-road-view.js']){
  const dep=out[path],oldRef=ref(dep,trafficRe);out[path]=dep.replace(oldRef,trafficNew);
  const file=path.slice(1),re=new RegExp(file.replaceAll('.','[.]')+'[?]v=[^\'"]+','g'),cityRef=ref(city,re);
  city=city.replace(cityRef,cityRef+cacheSuffix);dependentCaches[file]=cityRef+cacheSuffix;
 }
 out['/city2d.js']=city;
 const npc=out['/city2d-npc-street-mobility.js'],npcTraffic=ref(npc,trafficRe);out['/city2d-npc-street-mobility.js']=npc.replace(npcTraffic,trafficNew);
 const shell=out['/open-world.html'],shellRef=ref(shell,/\/world63-assets\/city2d\.js\?v=[^"']+/g);out['/open-world.html']=shell.replace(shellRef,shellRef+cacheSuffix);
 return {out,counts,cache:{traffic:trafficNew,npc:npcOld+cacheSuffix,steering:steerOld+cacheSuffix,shell:shellRef+cacheSuffix,dependents:dependentCaches}};
}
export async function composeR838TransportGroup(main,pin=r838TransportGroupPin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 const entries={},input={};
 for(const [path,digest]of Object.entries(pin.assets)){const found=at.filter(x=>x[1]===path);if(found.length!==1)throw Error(path);
  const a=found[0],t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(t)!==digest)throw Error('asset baseline '+path);input[path]=t;entries[path]=a;
 }
 const {out,counts,cache}=transformR838TransportGroup(input);
 let next=main;const pairs=[],assets={};
 for(const [path,n]of Object.entries(out)){const a=entries[path],bytes=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=30000)b+=String.fromCharCode(...bytes.slice(i,i+30000));
  const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot '+path);next=next.replace(a[0],slot);pairs.push([slot,a[0]]);assets[path]={before:await sha(input[path]),after:await sha(n)};
 }
 let inverse=next;for(const [a,b]of pairs.reverse())inverse=inverse.replace(a,b);if(inverse!==main)throw Error('inverse mismatch');
 return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets,counts,cache,groupPRs}};
}
