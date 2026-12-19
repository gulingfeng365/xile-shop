import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';

const operations={
 "arrow": {
  "/city2d-boulevard.js": [
   {
    "before": [
     "  label(c,420,113,caption,pilot.doors>=.8?'#adf8b1':'#f4cc71',18)",
     " }else label(c,420,113,clock.waiting?'列车到站　·　请上车':'下一班列车　'+clock.next+' 秒',clock.waiting?'#adf8b1':'#f4cc71',18);",
     " rect(c,105,420,146,49,route.color,6);label(c,178,445,'站内换乘 →',cream,18);"
    ],
    "after": [
     " c.restore()",
     "}"
    ],
    "old": [
     " rect(c,330,500,180,52,ink,6);label(c,420,526,'出口  A　↑',cream,20);"
    ],
    "next": [
     " // The verified hall enters south of platform, north of its A exit.",
     " rect(c,330,500,180,52,ink,6);label(c,420,526,pilot?'出口  A　↓':'出口  A　↑',cream,20);"
    ]
   }
  ]
 },
 "seat": {
  "/city2d-geometry.js": [
   {
    "before": [
     "  }",
     " };",
     "}"
    ],
    "after": [
     "export const terminalAccessCounter=Object.freeze({point:Object.freeze([218,275]),box:Object.freeze([150,225,137,38])});",
     "const metroFixtures=[[0,300,373,42],[469,300,371,42],terminalAccessCounter.box,[535,225,137,38],[70,185,42,84],[710,185,42,84]];",
     "const shopFixtures=[...shelves,[60,502,62,22],[722,502,62,22]];"
    ],
    "old": [],
    "next": [
     "// The existing aisle-end seat in the east row of the rail waiting hall.",
     "export const terminalWaitingSeat=Object.freeze({id:'terminal-waiting-seat',x:488,y:360,",
     " box:Object.freeze([469,290,39,51])});",
     "export function atTerminalWaitingSeat(x,y,canStep){",
     " const {x:u,y:v}=terminalWaitingSeat;",
     " if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x-u)>15||y<v-10||y>v+10)return false;",
     " return canStep(x,y)&&canStep(u,v);",
     "}"
    ]
   }
  ],
  "/city2d.js": [
   {
    "before": [
     "import {errandChoice,fillScene,roomTile,identity,locate,nearbyRoutineReply,invalidateRoutines,npcSceneSample} from './city2d-routine.js';",
     "import {confinement,detention,detentionRoom,inCustody} from './city2d-law.js';",
     "import {armoryUI} from './city2d-armory-ui.js?v=r75';"
    ],
    "after": [
     "import {market,nearMarket,officerAt} from './city2d-armory.js?v=r75';",
     "import {seat,lessonState,classmates,drawPencil,reactInClass,windowFoot} from './city2d-lesson.js';",
     "import {quay} from './city2d-quay.js';"
    ],
    "old": [
     "import {hasWalkingGuide,walkingRouteHint,suppressPassByPrompt,southFronts,blocker,reachableStreetBench,streetBenchPosture,lakeFooting,lakePace,lakeReturnPoint,streetStops as coreStops,inside,metroRidersAt,shopStaff,trees,terminalAccessCounter} from './city2d-geometry.js';"
    ],
    "next": [
     "import {hasWalkingGuide,walkingRouteHint,suppressPassByPrompt,southFronts,blocker,reachableStreetBench,streetBenchPosture,lakeFooting,lakePace,lakeReturnPoint,streetStops as coreStops,inside,metroRidersAt,shopStaff,trees,terminalAccessCounter,terminalWaitingSeat,atTerminalWaitingSeat} from './city2d-geometry.js';"
    ]
   },
   {
    "before": [
     "let cycleRide=null;",
     "const near=()=>officialHomeBuild&&officialHomeBuild.room===room&&indoor()",
     " ?officialHomeBuild.view.near(x,y)"
    ],
    "after": [
     "function target(){",
     "  if(indoor())return inStore()?'desk':'service';",
     "  if(!world.at(x,y).key)return 'shop';"
    ],
    "old": [
     " :Object.keys(local()).find(k=>Math.hypot(pois()[k][0]-x,pois()[k][1]-y)<29);"
    ],
    "next": [
     " :Object.keys(local()).find(k=>k===terminalWaitingSeat.id?canUseTerminalWaitingSeat():",
     "   Math.hypot(pois()[k][0]-x,pois()[k][1]-y)<29);"
    ]
   },
   {
    "before": [
     "   shopDoorNotice(world.venues.get(k),k,companyList))action.textContent='查看店门告示';",
     "  else if(k&&world63OwnerPlay&&!indoor()&&freightPickupCounter(world,k))action.textContent='查看提车办事点';",
     "  streetInspectionAction(action,k);"
    ],
    "after": [
     "  if(car){",
     "    action.disabled=false;action.textContent='停车下车';",
     "    $('guide').textContent='下车';$('routeMode').textContent='自由驾驶';"
    ],
    "old": [],
    "next": [
     "  if(k===terminalWaitingSeat.id&&benchPosture.active(benchScope(),x,y,benchOnFoot()))action.textContent='从候车座起身';"
    ]
   },
   {
    "before": [
     "   const {x,y}=ordinaryRailGate;",
     "   room.ordinaryRail=[x,y,'02 普铁检票口','选择普通铁路',[x-18,y-12,36,24]];",
     "   locNames.ordinaryRail=room.ordinaryRail[2];guideLines.ordinaryRail='检票乘坐 K102 普通旅客列车。';"
    ],
    "after": [
     "  }",
     "  room.service[2]=gate;room.service[3]=air?'选择航班':'选择高铁';",
     "  if(world63OwnerPlay&&hasTerminalGuide(metro)){"
    ],
    "old": [],
    "next": [
     "    if(world63OwnerPlay&&metro.mode==='高铁'){",
     "     const seat=terminalWaitingSeat;",
     "     room[seat.id]=[seat.x,seat.y,'候车座','坐下候车',seat.box];",
     "     locNames[seat.id]='候车座';guideLines[seat.id]='走到座椅正面，坐下休息。'",
     "    }"
    ]
   },
   {
    "before": [
     "  if(k.startsWith('tram-')){openTransit(world.at(x,y).avenue.station,'有轨电车');return}",
     "  if(k==='transfer'&&inMetro()&&showTerminalWayfinding())return;",
     "  if(k==='terminal-access'&&inMetro()){showTerminalAccess();return}"
    ],
    "after": [
     "  if(inMetro()&&k!=='exit'){openTransit(metro,k==='ordinaryRail'?'普通铁路':k==='service'?metro.mode||'地铁':k==='transfer'&&world63OwnerPlay?'地铁':null);return}",
     "  if(k.startsWith('event-')){",
     "    const event=streetEvents.find(e=>'event-'+e.id===k);"
    ],
    "old": [],
    "next": [
     "  if(k===terminalWaitingSeat.id){toggleTerminalWaitingSeat();return}"
    ]
   },
   {
    "before": [
     "  interact()",
     "}else plan(target())};",
     "const benchPosture=streetBenchPosture();"
    ],
    "after": [
     "function benchScope(){"
    ],
    "old": [],
    "next": [
     "function terminalWaitingRoom(){",
     " return world63OwnerPlay&&inMetro()&&!passage&&floor===1&&metro?.mode==='高铁'&&",
     "  room?.[terminalWaitingSeat.id]&&/^metro-\\d+:1$/.test(roomKey());",
     "}",
     "function canUseTerminalWaitingSeat(){",
     " return terminalWaitingRoom()&&benchScope()&&!path.length&&!autoTrip&&!busWait&&",
     "  !jumpHeight(performance.now())&&!armory.held()&&atTerminalWaitingSeat(x,y,(u,v)=>walkable(u,v,1));",
     "}",
     "function toggleTerminalWaitingSeat(){",
     " if(paused()||!canUseTerminalWaitingSeat())return;",
     " const scope=benchScope();",
     " if(benchPosture.active(scope,x,y,true)){",
     "  benchPosture.stand();tell('已从候车座起身。')",
     " }else if(benchPosture.sit(terminalWaitingSeat,scope,x,y)){",
     "  clearInput();tell('已坐下候车。走动会起身，不影响检票。')",
     " }",
     " refresh()",
     "}"
    ]
   },
   {
    "before": [
     "function benchScope(){"
    ],
    "after": [
     "  ?society.visualReturnScope():null;"
    ],
    "old": [
     " return world63OwnerPlay&&mapEntryPainted&&!society?.sessionRejected()&&society?.live()===true"
    ],
    "next": [
     " const scope=world63OwnerPlay&&mapEntryPainted&&!society?.sessionRejected()&&society?.live()===true"
    ]
   },
   {
    "before": [
     "  ?society.visualReturnScope():null;"
    ],
    "after": [
     "}",
     "function benchOnFoot(){"
    ],
    "old": [],
    "next": [
     " return scope&&terminalWaitingRoom()?scope+'|'+roomKey():scope;"
    ]
   },
   {
    "before": [
     "}",
     "function benchOnFoot(){"
    ],
    "after": [
     " return !!world&&!indoor()&&!drawingLandscape&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&",
     "  !silverRide&&!coastRide&&!sports.active()&&!inDetention()&&!society?.street();",
     "}",
     "function localBench(){"
    ],
    "old": [],
    "next": [
     " if(terminalWaitingRoom())return !!canUseTerminalWaitingSeat();"
    ]
   },
   {
    "before": [
     " return !!world&&!indoor()&&!drawingLandscape&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!trainRide&&",
     "  !silverRide&&!coastRide&&!sports.active()&&!inDetention()&&!society?.street();",
     "}",
     "function localBench(){"
    ],
    "after": [
     " return reachableStreetBench(world,x,y,(a,b,u,v)=>{",
     "  if(pedestrianVehicleBlocked(roadBodies,a,b,u,v))return false;",
     "  const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/3));"
    ],
    "old": [
     " if(!benchOnFoot()||!benchScope()||path.length||autoTrip||waypoint?.transit||busWait||jumpHeight(performance.now())||armory.held())return null;"
    ],
    "next": [
     " if(indoor()||!benchOnFoot()||!benchScope()||path.length||autoTrip||waypoint?.transit||busWait||jumpHeight(performance.now())||armory.held())return null;"
    ]
   }
  ]
 }
};
const seatShas={"/open-world.html":"5ce58c9636a07ca67b46eaa1a294974c137acc48dc47fbc52e227abd0904fb78","/city2d.js":"12150dbbf6ed58d80efe56ace5f3e677719598e7bc1c8456c63571e36d95462a","/city2d-geometry.js":"62dc1556c013b8bea3c06230d95ec19bb1dbf434e34ed4c6e34d0b11e3551aa2"};

const baseSha='7075b0c5a277cb1acec32c8ca2f78761deb3cb14b80d4e54270858327ac03e77';
const expectedOld={
 '/open-world.html':'d48196b7d2d234edb1e32d5e83974aca8ff21b36cabe0923501a3d129c4946e4',
 '/city2d.js':'8fb290ee808620662b80f0e36b6db9a247764fd4ef13b4d0c10094ecb1059e53',
 '/city2d-boulevard.js':'1f199a0d2a3efcd5720c726b961e432cf6e95f03bcabc6f58d9c5f1560cc8df8',
 '/city2d-geometry.js':'f9abdbcd3ce961b5578e7d82edbd637f3c89fc420de8e2a1fe1ba8de5687b9f5'
};
const sha=x=>createHash('sha256').update(x).digest('hex');
const norm=l=>l.replace(/(city2d(?:-[a-z0-9-]+)?\.m?js)\?v=[A-Za-z0-9._-]+/g,'$1');
const versions=s=>Object.fromEntries([...s.matchAll(/(city2d(?:-[a-z0-9-]+)?\.m?js)(\?v=[A-Za-z0-9._-]+)/g)].map(m=>[m[1],m[2]]));
function requireOne(s,token){if(s.split(token).length!==2)throw new Error('non-unique exact anchor');}
function adjust(asset,r){
 const lines=asset.split('\n'),ver=versions(asset);
 for(const d of r){
  let match=null;
  for(let total=d.before.length+d.after.length;total>0&&!match;total--)for(let l=Math.min(total,d.before.length);l>=0;l--){
   const right=total-l;if(right>d.after.length)continue;
   const wanted=[...(l?d.before.slice(-l):[]),...d.old,...d.after.slice(0,right)].map(norm),matches=[];
   for(let i=0;i<=lines.length-wanted.length;i++)if(wanted.every((w,j)=>w===norm(lines[i+j])))matches.push(i);
   if(matches.length===1){match=matches[0]+l;break}
  }
  if(match===null)throw new Error('source edit has no unique released anchor');
  lines.splice(match,d.old.length,...d.next.map(l=>l.replace(/(city2d(?:-[a-z0-9-]+)?\.m?js)(?=['"])/g,(_,k)=>k+(ver[k]??''))));
 }
 return lines.join('\n');
}
function stamp(s,regex,tag){
 const m=[...s.matchAll(regex)];if(m.length!==1)throw new Error('expected one version edge');
 return s.replace(m[0][0],m[0][1]+'?v='+tag);
}
export function buildExactRailCandidate(input,scenario){
 if(!Object.hasOwn(operations,scenario))throw new Error('scenario must be exactly arrow or seat; no combined build');
 const text=Buffer.isBuffer(input)?input.toString('utf8'):input;
 if(typeof text!=='string'||sha(text)!==baseSha)throw new Error('input must byte-match the archived R136 worker.mjs, not a Git build, multipart wrapper, or later release');
 const assets=Object.fromEntries([...text.matchAll(/"(\/[a-zA-Z0-9.-]+)":"([a-zA-Z0-9+\/]+={0,2})"/g)].map(m=>[m[1],m[2]]));
 const recipe=operations[scenario], list=['/open-world.html','/city2d.js',...Object.keys(recipe).filter(p=>p!=='/city2d.js')];
 const body=Object.fromEntries(list.map(path=>{
  if(!assets[path])throw new Error('asset not packed: '+path);
  const original=gunzipSync(Buffer.from(assets[path],'base64')).toString('utf8');
  if(sha(original)!==expectedOld[path])throw new Error('asset digest mismatch: '+path);
  return [path,recipe[path]?adjust(original,recipe[path]):original];
 }));
 const tag=scenario==='arrow'?'r136-metro2-a-exit-arrow-54a3e68':'r136-rail-waiting-seat-455a7f5';
 body['/open-world.html']=stamp(body['/open-world.html'],/(\/world63-assets\/city2d\.js)(?:\?v=[A-Za-z0-9._-]+)?(?=["'])/g,tag);
 body['/city2d.js']=stamp(body['/city2d.js'],scenario==='arrow'?
  /(\.\/city2d-boulevard\.js)(?:\?v=[A-Za-z0-9._-]+)?(?=["'])/g:
  /(\.\/city2d-geometry\.js)(?:\?v=[A-Za-z0-9._-]+)?(?=["'])/g,tag);
 if(scenario==='seat')for(const path of list)if(sha(body[path])!==seatShas[path])throw new Error('seat audited digest mismatch: '+path);
 if(scenario==='arrow'&&sha(body['/city2d-boulevard.js'])!=='ac568b5145abc0d79dc3e4975d02a36aee353c7ca0b81811e25824e93ab26d11')throw new Error('arrow audited digest mismatch');
 const edits=[];
 let worker=text;
 for(const path of list){
  const old=JSON.stringify(path)+':'+JSON.stringify(assets[path]);
  const next=JSON.stringify(path)+':'+JSON.stringify(gzipSync(Buffer.from(body[path]),{level:9,mtime:0}).toString('base64'));
  requireOne(worker,old); worker=worker.replace(old,next); edits.push({old,next});
 }
 let reverted=worker;
 for(const {old,next} of [...edits].reverse()){requireOne(reverted,next);reverted=reverted.replace(next,old)}
 if(reverted!==text)throw new Error('worker is not byte-exact reversible');
 const manifest={scenario,baseSha,workerSha256:sha(worker),workerBytes:Buffer.byteLength(worker),reverseByteExact:true,
  assets:Object.fromEntries(list.map(p=>[p,{sha256:sha(body[p]),bytes:Buffer.byteLength(body[p]),beforeSha256:expectedOld[p]}]))};
 return {worker,manifest};
}
export async function probeExactRailAssets(built){
 // This loopback exposes only the two recorded official JS asset GETs; no
 // player page/API, database, auth credential, bindings, or writes are available.
 const refs=Object.entries(built.manifest.assets).filter(([path])=>path.endsWith('.js'));
 const allowed=new Set(refs.map(([path])=>'/world63-assets'+path));
 const edge=(await import('data:text/javascript;base64,'+Buffer.from(built.worker).toString('base64'))).default;
 const env=Object.freeze({WORLD63_OWNER_ROLLOUT:'owner-approved-v1'});
 let origin;
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,origin);
  if(req.method!=='GET'||url.origin!==origin||!allowed.has(url.pathname)){res.writeHead(403).end();return}
  try{
   const out=await edge.fetch(new Request(url,{method:'GET'}),env,{});
   const bytes=Buffer.from(await out.arrayBuffer());
   res.writeHead(out.status, { 'Content-Type':out.headers.get('Content-Type')??'application/octet-stream' }).end(bytes)
  }catch{res.writeHead(500).end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
 try{
  const rows=[];
  for(const [path,expected] of refs){
   const r=await fetch(origin+'/world63-assets'+path);const bytes=Buffer.from(await r.arrayBuffer());
   if(r.status!==200||!r.headers.get('Content-Type')?.includes('javascript')||sha(bytes)!==expected.sha256)
    throw new Error('asset loopback mismatch: '+path+' '+r.status);
   rows.push({path,status:r.status,sha256:sha(bytes)});
  }
  const denied=await fetch(origin+'/api/world/society',{method:'POST'});
  if(denied.status!==403)throw new Error('loopback unexpectedly exposed a write path');
  return {refs:rows,writesAllowed:0,browser:false,playerSession:false}
 }finally{await new Promise(resolve=>server.close(resolve))}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [base,scenario,out,probe]=process.argv.slice(2);
 if(!base||!scenario||!out||(probe&&probe!=='--probe'))throw new Error('usage: node tools/r136-rail-zero-fare-exact-worker.mjs r136-worker.mjs arrow|seat local-candidate.mjs [--probe]');
 const built=buildExactRailCandidate(readFileSync(base),scenario);
 const verified=probe?await probeExactRailAssets(built):null;
 writeFileSync(out,built.worker,{flag:'wx'});
 process.stdout.write(JSON.stringify({...built.manifest,verified},null,2)+'\n');
}
