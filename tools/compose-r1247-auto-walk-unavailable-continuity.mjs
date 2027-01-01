import {createHash} from 'node:crypto';
// Exact R1247 modern sources: static candidate only, no game launch/deploy.
const PIN=Object.freeze({city:'ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4',guide:'a0bfc568e24eb3065cbba7b8a51c00ba2441c5bec842c814ec77ae7560e52c74'});
const sha=s=>createHash('sha256').update(s).digest('hex');
const must=(x,m)=>{if(!x)throw Error(m)};
function replace(s,a,b){const i=s.indexOf(a);must(i>=0&&s.indexOf(a,i+a.length)<0,'unique anchor '+a.slice(0,100));return s.slice(0,i)+b+s.slice(i+a.length)}
const guideEdits=[
 [" function view(state){\n  if(job.state===state)return;\n  job.state=state;\n  publish({state,station:job.station.name,mode:job.mode});",
  " function view(state,reason=null){\n  if(job.state===state&&job.reason===reason)return;\n  job.state=state;job.reason=reason;\n  publish({state,reason,marker:job.marker,station:job.station.name,mode:job.mode});"],
 ["  if(!canWalk()){job.onArrival=null;view('directions');return true}\n  const [x,y]=currentPosition();\n  if(!continueWalk&&Math.hypot(x-point.x,y-point.y)>routeLimit){view('directions');return true}",
  "  if(!canWalk()){job.onArrival=null;view('directions','unavailable');return true}\n  const [x,y]=currentPosition();\n  if(!continueWalk&&Math.hypot(x-point.x,y-point.y)>routeLimit){view('directions','distance-limit');return true}"],
 ["  if(manual&&(job.onArrival||['walking','waiting','blocked'].includes(job.state))){dropWalk();job.onArrival=null;view('directions');return}",
  "  if(manual&&(job.onArrival||['walking','waiting','blocked'].includes(job.state))){dropWalk();job.onArrival=null;view('directions','manual');return}"],
 ["   if(!canWalk()){view('directions');return}",
  "   if(!canWalk()){view('directions','unavailable');return}"],
 ["  if(!canWalk()){dropWalk();job.onArrival=null;view('directions');return}",
  "  if(!canWalk()){dropWalk();job.onArrival=null;view('directions','unavailable');return}"],
 [" return {start,tick,cancel,obstruct,retry}\n}",
  " // The caller must still establish the exact original role/scene/stop.\n // This only re-runs the existing swept pedestrian planner from current\n // feet; no manual cancellation, distant direction or ride is resumed.\n function resumeUnavailable(marker){\n  if(!job||job.marker!==marker||job.state!=='directions'||job.reason!=='unavailable'||\n     !job.retryObstructions||job.mode!=='步行'||suspended()||!canWalk())return false;\n  job.retries=0;job.retryAnchor=null;job.blockedEdge=null;\n  replan();return job.state==='walking'||job.state==='waiting'||job.state==='blocked';\n }\n return {start,tick,cancel,obstruct,retry,resumeUnavailable}\n}"]
];
const cityEdits=[
 [" canWalk:()=>(!document.hidden||autoNavKeepsMoving())&&!!world&&!footRoutePaused()&&!indoor()&&!manualLakeFooting()&&!car&&!cycleRide&&!cab&&!passage&&!bridgeRide&&!silverRide&&!roadTrip&&!inDetention(),", " canWalk:()=>{const reason=autoWalkUnavailableCause();canvas.dataset.walkUnavailableCause=reason;return reason==='';},"],
 ["const transitGuide=world63OwnerPlay?journeyGuide({",
  "let autoWalkGuideView=null,autoWalkControl=null;\nfunction autoWalkUnavailableCause(){\n if(document.hidden&&!autoNavKeepsMoving())return 'hidden';\n if(!world)return 'world';\n if(footRoutePaused())return 'overlay';\n if(indoor())return 'indoor';\n if(manualLakeFooting())return 'water';\n if(car||cycleRide||cab||passage||bridgeRide||silverRide||roadTrip)return 'transport';\n if(inDetention())return 'custody';\n return '';\n}\nconst transitGuide=world63OwnerPlay?journeyGuide({"],
 [" suspended:()=>pedestrianRoadFramePending||walkingSheetOpen(),arrivalHeld:mode=>mode!=='步行'&&pocketModalOpen($),",
  " suspended:()=>pedestrianRoadFramePending||walkingSheetOpen()||\n  !!autoWalkControl&&autoWalkClaimOwns(autoTrip,autoWalkControl)&&footRoutePaused(),\n arrivalHeld:mode=>mode!=='步行'&&pocketModalOpen($),"],
 [" publish:update=>{\n  blockedFootApproach=update?.mode==='步行'&&update.state==='blocked';",
  " publish:update=>{\n  autoWalkGuideView=update;\n  if(update){canvas.dataset.walkGuideState=update.state;canvas.dataset.walkGuideReason=update.reason??'';}\n  else{autoWalkControl=null;delete canvas.dataset.walkGuideState;delete canvas.dataset.walkGuideReason;delete canvas.dataset.walkUnavailableCause;}\n  blockedFootApproach=update?.mode==='步行'&&update.state==='blocked';"],
 ["function startAutoWalk(point,exactBusPoint=false){\n if(exactBusPoint)point={...point,exactBusPoint:true};\n stop();clearInput();\n return transitGuide.start({name:point.name,point},'步行',point,{retryObstructions:true});\n}",
 `// Same original auto-walking leg, never a new trip or boarding authority.
function autoWalkClaimOwns(trip,claim){
 const me=society?.tradeSnapshot()?.me,scope=society?.visualReturnScope();
 return !!(trip&&claim&&autoTrip===trip&&autoWalkControl===claim&&claim.trip===trip&&
  ['approach','last'].includes(trip.state)&&trip.state===claim.state&&trip.index===claim.index&&trip.leg===claim.leg&&
  trip.scope===claim.scope&&(!scope||scope===claim.scope)&&!society.sessionRejected()&&
  (!me?.cid||me.cid===claim.cid)&&(me?.generation==null||me.generation===claim.generation)&&world===claim.world&&
  claim.session===rebuilt?.session&&claim.session?.scope===claim.scope&&claim.session.scene()==='street'&&
  claim.marker===waypoint&&claim.marker?.station?.point===claim.point&&
  claim.marker.x===claim.x&&claim.marker.y===claim.y&&claim.marker.name===claim.name);
}
function autoWalkClaimCurrent(trip,claim){
 const me=society?.tradeSnapshot()?.me;
 return autoWalkClaimOwns(trip,claim)&&society.visualReturnScope()===claim.scope&&me?.cid===claim.cid&&
  me.generation===claim.generation&&mapEntryPainted&&reviewedMapIdentityReady();
}
function recoverUnavailableAutoWalk(trip,view){
 const claim=autoWalkControl;
 if(!autoWalkClaimOwns(trip,claim)||view.marker!==claim.marker||view.reason!=='unavailable')return false;
 // Keep the approved original walking target and its physical stop. If a
 // modal, transport or temporary local state invalidates walking, there
 // is no new movement until a real dry street and same-role scope return.
 const at=performance.now();
 if(!claim.recovery)claim.recovery={until:at+15000,next:at};
 const retry=claim.recovery;
 if(at>=retry.until||claim.recoveries>=3)return false;
 if(at<retry.next||!autoWalkClaimCurrent(trip,claim)||!canPlanAtFeet()||footRoutePaused()||reviewedGroundAwaiting()||
    pedestrianRoadFramePending||!mapEntryPainted||!society.live()||!walkable(x,y,0))return true;
 if(claim.state==='approach'){
  if(!claim.leg?.from||typeof claim.leg.line?.route!=='string')return false;
  const curb=transitPlatformPoint(routeStop(claim.leg.from),'公交');
  if(!curb||curb.x!==claim.x||curb.y!==claim.y||claim.name!==claim.leg.from||
     !silverService.serves(claim.leg))return true;
 }else if(trip.destination?.x!==claim.x||trip.destination?.y!==claim.y||
     trip.destination?.name!==claim.name)return false;
 if(!walkable(claim.x,claim.y,0))return true;
 retry.next=at+1000;claim.recoveries++;
 if(transitGuide.resumeUnavailable(claim.marker)){claim.recovery=null;return true}
 return true;
}
function startAutoWalk(point,exactBusPoint=false){
 if(exactBusPoint)point={...point,exactBusPoint:true};
 const trip=autoTrip,session=rebuilt?.session,me=society?.tradeSnapshot()?.me,scope=society?.visualReturnScope();
 autoWalkControl=null;
 stop();clearInput();
 const started=transitGuide.start({name:point.name,point},'步行',point,{retryObstructions:true});
 const marker=autoWalkGuideView?.marker;
 if(started&&trip&&autoTrip===trip&&['approach','last'].includes(trip.state)&&
    typeof scope==='string'&&scope===trip.scope&&session?.scope===scope&&session.scene()==='street'&&
    typeof me?.cid==='string'&&!!me.cid&&Number.isSafeInteger(me.generation)&&me.generation>0&&
    marker===waypoint&&marker?.station?.point===point&&point.x===marker.x&&point.y===marker.y&&point.name===marker.name){
  autoWalkControl={trip,scope,cid:me.cid,generation:me.generation,session,world,state:trip.state,index:trip.index,leg:trip.leg,
   marker,point,x:point.x,y:point.y,name:point.name,recoveries:0,recovery:null};
 }
 return started;
}`],
 [" if(['approach','last'].includes(autoTrip?.state)&&!journeyHud.hidden&&\n    /下一段没有可走|仍需到真实站点|可接管继续步行/.test(journeyStatus.textContent)){\n  cancelAutoTrip();tell('自动出行已停止：当前没有可走的路径。')\n }",
  " const view=autoWalkGuideView;\n if(['approach','last'].includes(autoTrip?.state)&&!journeyHud.hidden&&view?.mode==='步行'&&\n    view.state==='directions'&&view.marker===waypoint){\n  if(view.reason==='unavailable'&&recoverUnavailableAutoWalk(autoTrip,view))return;\n  const manualStop=view.reason==='manual';\n  cancelAutoTrip();tell(manualStop?'已手动接管原步行路线。':'原步行接驳状态暂不能核实，已保留当前位置。')\n }"]
];
const sourceRegressions=Object.freeze([
 'Hard user manual cancellation retains original cancel semantics and cannot be resumed.',
 'No regex on Chinese UI status drives itinerary cancellation.',
 'Only same original live scope/CID/generation/session/world/leg/index/target/marker can resume temporarily unavailable walking.',
 'Resume from actual feet via original continueWalk, not synthetic path, boarding, destination change or collision bypass.',
 'At most 3 attempts and 15s per transient incident; blocked/vehicle path uses existing retry/survey and is not called direction/no-path.',
 'Verified same bus stop/serving route and goal static walkability rechecked before resume; original exact target/door remains unchanged.',
 'Existing modal and foot physics pause preserved; no forced movement or input clearing added.',
 'Sanitized unavailable cause preserves exact original canWalk predicate; no personal values exposed.'
]);
export function composeR1247AutoWalkContinuity({city,guide}){
 must(sha(city)===PIN.city&&sha(guide)===PIN.guide,'not exact R1247 modern owner');
 const apply=(s,edits)=>edits.reduce((v,[a,b])=>replace(v,a,b),s);
 const inverse=(s,edits)=>[...edits].reverse().reduce((v,[a,b])=>replace(v,b,a),s);
 const nextCity=apply(city,cityEdits),nextGuide=apply(guide,guideEdits);
 must(inverse(nextCity,cityEdits)===city&&inverse(nextGuide,guideEdits)===guide,'exact inverse');
 must(!nextCity.includes('/下一段没有可走|仍需到真实站点|可接管继续步行/.test(journeyStatus.textContent)')&&
    nextCity.includes("if(view.reason==='unavailable'&&recoverUnavailableAutoWalk(autoTrip,view))return;"),'typed non-caption recovery');
 must(nextGuide.includes("job.state!=='directions'||job.reason!=='unavailable'")&&nextGuide.includes("view('directions','manual')"),'manual never auto-resumed');
 must(nextCity.includes('if(at>=retry.until||claim.recoveries>=3)return false;')&&nextCity.includes('until:at+15000')&&
    nextCity.includes("transitGuide.resumeUnavailable(claim.marker)"),'bounded same-marker continuation');
 return {city:nextCity,guide:nextGuide,original:PIN,candidate:{city:sha(nextCity),guide:sha(nextGuide)},sourceRegressions,exactInverse:true,
  rollback:({city,guide})=>({city:inverse(city,cityEdits),guide:inverse(guide,guideEdits)})};
}
// Coordinated release may resolve these disjoint original anchors against an
// independently verified exact newer modern owner; no relaxed anchor lookup.
export const r1247AutoWalkContinuitySourceEdits=()=>({city:cityEdits.map(x=>[...x]),guide:guideEdits.map(x=>[...x])});
