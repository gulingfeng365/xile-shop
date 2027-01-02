import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
const ambientSpans=[
  [
    "closurePermit=()=>true,contactStop=null,projectSolid=null}={})=>{",
    "closurePermit=()=>true,contactStop=null,projectSolid=null,diagnosticPoint=null,diagnosticCount=null}={})=>{"
  ],
  [
    "   const clear=b=>{\n    if(persistentStreet(wanted)&&(!closurePermit(current,entry.body,b)||!dryAmbientStreet(world,entry.body,b)))return false;\n    if((current.underpassSlot||wanted.underpassSlot)&&!underpassGround(world,entry.body,b))return false;\n    if(!ordinaryRebuildRoad(world,key,wanted.bus&&!backgroundBus(wanted),entry.body,b)||\n       backgroundBus(wanted)&&!backgroundBusGround(world,entry.body,b))return false;\n    if(obstacles.some(o=>taperConflict(b,o))||committed.some(q=>taperConflict(b,q.to)))return false;\n    const paddedObstacles=[];\n    for(const o of obstacles)if(mayContactSweep(entry.body,b,o))paddedObstacles.push(neighbor(b,o,current));\n    return avenueGrant(key,entry.body,b)&&expressGrant(key,entry.body,b)&&expressOpposingGrant(key,entry.body,b)&&coastGrant(key,entry.body,b)&&measuredGrant(key,entry.body,b)&&rebuiltGrant(key,current,entry.body,b,obstacles,committed)&&\n     rule(signalActor,entry.body,b,obstacles,committed)&&\n     (!closureClearing?.has(key)||rule===canAdvance||canAdvance(signalActor,entry.body,b,obstacles,committed))&&\n     !roadVehicleContact(paddedObstacles,entry.body,b)&&\n     !reserving.some(group=>group.some(q=>passing(entry.body,b,q,q)))&&\n     !committed.some(q=>mayRelativePass(entry.body,b,q)&&passing(entry.body,b,q.from,neighbor(b,q.to)));\n   };\n",
    "   // Local diagnostic is optional and purely observational. Record only\n   // the first denied full attempt; binary-search probes cannot overwrite it.\n   const observe=typeof diagnosticCount==='function'&&Array.isArray(diagnosticPoint)&&\n    diagnosticPoint.length===2&&diagnosticPoint.every(Number.isFinite)&&\n    Math.abs(entry.body.x-diagnosticPoint[0])<=220&&Math.abs(entry.body.y-diagnosticPoint[1])<=220&&\n    entry.body.level==='surface';\n   let firstHold=null,capture=observe;\n   const deny=kind=>{if(capture&&firstHold===null)firstHold=kind;return false};\n   const clear=b=>{\n    if(persistentStreet(wanted)){\n     if(!closurePermit(current,entry.body,b))return deny('closure');\n     if(!dryAmbientStreet(world,entry.body,b))return deny('ground');\n    }\n    if((current.underpassSlot||wanted.underpassSlot)&&!underpassGround(world,entry.body,b))return deny('underpass');\n    if(!ordinaryRebuildRoad(world,key,wanted.bus&&!backgroundBus(wanted),entry.body,b)||\n       backgroundBus(wanted)&&!backgroundBusGround(world,entry.body,b))return deny('road-geometry');\n    if(obstacles.some(o=>taperConflict(b,o))||committed.some(q=>taperConflict(b,q.to)))return deny('taper-peer');\n    const paddedObstacles=[];\n    for(const o of obstacles)if(mayContactSweep(entry.body,b,o))paddedObstacles.push(neighbor(b,o,current));\n    if(!avenueGrant(key,entry.body,b)||!expressGrant(key,entry.body,b)||!expressOpposingGrant(key,entry.body,b)||!coastGrant(key,entry.body,b)||!measuredGrant(key,entry.body,b)||!rebuiltGrant(key,current,entry.body,b,obstacles,committed))return deny('junction-grant');\n    if(!rule(signalActor,entry.body,b,obstacles,committed)||\n       closureClearing?.has(key)&&rule!==canAdvance&&!canAdvance(signalActor,entry.body,b,obstacles,committed))return deny('signal-or-exit');\n    const contact=roadVehicleContact(paddedObstacles,entry.body,b);\n    if(contact)return deny(contact.kind==='pedestrian'?'foot-contact':'hard-contact');\n    if(reserving.some(group=>group.some(q=>passing(entry.body,b,q,q))))return deny('priority-crossing');\n    if(committed.some(q=>mayRelativePass(entry.body,b,q)&&passing(entry.body,b,q.from,neighbor(b,q.to))))return deny('peer-sweep');\n    return true\n   };\n"
  ],
  [
    "if(accepted>0&&!clear(body)){\n    let lo=0,hi=accepted;",
    "const denied=accepted>0&&!clear(body);capture=false;\n   if(denied){\n    let lo=0,hi=accepted;"
  ],
  [
    "const spin=rollWheelSpin(current.spin,current,pose);",
    "if(observe&&held){\n    const category=firstHold??(wantedStep===0?(dt===0?'clock-hold':back<-.01?'nominal-behind':localMeasured&&!wanted.parkTurn&&!lane?'measured-pose-hold':'nominal-hold'):'nominal-hold');\n    try{diagnosticCount(category)}catch{} // diagnostics never alter movement\n   }\n   const spin=rollWheelSpin(current.spin,current,pose);"
  ]
];
const citySpans=[
  [
    "import {createAmbientMotion,createTransitPriority} from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e';",
    "import {createAmbientMotion,createTransitPriority} from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e-local-traffic-hold-categories-v1';"
  ],
  [
    "import * as roadClosureMotion from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e';",
    "import * as roadClosureMotion from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e-local-traffic-hold-categories-v1';"
  ],
  [
    "function draw(t){",
    "function draw(t){\n delete canvas.dataset.trafficHoldNearby;"
  ],
  [
    "const moving=world63OwnerPlay?moveAmbientTraffic(",
    "const diagnoseHere=world63OwnerPlay&&!car&&!indoor()&&path.length>0&&canvas.dataset.blockedByVehicle==='true';\n   const holdCounts=diagnoseHere?Object.create(null):null;let holdCount=0;\n   const moving=world63OwnerPlay?moveAmbientTraffic("
  ],
  [
    "canAdvance:ordinaryApproachGuard(rules),closurePermit:closureFrame.permit",
    "canAdvance:ordinaryApproachGuard(rules),diagnosticPoint:diagnoseHere?[x,y]:null,diagnosticCount:holdCounts?category=>{if(holdCount>=32)return;holdCount++;holdCounts[category]=(holdCounts[category]??0)+1}:null,closurePermit:closureFrame.permit"
  ],
  [
    "isVisible:v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120}):scheduled;\n   if(hijackedCar?.route)",
    "isVisible:v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120}):scheduled;\n   if(holdCounts)canvas.dataset.trafficHoldNearby=JSON.stringify(holdCounts);\n   if(hijackedCar?.route)"
  ]
];
const pin={ambient:'ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd',city:'2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b'};
function exact(source,spans,reverse=false){
 for(const pair of reverse?[...spans].reverse():spans){
 const [a,b]=reverse?[pair[1],pair[0]]:pair;
 if(source.split(a).length!==2)throw Error('nonunique span '+a.slice(0,80));
 source=source.replace(a,b);
 }return source
}
export function stage(ambient,city){
 if(sha(ambient)!==pin.ambient||sha(city)!==pin.city)throw Error('exact R1264 raw leaf pin required; rebase active version before packing');
 const a=exact(ambient,ambientSpans),c=exact(city,citySpans);
 if(exact(a,ambientSpans,true)!==ambient||exact(c,citySpans,true)!==city)throw Error('inverse mismatch');
 return {sourceOnly:true,mayDeploy:false,ambient:a,city:c,hashes:{ambient:sha(a),city:sha(c)}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [a,c,outA,outC]=process.argv.slice(2);
 if(!outC)throw Error('usage: node stage-r1264-local-traffic-hold-categories.mjs original-ambient original-city candidate-ambient candidate-city');
 const r=stage(readFileSync(a,'utf8'),readFileSync(c,'utf8'));
 writeFileSync(outA,r.ambient,{flag:'wx'});writeFileSync(outC,r.city,{flag:'wx'});console.log(r.hashes);
}
