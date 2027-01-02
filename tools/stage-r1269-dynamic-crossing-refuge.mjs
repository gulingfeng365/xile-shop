// Exact live R1269 source-only. Never execute a game or deploy.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const check=(ok,m)=>{if(!ok)throw Error(m)};
export const proof=Object.freeze({
  "raw": "20d721b6ad40a384e13112f16ec3983052f9c1bfce90c326986dd29dd1617e5d",
  "candidate": "4a14865d659f14e9c6ccaa6a482f7a09c519dc58fb0920f292a614375e512622",
  "length": 936691,
  "candidateLength": 945064,
  "spans": [
    {
      "start": 183917,
      "end": 183937,
      "beforeSHA": "9c1adcba7c95a9745ac4a268448fe4955d45a7033fdb6587bcc529d15d01b58c",
      "afterSHA": "4d7b2a2c77c8a142fe166f6abbf2fd572c720e306c074f96958eb135e74206ff"
    },
    {
      "start": 205178,
      "end": 205255,
      "beforeSHA": "9c5dcf5da444cddee55a0e630d6fde671fb7c8a51f0d9098b2828f15b9eb2ee5",
      "afterSHA": "aa330b2f46d289a39793be413f93a7e690f68db433416e42a7f74e2aaecdbc4c"
    },
    {
      "start": 205561,
      "end": 205669,
      "beforeSHA": "34ea62ac0b861041f04c0f00bc7a1934698e54afb2bdeaf93e3a77db91e51220",
      "afterSHA": "e0a71e131092e301b2184abe58db33e2e8bb6c84cbda8b06c158b9f7df173e20"
    },
    {
      "start": 205953,
      "end": 206058,
      "beforeSHA": "131283847cda9714c80de215f80449692d5ea333d6c969d60bf55a7a7e9f7217",
      "afterSHA": "90e518e1827b10b5aa414b288b692bacb5d34800032c75d78f2a661993a21dd0"
    },
    {
      "start": 206357,
      "end": 206515,
      "beforeSHA": "0ea88ad6e325e66a6a23c8a6862e25b468ddaff2ce8f4bbbd42c1fba3238a05c",
      "afterSHA": "979e43686c079e296eac98dbe649f238ed9718e676a7329fea9134a4fdc47768"
    },
    {
      "start": 206914,
      "end": 206964,
      "beforeSHA": "8e12dbfc2737058656ff5eb2fedf4e10a94add64ba4683fef93528cc297668d7",
      "afterSHA": "34b0a6b7656ce5ffca00d91efb96a4e81f416237cac8cbf447cbc06377669471"
    },
    {
      "start": 207042,
      "end": 207128,
      "beforeSHA": "0fbb29865b3c18f801d76452b36f105fe06375394b2c5c50dfd8c27ca35e1226",
      "afterSHA": "de477c129d5943f97635f667cfc3301f7255a01a864626c5d4c2bcc9f9bdae0e"
    },
    {
      "start": 250936,
      "end": 251003,
      "beforeSHA": "577337fd08920d371c84b87884e210bb3a4ca5dc96713bff5682a7f520b90ccd",
      "afterSHA": "e50acb1552a32dfb8746d9faac69346336a22d80a5c11a47f018396e375c476b"
    }
  ],
  "inverse": true,
  "entry": "10753b7e6c0c617eff7fc684f99f349f794e894531b03012814a5ec8015a77e5"
});
const edits=[
  [
    "let walkingMarch=0;\n",
    "// A real dynamic crossing stall may be reciprocal: the pedestrian blocks\n// a turning hull while that hull blocks the intended forward stride.\n// Only a previously walked, current, painted same-bank refuge can be used.\n// Keep the original mutable path object and its unconsumed target.\nconst crossingRefuges=new WeakMap();\nfunction crossingRefugeContext(){\n try{\n  const s=rebuilt?.session;\n  if(!world63OwnerPlay||indoor()||car||cab||cycleRide||passage||bridgeRide||trainRide||silverRide||coastRide||streetTramRide||\n     autoTrip||document.hidden||paused()||society?.live()!==true||society.sessionRejected()!==false||!reviewedMapIdentityReady()||\n     s?.scene()!=='street'||waypoint?.mode!=='步行')return null;\n  const scope=s.scope,data=society.tradeSnapshot?.(),me=data?.me,pin=s.pin,current=s.map.pin();\n  if(!/^[a-f0-9]{64}$/.test(scope??'')||society.visualReturnScope()!==scope||data?.visualReturnScope!==scope||\n     typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(me.generation)||me.generation<1||me.deceased||me.lifeStatus==='deceased'||me.suspended||\n     data.life?.generation!=null&&data.life.generation!==me.generation||\n     typeof pin?.revision!=='string'||!/^[a-f0-9]{64}$/.test(pin.manifestDigest??'')||!Number.isSafeInteger(pin.minor)||\n     current?.revision!==pin.revision||current.manifestDigest!==pin.manifestDigest||current.minor!==pin.minor)return null;\n  return {world,session:s,scope,cid:me.cid,generation:me.generation,pin:JSON.stringify([pin.revision,pin.manifestDigest,pin.minor]),marker:waypoint};\n }catch{return null}\n}\nconst sameCrossingRefugeContext=(a,b)=>!!a&&!!b&&a.world===b.world&&a.session===b.session&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation&&a.pin===b.pin&&a.marker===b.marker;\nconst refugeDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);\nfunction noteCrossingRefugeStride(route,from,to){\n const ctx=crossingRefugeContext();\n if(!ctx)return;\n let r=crossingRefuges.get(route);\n if(r?.active)return;\n const last=r?.points?.at(-1);\n if(!sameCrossingRefugeContext(r?.ctx,ctx)||!last||refugeDistance(last,from)>.001){\n  r={ctx,points:[from],wait:null,used:false};crossingRefuges.set(route,r)\n }\n r.points.push(to);r.wait=null;\n while(r.points.length>256||r.points.length>1&&refugeDistance(r.points[0],to)>192)r.points.shift();\n}\nfunction refugeNativeTile(tile){\n return !!tile?.key&&tile.fourLane===true&&!tile.rebuild&&tile.dy===160&&!tile.rural&&!tile.avenue&&!tile.lake&&!tile.harbor&&!tile.water&&\n  !tile.busCourt&&!tile.roadWorks&&!tile.network?.spine&&!tile.network?.tunnel&&!tile.network?.closed&&!tile.place?.canal&&!tile.place?.promenade&&\n  typeof tile.streetSection==='function'\n}\nfunction refugePaintedBank(tile,p,axis,bank){\n if(!refugeNativeTile(tile)||world.at(...p)?.key!==tile.key||pedestrianRoadPlace(tile,...p)!==null||onRoad(tile,...p))return false;\n const along=axis===0?p[1]-tile.y:p[0]-tile.x,cross=axis===0?p[0]-tile.x:p[1]-tile.y;\n const band=localFootwaySpan(tile,axis===0?'vertical':'horizontal',along,bank);\n return !!band&&cross>=band[0]&&cross<=band[1]\n}\nfunction refugeGroundClear(a,b){\n const distance=refugeDistance(a,b);\n if(!Number.isFinite(distance)||distance>420||rebuilt?.world?.ground?.()?.clear?.(a,b)!==true)return false;\n const n=Math.max(1,Math.ceil(distance/2));\n for(let i=0;i<=n;i++){\n  const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];\n  if(!rebuilt.session.ready(...p)||!walkable(...p))return false\n }\n return true\n}\nfunction refugeTrafficClear(a,b){\n return pedestrianRoadFramePending===false&&Array.isArray(roadBodies)&&Array.isArray(roadWalkers)&&Array.isArray(outerCrossings)&&!pedestrianVehicleBlocked(roadBodies,a[0],a[1],b[0],b[1])&&\n  !pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),a[0],a[1],b[0],b[1])\n}\nfunction proposeCrossingRefuge(route,forward,now){\n const ctx=crossingRefugeContext(),r=crossingRefuges.get(route),from=[x,y],tile=world.at(x,y);\n if(!sameCrossingRefugeContext(r?.ctx,ctx)||r.active||r.used||!r.points.length||\n  refugeDistance(r.points.at(-1),from)>.001||route[0]!==forward||!refugeNativeTile(tile)||pedestrianRoadPlace(tile,x,y)!=='zebra')return false;\n const dx=forward[0]-x,dy=forward[1]-y,axis=Math.abs(dx)>Math.abs(dy)?0:1,dir=Math.sign(axis===0?dx:dy);\n if(!dir||Math.abs(axis===0?dy:dx)>.02)return false;\n const w=r.wait;\n if(!w||w.forward!==forward||refugeDistance(w.from,from)>.001||now<w.last||now-w.last>500){r.wait={forward,from,last:now,ms:0};return false}\n w.ms+=now-w.last;w.last=now;if(w.ms<30000)return false;\n // Same straight, continuously accepted original feet. The bank has to\n // occur behind us on that very route, not just be the nearest pavement.\n let last=from,back=null;\n for(let i=r.points.length-2;i>=0;i--){\n  const p=r.points[i];\n  if(world.at(...p)?.key!==tile.key||Math.abs(p[1-axis]-from[1-axis])>.02||(last[axis]-p[axis])*dir<-.001||refugeDistance(p,from)>192)break;\n  if(refugePaintedBank(tile,p,axis,-dir)&&refugeDistance(p,from)>=24){back=p;break}\n  last=p\n }\n if(!back)return false;\n const groundPassable=(a,b,u,v)=>refugeGroundClear([a,b],[u,v]);\n const rear=surveyedZebraExit(tile,from,{groundPassable,sideAlternative:false,edgePassable:(a,b,u,v)=>{\n  const q=[u,v];return Math.abs(q[1-axis]-from[1-axis])<=.02&&(q[axis]-from[axis])*dir<0&&refugeTrafficClear([a,b],q)\n }});\n const front=surveyedZebraExit(tile,from,{groundPassable,sideAlternative:false,edgePassable:(a,b,u,v)=>{\n  const q=[u,v];return Math.abs(q[1-axis]-from[1-axis])<=.02&&(q[axis]-from[axis])*dir>0\n }});\n if(!rear?.point||rear.waiting||!front?.point||front.waiting||!refugePaintedBank(tile,rear.point,axis,-dir)||\n  !refugePaintedBank(tile,front.point,axis,dir)||refugeDistance(back,from)>refugeDistance(rear.point,from)+.01||\n  (forward[axis]-front.point[axis])*dir<-.01||!refugeGroundClear(from,back)||!refugeTrafficClear(from,back)||\n  !refugeGroundClear(back,front.point)||refugeDistance(back,front.point)>420)return false;\n const inserted=[...back];\n r.used=true;r.active={inserted,forward,far:[...front.point],tile:tile.key,axis,bank:-dir,phase:'retreat',clearSince:null,lastProbe:null};\n route.unshift(inserted);\n tellCrossingWait('车辆阻挡，正在退让至安全人行道…');\n return true\n}\nfunction stepCrossingRefuge(route,now){\n const r=crossingRefuges.get(route),q=r?.active;\n if(!q)return '';\n const ctx=crossingRefugeContext(),p=[x,y],tile=world.at(x,y);\n if(!sameCrossingRefugeContext(r.ctx,ctx)||tile?.key!==q.tile||\n  (route[0]!==q.inserted&&route[0]!==q.forward)){\n  // Never let an inserted detour outlive its original owner or route.\n  if(route[0]===q.inserted)route.shift();\n  crossingRefuges.delete(route);return ''\n }\n if(route[0]===q.inserted){\n  if(!refugeGroundClear(p,q.inserted)||!refugeTrafficClear(p,q.inserted)){\n   if(!q.retreatWaiting){q.retreatWaiting=true;tellCrossingWait('退让路线暂被阻挡，原路线仍保留。')}\n   return 'hold'\n  }\n  if(q.retreatWaiting){q.retreatWaiting=false;tellCrossingWait('车辆阻挡，正在退让至安全人行道…')}\n  return 'retreat'\n }\n if(refugeDistance(p,q.inserted)>.011||!refugePaintedBank(tile,p,q.axis,q.bank))return 'hold';\n if(q.phase!=='bank'){q.phase='bank';tellCrossingWait('已走到安全人行道，等这段斑马线实际清空后继续原路线。')}\n if(q.lastProbe!==null&&now-q.lastProbe<200)return 'hold';\n if(q.lastProbe!==null&&(now<q.lastProbe||now-q.lastProbe>500))q.clearSince=null;\n q.lastProbe=now;\n if(!refugeGroundClear(p,q.far)||!refugeTrafficClear(p,q.far)){q.clearSince=null;return 'hold'}\n q.clearSince??=now;\n if(now-q.clearSince<350)return 'hold';\n r.active=null;r.points=[p];r.wait=null;\n return ''\n}\nfunction crossingRefugeAtBank(route){\n const r=crossingRefuges.get(route),q=r?.active;\n return !!q&&q.phase==='bank'&&route[0]===q.forward&&sameCrossingRefugeContext(r.ctx,crossingRefugeContext())&&refugeDistance([x,y],q.inserted)<=.011&&refugePaintedBank(world.at(x,y),[x,y],q.axis,q.bank)\n}\n\nlet walkingMarch=0;\n"
  ],
  [
    "    while(m>0&&path.length){\n      const [i,j]=path[0],d=Math.hypot(i-x,j-y);",
    "    while(m>0&&path.length){\n      const refugePhase=stepCrossingRefuge(path,performance.now());\n      if(refugePhase==='hold'){noteStep();return}\n      if(!path.length)break;\n      const [i,j]=path[0],d=Math.hypot(i-x,j-y);"
  ],
  [
    "      const yielding=guided&&(yieldAtZebra(i,j,d,s)||detour&&pedestrianVehicleBlocked(roadWalkers,x,y,u,v));",
    "      const yielding=guided&&refugePhase!=='retreat'&&(yieldAtZebra(i,j,d,s)||detour&&pedestrianVehicleBlocked(roadWalkers,x,y,u,v));\n      if(refugePhase==='retreat'&&!refugeTrafficClear([x,y],[u,v])){noteStep();return}"
  ],
  [
    "       noteStep();\n       const waiting=guided&&(yielding||pedestrianVehicleBlocked(roadBodies,x,y,u,v));",
    "       noteStep();\n       if(refugePhase==='retreat')return;\n       const waiting=guided&&(yielding||pedestrianVehicleBlocked(roadBodies,x,y,u,v));"
  ],
  [
    "       if(waiting&&rebuilt.crossing.wait(path,x,y,performance.now(),tellCrossingWait,waitKind)){\n        if(!yielding&&!detour)stepAroundParkedCar(i,j,d,u,v);",
    "       if(waitKind!=='dynamic'){const r=crossingRefuges.get(path);if(r)r.wait=null}\n       if(waiting&&rebuilt.crossing.wait(path,x,y,performance.now(),tellCrossingWait,waitKind)){\n        if(waitKind==='dynamic'&&proposeCrossingRefuge(path,path[0],performance.now()))return;\n        if(!yielding&&!detour)stepAroundParkedCar(i,j,d,u,v);"
  ],
  [
    "      if(guided)rebuilt.crossing.progress?.(path);",
    "      if(guided){\n       if(!refugePhase)noteCrossingRefugeStride(path,[x0,y0],[x,y]);\n       rebuilt.crossing.progress?.(path)\n      }"
  ],
  [
    "      if(crossingWaitNotice?.route===path){\n       const {message}=crossingWaitNotice;",
    "      if(refugePhase!=='retreat'&&crossingWaitNotice?.route===path){\n       const {message}=crossingWaitNotice;"
  ],
  [
    "   const stripe=feet&&rebuilt?.crossing.priority(path,x,y,busTile);",
    "   const stripe=feet&&!crossingRefugeAtBank(path)&&rebuilt?.crossing.priority(path,x,y,busTile);"
  ]
];
export const refugeSource=edits[0][1].slice(0,-'\nlet walkingMarch=0;\n'.length);
export function stageR1269CrossingRefuge(source){
 check(typeof source==='string'&&sha(source)===proof.raw&&source.length===proof.length,'actual R1269 city asset');
 let out=source;
 for(let k=0;k<edits.length;k++){
  const [before,after]=edits[k],span=proof.spans[k];
  check(source.slice(span.start,span.end)===before&&source.split(before).length===2&&sha(before)===span.beforeSHA&&sha(after)===span.afterSHA,'exact source span '+k);
  check(out.split(before).length===2,'unique forward '+k);out=out.replace(before,after);
 }
 check(sha(out)===proof.candidate&&out.length===proof.candidateLength,'candidate exact');
 let inverse=out;
 for(const [before,after] of edits.slice().reverse()){check(inverse.split(after).length===2,'unique inverse');inverse=inverse.replace(after,before)}
 check(inverse===source,'full exact raw inverse');return out;
}
