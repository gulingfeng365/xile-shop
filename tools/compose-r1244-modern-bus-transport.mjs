// R1244 actual deployed modern map transport source-only release composition.
// Pinned to observed official content/v2 payloads, not stale site source blobs.
// No read/write/network/deploy side effects. Caller must retain all original
// modules, bindings, QA and release authority. This does not activate a map.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
const originModules=Object.freeze({"worker.js":"0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580","world63-map296-entry.mjs":"d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd"});
const plan=[
  {
    "name": "city2d-traffic.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "998f52f0d9fb7e3dedc2d539b0b4cc14ed194f0dc6b102ef0786e7fe96794c02",
    "candidateSha": "c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380",
    "legacySha": "0eef2fbbf5d8567669650359e13f0110714fbddd89e8f3b1baedd35c78abc718",
    "edits": [
      {
        "before": " const shift=Math.max(0,reach+.75-margin);\n return {x:curbX-shift*s,y:curbY+shift*c};\n}\n// Keep the boarding gate anchored to exactly the same aperture/ground\n// projection used by drawTraffic. The curb marker alone is not proof that\n// the two physical metres from curb to vehicle have remained passable.",
        "after": " const shift=Math.max(0,reach+.75-margin);\n return {x:curbX-shift*s,y:curbY+shift*c};\n}\n// Passenger visuals and the physical gate share the same open right-side\n// aperture and cleared standing point. A terminal unloading hold is evidence\n// for drawing/alighting only: it can never become a boarding stop.\nexport function streetBusPassengerDoor(bus){\n if(!bus?.bus||bus.doors!=null&&(!Number.isFinite(bus.doors)||bus.doors<.6))return null;\n let witness=bus,alightOnly=bus.alightOnly===true;\n const held=bus.passengerLayover;\n if(held&&!(Number.isFinite(held.elapsed)&&held.elapsed>=2400&&\n    bus.alightOnly===true&&bus.stopped===true&&bus.atStop)){\n  if(![held.elapsed,held.x,held.y,held.footX,held.footY,held.doorX,held.doorY,\n       bus.x,bus.y,bus.angle].every(Number.isFinite)||held.elapsed<0||held.elapsed>=2400||\n     typeof held.name!=='string'||!held.name||![1,-1].includes(held.d)||\n     Math.hypot(bus.x-held.x,bus.y-held.y)>.01||Math.abs(Math.sin(bus.angle))>.002||\n     Math.cos(bus.angle)*held.d<.999)return null;\n  witness={...bus,stopped:true,atStop:held.name,footX:held.footX,footY:held.footY,\n   doorX:held.doorX,doorY:held.doorY};\n  alightOnly=true;\n }\n const door=streetBusAccess(witness,busMode(bus));\n const standing=streetBusStandingPoint(witness,door);\n return door&&standing?{door,standing,alightOnly}:null;\n}\n// Keep the boarding gate anchored to exactly the same aperture/ground\n// projection used by drawTraffic. The curb marker alone is not proof that\n// the two physical metres from curb to vehicle have remained passable.",
        "count": 1
      },
      {
        "before": "    rendered.route!==bus.route||rendered.vehicleId!==bus.vehicleId||rendered.cycle!==bus.cycle||\n    rendered.atStop!==bus.atStop||rendered.nextStop!==bus.nextStop||\n    rendered.groundRevision!==bus.groundRevision||bus.alightOnly||rendered.alightOnly)return false;\n const mode=busMode(bus),door=streetBusAccess(bus,mode),shown=streetBusAccess(rendered,busMode(rendered));\n if(!door||!shown||door.side!==shown.side||\n    Math.hypot(door.thresholdX-shown.thresholdX,door.thresholdY-shown.thresholdY)>.01||\n    Math.hypot(door.curbX-shown.curbX,door.curbY-shown.curbY)>.01||\n    Math.hypot(x-bus.doorX,y-bus.doorY)>=44||!walkable(x,y))return false;",
        "after": "    rendered.route!==bus.route||rendered.vehicleId!==bus.vehicleId||rendered.cycle!==bus.cycle||\n    rendered.atStop!==bus.atStop||rendered.nextStop!==bus.nextStop||\n    rendered.groundRevision!==bus.groundRevision||bus.alightOnly||rendered.alightOnly)return false;\n const access=streetBusPassengerDoor(bus),painted=streetBusPassengerDoor(rendered);\n if(!access||!painted||access.alightOnly||painted.alightOnly)return false;\n const mode=busMode(bus),{door}=access,shown=painted.door;\n if(door.side!==shown.side||\n    Math.hypot(door.thresholdX-shown.thresholdX,door.thresholdY-shown.thresholdY)>.01||\n    Math.hypot(door.curbX-shown.curbX,door.curbY-shown.curbY)>.01||\n    Math.hypot(x-bus.doorX,y-bus.doorY)>=44||!walkable(x,y))return false;",
        "count": 1
      },
      {
        "before": "  return true\n };\n const {thresholdX:u,thresholdY:v}=door;\n const {x:a,y:b}=streetBusStandingPoint(bus,door);\n const surface=bodies.filter(q=>q&&q.level!=='underpass');\n // Walking may escape an existing overlap. Boarding must start from a\n // clear platform, even if the approach is zero length at the exact curb.",
        "after": "  return true\n };\n const {thresholdX:u,thresholdY:v}=door;\n const {x:a,y:b}=access.standing;\n const surface=bodies.filter(q=>q&&q.level!=='underpass');\n // Walking may escape an existing overlap. Boarding must start from a\n // clear platform, even if the approach is zero length at the exact curb.",
        "count": 1
      },
      {
        "before": "   const mode=busMode(a),[length,width]=transitSize[mode];\n   if(lowBeam)beams(c,a.x,a.y,a.angle,[length/2,width/2],'low');\n   c.save();c.translate(a.x,a.y);\n   const door=streetBusAccess(a,mode);\n   const standing=streetBusStandingPoint(a,door);\n   if(door){\n    // Ground paint uses map coordinates, not the side facing the camera.\n    c.strokeStyle='#fbcd76';c.lineWidth=2.6;c.beginPath();",
        "after": "   const mode=busMode(a),[length,width]=transitSize[mode];\n   if(lowBeam)beams(c,a.x,a.y,a.angle,[length/2,width/2],'low');\n   c.save();c.translate(a.x,a.y);\n   const access=streetBusPassengerDoor(a),door=access?.door,standing=access?.standing;\n   if(door){\n    // Ground paint uses map coordinates, not the side facing the camera.\n    c.strokeStyle='#fbcd76';c.lineWidth=2.6;c.beginPath();",
        "count": 1
      },
      {
        "before": "    c.strokeStyle='#254635';c.lineWidth=1.4;c.stroke();\n    c.beginPath();c.moveTo(0,-4);c.lineTo(0,-35);c.stroke();\n    c.fillStyle='#254635';c.beginPath();c.roundRect(-24,-53,48,18,6);c.fill();\n    c.font='bold 11px system-ui';c.textAlign='center';c.fillStyle='#ffeaaf';c.fillText(a.alightOnly?'下车侧':'车门侧',0,-40)\n   }\n   c.restore()\n  }else{",
        "after": "    c.strokeStyle='#254635';c.lineWidth=1.4;c.stroke();\n    c.beginPath();c.moveTo(0,-4);c.lineTo(0,-35);c.stroke();\n    c.fillStyle='#254635';c.beginPath();c.roundRect(-24,-53,48,18,6);c.fill();\n    c.font='bold 11px system-ui';c.textAlign='center';c.fillStyle='#ffeaaf';c.fillText(access.alightOnly?'下车侧':'车门侧',0,-40)\n   }\n   c.restore()\n  }else{",
        "count": 1
      },
      {
        "before": "// Real seconds, 24 street units per metre. Keep the low recovery\n// speed for delayed queues and routes without a known street axis.\nexport function civilPace(v,world){\n if(v.bus||!world||!/^([ahv])\\d+\\//.test(v.route))return TRAFFIC_CRUISE;\n if(v.route[0]==='a'&&world.at(v.x,v.y)?.network?.tunnel)return 504;\n return v.axis===1?180:210\n}",
        "after": "// Real seconds, 24 street units per metre. Keep the low recovery\n// speed for delayed queues and routes without a known street axis.\nexport function civilPace(v,world){\n if(!world||!/^([ahv])\\d+\\//.test(v.route))return TRAFFIC_CRUISE;\n // Ordinary westbound street buses follow the same 2.5x motion clock as\n // cars. Match the downstream ambient solver's existing surface speed cap;\n // the 92u/s recovery pace permanently lagged their nominal street path.\n // Published scheduled services have their own clocks, not this route id.\n if(v.bus)return /^h\\d+\\//.test(v.route)?245:TRAFFIC_CRUISE;\n if(v.route[0]==='a'&&world.at(v.x,v.y)?.network?.tunnel)return 504;\n return v.axis===1?180:210\n}",
        "count": 1
      }
    ]
  },
  {
    "name": "city2d-npc-street-mobility.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "dc12f170b18c146522760c20c0784b26582aae82eb8c7a0b8a88a9665ede33d2",
    "candidateSha": "526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df",
    "legacySha": "48a0a5c0fcba87e0cb2c3418903f501844655520cdeda18c01ad81da712812b6",
    "edits": [
      {
        "before": "import {colors} from './city2d-fleet.js?v=w63owner2-r149-pr71';",
        "after": "import {colors} from './city2d-fleet.js?v=w63owner2-r149-pr71';\nimport {streetBusPassengerDoor} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1-ambient-bus-pace-v1-shared-door-v1';",
        "count": 1
      },
      {
        "before": "\n// A shared bus can change route at the hub. Link both sides by physical\n// vehicle and scheduled arrival, independent of frame rate and player seat.\nexport function scheduledBusRiders(buses,phase){\n const people=[],onboard=[],handled=new Set();\n if(!Number.isFinite(phase))return {people,onboard,handled};\n for(const b of buses){",
        "after": "\n// A shared bus can change route at the hub. Link both sides by physical\n// vehicle and scheduled arrival, independent of frame rate and player seat.\nexport function scheduledBusRiders(buses,phase,clearFootway=null){\n const people=[],onboard=[],handled=new Set();\n if(!Number.isFinite(phase))return {people,onboard,handled};\n for(const b of buses){",
        "count": 1
      },
      {
        "before": "  });\n  const held=b.passengerLayover;\n  if(held){\n   const {elapsed,name,footX,footY,doorX,doorY}=held;\n   if(elapsed>=0&&elapsed<2400&&[footX,footY,doorX,doorY].every(Number.isFinite))\n    people.push({...rider(phase-elapsed,name),travel:'下车',step:walkStep(phase),\n     x:lerp(doorX,footX,elapsed/2400),y:lerp(doorY,footY,elapsed/2400)});\n   continue;\n  }\n  if(b.layover)continue;\n  const next=rider(b.arrivalPhase,b.nextStop);\n  if(!b.stopped||t>=6400){onboard.push(next);continue}\n  if(!b.atStop||b.doors<.6||![b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite))continue;\n  const place=(person,u,travel)=>people.push({...person,travel,\n   x:lerp(b.footX,b.doorX,u),y:lerp(b.footY,b.doorY,u),step:travel==='候车'?0:walkStep(phase)});\n  if(!b.departureOnly&&t<2400&&phase-t>0)place(rider(phase-t,b.atStop),1-t/2400,'下车');\n  if(!b.alightOnly&&t>=2400)place(next,Math.max(0,(t-4000)/2400),t<4000?'候车':'上车');\n }\n return {people,onboard,handled}\n}",
        "after": "  });\n  const held=b.passengerLayover;\n  if(held){\n   const {elapsed,name}=held,access=streetBusPassengerDoor(b);\n   if(elapsed>=0&&elapsed<2400&&access?.alightOnly&&typeof clearFootway==='function'&&clearFootway(access.standing.x,access.standing.y)===true)\n    people.push({...rider(phase-elapsed,name),travel:'下车',step:walkStep(phase),\n     x:lerp(access.door.thresholdX,access.standing.x,elapsed/2400),\n     y:lerp(access.door.thresholdY,access.standing.y,elapsed/2400)});\n   continue;\n  }\n  if(b.layover)continue;\n  const next=rider(b.arrivalPhase,b.nextStop);\n  if(!b.stopped||t>=6400){onboard.push(next);continue}\n  // NPC visuals require the original surveyed curb/door witness. A legacy\n  // player-only fallback to the threshold cannot prove a passenger stands outside.\n  if(!b.atStop||![b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite))continue;\n  const access=streetBusPassengerDoor(b);\n  if(!access||typeof clearFootway!=='function'||clearFootway(access.standing.x,access.standing.y)!==true)continue;\n  const {standing,door}=access;\n  const place=(person,u,travel)=>people.push({...person,travel,\n   x:lerp(standing.x,door.thresholdX,u),y:lerp(standing.y,door.thresholdY,u),step:travel==='候车'?0:walkStep(phase)});\n  if(!b.departureOnly&&t<2400&&phase-t>0)place(rider(phase-t,b.atStop),1-t/2400,'下车');\n  if(!access.alightOnly&&t>=2400)place(next,Math.max(0,(t-4000)/2400),t<4000?'候车':'上车');\n }\n return {people,onboard,handled}\n}",
        "count": 1
      },
      {
        "before": " }\n\n // Moving poses have no curb. Never derive a passenger position from a passing hull.\n const scheduled=scheduledBusRiders(buses||[],busPhase);\n stats.transitRide+=scheduled.onboard.length;\n for(const rider of scheduled.people){\n  people.push(rider);\n  stats[rider.travel==='候车'?'transitWait':rider.travel==='上车'?'transitBoard':'transitAlight']++;\n }\n const stopBuses=(buses||[]).filter(b=>!scheduled.handled.has(b)&&b?.stopped&&b.atStop&&(b.doors==null||b.doors>=.6)&&\n  [b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite));\n for(const tile of tiles){\n  if(!tile||tile.lake)continue;\n  const seed=hash('transit-'+(tile.key||tile.x));\n  const cycle=transitCycle(ms,seed);\n  const owns=(x,y)=>column(x)===column(tile.x)&&row(y)===row(tile.y);\n  const bus=stopBuses.find(b=>owns(b.footX,b.footY));\n  const waiting=waitingStops.find(p=>p&&owns(p.x,p.y));\n  const tram=tile.avenue?.tram?tramPose(tile,ms,1):null;\n  const platform=bus?{x:bus.footX,y:bus.footY,mode:'公交',vehicle:bus}\n   :waiting?{x:waiting.x,y:waiting.y,mode:'公交',vehicle:null}\n   :tram&&tile.avenue.station?{x:tile.x+631,y:tile.y+rail.mid+rail.platform,mode:'有轨电车',vehicle:tram}\n   :metroStop&&owns(metroStop.x,metroStop.y)",
        "after": " }\n\n // Moving poses have no curb. Never derive a passenger position from a passing hull.\n const scheduled=scheduledBusRiders(buses||[],busPhase,clearFootway);\n stats.transitRide+=scheduled.onboard.length;\n for(const rider of scheduled.people){\n  people.push(rider);\n  stats[rider.travel==='候车'?'transitWait':rider.travel==='上车'?'transitBoard':'transitAlight']++;\n }\n const stopBuses=(buses||[]).filter(b=>!scheduled.handled.has(b)&&b?.stopped&&b.atStop&&\n  [b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite))\n  .map(bus=>({bus,access:streetBusPassengerDoor(bus)})).filter(b=>b.access&&clearFootway(b.access.standing.x,b.access.standing.y)===true);\n for(const tile of tiles){\n  if(!tile||tile.lake)continue;\n  const seed=hash('transit-'+(tile.key||tile.x));\n  const cycle=transitCycle(ms,seed);\n  const owns=(x,y)=>column(x)===column(tile.x)&&row(y)===row(tile.y);\n  const heldBus=stopBuses.find(b=>owns(b.access.standing.x,b.access.standing.y));\n  const bus=heldBus?.bus,busAccess=heldBus?.access;\n  const waiting=waitingStops.find(p=>p&&owns(p.x,p.y));\n  const tram=tile.avenue?.tram?tramPose(tile,ms,1):null;\n  const platform=bus?{...busAccess.standing,mode:'公交',vehicle:bus}\n   :waiting?{x:waiting.x,y:waiting.y,mode:'公交',vehicle:null}\n   :tram&&tile.avenue.station?{x:tile.x+631,y:tile.y+rail.mid+rail.platform,mode:'有轨电车',vehicle:tram}\n   :metroStop&&owns(metroStop.x,metroStop.y)",
        "count": 1
      },
      {
        "before": "   npcMobility:'transit',dir:1,step:0\n  };\n  const doorsOpen=platform.mode==='公交'\n   ?!!bus\n   :platform.mode==='有轨电车'?platform.vehicle.doors>=.6\n   :metroDoors>=.6;\n  if(!platform.vehicle||cycle.phase==='wait'||!doorsOpen&&cycle.phase==='board'){\n   rider.x=platform.x;rider.y=platform.y;rider.travel='候车';rider.step=0;\n   stats.transitWait++;\n   people.push(rider);\n  }else if(cycle.phase==='board'){\n   const vx=bus?.doorX??platform.vehicle.x??platform.x,vy=bus?.doorY??platform.vehicle.y??platform.y;\n   rider.x=lerp(platform.x,vx,cycle.u);rider.y=lerp(platform.y,vy,cycle.u);\n   rider.travel='上车';rider.step=walkStep(ms);\n   stats.transitBoard++;",
        "after": "   npcMobility:'transit',dir:1,step:0\n  };\n  const doorsOpen=platform.mode==='公交'\n   ?!!bus&&!busAccess.alightOnly\n   :platform.mode==='有轨电车'?platform.vehicle.doors>=.6\n   :metroDoors>=.6;\n  if(!platform.vehicle||cycle.phase==='wait'||!doorsOpen&&cycle.phase==='board'){\n   rider.x=platform.x;rider.y=platform.y;rider.travel='候车';rider.step=0;\n   stats.transitWait++;\n   people.push(rider);\n  }else if(cycle.phase==='board'){\n   const vx=busAccess?.door.thresholdX??platform.vehicle.x??platform.x,vy=busAccess?.door.thresholdY??platform.vehicle.y??platform.y;\n   rider.x=lerp(platform.x,vx,cycle.u);rider.y=lerp(platform.y,vy,cycle.u);\n   rider.travel='上车';rider.step=walkStep(ms);\n   stats.transitBoard++;",
        "count": 1
      },
      {
        "before": "   stats.transitRide++;\n   // Hidden while riding with the vehicle; the moving bus/tram is the visible ride.\n  }else if(cycle.phase==='alight'){\n   const vx=bus?.doorX??platform.vehicle.x??platform.x,vy=bus?.doorY??platform.vehicle.y??platform.y;\n   rider.x=lerp(vx,platform.x,cycle.u);rider.y=lerp(vy,platform.y+(tram&&!bus?10:0),cycle.u);\n   rider.travel='下车';rider.step=walkStep(ms);\n   stats.transitAlight++;",
        "after": "   stats.transitRide++;\n   // Hidden while riding with the vehicle; the moving bus/tram is the visible ride.\n  }else if(cycle.phase==='alight'){\n   const vx=busAccess?.door.thresholdX??platform.vehicle.x??platform.x,vy=busAccess?.door.thresholdY??platform.vehicle.y??platform.y;\n   rider.x=lerp(vx,platform.x,cycle.u);rider.y=lerp(vy,platform.y+(tram&&!bus?10:0),cycle.u);\n   rider.travel='下车';rider.step=walkStep(ms);\n   stats.transitAlight++;",
        "count": 1
      }
    ]
  },
  {
    "name": "city2d-ambient-motion.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "3ced8fdaa3c51772d5412a122b4983b99358cdaf4197c2c6ebbf8ccb4fd75560",
    "candidateSha": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
    "legacySha": "180783612a27a775f4049a023c175ee05b9b2195b1f844e88b69c135d139d150",
    "edits": [
      {
        "before": "./city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1'",
        "after": "./city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1-ambient-bus-pace-v1-shared-door-v1'",
        "count": 1
      }
    ]
  },
  {
    "name": "city2d.js",
    "owner": "world63-map296-entry.mjs",
    "originalSha": "a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a",
    "candidateSha": "5483d453118f9028af24b290c6cfbc30f1a63cac295aebc89bd91b0524523561",
    "legacySha": "04721cec65d9bc2b6569697cfe8168bf14033acaae575854402a81f0df5a4225",
    "edits": [
      {
        "before": "./city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1'",
        "after": "./city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1-ambient-bus-pace-v1-shared-door-v1'",
        "count": 2
      },
      {
        "before": "./city2d-npc-street-mobility.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-legacy-street-density-v1-signed-bay-v1-visible-clock-carry-v1-road-clock-hold-v1'",
        "after": "./city2d-npc-street-mobility.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-legacy-street-density-v1-signed-bay-v1-visible-clock-carry-v1-road-clock-hold-v1-ambient-bus-pace-v1-shared-door-v1'",
        "count": 1
      },
      {
        "before": "./city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1'",
        "after": "./city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1'",
        "count": 2
      }
    ]
  },
  {
    "name": "open-world.html",
    "owner": "worker.js",
    "originalSha": "ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4",
    "candidateSha": "7401c703494c0d1cbcce80c210cfdfa18298aa82f370a1a743a9cc181add857a",
    "legacySha": null,
    "edits": [
      {
        "before": "/world63-assets/city2d.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-rooms-517127a2ca2c-rescue-91381c77e0a9-community-39f005c43465-stock-fe30ede898-inquiry-69f0767df52f-entry-00b48fd73480-firefloor-74e9f130e646-art514-bddcf359f1-xl32bus507-7ebf1269b533-delivery-clock-v1-culture532-8c25f0a8fd-door533-83faef5130-xl32rail507-54fbdc7d3533-railqueryfix-30fec83c68cd-home532-7580c114a7-inside-08d100fda9-resume509-fba780d0a6f7-catalog-1e06a8647721-catalog-response-8b594f7b6500-resume511-local-b4baa26f17eb-zebra-foot-4d0cf160bec8-xl32roadview514-893fa9d3800b-xl32pack533-b6d4bc03fb4c-xl32frontage581-bd4dddcc83e0-xl32furniture532-df8b3109beca-xl32daily532-754acf4f206d-xl32junction514-6058e30dfe09-xl32fixture514-d3474dc3da63-toll81c04cfb-waterHull-2e58066ea37c-outdoorfarm-0417a59ca0c8-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-districtInfill692-8e069f14-c38-alias-domain-v1-formal-local-scene-v2-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-motion-v6-formal-batch-freight-v1-orbitBitmap-390eb59bf059-public-services707v1-formal-economic-pressure-v1-heavyYard-d8a55aa1c993-formal-response-diagnostic-v1-encounter-pending-v1-progress-foot-r561-formal-scene-readout-v7-secureRegisteredParking-bc3cd5e5ab81-rescueAuto-febf80c1c409-formal-income-v1-legacy-street-density-v1-ruralIndependent572v1-street-impact-continuity-v1-presenceAck-r591v1-formal-workforce-capacity-v1-workforce-guard-v2-ruralFeederTyped595v1-physical-sites-v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-legacyLandmark621v1-ruralLongFeeder10kmV1-ruralLongFeeder10kmBatch2V1-ruralVerifiedTownChainV1-urbanApartmentAddressV1-stats-e2efe140b8d4-firm-6532f33bdc98-industry-cc62a29daece-legacy-b92c42e1594d-entry44-5fc8c45350c1-retail-9c2364bbeeaf-compact-route-v1-clinic-guide-5cf58fa5d390-bakery-e3cf65bfcb1e-metro261-9c57454e4ea8-lease532-6ca576d60cdd-stick533-e21e0efd2394-contacts23-1ba1f32aabe1-popview-4dc094ddd496-weather24-958c158593ff-directorysync-0b8f2f803719-metroqueue-b6d51af1f551-clinicread-de437b33d294-firmowner-431708a159b8-industryread-6e75e7966443-shopfoot-bd33da0d8831-crew34-9415716a1450-rideowner-6b6035a4a014-clinicwait-7d962de51e47-life-568f6692b5d0-g10armor-04d65d8e50b3-g10policepos-7d90d5979817-g10policehandover-530491c33ba8-g10ticket-26b40c24ceeb-g10court-86a10e2878da-g10-practice-50179b8e5613-g10yunbu-389d80357e3b-serviceWall514-920b72a37215-r602diag-c899e9497f28-g10scene1132-bd50cc92a7f5-g10rent-a2c5f0f6341a-g10probe-c2d66cf60d4a-g10weather24-v1-g10alight1177-aa1d6cd05b2e-xl58-railrole-v1-g10mealquote-9b4472a16767-housing1060-v1-housing1060-search-v1-walk-cancel-caption-v1-housing705-R797-v1-rail-placed-visual-r797-v1-g10pilot-lifecycle-v1-rural-visit-scoped-r797-v1-perspective-touch-v1-g10rural-visit-finder-v1-bakery-handoff-visible-v1-g10finder-mode-v1-municipal-case-timeline-v1-g10vocational-v1-recovered-depot-status-v1-timed-freight-status-v1-g10-station-readout-v1-g10fc-3d45f9787c71-food-quote-known-v1-family-mobility-reference-v1-g10utility-07c3d0e59e1c-single-visit-v1-g10-lakeashore-b960a561b0b7-retail-exact-door-v1-g10-six-campus-v1-live-closure-v1-clinic-availability-v1-rural-shoulder-bad0f14c39f7-r834-user-ui-c3f99d3cbf40-compact-activity-v1-g10campusrev-17d6267311ac-original-run-3e2c3aeaef0d-g07-812f978b8fe0-twilight-r838-v1-perfocus-mask-r838-v1-r838-safe-three-v1-g07-79cfb2c81ba1-g10-privacy-ff9f9fb34b4a-navFourR841-g07-ff2822947889-g07-05d5052526f2-g10-recruitment-c5402aac9035-obliqueCross1340-rideContinuity1341-1388-g10-source-combo-6b8cc5fef749-xlrt-http-scope-v1-xlrt-observed-r859-v1-xlrt-readback-r864-v1-xl32through-r868-v2-crossingwait-r872-v1-dealerDeliveryCounterR873v1-xlrt-npc-static-r889-v1-xlrt-npc-static-atomic-r890-v1-bus-zebra-lifecycle-r891-v1-xlrt-npc-static-diagnostic-r891-v1-bus-local-marked-rejoin-r893-v1-initial-read-diagnostic-r895-v1-idleReadPulseFence-v1-fafa3ed19d6f-current-activity-scene-v1-seal-stable-v2\"",
        "after": "/world63-assets/city2d.js?v=w63owner2-r477-pop-lifecycle-host-v2-pop-market-v2-pop-retail-v1-farm-cb3541c9a1-sync-ac19345df8-rooms-517127a2ca2c-rescue-91381c77e0a9-community-39f005c43465-stock-fe30ede898-inquiry-69f0767df52f-entry-00b48fd73480-firefloor-74e9f130e646-art514-bddcf359f1-xl32bus507-7ebf1269b533-delivery-clock-v1-culture532-8c25f0a8fd-door533-83faef5130-xl32rail507-54fbdc7d3533-railqueryfix-30fec83c68cd-home532-7580c114a7-inside-08d100fda9-resume509-fba780d0a6f7-catalog-1e06a8647721-catalog-response-8b594f7b6500-resume511-local-b4baa26f17eb-zebra-foot-4d0cf160bec8-xl32roadview514-893fa9d3800b-xl32pack533-b6d4bc03fb4c-xl32frontage581-bd4dddcc83e0-xl32furniture532-df8b3109beca-xl32daily532-754acf4f206d-xl32junction514-6058e30dfe09-xl32fixture514-d3474dc3da63-toll81c04cfb-waterHull-2e58066ea37c-outdoorfarm-0417a59ca0c8-formalpop657v3-vehicleWater-80952aa7dd34-legacyregistry667v1-formal-clinic-v1-formal-sanitation-v1-formal-household-5afbbdb25913-vehicleRescue-2b2f26ac8c27-formal600k-admission-v1-vehiclePull-aeaea2a7d9ff-municipal649v2-vehicleHaul-6f5d13d80d7b-vehicleRepair-07b6f42e965f-districtInfill692-8e069f14-c38-alias-domain-v1-formal-local-scene-v2-formal-manufacturing-evidence-v1-formal-manufacturing-lots-v1-formal-motion-v6-formal-batch-freight-v1-orbitBitmap-390eb59bf059-public-services707v1-formal-economic-pressure-v1-heavyYard-d8a55aa1c993-formal-response-diagnostic-v1-encounter-pending-v1-progress-foot-r561-formal-scene-readout-v7-secureRegisteredParking-bc3cd5e5ab81-rescueAuto-febf80c1c409-formal-income-v1-legacy-street-density-v1-ruralIndependent572v1-street-impact-continuity-v1-presenceAck-r591v1-formal-workforce-capacity-v1-workforce-guard-v2-ruralFeederTyped595v1-physical-sites-v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-legacyLandmark621v1-ruralLongFeeder10kmV1-ruralLongFeeder10kmBatch2V1-ruralVerifiedTownChainV1-urbanApartmentAddressV1-stats-e2efe140b8d4-firm-6532f33bdc98-industry-cc62a29daece-legacy-b92c42e1594d-entry44-5fc8c45350c1-retail-9c2364bbeeaf-compact-route-v1-clinic-guide-5cf58fa5d390-bakery-e3cf65bfcb1e-metro261-9c57454e4ea8-lease532-6ca576d60cdd-stick533-e21e0efd2394-contacts23-1ba1f32aabe1-popview-4dc094ddd496-weather24-958c158593ff-directorysync-0b8f2f803719-metroqueue-b6d51af1f551-clinicread-de437b33d294-firmowner-431708a159b8-industryread-6e75e7966443-shopfoot-bd33da0d8831-crew34-9415716a1450-rideowner-6b6035a4a014-clinicwait-7d962de51e47-life-568f6692b5d0-g10armor-04d65d8e50b3-g10policepos-7d90d5979817-g10policehandover-530491c33ba8-g10ticket-26b40c24ceeb-g10court-86a10e2878da-g10-practice-50179b8e5613-g10yunbu-389d80357e3b-serviceWall514-920b72a37215-r602diag-c899e9497f28-g10scene1132-bd50cc92a7f5-g10rent-a2c5f0f6341a-g10probe-c2d66cf60d4a-g10weather24-v1-g10alight1177-aa1d6cd05b2e-xl58-railrole-v1-g10mealquote-9b4472a16767-housing1060-v1-housing1060-search-v1-walk-cancel-caption-v1-housing705-R797-v1-rail-placed-visual-r797-v1-g10pilot-lifecycle-v1-rural-visit-scoped-r797-v1-perspective-touch-v1-g10rural-visit-finder-v1-bakery-handoff-visible-v1-g10finder-mode-v1-municipal-case-timeline-v1-g10vocational-v1-recovered-depot-status-v1-timed-freight-status-v1-g10-station-readout-v1-g10fc-3d45f9787c71-food-quote-known-v1-family-mobility-reference-v1-g10utility-07c3d0e59e1c-single-visit-v1-g10-lakeashore-b960a561b0b7-retail-exact-door-v1-g10-six-campus-v1-live-closure-v1-clinic-availability-v1-rural-shoulder-bad0f14c39f7-r834-user-ui-c3f99d3cbf40-compact-activity-v1-g10campusrev-17d6267311ac-original-run-3e2c3aeaef0d-g07-812f978b8fe0-twilight-r838-v1-perfocus-mask-r838-v1-r838-safe-three-v1-g07-79cfb2c81ba1-g10-privacy-ff9f9fb34b4a-navFourR841-g07-ff2822947889-g07-05d5052526f2-g10-recruitment-c5402aac9035-obliqueCross1340-rideContinuity1341-1388-g10-source-combo-6b8cc5fef749-xlrt-http-scope-v1-xlrt-observed-r859-v1-xlrt-readback-r864-v1-xl32through-r868-v2-crossingwait-r872-v1-dealerDeliveryCounterR873v1-xlrt-npc-static-r889-v1-xlrt-npc-static-atomic-r890-v1-bus-zebra-lifecycle-r891-v1-xlrt-npc-static-diagnostic-r891-v1-bus-local-marked-rejoin-r893-v1-initial-read-diagnostic-r895-v1-idleReadPulseFence-v1-fafa3ed19d6f-current-activity-scene-v1-seal-stable-v2-ambient-bus-pace-v1-shared-door-v1\"",
        "count": 1
      }
    ]
  }
];
const sha=value=>createHash('sha256').update(value).digest('hex');
const invariant=(ok,message)=>{if(!ok)throw new Error('R1244 modern bus: '+message)};
const entry='world63-map296-entry.mjs',worker='worker.js';
export const modernBusR1244SourcePin=Object.freeze({
 version:'R1244',sourceCandidate:'1450048a4e0fcb549fdf1c797663709b21691c48',
 modules:originModules,assets:Object.freeze(plan.map(({name,owner,originalSha,candidateSha,legacySha})=>Object.freeze({name,owner,originalSha,candidateSha,legacySha})))
});
function occurrences(s,key){return s.split(key).length-1}
function decoded(packed,name){
 invariant(packed.startsWith('H4sIA')&&packed.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(packed),name+' malformed gzip');
 const b=Buffer.from(packed,'base64');invariant(b.toString('base64')===packed,name+' noncanonical gzip');
 const bytes=gunzipSync(b),source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 invariant(Buffer.from(source,'utf8').equals(bytes),name+' source UTF8 roundtrip');
 return {source,sha:sha(bytes)};
}
function scan(s,name){
 const key='"/'+name+'":"',found=[];let from=0;
 for(;;){
  const keyAt=s.indexOf(key,from);if(keyAt<0)break;
  const start=keyAt+key.length,end=s.indexOf('"',start);
  invariant(end>start,name+' unterminated asset');
  const packed=s.slice(start,end);
  const value=decoded(packed,name);
  found.push({start,end,packed,...value});
  from=end+1;
 }
 return found;
}
function onlyModuleAsset(modules,p){
 const modern=scan(modules[p.owner],p.name);
 invariant(modern.length===1&&modern[0].sha===p.originalSha,p.name+' modern owner/pin mismatch');
 const other=p.owner===entry?worker:entry,legacy=scan(modules[other],p.name);
 invariant(p.legacySha?legacy.length===1&&legacy[0].sha===p.legacySha:legacy.length===0,p.name+' legacy owner/pin mismatch');
 return modern[0];
}
function literalTransform(source,edits,inverse=false){
 let next=source;
 for(const edit of inverse?[...edits].reverse():edits){
  const from=inverse?edit.after:edit.before,to=inverse?edit.before:edit.after;
  invariant(occurrences(next,from)===edit.count,'literal anchor count mismatch');
  next=next.split(from).join(to);
 }
 return next;
}
function splicePinned(s,items){
 let out=s,upper=s.length;
 for(const x of [...items].sort((a,b)=>b.start-a.start)){
  invariant(x.start>=0&&x.end<=upper&&x.end>x.start&&s.slice(x.start,x.end)===x.before,'replacement interval mismatch');
  out=out.slice(0,x.start)+x.after+out.slice(x.end);upper=x.start;
 }
 return out;
}
function expectExactModuleSet(m){
 invariant(m&&typeof m==='object'&&Object.keys(m).sort().join(',')===[entry,worker].sort().join(','),'two exact module inputs required');
 for(const name of [entry,worker])invariant(typeof m[name]==='string','missing module '+name);
}
export function composeR1244ModernBusModules(modules){
 expectExactModuleSet(modules);
 for(const [name,pin] of Object.entries(originModules))invariant(sha(modules[name])===pin,name+' whole deployed module pin mismatch');
 const pairs={[entry]:[],[worker]:[]},originals=new Map(),assetProof=[];
 for(const p of plan){
  const old=onlyModuleAsset(modules,p),next=literalTransform(old.source,p.edits);
  invariant(sha(next)===p.candidateSha,p.name+' candidate SHA mismatch');
  invariant(literalTransform(next,p.edits,true)===old.source,p.name+' text inverse mismatch');
  const packed=gzipSync(Buffer.from(next,'utf8'),{level:9}).toString('base64');
  invariant(decoded(packed,p.name).sha===p.candidateSha,p.name+' packed inverse mismatch');
  pairs[p.owner].push({start:old.start,end:old.end,before:old.packed,after:packed});
  originals.set(p.name,{before:old.packed,after:packed});
  assetProof.push(Object.freeze({name:p.name,owner:p.owner,originalSha:p.originalSha,candidateSha:p.candidateSha,legacySha:p.legacySha,anchorCount:p.edits.reduce((n,e)=>n+e.count,0)}));
 }
 const candidate=Object.freeze({[entry]:splicePinned(modules[entry],pairs[entry]),[worker]:splicePinned(modules[worker],pairs[worker])});
 const moduleProof=Object.freeze(Object.fromEntries([entry,worker].map(name=>[name,Object.freeze({originalSha:sha(modules[name]),candidateSha:sha(candidate[name]),edits:pairs[name].length})])));
 function rollback(proposal){
  expectExactModuleSet(proposal);
  for(const name of [entry,worker])invariant(sha(proposal[name])===moduleProof[name].candidateSha,name+' inverse candidate SHA mismatch');
  const back={[entry]:[],[worker]:[]};
  for(const p of plan){
   const hit=scan(proposal[p.owner],p.name),pair=originals.get(p.name);
   invariant(hit.length===1&&hit[0].sha===p.candidateSha&&hit[0].packed===pair.after,p.name+' inverse packed anchor');
   const other=p.owner===entry?worker:entry,legacy=scan(proposal[other],p.name);
   invariant(p.legacySha?legacy.length===1&&legacy[0].sha===p.legacySha:legacy.length===0,p.name+' legacy variant changed');
   const x=hit[0];back[p.owner].push({start:x.start,end:x.end,before:pair.after,after:pair.before});
  }
  const restored=Object.freeze({[entry]:splicePinned(proposal[entry],back[entry]),[worker]:splicePinned(proposal[worker],back[worker])});
  for(const name of [entry,worker])invariant(sha(restored[name])===originModules[name],name+' packed inverse module mismatch');
  return restored;
 }
 const restored=rollback(candidate);
 for(const name of [entry,worker])invariant(restored[name]===modules[name],name+' original bytes not restored');
 return Object.freeze({modules:candidate,proof:Object.freeze({sourceOnly:true,releaseAuthorized:false,officialQa:false,assets:Object.freeze(assetProof),modules:moduleProof,legacyBodyAssetsUnchanged:true,exactInverse:true}),rollback});
}
// Optional wrapper for the actual read-only content/v2 multipart response. It
// accepts reordering of MIME parts/boundary strings without weakening exact
// two owner-module pins. No other part is changed or reserialized.
function parseMultipart(raw){
 invariant(typeof raw==='string','multipart text required');
 const eol=raw.indexOf('\r\n'),boundary=raw.slice(0,eol);
 invariant(eol>2&&eol<=72&&/^--[A-Za-z0-9'()+_,.\/:=?-]+$/.test(boundary),'multipart boundary mismatch');
 const parts=new Map(),separator='\r\n'+boundary;let at=0;
 for(;;){
  invariant(raw.slice(at,at+boundary.length)===boundary,'multipart delimiter mismatch');
  const after=at+boundary.length;
  if(raw.slice(after,after+2)==='--'){
   invariant(raw.slice(after+2)===''||raw.slice(after+2)==='\r\n','unexpected multipart trailer');
   break;
  }
  invariant(raw.slice(after,after+2)==='\r\n','multipart header prefix');
  const headStart=after+2,headEnd=raw.indexOf('\r\n\r\n',headStart);
  invariant(headEnd>=headStart&&headEnd-headStart<8192,'multipart header boundary');
  const head=raw.slice(headStart,headEnd),disposition=head.match(/^Content-Disposition: form-data; name="([^"]+)"(?:; filename="([^"]+)")?\r?$/m);
  invariant(disposition&&!parts.has(disposition[1]),'multipart missing/duplicate part name');
  const name=disposition[1],start=headEnd+4,end=raw.indexOf(separator,start);
  invariant(end>=start,'multipart part unterminated');
  if(name===entry||name===worker)invariant(disposition[2]===name&&/^Content-Type: application\/javascript\+module\r?$/m.test(head),'owner module MIME mismatch');
  parts.set(name,{start,end});at=end+2;
 }
 invariant(parts.has(entry)&&parts.has(worker),'multipart expected owners missing');
 for(const p of plan)invariant(occurrences(raw,'"/'+p.name+'":"')===(p.legacySha?2:1),p.name+' extra/missing packed value outside known owners');
 return parts;
}
export function composeR1244ModernBusMultipart(raw){
 const parts=parseMultipart(raw),input=Object.fromEntries([entry,worker].map(name=>{const p=parts.get(name);return [name,raw.slice(p.start,p.end)]}));
 const assembled=composeR1244ModernBusModules(input);
 const candidate=splicePinned(raw,[entry,worker].map(name=>({...parts.get(name),before:input[name],after:assembled.modules[name]})));
 const candidateParts=parseMultipart(candidate);
 invariant(candidateParts.size===parts.size,'multipart part count changed');
 for(const [name,p] of parts){
  const q=candidateParts.get(name);invariant(q,'multipart part set changed');
  if(name!==entry&&name!==worker)invariant(raw.slice(p.start,p.end)===candidate.slice(q.start,q.end),'other module changed');
  else invariant(candidate.slice(q.start,q.end)===assembled.modules[name],name+' candidate part bytes changed');
 }
 const exactCandidateSha=sha(candidate);
 function rollback(proposal){
  invariant(typeof proposal==='string'&&sha(proposal)===exactCandidateSha,'multipart candidate SHA mismatch');
  const p=parseMultipart(proposal);
  const restored=assembled.rollback(Object.fromEntries([entry,worker].map(name=>{const r=p.get(name);return [name,proposal.slice(r.start,r.end)]})));
  const original=splicePinned(proposal,[entry,worker].map(name=>({...p.get(name),before:assembled.modules[name],after:restored[name]})));
  invariant(original===raw,'multipart exact byte inverse mismatch');
  return original;
 }
 invariant(rollback(candidate)===raw,'multipart rollback gate failed');
 return Object.freeze({content:candidate,proof:Object.freeze({...assembled.proof,otherMultipartPartsUnchanged:parts.size-2,exactMultipartInverse:true}),rollback});
}
// Deliberately no CLI, asset upload, deployment, disk or network I/O.
