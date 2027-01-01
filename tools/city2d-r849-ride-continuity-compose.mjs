// Combined #1341 background identity + #1388 original civic boarding proof.
// Explicitly excludes #1346 traffic/NPC street door changes and all 66 signed
// geometry assets. Existing local accepted seats only; no new fare/authority.
const patches={
  "/city2d.js": [
    [
      "import {autoNavElapsedSeconds,integrateElapsedSteps} from './city2d-auto-nav-progress.js?v=w63owner2-r149-pr71';",
      "import {autoNavElapsedSeconds,integrateElapsedSteps,autoNavSampleElapsed} from './city2d-auto-nav-progress.js?v=w63owner2-r149-pr71-r838-background-boundary';"
    ],
    [
      "}\nfunction canEnterSilver(bus,queue=busWait){\n const rendered=renderedBuses.get(bus?.route);\n return (!document.hidden||!!autoTrip)&&!silverRide&&!!queue&&!!bus&&society?.live()===true&&!society.boardingIssue()&&\n  !paused()&&!car&&!cab&&!cycleRide&&!passage&&!indoor()&&!inDetention()&&\n  bus?.route===queue.route&&bus.atStop===queue.from&&bus.nextStop===queue.to&&\n  arrivedAtTransitPlatform(routeStop(queue.from),'公交')&&",
      "}\nfunction canEnterSilver(bus,queue=busWait){\n const rendered=renderedBuses.get(bus?.route);\n return !document.hidden&&!silverRide&&!!queue&&!!bus&&society?.live()===true&&!society.boardingIssue()&&\n  !paused()&&!car&&!cab&&!cycleRide&&!passage&&!indoor()&&!inDetention()&&\n  bus?.route===queue.route&&bus.atStop===queue.from&&bus.nextStop===queue.to&&\n  arrivedAtTransitPlatform(routeStop(queue.from),'公交')&&"
    ],
    [
      " }\n};\nlet autoTrip=null;\nlet autoNavTimer=null,lastAutoNavAdvance=0;\nfunction advanceAutoNavByElapsed(elapsedSeconds){\n if(!autoNavKeepsMoving()||car||cycleRide||roadTrip||!(elapsedSeconds>0))return;\n // Riding never integrates walking inputs. Reconcile once when visible,\n // before a connector can start or an arrival can clear the saved seat.\n if(silverRide){if(!document.hidden)updateSilverBus();return}",
      " }\n};\nlet autoTrip=null;\nlet autoNavTimer=null,lastAutoNavAdvance=null;\n// The background timer bypasses frame(), so it must independently keep the\n// same painted character/scene. It is never allowed to restore a stale view.\nfunction backgroundAutoNavSample(){\n const route=autoTrip??(waypoint?.transit?waypoint:null)??silverRide;\n const scope=world63OwnerPlay?society?.visualReturnScope():'local';\n const ready=!!route&&mapEntryPainted&&!!world&&(!world63OwnerPlay||\n  !!scope&&scope===visualScope&&society?.sessionRejected()===false&&\n  society?.visualReturnPending()===false&&!visualReturn?.locked())&&\n  (!ruralTerrain||indoor()||ruralRegionReady(x,y,{view:true}))&&\n  (!!silverRide||!footRoutePaused());\n return {at:performance.now(),route,scope,ready};\n}\nfunction advanceAutoNavByElapsed(elapsedSeconds){\n if(!autoNavKeepsMoving()||car||cycleRide||roadTrip||!(elapsedSeconds>0)||!backgroundAutoNavSample().ready)return;\n // Riding never integrates walking inputs. Reconcile once when visible,\n // before a connector can start or an arrival can clear the saved seat.\n if(silverRide){if(!document.hidden)updateSilverBus();return}"
    ],
    [
      " canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);\n}\nfunction pumpAutoNavBackground(){\n if(!document.hidden||!autoNavKeepsMoving())return;\n const now=performance.now();\n const elapsed=autoNavElapsedSeconds(now-(lastAutoNavAdvance||now));\n lastAutoNavAdvance=now;\n advanceAutoNavByElapsed(elapsed);\n rememberStreetView(true);\n}\nfunction syncAutoNavBackground(){\n if(document.hidden&&autoNavKeepsMoving()){\n  lastAutoNavAdvance=performance.now();\n  if(autoNavTimer==null)autoNavTimer=setInterval(pumpAutoNavBackground,120);\n  return;\n }\n if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}\n if(lastAutoNavAdvance){\n  const elapsed=autoNavElapsedSeconds(performance.now()-lastAutoNavAdvance);\n  lastAutoNavAdvance=0;\n  advanceAutoNavByElapsed(elapsed);\n  last=performance.now();\n }",
      " canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);\n}\nfunction pumpAutoNavBackground(){\n if(!document.hidden)return;\n if(!autoNavKeepsMoving()){\n  clearInterval(autoNavTimer);autoNavTimer=null;lastAutoNavAdvance=null;return\n }\n const now=backgroundAutoNavSample();\n const elapsed=autoNavSampleElapsed(lastAutoNavAdvance,now);\n lastAutoNavAdvance=now;\n advanceAutoNavByElapsed(elapsed);\n if(now.ready)rememberStreetView(true);\n}\nfunction syncAutoNavBackground(){\n // A previous paint is not a current open door. A visible frame must\n // enumerate the bus again before an automatic or manual boarding.\n renderedBuses.clear();\n if(document.hidden&&autoNavKeepsMoving()){\n  lastAutoNavAdvance=backgroundAutoNavSample();\n  if(autoNavTimer==null)autoNavTimer=setInterval(pumpAutoNavBackground,120);\n  return;\n }\n if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}\n if(lastAutoNavAdvance){\n  const elapsed=autoNavSampleElapsed(lastAutoNavAdvance,backgroundAutoNavSample());\n  lastAutoNavAdvance=null;\n  advanceAutoNavByElapsed(elapsed);\n  last=performance.now();\n }"
    ],
    [
      " autoTrip=null;busWait=null;busHud.hidden=true;transitGuide?.cancel();\n delete canvas.dataset.autoTrip;\n if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}\n lastAutoNavAdvance=0;\n tell('已取消自动出行，可继续手动操作。');return true;\n}\nfunction startAutoWalk(point,exactBusPoint=false){",
      " autoTrip=null;busWait=null;busHud.hidden=true;transitGuide?.cancel();\n delete canvas.dataset.autoTrip;\n if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}\n lastAutoNavAdvance=null;\n tell('已取消自动出行，可继续手动操作。');return true;\n}\nfunction startAutoWalk(point,exactBusPoint=false){"
    ],
    [
      "import {civicFeeder,civicFeederRegistry} from './city2d-apricot-civic-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';",
      "import {civicFeeder,civicFeederRegistry,civicFeederRideProof} from './city2d-apricot-civic-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-civicRideProof-r838';"
    ],
    [
      "  ...(cross?.owns(bus.route)||world63OwnerPlay&&apricotLocal.owns(bus.route)?{vehicleId:bus.vehicleId,cycle:bus.cycle,boardedPhase:phase}:{}),",
      "  ...(cross?.owns(bus.route)||world63OwnerPlay&&(apricotLocal.owns(bus.route)||bus.route===civicFeeder.key)?{vehicleId:bus.vehicleId,cycle:bus.cycle,boardedPhase:phase}:{}),"
    ],
    [
      "  phase=held;\n  const stamp=society?.npcWorldTime?.(),events=society?.tradeSnapshot?.()?.associations?.events;",
      "  phase=held;\n  const civicRide=world63OwnerPlay&&silverRide.key===civicFeeder.key;\n  const civicRun=civicRide?civicFeederRideProof(silverRide,civicValidation.compiled(world),phase):null;\n  if(civicRide&&!civicRun){\n   silverRide.groundBlocked=true;\n   label('原市政厅接驳班次或实际到站点暂无法核验，保留乘车状态。');return\n  }\n  if(civicRun){silverRide.groundBlocked=false;silverRide.cycle=civicRun.cycle}\n  const stamp=society?.npcWorldTime?.(),events=society?.tradeSnapshot?.()?.associations?.events;"
    ],
    [
      "  }else bus=silverTraffic(silverRide.key,phase);\n  silverRide.lastPhase=phase;",
      "  }else bus=silverTraffic(silverRide.key,phase);\n  if(civicRun&&!civicRun.arrived&&(!bus||bus.cycle!==civicRun.cycle)){\n   label('正在核对原市政厅接驳车辆，不会替换班次。');return\n  }\n  silverRide.lastPhase=phase;"
    ],
    [
      "  const proof=cross?.arrived(world,phase,silverRide,crosstownRideClosures)??",
      "  const proof=civicRide?civicRun.curb:cross?.arrived(world,phase,silverRide,crosstownRideClosures)??"
    ],
    [
      "  const civicArrived=!!bus&&silverRide.key===civicFeeder.key&&Number.isFinite(silverRide.arrivalPhase)&&Number.isFinite(now)&&now>=silverRide.arrivalPhase;\n  const alight=boardedBusShouldAlight({ride:silverRide,phase,proof,bus})||civicArrived;",
      "  const civicArrived=!civicRide&&!!bus&&silverRide.key===civicFeeder.key&&Number.isFinite(silverRide.arrivalPhase)&&Number.isFinite(now)&&now>=silverRide.arrivalPhase;\n  const alight=civicRide?civicRun.arrived===true&&!!proof:boardedBusShouldAlight({ride:silverRide,phase,proof,bus})||civicArrived;"
    ]
  ],
  "/city2d-auto-nav-progress.js": [
    [
      " for(let left=span;left>1e-9;left-=size)steps.push(Math.min(size,left));\n return steps;\n}",
      " for(let left=span;left>1e-9;left-=size)steps.push(Math.min(size,left));\n return steps;\n}\n\n// Only elapsed real time between two ready observations of the same route\n// owner and role scope is usable. A blocked or changed interval is discarded,\n// never replayed after the identity/scene/overlay becomes valid again.\nexport function autoNavSampleElapsed(before,after){\n if(!before?.ready||!after?.ready||!before.route||before.route!==after.route||\n    !before.scope||before.scope!==after.scope)return 0;\n return autoNavElapsedSeconds(after.at-before.at);\n}"
    ]
  ],
  "/city2d-apricot-civic-bus.js": [
    [
      "// At City Hall, unloading or the closed layover do not count as the",
      "\n// Existing local passenger only: reconstruct the one original timetable\n// run from its saved exact arrival and currently verified physical table.\n// This does not issue a seat, fee, new trip, or formal transport proof.\nexport function civicFeederRideProof(ride,compiled,phase){\n if(ride?.key!==civicFeeder.key||compiled?.route?.key!==civicFeeder.key||\n    !Number.isFinite(phase)||!Number.isFinite(ride.arrivalPhase)||ride.vehicleId!=null||ride.line?.throughVehicle!=null)return null;\n const {route,period,hold,offset}=compiled,stops=route.stations;\n if(!Array.isArray(stops)||stops.length!==2||!Array.isArray(route.legs)||route.legs.length!==2||\n    ![period,hold,offset,route.cycleMs,route.legs[0].travel].every(Number.isFinite)||\n    period<=0||hold<0||Math.abs(hold+route.cycleMs-period)>.005)return null;\n const origin=stops.findIndex(p=>p.name===ride.from),target=stops[1-origin];\n if(origin<0||!target||target.name!==ride.to||ride.from===ride.to)return null;\n const arrival=ride.arrivalPhase,first=stopMs+route.legs[0].travel;\n const divisor=(arrival+offset-(origin?period:hold+first))/period;\n const cycle=Math.round(divisor);\n if(!Number.isSafeInteger(cycle)||cycle<0||Math.abs(divisor-cycle)*period>.005||\n    ride.cycle!=null&&ride.cycle!==cycle)return null;\n const departure=cycle*period-offset+hold+(origin?first:0);\n const expected=origin?(cycle+1)*period-offset:cycle*period-offset+hold+first;\n if(Math.abs(expected-arrival)>.005||phase<departure)return null;\n // An old accepted local ride lacked an explicit boarding phase. The exact\n // saved arrival selects its original run; sample that run's lawful door\n // window without manufacturing a new actual boarding time.\n const knownBoard=ride.boardedPhase!=null;\n const board=knownBoard?ride.boardedPhase:departure+1;\n if(!Number.isFinite(board)||board<departure||board>=departure+stopMs||phase<board)return null;\n const boarded=civicFeederAt(board,compiled);\n if(!boarded||boarded.route!==ride.key||boarded.cycle!==cycle||!boarded.stopped||\n    boarded.atStop!==ride.from||boarded.nextStop!==ride.to||\n    Math.abs(boarded.arrivalPhase-arrival)>.005)return null;\n if(phase<expected)return {cycle,arrived:false,curb:null};\n const sample=civicFeederAt(expected+Math.min(1,phase-expected),compiled);\n const arrived=sample?.stopped&&(origin\n  ?sample.cycle===cycle+1&&(sample.atStop===ride.to||sample.passengerLayover?.name===ride.to)\n  :sample.cycle===cycle&&sample.atStop===ride.to);\n if(!arrived||![target.footX,target.footY].every(Number.isFinite)||\n    sample.footX!==target.footX||sample.footY!==target.footY)return null;\n return {cycle,arrived:true,curb:{x:target.footX,y:target.footY}};\n}\n// At City Hall, unloading or the closed layover do not count as the"
    ]
  ]
};
export const signedHousing66=[
  "/city2d-alignment.js",
  "/city2d-associations.js",
  "/city2d-atlas.js",
  "/city2d-boulevard.js",
  "/city2d-catalog.js",
  "/city2d-cities.js",
  "/city2d-coachwork.js",
  "/city2d-corridors.js",
  "/city2d-depot-title.js",
  "/city2d-development.js",
  "/city2d-district-infill-geography.js",
  "/city2d-district-infill-manifest.js",
  "/city2d-district-infill-polygons.js",
  "/city2d-district-infill.js",
  "/city2d-drive-ground.js",
  "/city2d-engine.mjs",
  "/city2d-farm-sites.js",
  "/city2d-fleet.js",
  "/city2d-g102-cabin.js",
  "/city2d-geometry.js",
  "/city2d-grid.js",
  "/city2d-hubs.js",
  "/city2d-institutions.js",
  "/city2d-jobs.js",
  "/city2d-junction.js",
  "/city2d-landscape.js",
  "/city2d-law.js",
  "/city2d-market.js",
  "/city2d-nation-data.js",
  "/city2d-nation.js",
  "/city2d-national-cover.js",
  "/city2d-network.js",
  "/city2d-parcels.js",
  "/city2d-projection.js",
  "/city2d-rail-cover.js",
  "/city2d-rail-land.js",
  "/city2d-rail-resume.js",
  "/city2d-rail-time.js",
  "/city2d-reading.js",
  "/city2d-region.js",
  "/city2d-residential-units.js",
  "/city2d-roam.js",
  "/city2d-rural-district-shard-loader.js",
  "/city2d-rural-existing-manifest.js",
  "/city2d-rural-existing.js",
  "/city2d-rural-family-interior.js",
  "/city2d-rural-feeder-manifest.js",
  "/city2d-rural-feeder-mount.js",
  "/city2d-rural-feeder.js",
  "/city2d-rural-housing-manifest.js",
  "/city2d-rural-housing-mount.js",
  "/city2d-rural-housing.js",
  "/city2d-rural-interior.js",
  "/city2d-rural-parcel-mount.js",
  "/city2d-rural-shard-index.js",
  "/city2d-rural-terrain-gate.js",
  "/city2d-schools.js",
  "/city2d-service.js",
  "/city2d-streets.js",
  "/city2d-territories.js",
  "/city2d-towers.js",
  "/city2d-traffic-panic.js",
  "/city2d-traffic.js",
  "/city2d-vehicle-lights.js",
  "/city2d-vehicles.js",
  "/city2d-works.js"
];
const targets={
 '/city2d-auto-nav-progress.js':[],
 '/city2d-apricot-civic-bus.js':[],
 '/city2d-apricot-transfer.js':['city2d-apricot-civic-bus.js'],
 '/city2d-xuelin-bus.js':['city2d-apricot-civic-bus.js'],
 '/city2d.js':['city2d-apricot-transfer.js','city2d-xuelin-bus.js'],
 '/open-world.html':['city2d.js']
};
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const unpack=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
async function pack(s){const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=8192)b+=String.fromCharCode(...bytes.slice(i,i+8192));return btoa(b)}
export const r848RideContinuityPin={
  "mainSha": "cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518",
  "assetCount": 267,
  "assets": {
    "/city2d-auto-nav-progress.js": "b524e47b1862c5d7e7f2da142fe018f3a249a527221c95500ef9b5824ee5922e",
    "/city2d-apricot-civic-bus.js": "7ee2b12b739bd9a4b2d0167036c88b109a2afd8a82614c8443035edf6bbcebfa",
    "/city2d-apricot-transfer.js": "9e026b1bca40be6092034370a5903f649cf271a495ca2c5d7005f42a7fe7e525",
    "/city2d.js": "d66c9d0f8275e701f1442903f1b002ac4df0de3e8482b8648f96c9dacac3d34a",
    "/city2d-xuelin-bus.js": "19849a3da79f20b2f33afd4ec15bbe51bed2d33313008b1b9f12ea8c01ab5af7",
    "/open-world.html": "acdd623db859e3a4c8b97c344e36f404b18f0bed217ea25f06aa5b1c7280b3d2"
  }
};
export async function composeRideContinuity(main,pin=r848RideContinuityPin){
 if(await sha(main)!==pin.mainSha)throw Error('wrong packed baseline');
 const re=/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g,assets=[...main.matchAll(re)];
 if(assets.length!==pin.assetCount||new Set(assets.map(a=>a[1])).size!==assets.length)throw Error('asset inventory invalid');
 const paths=Object.keys(targets),byPath=new Map(assets.map(a=>[a[1],a]));
 if(paths.some(p=>signedHousing66.includes(p))||signedHousing66.length!==66||signedHousing66.some(p=>!byPath.has(p)))throw Error('signed geometry conflict');
 let candidate=main;const changed=[],proof={};
 for(const path of paths){const old=byPath.get(path);if(!old)throw Error('missing '+path);const src=await unpack(old[2]);if(await sha(src)!==pin.assets[path])throw Error('wrong asset '+path);let next=src;const inverse=[];
 for(const[a,b]of patches[path]||[]){if(next.split(a).length!==2)throw Error(path+' unique anchor '+a.slice(0,60));next=next.replace(a,b);inverse.push([a,b])}
 for(const name of targets[path]){const re=new RegExp(name.replace(/[.]/g,'\\.')+'\\?v=[^"\\\'\\s;<>]+','g');const hits=[...next.matchAll(re)];if(hits.length!==1)throw Error(path+' cache '+name+' count '+hits.length);const a=hits[0][0],b=a+'-rideContinuity1341-1388';next=next.replace(a,b);inverse.push([a,b])}
 let inv=next;for(const[a,b]of inverse.slice().reverse()){if(inv.split(b).length!==2)throw Error(path+' source inverse');inv=inv.replace(b,a)}if(inv!==src)throw Error('source inverse '+path);
 const gz=await pack(next);if(await unpack(gz)!==next)throw Error('gzip mismatch');const entry=old[0].replace(old[2],gz);if(candidate.split(old[0]).length!==2)throw Error('packed anchor '+path);candidate=candidate.replace(old[0],entry);changed.push([old[0],entry]);proof[path]={before:await sha(src),after:await sha(next),sourceInverse:true,cacheRefs:targets[path]};
 }
 let inv=candidate;for(const[a,b]of changed.slice().reverse()){if(inv.split(b).length!==2)throw Error('packed inverse');inv=inv.replace(b,a)}if(inv!==main)throw Error('full packed inverse mismatch');
 const newAssets=[...candidate.matchAll(re)],newMap=new Map(newAssets.map(a=>[a[1],a]));
 if(newAssets.length!==assets.length||newMap.size!==byPath.size)throw Error('inventory changed');
 const untouched=assets.filter(a=>!paths.includes(a[1]));if(untouched.some(a=>newMap.get(a[1])?.[2]!==a[2]))throw Error('untouched bytes mutated');
 const signedProof=[];for(const p of signedHousing66){const a=byPath.get(p),b=newMap.get(p);if(a[2]!==b[2])throw Error('signed compressed bytes changed '+p);const source=await unpack(a[2]);const after=await unpack(b[2]);if(source!==after)throw Error('signed raw source changed '+p);signedProof.push({path:p,gzipSha:await sha(a[2]),sourceSha:await sha(source)})}
 return {candidate,proof:{mainBefore:pin.mainSha,mainAfter:await sha(candidate),assets:proof,assetCount:assets.length,unchanged:untouched.length,signedHousing66:{count:signedProof.length,byteIdentical:true,digest:await sha(JSON.stringify(signedProof)),assets:signedProof},inverse:true}};
}

export const r849RideContinuityPin={
  "mainSha": "cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518",
  "assetCount": 267,
  "assets": {
    "/city2d-auto-nav-progress.js": "b524e47b1862c5d7e7f2da142fe018f3a249a527221c95500ef9b5824ee5922e",
    "/city2d-apricot-civic-bus.js": "7ee2b12b739bd9a4b2d0167036c88b109a2afd8a82614c8443035edf6bbcebfa",
    "/city2d-apricot-transfer.js": "9e026b1bca40be6092034370a5903f649cf271a495ca2c5d7005f42a7fe7e525",
    "/city2d-xuelin-bus.js": "19849a3da79f20b2f33afd4ec15bbe51bed2d33313008b1b9f12ea8c01ab5af7",
    "/city2d.js": "d66c9d0f8275e701f1442903f1b002ac4df0de3e8482b8648f96c9dacac3d34a",
    "/open-world.html": "acdd623db859e3a4c8b97c344e36f404b18f0bed217ea25f06aa5b1c7280b3d2"
  }
};
