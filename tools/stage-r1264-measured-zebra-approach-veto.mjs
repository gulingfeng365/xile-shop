import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
const ambientSpans=[
  [
    "import {coastFerryStops} from './city2d-coast-port-access.js';",
    "import {coastFerryStops} from './city2d-coast-port-access.js';\nimport {walkLine,crossingWidth} from './city2d-rebuild-block.js?v=w63owner3-nation296';"
  ],
  [
    "function rebuildJunctionReservations(){",
    "// This is a preventive veto, not a second movement authority. Only actual\n// unrestricted four-arm signed surface crossings with both ordinary\n// directions and a documented straight continuation are eligible.\nfunction measuredZebraFar(segment,axis,x,y,side,dir,length){\n if(!Array.isArray(segment.turns)||!segment.turns.some(t=>t.turn==='straight'&&t.direction===(side===dir?'reverse':'forward')))return null;\n const u=axis?y:x,v=axis?x:y;\n const candidates=(segment.crossings??[]).filter(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&\n  r[1-axis]===v-localLane&&r[3-axis]===2*localLane&&r[axis+2]===crossingWidth&&\n  (r[axis]+crossingWidth/2-u)*side===walkLine&&walkLine+crossingWidth/2<=length);\n return candidates.length===1?walkLine+crossingWidth/2:null\n}\nfunction measuredZebraStop(node,car,body,signals,tile){\n if(!signals||signals.has(node.key)||!tile?.rebuild||tile.lake||tile.avenue||tile.network?.tunnel||\n    !node.zebra||!ordinaryStreet(car)||!/^[hv][0-9]/.test(car.route)||car.parkTurn||car.continuedMeasuredTurn||\n    body?.level!=='surface'||!Number.isFinite(body.c)||!Number.isFinite(body.s)||\n    (car.axis?body.s:body.c)*car.d<.999||Math.abs(car.axis?body.c:body.s)>.045)return null;\n const far=node.zebra.find(l=>l.axis===car.axis&&l.side===-car.d)?.far;\n return Number.isFinite(far)&&far>node.bars[car.axis]+4?-far-4:null\n}\nfunction measuredZebraAllows(group,key,car,from,to,a,b,obstacles,committed){\n const stop=group.early.get(key);\n // No previous body means original admission owns cold samples. No\n // rewinding, no removal, no change to an already past-bar actor.\n if(stop==null||!a||!b||a.front>stop||b.front<=stop||b.front<=a.front||b.tail>=b.bar||\n    car.parkTurn||car.continuedMeasuredTurn)return true;\n if(!group.grant.has(key))return false;\n // The original full-exit check is anchored beyond its normal stop.\n // Probe that exact original check, not a motion, and still run the\n // unchanged later physical/signal/turn/peer/road guards on the actual step.\n const ahead=Math.max(0,-b.bar-2-b.front);\n const probe={...to,[car.axis?'y':'x']:to[car.axis?'y':'x']+ahead*car.d};\n return group.guard(car,from,probe,obstacles,committed)\n}\nfunction rebuildJunctionReservations(){"
  ],
  [
    "node.legs.push({axis,side,ordinary});",
    "node.legs.push({axis,side,ordinary,far:ordinary?measuredZebraFar(segment,axis,x,y,side,dir,Math.abs(b[axis]-a[axis])):null});"
  ],
  [
    "signal:true,bars:[n.widths[1]+8,n.widths[0]+8]}));",
    "signal:true,bars:[n.widths[1]+8,n.widths[0]+8],\n   zebra:n.legs.length===4&&n.legs.every(l=>l.ordinary&&l.far!==null)&&\n    new Set(n.legs.map(l=>l.axis+':'+l.side)).size===4?n.legs:null}));"
  ],
  [
    "return (world,pending,previous,bodyAt,now)=>{\n  if(scope!==world",
    "return (world,pending,previous,bodyAt,now,junctionRules)=>{\n  const signals=junctionRules instanceof Map?new Set([...junctionRules.values()].filter(q=>q?.node?.signal).map(q=>q.node.x+':'+q.node.y)):null;\n  if(scope!==world"
  ],
  [
    "for(const node of nodesFor(world?.at?.(body.x,body.y)?.rebuild)){",
    "const tile=world?.at?.(body.x,body.y);\n   for(const node of nodesFor(tile?.rebuild)){"
  ],
  [
    "if(!pose||pose.tail>=pose.bar||pose.front< -pose.bar-90)continue;\n    const group=active.get(node.key)??{node,rows:[]};\n    group.rows.push({key,pose,prior:!!prior});",
    "if(!pose)continue;\n    const stop=ordinaryStreet(wanted)&&!wanted.parkTurn&&!wanted.continuedMeasuredTurn?measuredZebraStop(node,car,body,signals,tile):null;\n    if(pose.tail>=pose.bar||pose.front<Math.min(-pose.bar-90,(stop??Infinity)-90))continue;\n    const group=active.get(node.key)??{node,rows:[],early:new Map()};\n    if(stop!==null)group.early.set(key,stop);\n    group.rows.push({key,pose,prior:!!prior,stop});"
  ],
  [
    "state.grant=state.grant.filter(key=>live.has(key)&&!deferred.has(key));\n   if(inside.length)",
    "state.grant=state.grant.filter(key=>live.has(key)&&!deferred.has(key));\n   // Retain only a grant whose real accepted body has crossed the new\n   // line since the last frame while holding that same grant. A cold or\n   // already-past-line actor does not acquire a new reservation.\n   const priorEarly=state.early??new Map(),entered=state.entered??new Set();\n   for(const key of entered)if(!state.grant.includes(key)||!rows.some(r=>r.key===key&&r.prior&&r.stop!==null&&r.pose.front>r.stop))entered.delete(key);\n   let earlyProgress=false;\n   for(const r of rows){\n    const before=priorEarly.get(r.key);\n    if(!r.prior||r.stop===null||r.pose.front<=r.stop||!state.grant.includes(r.key)||before?.stop!==r.stop)continue;\n    if(before.front<=r.stop&&r.pose.front>r.stop)entered.add(r.key);\n    // Only real accepted forward progress may refresh the prior grant.\n    // A stationary pre-core bumper, even on the zebra, keeps the\n    // original finite 2.5s rotation; existing hard sweeps remain owners.\n    if(entered.has(r.key)&&r.pose.front>before.front+1e-6)earlyProgress=true;\n   }\n   state.early=new Map(rows.filter(r=>r.prior&&r.stop!==null).map(r=>[r.key,{front:r.pose.front,stop:r.stop}]));\n   state.entered=entered;\n   if(inside.length)"
  ],
  [
    "}else if(now-state.at>2500){\n    // A grant that has not physically entered",
    "}else if(earlyProgress){\n    state.at=now;\n   }else if(now-state.at>2500){\n    // A grant that has not physically entered"
  ],
  [
    "if(!b||b.front<=-b.bar-4||b.tail>=b.bar)continue;",
    "if(!measuredZebraAllows(group,key,car,from,to,a,b,obstacles,committed))return false;\n    if(!b||b.front<=-b.bar-4||b.tail>=b.bar)continue;"
  ],
  [
    "closurePermit=()=>true,contactStop=null,projectSolid=null}={})=>{",
    "closurePermit=()=>true,contactStop=null,projectSolid=null,junctionRules=null}={})=>{"
  ],
  [
    "reserveRebuiltJunctions(world,pending,previous,bodyAt,now),coastGrant=",
    "reserveRebuiltJunctions(world,pending,previous,bodyAt,now,junctionRules),coastGrant="
  ]
];
const citySpans=[
  [
    "import {createAmbientMotion,createTransitPriority} from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e';",
    "import {createAmbientMotion,createTransitPriority} from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e-measured-zebra-approach-v1';"
  ],
  [
    "import * as roadClosureMotion from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e';",
    "import * as roadClosureMotion from './city2d-ambient-motion.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-acceptedRoadClosureR1014v2-actualContactHoldR1015v1-measured-opposing-turn-v1-measured-coach-exit-v1-own-civil-portal-solid-v1-watched-outage-view-v1-ambient-bus-pace-v1-shared-door-v1-r1263-measured-turn-lifecycle-ed90dece800e-measured-zebra-approach-v1';"
  ],
  [
    "canAdvance:ordinaryApproachGuard(rules),closurePermit:closureFrame.permit",
    "canAdvance:ordinaryApproachGuard(rules),junctionRules:rules,closurePermit:closureFrame.permit"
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
 if(!outC)throw Error('usage: node stage-r1264-measured-zebra-approach-veto.mjs original-ambient original-city candidate-ambient candidate-city');
 const r=stage(readFileSync(a,'utf8'),readFileSync(c,'utf8'));
 writeFileSync(outA,r.ambient,{flag:'wx'});writeFileSync(outC,r.city,{flag:'wx'});console.log(r.hashes);
}
