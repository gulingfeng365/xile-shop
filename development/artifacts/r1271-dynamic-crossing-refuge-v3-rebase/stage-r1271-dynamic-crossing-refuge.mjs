// Exact live R1271 source-only. Never execute a game or deploy.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const check=(ok,m)=>{if(!ok)throw Error(m)};
export const proof=Object.freeze({
  "raw": "87ecbbf2547b18e7c98fb2341ef0f146707222c85da81799369debe2611fc0dd",
  "candidate": "a4a9c3459be28f05dcea12bddc6324e4e74843a1d2a32317a2fdad82c74b9291",
  "length": 938152,
  "candidateLength": 953823,
  "spans": [
    {
      "start": 184383,
      "end": 184403,
      "beforeSHA": "9c1adcba7c95a9745ac4a268448fe4955d45a7033fdb6587bcc529d15d01b58c",
      "afterSHA": "d4bdd72e4796bb40d200e82eade740e2fa670bfd9616f5c093ce81dc79a9b439"
    },
    {
      "start": 205664,
      "end": 205741,
      "beforeSHA": "9c5dcf5da444cddee55a0e630d6fde671fb7c8a51f0d9098b2828f15b9eb2ee5",
      "afterSHA": "aa330b2f46d289a39793be413f93a7e690f68db433416e42a7f74e2aaecdbc4c"
    },
    {
      "start": 206047,
      "end": 206155,
      "beforeSHA": "34ea62ac0b861041f04c0f00bc7a1934698e54afb2bdeaf93e3a77db91e51220",
      "afterSHA": "0424a7cd319091b33b7d05d54087808109b8c9fb1aae694c40dbb2a0cae72c4d"
    },
    {
      "start": 206439,
      "end": 206544,
      "beforeSHA": "131283847cda9714c80de215f80449692d5ea333d6c969d60bf55a7a7e9f7217",
      "afterSHA": "90e518e1827b10b5aa414b288b692bacb5d34800032c75d78f2a661993a21dd0"
    },
    {
      "start": 206843,
      "end": 207001,
      "beforeSHA": "0ea88ad6e325e66a6a23c8a6862e25b468ddaff2ce8f4bbbd42c1fba3238a05c",
      "afterSHA": "979e43686c079e296eac98dbe649f238ed9718e676a7329fea9134a4fdc47768"
    },
    {
      "start": 207400,
      "end": 207450,
      "beforeSHA": "8e12dbfc2737058656ff5eb2fedf4e10a94add64ba4683fef93528cc297668d7",
      "afterSHA": "34b0a6b7656ce5ffca00d91efb96a4e81f416237cac8cbf447cbc06377669471"
    },
    {
      "start": 207528,
      "end": 207614,
      "beforeSHA": "0fbb29865b3c18f801d76452b36f105fe06375394b2c5c50dfd8c27ca35e1226",
      "afterSHA": "de477c129d5943f97635f667cfc3301f7255a01a864626c5d4c2bcc9f9bdae0e"
    },
    {
      "start": 251566,
      "end": 251633,
      "beforeSHA": "577337fd08920d371c84b87884e210bb3a4ca5dc96713bff5682a7f520b90ccd",
      "afterSHA": "e50acb1552a32dfb8746d9faac69346336a22d80a5c11a47f018396e375c476b"
    },
    {
      "start": 20205,
      "end": 20267,
      "beforeSHA": "c8513e1758520c85cc9c2e249682cb45db84dab101c164cc9cbc3fe2cc04c123",
      "afterSHA": "81238de671e68d3f2dec51d70382e70e1ad9f78b3253ff85056bed7fb297a7ab"
    },
    {
      "start": 55473,
      "end": 55543,
      "beforeSHA": "efdf604ba3c7028037b73866b9cc331c26cba45e5bc4ad63ea3eddc342633a8a",
      "afterSHA": "07d876c4eb0ac1f3ec19a500d82a44f18ad4e3542ff8849db6ab117ba03a35cc"
    },
    {
      "start": 888995,
      "end": 889066,
      "beforeSHA": "e74ab00cf705f772c024368346588c3c82b092109a56d094299371bc94717df6",
      "afterSHA": "713fc01e69b45d4c21af41127176ac86f30f00495643a9c5b509d36d3afa4eed"
    },
    {
      "start": 224834,
      "end": 224893,
      "beforeSHA": "1b01a8a591decf8a729a45915b0018017067c1f3a48a21f784a4ecbecafd681c",
      "afterSHA": "7e561870e8a6221091618d9bcb840278abb9a98c6e5f5e6110b9452df318ceaa"
    },
    {
      "start": 226599,
      "end": 226693,
      "beforeSHA": "56eec1bc9479f4f7bd6e96b083ae858eb19c0b0ecab33b5e1ca929d2e4cec81c",
      "afterSHA": "cb794cb5cdbe1eae0cd76f12223fd3b594b21b6b312c366f6d024618d6c62a06"
    },
    {
      "start": 227282,
      "end": 227451,
      "beforeSHA": "a1bbef759f379f7bf51e99aaa68d23214e0987a5600b59fd23a9eaf2708550c6",
      "afterSHA": "ae222667f7282e0ecdf8a58043c8b3aae38311e2b061d551ecc4e04459be31b8"
    },
    {
      "start": 312907,
      "end": 313036,
      "beforeSHA": "aaf3f7880c559b5aa5ffc627a09062852862a3476c2a176a2001a0fcd37818d3",
      "afterSHA": "c31098473cf39ce8150aa643bae44c3c8c38e54b8ad506927f5fbd6dbc56522e"
    },
    {
      "start": 324574,
      "end": 324620,
      "beforeSHA": "9e7744b9f51c9e9a9891338ad1da6da40ff82973f469eaa6fbdfdf089458dafb",
      "afterSHA": "87c78b6e10fa2c03f9803f1c4cc96cc531f3b4ac8d3eee532e830bd21c5ac9ad"
    },
    {
      "start": 400853,
      "end": 401031,
      "beforeSHA": "1a7746fb8a301e929889962a78601fa0948d4a6bb73d7541eb3953271ce20a94",
      "afterSHA": "302ac19ea31a9d0422205e7169da9ae2998488e2936c90546bf5954d6fb177c4"
    }
  ],
  "inverse": true,
  "entry": "f6b59dc56566efeeb79d6589f9705469645f748c339ebeaafd6aef7d4483eee9"
});
const edits=[
  [
    "let walkingMarch=0;\n",
    "// A real dynamic crossing stall may be reciprocal: the pedestrian blocks\n// a turning hull while that hull blocks the intended forward stride.\n// Only a previously walked, current, painted same-bank refuge can be used.\n// Keep the original mutable path object and its unconsumed target.\nconst crossingRefuges=new WeakMap(),crossingRefugeRoutes=new WeakMap();\nlet crossingRefugeRoadFrame=null,crossingRefugeFrameSequence=0;\nfunction invalidateCrossingRefugeFrame(){\n crossingRefugeRoadFrame=null;crossingRefugeFrameSequence++;\n const r=crossingRefuges.get(path);if(r){r.wait=null;if(r.active){r.active.clearFrame=r.active.clearSince=r.active.coverageFrame=r.active.coverageSince=null}}\n}\nfunction registerCrossingRefugeRoute(route,id){\n const goal=route?.at(-1);\n if(Array.isArray(goal)&&goal.length===2&&goal.every(Number.isFinite))crossingRefugeRoutes.set(route,{goal,point:[...goal],id,marker:waypoint});\n}\nfunction crossingRefugeContext(route){\n try{\n  const s=rebuilt?.session;\n  if(!world63OwnerPlay||indoor()||car||cab||cycleRide||passage||bridgeRide||trainRide||silverRide||coastRide||streetTramRide||\n     autoTrip||document.hidden||paused()||society?.live()!==true||society.sessionRejected()!==false||!reviewedMapIdentityReady()||\n     s?.scene()!=='street')return null;\n  const own=crossingRefugeRoutes.get(route),goal=route?.at(-1);\n  if(!own||own.marker!==waypoint||goal!==own.goal||goal[0]!==own.point[0]||goal[1]!==own.point[1])return null;\n  const scope=s.scope,data=society.tradeSnapshot?.(),me=data?.me,pin=s.pin,current=s.map.pin();\n  if(!/^[a-f0-9]{64}$/.test(scope??'')||society.visualReturnScope()!==scope||data?.visualReturnScope!==scope||\n     typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(me.generation)||me.generation<1||me.deceased||me.lifeStatus==='deceased'||me.suspended||\n     data.life?.generation!=null&&data.life.generation!==me.generation||\n     typeof pin?.revision!=='string'||!/^[a-f0-9]{64}$/.test(pin.manifestDigest??'')||!Number.isSafeInteger(pin.minor)||\n     current?.revision!==pin.revision||current.manifestDigest!==pin.manifestDigest||current.minor!==pin.minor)return null;\n  return {world,session:s,scope,cid:me.cid,generation:me.generation,pin:JSON.stringify([pin.revision,pin.manifestDigest,pin.minor]),owner:own};\n }catch{return null}\n}\nconst sameCrossingRefugeContext=(a,b)=>!!a&&!!b&&a.world===b.world&&a.session===b.session&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation&&a.pin===b.pin&&a.owner===b.owner;\nconst refugeDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);\nfunction noteCrossingRefugeStride(route,from,to){\n const ctx=crossingRefugeContext(route);\n if(!ctx)return;\n let r=crossingRefuges.get(route);\n if(r?.active)return;\n const last=r?.points?.at(-1);\n if(!sameCrossingRefugeContext(r?.ctx,ctx)||!last||refugeDistance(last,from)>.001){\n  r={ctx,points:[from],wait:null,used:sameCrossingRefugeContext(r?.ctx,ctx)&&r.used===true};crossingRefuges.set(route,r)\n }\n r.points.push(to);r.wait=null;\n while(r.points.length>256||r.points.length>1&&refugeDistance(r.points[0],to)>192)r.points.shift();\n}\nfunction refugeNativeTile(tile){\n return !!tile?.key&&tile.fourLane===true&&!tile.rebuild&&tile.dy===160&&!tile.rural&&!tile.avenue&&!tile.lake&&!tile.harbor&&!tile.water&&\n  !tile.busCourt&&!tile.roadWorks&&!tile.terminal&&!tile.footwayRail?.length&&!tile.network?.spine&&!tile.network?.tunnel&&!tile.network?.closed&&!tile.place?.canal&&!tile.place?.promenade&&\n  typeof tile.streetSection==='function'\n}\nfunction refugePaintedBank(tile,p,axis,bank){\n if(!refugeNativeTile(tile)||world.at(...p)?.key!==tile.key||pedestrianRoadPlace(tile,...p)!==null||onRoad(tile,...p))return false;\n const along=axis===0?p[1]-tile.y:p[0]-tile.x,cross=axis===0?p[0]-tile.x:p[1]-tile.y;\n const band=localFootwaySpan(tile,axis===0?'vertical':'horizontal',along,bank);\n return !!band&&cross>=band[0]&&cross<=band[1]\n}\nfunction refugeGroundClear(a,b){\n const distance=refugeDistance(a,b);\n if(!Number.isFinite(distance)||distance>420||rebuilt?.world?.ground?.()?.clear?.(a,b)!==true)return false;\n const n=Math.max(1,Math.ceil(distance/2));\n for(let i=0;i<=n;i++){\n  const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];\n  if(!rebuilt.session.ready(...p)||!walkable(...p))return false\n }\n return true\n}\n// A complete local road observation has a finite, source-backed hull\n// reach. The existing near lists are not silently promoted to global truth.\nfunction refugeBodyMargin(){\n const radii=Object.values(models).map(v=>Array.isArray(v)&&Number.isFinite(v[0])&&Number.isFinite(v[1])&&v[0]>0&&v[1]>0?Math.hypot(v[0],v[1]):NaN);\n for(const mode of ['公交','大巴']){const v=transitSize[mode];radii.push(v?.length>=2?Math.hypot(v[0]/2,v[1]/2):NaN)}\n radii.push(Math.hypot(tramLength/2,transitSize['有轨电车']?.[1]/2));\n return radii.length&&radii.every(Number.isFinite)?Math.max(...radii)+16:Infinity\n}\nfunction refugeRoadFrame(route,now){\n const f=crossingRefugeRoadFrame,ctx=crossingRefugeContext(route);\n return f&&f.route===route&&sameCrossingRefugeContext(f.ctx,ctx)&&sameCrossingScene(f.scene,{world,room:roomKey(),scope:ctx.scope},0)&&\n  pedestrianRoadFramePending===false&&!document.hidden&&f.bodies===roadBodies&&f.walkers===roadWalkers&&f.outer===outerCrossings&&\n  Number.isFinite(now)&&now>=f.at&&now-f.at<=200?f:null\n}\nfunction refugeFrameCoverage(f,a,b){\n // null is unknown rather than observed insufficient coverage.\n if(!f||!Number.isFinite(f.margin)||!Number.isFinite(f.cycleMargin)||!Array.isArray(f.extra)||!Array.isArray(f.point))return null;\n const {cam,w,h}=f;\n if(!cam||![cam.sx,cam.sy,cam.a,cam.scale,cam.pitch,w,h,...f.point,...a,...b].every(Number.isFinite)||cam.scale<=0||cam.pitch<=0||w<=0||h<=0)return null;\n return [a,b].every(p=>{\n  const dx=p[0]-f.point[0],dy=p[1]-f.point[1];\n  if(Math.max(Math.abs(dx),Math.abs(dy))+f.margin>f.radius||Math.abs(dx)+f.cycleMargin>630||Math.abs(dy)+f.cycleMargin>440)return false;\n  const sx=cam.sx+(dx*Math.cos(cam.a)-dy*Math.sin(cam.a))*cam.scale,\n   sy=cam.sy+(dx*Math.sin(cam.a)+dy*Math.cos(cam.a))*cam.pitch*cam.scale,pad=16*cam.scale;\n  return [sx,sy,pad,w,h].every(Number.isFinite)&&sx>=pad&&sx<=w-pad&&sy>=pad&&sy<=h-pad\n })\n}\nfunction refugeFrameCovers(f,a,b){\n return refugeFrameCoverage(f,a,b)===true&&!f.incomplete\n}\nfunction refugeTrafficClear(a,b,route,now,strict=false,frame=null){\n const f=refugeRoadFrame(route,now);\n if(!f||frame&&f!==frame||!refugeFrameCovers(f,a,b))return false;\n const hulls=f.bodies.concat(f.extra,f.walkers,f.outer);\n if(!hulls.every(b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&b.halfLength>=0&&b.halfWidth>=0))return false;\n if(strict&&(occupiedLanding(hulls,...a)||occupiedLanding(hulls,...b)))return false;\n return !pedestrianVehicleBlocked(hulls,...a,...b)\n}\nfunction proposeCrossingRefuge(route,forward,now){\n const ctx=crossingRefugeContext(route),r=crossingRefuges.get(route),from=[x,y],tile=world.at(x,y),f=refugeRoadFrame(route,now);\n if(!sameCrossingRefugeContext(r?.ctx,ctx)||r.active||r.used||!r.points.length||\n  refugeDistance(r.points.at(-1),from)>.001||route[0]!==forward||!refugeNativeTile(tile)||pedestrianRoadPlace(tile,x,y)!=='zebra')return false;\n const dx=forward[0]-x,dy=forward[1]-y,axis=Math.abs(dx)>Math.abs(dy)?0:1,dir=Math.sign(axis===0?dx:dy);\n if(!dir||Math.abs(axis===0?dy:dx)>.02)return false;\n if(!f){r.wait=null;return false}\n const w=r.wait;\n if(w?.seq===f.seq)return false; // duplicate update cannot age a road observation\n if(!w||w.forward!==forward||refugeDistance(w.from,from)>.001||f.seq!==w.seq+1||f.at<=w.at||f.at-w.at>250){r.wait={forward,from,at:f.at,seq:f.seq,ms:0};return false}\n w.ms+=f.at-w.at;w.at=f.at;w.seq=f.seq;if(w.ms<30000)return false;\n // Same straight, continuously accepted original feet. The bank has to\n // occur behind us on that very route, not just be the nearest pavement.\n let last=from,back=null;\n for(let i=r.points.length-2;i>=0;i--){\n  const p=r.points[i];\n  if(world.at(...p)?.key!==tile.key||Math.abs(p[1-axis]-from[1-axis])>.02||(last[axis]-p[axis])*dir<-.001||refugeDistance(p,from)>192)break;\n  if(refugePaintedBank(tile,p,axis,-dir)&&refugeDistance(p,from)>=24){back=p;break}\n  last=p\n }\n if(!back)return false;\n const groundPassable=(a,b,u,v)=>refugeGroundClear([a,b],[u,v]);\n const rear=surveyedZebraExit(tile,from,{groundPassable,sideAlternative:false,edgePassable:(a,b,u,v)=>{\n  const q=[u,v];return Math.abs(q[1-axis]-from[1-axis])<=.02&&(q[axis]-from[axis])*dir<0&&refugeTrafficClear([a,b],q,route,now,false,f)\n }});\n const front=surveyedZebraExit(tile,from,{groundPassable,sideAlternative:false,edgePassable:(a,b,u,v)=>{\n  const q=[u,v];return Math.abs(q[1-axis]-from[1-axis])<=.02&&(q[axis]-from[axis])*dir>0\n }});\n if(!rear?.point||rear.waiting||!front?.point||front.waiting||!refugePaintedBank(tile,rear.point,axis,-dir)||\n  !refugePaintedBank(tile,front.point,axis,dir)||refugeDistance(back,from)>refugeDistance(rear.point,from)+.01||\n  (forward[axis]-front.point[axis])*dir<-.01||!refugeGroundClear(from,back)||!refugeTrafficClear(from,back,route,now,false,f)||\n  !refugeGroundClear(back,front.point)||refugeDistance(back,front.point)>420)return false;\n const inserted=[...back];\n r.used=true;r.active={inserted,forward,far:[...front.point],tile:tile.key,axis,bank:-dir,phase:'retreat',clearSince:null,clearFrame:null};\n route.unshift(inserted);\n tellCrossingWait('车辆阻挡，正在退让至安全人行道…');\n return true\n}\nfunction stepCrossingRefuge(route,now){\n const r=crossingRefuges.get(route),q=r?.active;\n if(!q)return '';\n const ctx=crossingRefugeContext(route),p=[x,y],tile=world.at(x,y);\n if(!sameCrossingRefugeContext(r.ctx,ctx)||tile?.key!==q.tile||\n  (route[0]!==q.inserted&&route[0]!==q.forward)){\n  // Never let an inserted detour outlive its original owner or route.\n  if(route[0]===q.inserted)route.shift();\n  crossingRefuges.delete(route);return ''\n }\n if(route[0]===q.inserted){\n  if(!refugeGroundClear(p,q.inserted)||!refugeTrafficClear(p,q.inserted,route,now)){\n   if(!q.retreatWaiting){q.retreatWaiting=true;tellCrossingWait('退让路线暂被阻挡，原路线仍保留。')}\n   return 'hold'\n  }\n  if(q.retreatWaiting){q.retreatWaiting=false;tellCrossingWait('车辆阻挡，正在退让至安全人行道…')}\n  return 'retreat'\n }\n if(refugeDistance(p,q.inserted)>.011||!refugePaintedBank(tile,p,q.axis,q.bank))return 'hold';\n if(q.phase!=='bank'){q.phase='bank';tellCrossingWait('已走到安全人行道，等这段斑马线实际清空后继续原路线。')}\n const f=refugeRoadFrame(route,now);\n if(!f){q.clearSince=q.clearFrame=q.coverageSince=q.coverageFrame=null;return 'hold'}\n const coverage=refugeFrameCoverage(f,p,q.far);\n if(coverage!==true){\n  q.clearSince=q.clearFrame=null;\n  // Only repeated completed foreground observations that genuinely cannot\n  // cover the corridor may end this extra presentation-layer wait. Unknown\n  // or incomplete samples cannot earn credit, and this is NOT a clear sweep.\n  if(coverage!==false||f.incomplete){q.coverageSince=q.coverageFrame=null;return 'hold'}\n  if(q.coverageFrame?.seq===f.seq)return 'hold';\n  const last=q.coverageFrame;\n  if(!last||f.seq!==last.seq+1||f.at<=last.at||f.at-last.at>250)q.coverageSince=null;\n  q.coverageFrame=f;q.coverageSince??=f.at;\n  if(f.at-q.coverageSince<1500)return 'hold';\n  // At the same actual verified bank, end only the automatic refuge. The\n  // original route/priority/collision logic decides when/if walking resumes.\n  const fresh=refugeRoadFrame(route,performance.now());\n  if(fresh!==f||refugeFrameCoverage(fresh,p,q.far)!==false||fresh.incomplete){q.coverageSince=q.coverageFrame=null;return 'hold'}\n  r.active=null;r.points=[p];r.wait=null;\n  tellCrossingWait('已到安全人行道，视野不足以确认整段斑马线；保留原路线，按原通行规则等待。');\n  return ''\n }\n q.coverageSince=q.coverageFrame=null;\n if(q.clearFrame?.seq===f.seq)return 'hold';\n const prior=q.clearFrame;\n if(!prior||f.seq!==prior.seq+1||f.at<=prior.at||f.at-prior.at>250)q.clearSince=null;\n if(!refugeGroundClear(p,q.far)||!refugeTrafficClear(p,q.far,route,now,true,f)){q.clearSince=q.clearFrame=null;return 'hold'}\n q.clearFrame=f;q.clearSince??=f.at;\n if(f.at-q.clearSince<350)return 'hold';\n // Immediately repeat the complete current sweep before releasing the\n // original route. A stale or changed observation cannot release it.\n if(!refugeTrafficClear(p,q.far,route,performance.now(),true,f)){q.clearSince=q.clearFrame=null;return 'hold'}\n r.active=null;r.points=[p];r.wait=null;\n return ''\n}\nfunction crossingRefugeAtBank(route){\n const r=crossingRefuges.get(route),q=r?.active;\n return !!q&&q.phase==='bank'&&route[0]===q.forward&&sameCrossingRefugeContext(r.ctx,crossingRefugeContext(route))&&refugeDistance([x,y],q.inserted)<=.011&&refugePaintedBank(world.at(x,y),[x,y],q.axis,q.bank)\n}\n\nlet walkingMarch=0;\n"
  ],
  [
    "    while(m>0&&path.length){\n      const [i,j]=path[0],d=Math.hypot(i-x,j-y);",
    "    while(m>0&&path.length){\n      const refugePhase=stepCrossingRefuge(path,performance.now());\n      if(refugePhase==='hold'){noteStep();return}\n      if(!path.length)break;\n      const [i,j]=path[0],d=Math.hypot(i-x,j-y);"
  ],
  [
    "      const yielding=guided&&(yieldAtZebra(i,j,d,s)||detour&&pedestrianVehicleBlocked(roadWalkers,x,y,u,v));",
    "      const yielding=guided&&refugePhase!=='retreat'&&(yieldAtZebra(i,j,d,s)||detour&&pedestrianVehicleBlocked(roadWalkers,x,y,u,v));\n      if(refugePhase==='retreat'&&!refugeTrafficClear([x,y],[u,v],path,performance.now())){noteStep();return}"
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
  ],
  [
    "import {models,beams,transitVehicle,tramGroundBody,tramLength}",
    "import {models,beams,transitVehicle,transitSize,tramGroundBody,tramLength}"
  ],
  [
    "nav=k;path=rebuilt.crossing.follow(route.points);\n    if(!path.length)",
    "nav=k;path=rebuilt.crossing.follow(route.points);registerCrossingRefugeRoute(path,k);\n    if(!path.length)"
  ],
  [
    "path=rebuilt.crossing.follow(points);nav=path.length&&street[id]?id:'';",
    "path=rebuilt.crossing.follow(points);registerCrossingRefugeRoute(path,id);nav=path.length&&street[id]?id:'';"
  ],
  [
    "function draw(t){\n delete canvas.dataset.trafficHoldNearby;",
    "function draw(t){\n crossingRefugeRoadFrame=null; // any partial/alternative draw revokes the prior completed witness\n const refugeDrawSeq=++crossingRefugeFrameSequence;\n delete canvas.dataset.trafficHoldNearby;"
  ],
  [
    "  roadBodies=[];visibleRoadScenes=[];roadWalkers=[];outerCrossings=[];wideTrafficCrossings=[];",
    "  roadBodies=[];visibleRoadScenes=[];roadWalkers=[];outerCrossings=[];wideTrafficCrossings=[];\n  const refugeDrawRoute=path,refugeDrawContext=crossingRefugeContext(path),refugeDrawExtra=[];\n  const refugeDrawWide=!!refugeDrawContext&&!!crossingRefuges.get(path)?.active;\n  let refugeDrawIncomplete=false;\n  const addRefugeExtra=body=>{\n   if(!body||refugeDrawExtra.length>=128){refugeDrawIncomplete=true;return}\n   if(body.level!=='underpass'){\n    const {x,y,c,s,halfLength,halfWidth,level,kind}=body;\n    refugeDrawExtra.push({x,y,c,s,halfLength,halfWidth,level,kind})\n   }\n  };"
  ],
  [
    "  const addRoadBody=(v,ambient=false)=>{\n   if(!world63OwnerPlay||indoor()||Math.abs(v.x-x)>410||Math.abs(v.y-y)>410)return;\n   const body=localRoadBody(v);\n   if(body){",
    "  const addRoadBody=(v,ambient=false)=>{\n   if(!world63OwnerPlay||indoor())return;\n   const near=Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410;\n   const extra=refugeDrawWide&&Math.abs(v.x-x)<=570&&Math.abs(v.y-y)<=570;\n   if(!near&&!extra)return;\n   const body=localRoadBody(v);\n   if(!near){addRefugeExtra(body);return} // read-only current rendered hull; never add to gameplay list\n   if(!body&&refugeDrawWide)refugeDrawIncomplete=true;\n   if(body){"
  ],
  [
    "   const body=actor.tramBody;\n   if(body&&Math.abs(body.x-x)<=body.halfLength+200&&Math.abs(body.y-y)<=200)roadBodies.push(body);",
    "   const body=actor.tramBody;\n   if(body&&Math.abs(body.x-x)<=body.halfLength+200&&Math.abs(body.y-y)<=200)roadBodies.push(body);\n   else if(body&&refugeDrawWide&&Math.abs(body.x-x)<=570&&Math.abs(body.y-y)<=570)addRefugeExtra(body);"
  ],
  [
    "  }\n}\nfunction heightLabel(profile,top,color){",
    "  }\n  // Only the completed ordinary foreground road draw can issue a local\n  // observation. No early-return, scenery draw or clock gap can qualify.\n  if(refugeDrawContext&&refugeDrawRoute===path&&!drawingLandscape&&!perspective&&!document.hidden&&\n     npcRoadScene&&Number.isFinite(roadTime)&&Number.isFinite(ambientTime)&&society?.roadClockPaused()===false&&\n     canvas.dataset.roadClosureCompatibility!=='stale'&&pedestrianRoadFramePending===false&&\n     sameCrossingRefugeContext(refugeDrawContext,crossingRefugeContext(path))&&sameCrossingScene(footScene,npcRoadScene,0)){\n   crossingRefugeRoadFrame={route:path,ctx:refugeDrawContext,scene:footScene,seq:refugeDrawSeq,at:performance.now(),\n    point:[x,y],cam:{sx:cam.sx,sy:cam.sy,a:cam.a,scale:cam.scale,pitch:cam.pitch},w,h,\n    radius:refugeDrawWide?570:410,margin:crossingRefuges.get(path)?.active||crossingRefuges.get(path)?.wait?refugeBodyMargin():Infinity,cycleMargin:Math.max(...Object.values(twoWheelTypes).map(v=>Math.hypot(v.length,v.width)))+16,incomplete:refugeDrawIncomplete,\n    bodies:roadBodies,walkers:roadWalkers,outer:outerCrossings,extra:refugeDrawExtra};\n  }\n}\nfunction heightLabel(profile,top,color){"
  ],
  [
    " document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeMainFrame()});\n addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden)resumeMainFrame()});",
    " document.addEventListener('visibilitychange',()=>{invalidateCrossingRefugeFrame();if(!document.hidden)resumeMainFrame()});\n document.addEventListener('freeze',invalidateCrossingRefugeFrame);\n addEventListener('pagehide',invalidateCrossingRefugeFrame);\n addEventListener('pageshow',e=>{if(e.persisted){invalidateCrossingRefugeFrame();if(!document.hidden)resumeMainFrame()}});"
  ]
];
export const refugeSource=edits[0][1].slice(0,-'\nlet walkingMarch=0;\n'.length);
export function stageR1271CrossingRefuge(source){
 check(typeof source==='string'&&sha(source)===proof.raw&&source.length===proof.length,'actual R1271 city asset');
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
