// Official R1244 legacy harbor source-only candidate (#2124).
// Original source proof relied on 18 native assets. All remain pinned;
// the only changed dependency, orbit, is exactly reversible via #2113.
// No files, network, gameplay environment, deploy, or production bindings.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
const manifest={
  "version": "R1244",
  "sourceRelease": "R1126",
  "sourcePR": 2124,
  "sourceHead": "d4890bdb4f910a9ac8ed650d2396dda0a466d621",
  "workerSha": "0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580",
  "native": {
    "city2d-region.js": "6dfc706caa897f5b9edd3881269f9f60415511575007fc70262d7f229e842174",
    "city2d-roam.js": "fed873c470d627c08ad6655a6b708d7296fb800ae90b435ce2d85135b93f5147",
    "city2d-grid.js": "cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e",
    "city2d-corridors.js": "bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26",
    "city2d-network.js": "f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937",
    "city2d-traffic.js": "0eef2fbbf5d8567669650359e13f0110714fbddd89e8f3b1baedd35c78abc718",
    "city2d-drive-ground.js": "541ed6610e9889e2a30a512cd304d8bd82b24bd40279474dcc8e6a129132889a",
    "city2d-streets.js": "bd35cb763beabaa8dcf7188fb155297fae47a1ea8b4816a714116d3f1e16d7e6",
    "city2d-vehicles.js": "b8be59655c2c66887aa7308686d06ed89accb84d24e4e7bb235284d82b656c86",
    "city2d-junction.js": "a5c405b56c0de157cb212799335c1ec75e0fd28c6f9e37f321b79002fd0f2eff",
    "city2d-geometry.js": "fb999293fb52f65b01a54801c31811c8e84b357ba58cab467a6b34edb4cfc396",
    "city2d-nation-data.js": "f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604",
    "city2d-nation.js": "acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b",
    "city2d-coast-ferry.js": "ea584789c082901cd30ccdda9c9b93884ef00f5e73af61e0518de6be8e5348be",
    "city2d-cities.js": "ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e",
    "city2d-orbit.js": "38dc575ef27e1b7fc345e7ac1efc7d4e9646e9509dbca701fa4cfd8a7775e911",
    "city2d-projection.js": "f043aca781d601b6d711519dec2ea14d97fe486ab575be7487529b10fd812861",
    "city2d-boulevard.js": "1da680bb3c2ec2f0e6079c5abb019208f73e0c6f22722e4d9822bb5443cae89c"
  },
  "orbit": {
    "archiveSourcePR": 2113,
    "releasePR": 2166,
    "before": "38dc575ef27e1b7fc345e7ac1efc7d4e9646e9509dbca701fa4cfd8a7775e911",
    "current": "bb405a5b2864db80635adfab37b3b372ed6c1b12a69020879d9095c79f2ea551",
    "preludeSha": "65a5d101573218c60f5f441f95a52cd142aed642c36487fe0fb18b62743b9980",
    "edits": [
      [
        "import {southFronts,streetBench}",
        "import {coreStops,southFronts,streetBench}"
      ],
      [
        "].map(([plotId,u,v,w,h,variant])=>({plotId,u,v,w,h,variant,original:true}));",
        "].map(([plotId,u,v,w,h,variant])=>{\n const prior={plotId,u,v,w,h,variant,original:true};\n // The four retained buildings share the original actual street solids.\n // Keep the roof/height and historical front artwork separate from the\n // ground envelope; the bus shelter is deliberately not a solid building.\n if(plotId==='bus')return prior;\n const [left,top,width,depth]=coreStops[plotId][4];\n return {...prior,u:left+width/2,v:top+depth,w:width,footprint:depth,atlasFront:{u,v,w}};\n});"
      ],
      [
        "if(lot.original)return southFronts.find(q=>q.plotId===lot.plotId)?.depth??(lot.plotId==='home'?129:136);",
        "if(lot.original)return lot.footprint??southFronts.find(q=>q.plotId===lot.plotId)?.depth??(lot.plotId==='home'?129:136);"
      ],
      [
        "if(!i&&lot.original)c.drawImage(originalAtlas(),2*(lot.u+L),2*(lot.v-h),w*2,h*2,0,-h,w,h);",
        "if(!i&&lot.original){\n    // Crop the original painted front at its unchanged coordinates and\n    // retain its original longitudinal door/name placement on the wall.\n    const art=lot.atlasFront??lot,left=art.u-art.w/2;\n    c.drawImage(originalAtlas(),2*left,2*(art.v-h),art.w*2,h*2,left-lot.u-L,-h,art.w,h);\n   }"
      ],
      [
        "for(const [i,j] of outline)c.lineTo(i-lot.u-L,j-lot.v);",
        "const artworkY=lot.atlasFront?.v??lot.v;\n     for(const [i,j] of outline)c.lineTo(i-lot.u-L,j-artworkY);"
      ],
      [
        "c.drawImage(originalAtlas(),2*l,2*t,2*(r-l),2*(b-t),l-lot.u-L,t-lot.v,r-l,b-t);",
        "c.drawImage(originalAtlas(),2*l,2*t,2*(r-l),2*(b-t),l-lot.u-L,t-artworkY,r-l,b-t);"
      ]
    ]
  },
  "variants": [
    {
      "name": "city2d.js",
      "before": "04721cec65d9bc2b6569697cfe8168bf14033acaae575854402a81f0df5a4225",
      "after": "91d04819a321e971b7ecc41d174add3c4982cb37c4dc29398abd83675de84685",
      "edits": [
        [
          "-local-contact-pose-r1119-v1'",
          "-local-contact-pose-r1119-v1-coast-turn-r1124-v1'"
        ]
      ]
    },
    {
      "name": "city2d-ambient-motion.js",
      "before": "180783612a27a775f4049a023c175ee05b9b2195b1f844e88b69c135d139d150",
      "after": "dfec235f4fe4e85a6847c7c9e2e1bd9640d022b64f831ef30522d48658ed74c2",
      "edits": [
        [
          "sweptDriveGround,clearDriveHull,waterSweepClear,waterHullClear",
          "sweptDriveGround,clearDriveHull,waterSweepClear,waterHullClear,driveWater"
        ],
        [
          "import {roadSignalGround,roadCenter,throughLane}",
          "import {roadSignalGround,roadCenter,throughLane,onRoad}"
        ],
        [
          "function parkApproach(world,car){\n if(!/^[hv][0-9]/.test(car.route)||car.parkTurn)return;\n const far=\n    Math.abs(car.x-coreX-1260)>1280||Math.abs(car.y-coreY-1000)>1180;\n if(far&&car.axis!==1)return;\n const t=world?.at?.(car.x,car.y);\n if(!t||t.lake||t.fourLane||t.avenue||t.place?.bend)return;\n const {axis,d}=car,x=t.x+420,y=t.y+280+t.dy;\n if(!(axis===1&&t.network?.closed===d)&&(far||!world.at(axis?x:x+840*d,axis?y+720*d:y)?.lake))return;\n const at=(axis?car.y-y:car.x-x)*d;\n return {axis,d,x,y,at,radius:t.network?.closed?48:84}\n}\n",
          "const coastTurns=new WeakMap();\nfunction coastTurnApproach(world,tile,car,body,admission){\n if(!body||!ordinaryStreet(car)||tile?.zone!=='coast'||tile.rebuild||tile.lake||tile.fourLane||tile.avenue||tile.network||tile.place||\n    ![0,1].includes(car.axis)||Math.abs(car.d)!==1)return;\n const {axis,d}=car,x=tile.x+420,y=tile.y+280+tile.dy,radius=84,side=localLane/2,begin=-side-radius;\n const at=(axis?car.y-y:car.x-x)*d,lateral=(axis?car.x-x:car.y-y)*d*(axis?-1:1);\n // A long body can reach the main road with its bumper before the\n // nominal curve begins. Reserve its actual approach line, not just yaw.\n const entry=Math.min(begin-4,-localLane-body.halfLength-8),approach=entry-52;\n if(Math.abs(lateral-side)>8||!admission&&(at<approach||at>begin+12))return;\n let checked=coastTurns.get(tile);if(!checked){checked=new Map();coastTurns.set(tile,checked)}\n const key=[axis,d,body.halfLength,body.halfWidth].join('/');let allowed=checked.get(key);\n if(allowed===undefined){\n  const fx=axis?0:d,fy=axis?d:0,rx=axis?-d:0,ry=axis?0:d,heading=Math.atan2(fy,fx);\n  // Require actual open water along the forward lane instead of treating\n  // a temporary parked vehicle, a lamp or a legal dry bridge as a T end.\n  const forwardWet=[180,240,320].every(n=>{const u=x+fx*n+rx*side,v=y+fy*n+ry*side;return driveWater(world.at(u,v),u,v)});\n  if(!forwardWet)allowed='through';\n  else{\n   const model=[body.halfLength,body.halfWidth],pass=(u,v,a)=>{\n    const t=world.at(u,v);return t?.key===tile.key&&!t.rebuild&&onRoad(t,u,v)&&clearDriveHull(world,model,u,v,a);\n   };\n   let safe=true;\n   for(let n=entry;n<begin&&safe;n+=4)safe=pass(x+n*fx+side*rx,y+n*fy+side*ry,heading);\n   for(let k=0;k<=32&&safe;k++){\n    const a=k*Math.PI/64,u=begin+radius*Math.sin(a),v=side+radius*(1-Math.cos(a));\n    safe=pass(x+u*fx+v*rx,y+u*fy+v*ry,heading+a);\n   }\n   // Certify the original receiving lane, including the complete body beyond the tangent.\n   for(let n=side+radius;n<=240&&safe;n+=4)safe=pass(x-side*fx+n*rx,y-side*fy+n*ry,heading+Math.PI/2);\n   allowed=safe?'turn':'blocked';\n  }\n  checked.set(key,allowed)\n }\n if(allowed==='turn')return {axis,d,x,y,at,radius,entry,approach,coast:true};\n if(allowed==='blocked'&&admission)return {at,coastBlocked:true};\n}\nfunction parkApproach(world,car,body,admission=false,getBody){\n if(!/^[hv][0-9]/.test(car.route)||car.parkTurn)return;\n const t=world?.at?.(car.x,car.y);\n const coast=t?.zone==='coast'&&ordinaryStreet(car)?coastTurnApproach(world,t,car,body??getBody?.(car),admission):null;if(coast)return coast;\n const far=\n    Math.abs(car.x-coreX-1260)>1280||Math.abs(car.y-coreY-1000)>1180;\n if(far&&car.axis!==1)return;\n if(!t||t.lake||t.fourLane||t.avenue||t.place?.bend)return;\n const {axis,d}=car,x=t.x+420,y=t.y+280+t.dy;\n if(!(axis===1&&t.network?.closed===d)&&(far||!world.at(axis?x:x+840*d,axis?y+720*d:y)?.lake))return;\n const at=(axis?car.y-y:car.x-x)*d;\n return {axis,d,x,y,at,radius:t.network?.closed?48:84}\n}\n"
        ],
        [
          "export function createAmbientMotion(){\n const previous=new Map();",
          "// The native shoreline can have a proved right-hand receiving lane.\nfunction coastTurnReservations(kind='coast'){\n // The original coastline and signed measured turn have independent\n // reservations. Only their already certified right-turn geometry is used.\n const accepts=turn=>!!turn?.[kind]&&(kind==='measured'||Number.isFinite(turn.entry));\n const states=new Map();let scope,lastNow=null;\n const extent=(b,x,y)=>Math.abs(x*b.c+y*b.s)*b.halfLength+Math.abs(-x*b.s+y*b.c)*b.halfWidth;\n const arc=(turn,body)=>{\n  const {axis,d,x,y,radius:r}=turn,fx=axis?0:d,fy=axis?d:0,rx=axis?-d:0,ry=axis?0:d,heading=Math.atan2(fy,fx),side=localLane/2,begin=-side-r;\n  const poses=[];\n  for(let n=turn.entry;n<begin;n+=4)poses.push({...body,x:x+n*fx+side*rx,y:y+n*fy+side*ry,c:fx,s:fy});\n  for(let k=0;k<=32;k++){const a=k*Math.PI/64,u=begin+r*Math.sin(a),v=side+r*(1-Math.cos(a));poses.push({...body,x:x+u*fx+v*rx,y:y+u*fy+v*ry,c:Math.cos(heading+a),s:Math.sin(heading+a)})}\n  return poses\n };\n // Solve each exact separating-axis interval for the approaching car's\n // longitudinal centre. Only genuinely intersecting lanes are reserved.\n const conflictZone=(turn,poses,body,axis,d)=>{\n  const vx=axis?0:d,vy=axis?d:0,bx=axis?body.x:turn.x,by=axis?turn.y:body.y;\n  let entry=Infinity,exit=-Infinity;\n  for(const a of poses){\n   let lo=-Infinity,hi=Infinity;\n   for(const [x,y] of [[body.c,body.s],[-body.s,body.c],[a.c,a.s],[-a.s,a.c]]){\n    const offset=(bx-a.x)*x+(by-a.y)*y,speed=vx*x+vy*y,reach=extent(a,x,y)+extent(body,x,y)+4;\n    if(Math.abs(speed)<1e-6){if(Math.abs(offset)>reach){lo=1;hi=0;break}continue;}\n    let u=(-reach-offset)/speed,v=(reach-offset)/speed;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)break;\n   }\n   if(lo<=hi){entry=Math.min(entry,lo);exit=Math.max(exit,hi);}\n  }\n  return entry<=exit?{entry:entry-4,exit:exit+4}:null;\n };\n return (world,pending,previous,bodyAt,now,intents)=>{\n  if(scope!==world||lastNow!==null&&now<lastNow){states.clear();scope=world}\n  lastNow=now;\n  const groups=new Map(),streets=[],blocked=new Map(),limits=new Map();\n  for(const [key,wanted] of pending){\n   const prior=previous.get(key);if(!prior||!persistentStreet(wanted))continue;\n   const {car,body}=prior,intent=intents.get(key),raw=accepts(car.parkTurn)?car.parkTurn:\n    accepts(intent)?intent:accepts(wanted.parkTurn)?wanted.parkTurn:null;\n   if(!raw||body.level!=='surface')continue;\n   // The measured entry margin is local reservation metadata only. Keep\n   // the pre-existing rendered parkTurn object and all unrelated frames.\n   const turn=kind==='measured'?{...raw,entry:Math.min(-localLane/2-raw.radius-4,-localLane-body.halfLength-8)}:raw;\n   const main=1-turn.axis,right=turn.axis?-turn.d:turn.d,u=main?'y':'x',v=main?'x':'y';\n   if(car.axis===main&&(body[u]-turn[u])*right-extent(body,main?0:1,main?1:0)>=localLane/2+turn.radius+4)continue;\n   if(Math.abs(body[u]-turn[u])>360||Math.abs(body[v]-turn[v])>360)continue;\n   const id=turn.x+':'+turn.y,rows=groups.get(id)??[];\n   const at=(body[turn.axis?'y':'x']-turn[turn.axis?'y':'x'])*turn.d;\n   rows.push({key,car,body,turn,prior,committed:accepts(car.parkTurn)||at>turn.entry+.01,wait:prior.heldSince??now});groups.set(id,rows);\n  }\n  for(const [id,state] of states)if(!groups.has(id)){\n   if(state.key){state.key=null;state.released=now;}else if(now-state.released>2500)states.delete(id);\n  }\n  if(!groups.size)return ()=>true;\n  const nodes=[...groups.values()].map(rows=>rows[0].turn);\n  for(const [key,wanted] of pending){\n   if(!persistentStreet(wanted))continue;\n   const prior=previous.get(key),car=prior?.car??wanted;\n   if(!nodes.some(n=>Math.abs(car.x-n.x)<=500&&Math.abs(car.y-n.y)<=500))continue;\n   const body=prior?.body??bodyAt(car);if(body?.level==='surface')streets.push({key,car,body,prior});\n  }\n  for(const [id,rows] of groups){\n   const state=states.get(id)??{key:null,released:-Infinity};\n   if(state.key&&!rows.some(r=>r.key===state.key)){state.key=null;state.released=now;}\n   const chosen=rows.find(r=>r.committed)??rows.find(r=>r.key===state.key)??rows.sort((a,b)=>a.wait-b.wait||a.key.localeCompare(b.key))[0];\n   state.key=chosen.key;states.set(id,state);\n   if(kind==='coast')for(const r of rows)if(r.key!==chosen.key&&!r.committed)blocked.set(r.key,r.turn);\n   const {turn,body}=chosen,main=1-turn.axis,right=turn.axis?-turn.d:turn.d,u=main?'y':'x',v=main?'x':'y',poses=arc(turn,body),mainRows=[];\n   // Check the actual full receiving swept body before an uncommitted long\n   // measured turn enters; a short predecessor may still occupy that lane.\n   const exitBlocked=r=>{\n    if(kind!=='measured'||r.committed||r.body.halfLength<110)return false;\n    const t=r.turn,m=1-t.axis,d=t.axis?-t.d:t.d,u=m?'y':'x',p=r===chosen?poses:arc(t,r.body);\n    return streets.some(q=>q.key!==r.key&&q.car.axis===m&&q.car.d===d&&(q.body[u]-t[u])*d>0&&p.some(a=>overlap(a,q.body)))\n   };\n   const blockedExit=exitBlocked(chosen);\n   for(const r of rows)if(r===chosen?blockedExit:exitBlocked(r))blocked.set(r.key,r.turn);\n   for(const row of streets){\n    const {car,body:b}=row,d=car.d;\n    if(rows.some(r=>r.key===row.key)||car.axis!==main||Math.abs(d)!==1||Math.abs(main?b.s:b.c)<.9||Math.abs(b[v]-turn[v])>100||\n       kind==='measured'&&d!==-right)continue;\n    const position=(b[u]-turn[u])*d;if(Math.abs(position)>500)continue;\n    const z=conflictZone(turn,poses,b,main,d);if(!z||position>=z.exit)continue;\n    if(kind==='measured'){\n     // The ordinary measured junction already handles bodies inside\n     // its crossing. Extend its approach only when the actual turn\n     // sweep also conflicts with a fully lawful opposing STOP-line hull.\n     const stop=-localLane-12-extent(b,main?0:1,main?1:0);\n     if(!(z.entry<stop&&stop<z.exit))continue;\n    }\n    mainRows.push({row,d,position,z,inside:!!row.prior&&position>z.entry+1e-6});\n   }\n   if(kind==='measured'&&mainRows.length)for(const r of rows)if(r.key!==chosen.key&&!r.committed)blocked.set(r.key,r.turn);\n   const occupied=mainRows.some(r=>r.inside),cooling=!chosen.committed&&now-state.released<2500&&mainRows.length>0;\n   if(!chosen.committed&&(occupied||cooling))blocked.set(chosen.key,chosen.turn);\n   // A waiting turn must get one gap under a continuous main-road stream.\n   // Cars already physically inside retain the right to finish.\n   const reserve=chosen.committed||!blockedExit&&!cooling&&(!occupied||now-chosen.wait>=3000);\n   if(reserve)for(const r of mainRows)if(!r.inside){const list=limits.get(r.row.key)??[];list.push({u,origin:turn[u],d:r.d,...r.z});limits.set(r.row.key,list);}\n  }\n  return (key,from,to)=>{\n   const hold=blocked.get(key);\n   if(hold){const axis=hold.axis?'y':'x',p=(to[axis]-hold[axis])*hold.d,old=from?(from[axis]-hold[axis])*hold.d:-Infinity;\n    if(p>hold.entry&&p>old+1e-6)return false;}\n\n   for(const l of limits.get(key)??[]){const p=(to[l.u]-l.origin)*l.d,old=from?(from[l.u]-l.origin)*l.d:-Infinity;\n    if(p>l.entry&&p<l.exit&&p>old+1e-6)return false;}\n   return true\n  }\n }\n}\nexport function createAmbientMotion(){\n const previous=new Map(),reserveCoast=coastTurnReservations();"
        ],
        [
          "   if(!previous.has(wanted.route)&&parkApproach(world,wanted)?.at>=-120)continue;",
          "   if(!previous.has(wanted.route)){\n    const turn=parkApproach(world,wanted,null,true,bodyAt);\n    if(turn?.coastBlocked||turn?.at>=-120||turn?.coast&&turn.at>=turn.entry)continue;\n   }"
        ],
        [
          "  const clearing=new Set();\n  if(resumeGround)for(const [key,entry] of previous){",
          "  const clearing=new Set(),coastIntents=new Map();\n  if(resumeGround)for(const [key,entry] of previous){"
        ],
        [
          "   const turn=car.parkTurn||parkApproach(world,car);\n   const divert=turn&&turn.at>=-localLane/2-turn.radius;",
          "   const turn=car.parkTurn||parkApproach(world,car,body);\n   const divert=turn&&(turn.coast?turn.at>=turn.approach:turn.at>=-localLane/2-turn.radius);\n   if(divert&&turn.coast)coastIntents.set(key,turn);"
        ],
        [
          "   const next=divert&&car.axis===turn.axis?parkTurnStep(turn,car,dt):pose;",
          "   let next=pose;\n   if(divert&&car.axis===turn.axis){\n    const at=(turn.axis?car.y-turn.y:car.x-turn.x)*turn.d,begin=-localLane/2-turn.radius;\n    // Drive to the original physical tangent before turning.\n    next=turn.coast&&at<begin?{[along]:car[along]+car.d*Math.min(30,dt*245,begin-at),angle:car.angle}:parkTurnStep(turn,car,dt)\n   }"
        ],
        [
          "  const committed=[],unmoved=new Map();",
          "  const coastGrant=reserveCoast(world,pending,previous,bodyAt,now,coastIntents);\n  const committed=[],unmoved=new Map();"
        ],
        [
          "    if(blocked||\n       rule.admit",
          "    if(blocked||!coastGrant(key,null,wantedBody)||\n       rule.admit"
        ],
        [
          "    return rule(signalActor,entry.body,b,obstacles,committed)&&!roadVehicleContact(paddedObstacles,entry.body,b)&&",
          "    return coastGrant(key,entry.body,b)&&rule(signalActor,entry.body,b,obstacles,committed)&&!roadVehicleContact(paddedObstacles,entry.body,b)&&"
        ]
      ]
    }
  ]
};
const hash=value=>createHash('sha256').update(value).digest('hex');
const need=(ok,what)=>{if(!ok)throw Error('R1244 legacy harbor: '+what)};
export const legacyHarborR1244Pin=Object.freeze({
 version:manifest.version,workerSha:manifest.workerSha,sourcePR:manifest.sourcePR,sourceHead:manifest.sourceHead,
 originalNativeInputs:Object.freeze({...manifest.native}),
 orbitCurrentSha:manifest.orbit.current,orbitHistoricalSha:manifest.orbit.before,
 variants:Object.freeze(manifest.variants.map(v=>Object.freeze({name:v.name,before:v.before,after:v.after})))
});
function asset(source,name){
 const key='"/'+name+'":"',at=source.indexOf(key);
 need(at>=0&&source.indexOf(key,at+key.length)<0,name+' missing/duplicate packed owner');
 const start=at+key.length,end=source.indexOf('"',start);
 need(end>start,name+' malformed packed value');
 const packed=source.slice(start,end);
 need(packed.startsWith('H4sIA')&&packed.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(packed),name+' invalid gzip');
 const b64=Buffer.from(packed,'base64');
 need(b64.toString('base64')===packed,name+' noncanonical base64');
 const bytes=gunzipSync(b64),text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 need(Buffer.from(text,'utf8').equals(bytes),name+' nonexact UTF8');
 return {start,end,packed,text,sha:hash(bytes)};
}
function transform(s,pairs,reverse=false){
 for(const pair of reverse?[...pairs].reverse():pairs){
  const [a,b]=reverse?[pair[1],pair[0]]:pair;
  need(s.split(a).length===2,'unique literal anchor drift');
  s=s.replace(a,()=>b);
 }
 return s;
}
function splice(s,edits){
 let result=s,upper=s.length;
 for(const x of [...edits].sort((a,b)=>b.start-a.start)){
  need(x.start>=0&&x.end>x.start&&x.end<=upper&&s.slice(x.start,x.end)===x.before,'packed interval mismatch');
  result=result.slice(0,x.start)+x.after+result.slice(x.end);upper=x.start;
 }
 return result;
}
function verifyNative(worker){
 const proof=[];
 for(const [name,originalSha] of Object.entries(manifest.native)){
  const actual=asset(worker,name);
  if(name!=='city2d-orbit.js'){
   need(actual.sha===originalSha,name+' native input pin drift');
   proof.push(Object.freeze({name,originalSha,actualSha:actual.sha,exact:true}));
   continue;
  }
  const o=manifest.orbit;
  need(o.before===originalSha&&actual.sha===o.current,name+' unknown visual dependency version');
  const old=transform(actual.text,o.edits,true);
  need(hash(old)===originalSha&&transform(old,o.edits)===actual.text,name+' historical visual inverse drift');
  // Camera/rotation/bearing/hit-face preamble unchanged apart from the
  // coreStops import. The retained-building paint changes stay deployed.
  const homes='export const homes=';
  const i=old.indexOf(homes),j=actual.text.indexOf(homes);
  need(i>0&&j>0&&old.indexOf(homes,i+homes.length)<0&&actual.text.indexOf(homes,j+homes.length)<0,'orbit preamble boundary');
  const actualHeader=actual.text.slice(0,j);
  need(transform(old.slice(0,i),[o.edits[0]])===actualHeader&&hash(actualHeader)===o.preludeSha,'orbit camera preamble changed');
  proof.push(Object.freeze({name,originalSha,actualSha:actual.sha,exact:false,historicalExactInverse:true,currentRetained:true,archiveSourcePR:o.archiveSourcePR,archiveReleasePR:o.releasePR}));
 }
 return Object.freeze(proof);
}
export function composeR1244LegacyHarborTurn(workerSource){
 need(typeof workerSource==='string'&&hash(workerSource)===manifest.workerSha,'whole current legacy owner module pin mismatch');
 const nativeProof=verifyNative(workerSource),edits=[],assets=[],oldPacked=new Map();
 for(const v of manifest.variants){
  const old=asset(workerSource,v.name);
  need(old.sha===v.before,v.name+' original patch pin drift');
  const next=transform(old.text,v.edits);
  need(hash(next)===v.after&&transform(next,v.edits,true)===old.text,v.name+' patch SHA/inverse drift');
  const packed=gzipSync(Buffer.from(next,'utf8'),{level:9}).toString('base64');
  need(hash(gunzipSync(Buffer.from(packed,'base64')))===v.after,v.name+' candidate gzip');
  edits.push({start:old.start,end:old.end,before:old.packed,after:packed});
  oldPacked.set(v.name,{original:old.packed,candidate:packed});
  assets.push(Object.freeze({name:v.name,originalSha:v.before,candidateSha:v.after,anchors:v.edits.length}));
 }
 const candidate=splice(workerSource,edits),candidateSha=hash(candidate),nativeCandidate=verifyNative(candidate);
 need(JSON.stringify(nativeProof)===JSON.stringify(nativeCandidate),'native witnesses changed by candidate');
 function rollback(proposal){
  need(typeof proposal==='string'&&hash(proposal)===candidateSha,'inverse current candidate mismatch');
  const reverse=[];
  for(const v of manifest.variants){
   const hit=asset(proposal,v.name),p=oldPacked.get(v.name);
   need(hit.sha===v.after&&hit.packed===p.candidate,v.name+' inverse packed anchor mismatch');
   reverse.push({start:hit.start,end:hit.end,before:p.candidate,after:p.original});
  }
  const restored=splice(proposal,reverse);
  need(hash(restored)===manifest.workerSha,'inverse owner module SHA drift');
  need(restored===workerSource,'inverse owner module byte drift');
  return restored;
 }
 need(rollback(candidate)===workerSource,'exact inverse precheck');
 return Object.freeze({candidate,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,
  originalWorkerSha:manifest.workerSha,candidateWorkerSha:candidateSha,assets:Object.freeze(assets),native:nativeProof,
  nativeExactCount:nativeProof.filter(x=>x.exact).length,knownVisualInverseCount:1,exactInverse:true}),rollback});
}
// No CLI: unified release owner must preserve all other modules/bindings
// and establish actual normal old-map entry/play before its official QA.
