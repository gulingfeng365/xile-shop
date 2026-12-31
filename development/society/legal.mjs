import {invitations,testify} from './testimony.mjs';
import {freshArmory,reportHealthIncident} from './armory-law.mjs';
import {codeView,enact,observeCase,openCaseRule,publicCases} from './statutes.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {participantsNear,selectNpcReporter} from './armory-impact.mjs';
import {seconds} from '../../site/city2d-armory.js';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {column,row} from '../../site/city2d-region.js';
import {areaAt} from '../../site/city2d-atlas.js';
import {urbanFootprint} from '../../site/city2d-nation.js';
import {coreI,coreJ,national} from '../../site/city2d-grid.js';
import {walkingPresenceSince} from './presence.mjs';

function report(s,event,reporter){
 const c=openCaseRule(s,event);
 if(!c)return 'law';
 const accused=typeof event.actor==='string'&&Object.hasOwn(s.people,event.actor)?s.people[event.actor]:
  event.actor==null&&Number.isSafeInteger(event.npc)&&event.npc>=0?s.npcs[event.npc]:null;
 if(!accused)return 'missing';
 // While another case is in custody, leave this observation open. Do not
 // silently drop the charge, dock reputation or claim it has been received.
 if(inCustody(accused.armory?.case))return 'in-custody';
 accused.armory??=freshArmory();
 if(reportHealthIncident(s,accused,event,{law:event.law,label:event.detail,loss:6,
  level:c.classification==='犯罪'?3:1,severity:1,evidence:event.number,
  observedRevision:event.revision,occurredAt:event.at,propertyReturnedAt:event.propertyReturnedAt})!==true)return 'pending';
 event.reported=reporter;
 return 'accepted';
}

// A call is not evidence of an offence. Review and field response are
// separate, private records; only the assigned on-duty officer may act.
const reviewLease=180000,shiftFreshness=600000,dispatchLease=1800000;
const identity=p=>p&&Number.isSafeInteger(p.generation??1)&&(p.generation??1)>0&&
 (p.cid==null||typeof p.cid==='string'&&p.cid.length>0)?[p.generation??1,p.cid??null]:null;
const sameIdentity=(p,scope)=>{const i=identity(p);return !!i&&Array.isArray(scope)&&scope.length===2&&i[0]===scope[0]&&i[1]===scope[1]};
function scopedSubject(p,call){
 const scope=call?.subjectScope;
 return Array.isArray(scope)&&scope.length===2&&sameIdentity(p,scope);
}
function ownCall(p){
 const call=p?.policeCall;
 if(!call||typeof call!=='object'||!Number.isSafeInteger(call.at)||call.at<0)return null;
 if(Object.hasOwn(call,'subjectScope'))return scopedSubject(p,call)?call:null;
 // Only a first-generation role which still has no CID may see the old
 // unbound summary. This compatibility path does not grant desk authority.
 const current=identity(p);
 return current?.[0]===1&&current[1]===null?call:null;
}
const finalDispatch=d=>!!(d?.resolvedAt!=null||d?.interruptedAt!=null);
function deskCity(location){
 if(!national||location?.room!=='street'||![location.x,location.y].every(Number.isSafeInteger))return null;
 const i=column(location.x),j=row(location.y);
 if(i===coreI&&j===coreJ)return 0;
 // Authored legal districts keep precedence. The same bounded surveyed
 // urban footprint is used by the map to label continuous urban infill.
 // Outside these areas, leave the reported location unassigned; never
 // route unknown territory to the nearest city merely by distance.
 const city=areaAt(i,j)?.city??urbanFootprint(i,j)?.city;
 return Number.isSafeInteger(city)&&city>=0&&city<63?city:null;
}
// A canonical existing public police station room is a separate indoor
// inquiry location domain. The normal fresh presence remains only a visual
// lead; it never proves attendance or creates a street field location.
function stationDeskCity(location){
 if(!national||typeof location?.room!=='string'||![location.x,location.y].every(Number.isSafeInteger)||
  location.x<30||location.x>810||location.y<90||location.y>525)return null;
 const m=/^district-(0|[1-5][0-9]|6[0-2]|[1-9])-1:1$/.exec(location.room);
 if(!m)return null;
 const city=Number(m[1]);return address(city,1).id+':1'===location.room?city:null;
}
function stationDeskAvailable(s,city){
 if(city==null)return false;
 const u=s.firms?.[city*12+1];
 return !!u&&u.city===city&&u.sector===1&&u.open===true&&!u.sealed&&u.owner==null&&!u.publicOffice&&!u.privateOwner;
}
function policeEmployee(s,id,now){
 const p=Object.hasOwn(s.people,id)?s.people[id]:null,unit=s.firms[p?.firm],work=p?.work;
 if(!p||p.suspended||p.incident||inCustody(p.armory?.case)||!unit||unit.sector!==1||
  unit.owner!=null||unit.publicOffice||unit.privateOwner||unit.open!==true||unit.sealed||
  !Number.isSafeInteger(unit.city)||unit.city<0||unit.city>=63||p.firm!==unit.city*12+1||!unit.staff?.includes(id)||
  !Number.isSafeInteger(p.role)||p.role<0||p.role>4||!work||work.done||
  !(work.elapsed>=0&&work.elapsed<shiftMs)||!Number.isSafeInteger(work.last)||work.last>now||now-work.last>shiftFreshness)
  return null;
 return unit.city;
}
function reviewOfficer(s,id,now,spot){
 const city=policeEmployee(s,id,now);
 if(city==null||!identity(s.people[id])||s.people[id].work.offSite!==false||
  spot!==undefined&&spot?.room!==address(city,1).id+':1')return null;
 return city;
}
function atStationStreet(spot,city){
 if(deskCity(spot)!==city)return false;
 const a=address(city,1);
 return column(spot.x)===a.i&&row(spot.y)===a.j;
}
const nearScene=(spot,location,city)=>deskCity(spot)===city&&
 Math.hypot(spot.x-location.x,spot.y-location.y)<=195;
function dispatchActive(s,caller,call,now){
 const d=call?.dispatch,p=s.people[d?.actor],city=streetReviewLocation(call,now);
 const ref=p?.work?.policeDispatch;
 return !!(d&&!finalDispatch(d)&&city!=null&&Number.isSafeInteger(d.dispatchAt)&&d.dispatchAt>=call.at&&d.dispatchAt<=now&&
  Number.isSafeInteger(d.until)&&d.until-d.dispatchAt===dispatchLease&&now<d.until&&
  sameIdentity(s.people[caller],call.subjectScope)&&sameIdentity(p,d.actorScope)&&
  policeEmployee(s,d.actor,now)===city&&ref?.caller===caller&&ref?.number===call.number&&ref?.at===d.dispatchAt&&
  (d.departedAt==null||Number.isSafeInteger(d.departedAt)&&d.departedAt>=d.dispatchAt&&d.departedAt<=now)&&
  (d.arrivedAt==null||Number.isSafeInteger(d.arrivedAt)&&d.departedAt!=null&&d.arrivedAt>=d.departedAt&&d.arrivedAt<=now));
}
function fieldFor(s,id,now){
 const ref=s.people[id]?.work?.policeDispatch;
 if(!ref||typeof ref.caller!=='string'||!Object.hasOwn(s.people,ref.caller))return null;
 const call=s.people[ref.caller].policeCall;
 return call?.dispatch?.actor===id&&dispatchActive(s,ref.caller,call,now)?{call,caller:ref.caller}:null;
}
// An active field response, linked to the exact same shift and person,
// is legitimate work only in its own city. Never produces pay or arrival.
export function policeHasFieldAssignment(s,id){return !!fieldFor(s,id,s.now)}
export function policeFieldAttendance(s,id,spot){
 const f=fieldFor(s,id,s.now);
 if(!f||deskCity(spot)!==streetReviewLocation(f.call,s.now))return false;
 const d=f.call.dispatch,target=f.call.location,city=streetReviewLocation(f.call,s.now);
 if(d.departedAt==null)return atStationStreet(spot,city);
 if(d.arrivedAt!=null)return Math.hypot(spot.x-target.x,spot.y-target.y)<=265;
 const from=d.departure;
 if(!from)return false;
 // Allow normal street detours, not an unrelated second job anywhere in
 // the city. This affects attendance only, not authoritative movement.
 const direct=Math.hypot(from.x-target.x,from.y-target.y);
 return Math.hypot(spot.x-from.x,spot.y-from.y)+Math.hypot(spot.x-target.x,spot.y-target.y)<=direct*1.6+1680;
}
function finishDispatch(s,id,call,stage,now){
 const d=call.dispatch;
 d[stage]=now;
 const ref=s.people[id]?.work?.policeDispatch;
 if(ref?.number===call.number&&ref.at===d.dispatchAt)delete s.people[id].work.policeDispatch;
}
// Project only actually stored, terminal historical milestones from the
// authenticated caller's same case. These are not fresh positions or grants.
function previousDispatches(call,now){
 if(!Array.isArray(call?.dispatchHistory)||call.location?.room!=='street'||Object.hasOwn(call,'intakeRoute')||
  !Number.isSafeInteger(call.at))return [];
 const valid=t=>Number.isSafeInteger(t)&&t>=call.at&&t<=now;
 return call.dispatchHistory.slice(-5).flatMap(d=>{
  const scope=d?.actorScope;
  if(!d||typeof d.actor!=='string'||!d.actor||!Array.isArray(scope)||scope.length!==2||
   !Number.isSafeInteger(scope[0])||scope[0]<1||(scope[1]!==null&&(typeof scope[1]!=='string'||!scope[1]))||
   !valid(d.dispatchAt)||!Number.isSafeInteger(d.until)||d.until-d.dispatchAt!==dispatchLease)return [];
  let last=d.dispatchAt;
  if(d.departedAt!=null){if(!valid(d.departedAt)||d.departedAt<last)return [];last=d.departedAt}
  if(d.arrivedAt!=null){if(d.departedAt==null||!valid(d.arrivedAt)||d.arrivedAt<last)return [];last=d.arrivedAt}
  if(d.resolvedAt!=null&&(d.interruptedAt!=null||d.arrivedAt==null)||d.resolvedAt==null&&d.interruptedAt==null)return [];
  const terminal=d.resolvedAt??d.interruptedAt;
  if(!valid(terminal)||terminal<last||terminal>d.until||d.resolvedAt!=null&&terminal===d.until)return [];
  return [{status:d.resolvedAt!=null?'dispatch-completed':'dispatch-interrupted',dispatchAt:d.dispatchAt,
   ...(d.departedAt!=null?{departedAt:d.departedAt}:{}),...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),
   ...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{interruptedAt:d.interruptedAt})}];
 });
}
function dispatchHistory(call,now){
 const d=call.dispatch;
 if(!d)return;
 // Invalid/expired assignments become explicitly interrupted on the next
 // accepted takeover; preserve the old completed stages without inventing one.
 if(!finalDispatch(d))d.interruptedAt=Math.min(d.until,now);
 call.dispatchHistory=[...(call.dispatchHistory??[]).slice(-4),d];
 delete call.dispatch;
}
function handleField(s,id,a,spot,check,formal,clock){
 check(formal,'仅正式在岗警员可执行现场勤务');
 check(Number.isSafeInteger(a.number)&&a.number>0,'请选择已分配的接警记录');
 const f=fieldFor(s,id,s.now);
 check(f&&f.call.number===a.number,'没有属于本角色的有效出警记录');
 const {call}=f,d=call.dispatch,city=streetReviewLocation(call,s.now);
 if(a.op==='releaseCall'){
  finishDispatch(s,id,call,'interruptedAt',s.now);
  delete call.review;
  return '已退回出警任务，待重新核实。';
 }
 if(a.op==='departCall'){
  check(d.departedAt==null&&atStationStreet(spot,city),'请先从警察局正常走到所在街区室外');
  check(clock?.protocol==='world63-dual-phase-v1'&&Number.isSafeInteger(clock.motionMs)&&Number.isSafeInteger(clock.revision),'正式运动时钟尚未同步');
  d.departedAt=s.now;
  d.departure={x:spot.x,y:spot.y,motionMs:clock.motionMs,revision:clock.revision};
  return '已确认从警察局出发，尚未到场。';
 }
 if(a.op==='arriveCall'){
  check(d.departedAt!=null&&d.arrivedAt==null&&nearScene(spot,call.location,city),'请先出发，再实际到达登记现场');
  const from=d.departure;
  // A clock bound and current presence are both necessary. This rejects
  // a one-click long-distance arrival, not a proof of every intermediate step.
  const elapsed=clock?.motionMs-from?.motionMs;
  check(from&&Number.isFinite(elapsed)&&elapsed>=0&&clock?.revision===from.revision&&
   Math.hypot(spot.x-from.x,spot.y-from.y)<=elapsed*1.2+195,'离站与现场位置间的运动记录还不足，请按实际行程到达');
  d.arrivedAt=s.now;
  return '已核实警员到场，待现场处理。';
 }
 check(a.op==='resolveCall'&&d.arrivedAt!=null&&nearScene(spot,call.location,city),
  '仅已到场的同一在岗警员可提交现场处理记录');
 finishDispatch(s,id,call,'resolvedAt',s.now);
 return '现场处理记录已完成；本回执不认定违法、不扣款。';
}
const numberedCall=(call,now)=>Number.isSafeInteger(call?.number)&&call.number>0&&Number.isSafeInteger(call.at)&&call.at<=now&&helpKinds.has(call.kind);
const streetReviewLocation=(call,now)=>numberedCall(call,now)&&!Object.hasOwn(call,'intakeRoute')?deskCity(call.location):null;
const reviewLocation=(call,now)=>numberedCall(call,now)&&call.intakeRoute==='station-desk'?stationDeskCity(call.location):streetReviewLocation(call,now);
function activeReview(s,call,city,now){
 const r=call?.review,scope=r?.actorScope;
 return city!=null&&r&&typeof r.actor==='string'&&Object.hasOwn(s.people,r.actor)&&
  Array.isArray(scope)&&scope.length===2&&sameIdentity(s.people[r.actor],scope)&&Number.isSafeInteger(r.at)&&r.at>=call.at&&r.at<=now&&
  Number.isSafeInteger(r.until)&&r.until-r.at===reviewLease&&r.until>now&&reviewOfficer(s,r.actor,now)===city;
}
const finishedReview=(call,now)=>!!(call?.review&&Number.isSafeInteger(call.review.finishedAt)&&
 call.review.finishedAt>=call.review.at&&call.review.finishedAt<call.review.until&&call.review.finishedAt<=now);
function handleReview(s,id,a,spot,check,formal){
 check(formal,'仅正式游戏接警台可接手核实');
 const city=reviewOfficer(s,id,s.now,spot??null);
 check(city!=null,'须由已到本市警察局的一楼正式在岗人员操作');
 const actorScope=identity(s.people[id]);
 check(actorScope,'当前警员角色身份尚未确认');
 check(Number.isSafeInteger(a.number)&&a.number>0,'请选择待核实来电');
 const target=Object.entries(s.people).find(([caller,q])=>caller!==id&&q.policeCall?.number===a.number);
 const call=target?.[1]?.policeCall;
 check(reviewLocation(call,s.now)===city&&scopedSubject(target?.[1],call),'这条接警记录不存在或未归属本市');
 check(!finishedReview(call,s.now)&&call.dispatch?.resolvedAt==null,'这条接警记录已处理完成');
 check(!dispatchActive(s,target[0],call,s.now),'这条记录已有有效出警任务');
 if(a.op==='dispatchCall'){
  check(activeReview(s,call,city,s.now)&&call.review.actor===id,'须由本市当前接手核实人员分配');
  check(streetReviewLocation(call,s.now)===city,'警局室内问询仅供初核，不能将室内坐标作为街面派警地点。');
  check(!fieldFor(s,id,s.now)&&!(s.people[id].work.post?.until>s.now),'请先完成或退回本人的现有现场勤务');
  dispatchHistory(call,s.now);
  call.dispatch={actor:id,actorScope,dispatchAt:s.now,until:s.now+dispatchLease};
  s.people[id].work.policeDispatch={caller:target[0],number:call.number,at:s.now};
  return '已分派本人的现场勤务，尚未出发。';
 }
 if(a.op==='finishCallReview'){
  check(activeReview(s,call,city,s.now)&&call.review.actor===id,'只有仍在本市值班台的接手人员可以完成初核');
  call.review.finishedAt=s.now;
  return '已完成来电初核，未派警。';
 }
 check(!activeReview(s,call,city,s.now),'这条记录已经有人接手核实');
 dispatchHistory(call,s.now);
 call.review={actor:id,actorScope,at:s.now,until:s.now+reviewLease};
 return '已接手核实这条游戏接警记录，未派警。';
}
// Presence scopes visible scene notices; it is not proof of any new offense.
export async function caseDesk(db,s,id,{worldMs,paused},formal=false){
 const presence=actor=>db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')
  .bind(actor,walkingPresenceSince()).first();
 const at=await presence(id);
 const me=Object.hasOwn(s.people,id)?s.people[id]:null;
 const clocked={...s,now:worldMs},law=codeView(s,me??{});
 const own=ownCall(me),currentSubject=formal&&scopedSubject(me,own);
 const incomingCity=currentSubject?reviewLocation(own,worldMs):null;
 const finished=incomingCity!=null&&finishedReview(own,worldMs);
 const activeField=formal?fieldFor(s,id,worldMs):null;
 // A valid exclusive claim persists even if the officer's current desk
 // presence is temporarily unavailable. Do not misreport this as unclaimed.
 // Only the caller's own receipt gets this coarse confirmation flag.
 const assigned=!finished&&activeReview(s,own,incomingCity,worldMs);
 const deskConfirmed=assigned&&
  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;
 const city=formal?reviewOfficer(s,id,worldMs,at??null):null;
 const queue=city==null?null:Object.entries(s.people).flatMap(([caller,p])=>{
  const q=p.policeCall;
  if(caller===id||reviewLocation(q,worldMs)!==city||!scopedSubject(p,q)||finishedReview(q,worldMs)||q.dispatch?.resolvedAt!=null||dispatchActive(s,caller,q,worldMs))return [];
  const active=activeReview(s,q,city,worldMs);
  return !active||q.review.actor===id
   ?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),
     ...(q.intakeRoute==='station-desk'?{fieldDispatchAvailable:false}:{}),...(active?{mine:true}:{})}]:[];
 }).sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||a.at-b.at||a.number-b.number).slice(0,12);
 const d=currentSubject&&!Object.hasOwn(own,'intakeRoute')?own.dispatch:null;
 const intakeRoute=currentSubject&&own?.intakeRoute==='station-desk'&&incomingCity!=null?'station-desk':currentSubject&&own?.location&&incomingCity==null&&!d?'unassigned-location':null;
 const dispatchStatus=d?(d.resolvedAt!=null?'dispatch-completed':
  d.interruptedAt!=null||!dispatchActive(s,id,own,worldMs)?'dispatch-interrupted':
  d.arrivedAt!=null?'dispatch-arrived':d.departedAt!=null?'dispatch-departed':'dispatch-assigned'):null;
 const stages=d?{dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),
  ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{}),
  ...(dispatchStatus==='dispatch-interrupted'?{interruptedAt:d.interruptedAt??Math.min(worldMs,d.until)}:{})}:{};
 const previous=currentSubject&&Number.isSafeInteger(own.number)&&own.number>0?previousDispatches(own,worldMs):[];
 const field=activeField?.call,fd=field?.dispatch;
 const fieldAssignment=formal&&field&&fd?{number:field.number,at:field.at,reason:helpKinds.get(field.kind),
  stage:fd.arrivedAt!=null?'arrived':fd.departedAt!=null?'departed':'assigned',city:streetReviewLocation(field,worldMs),
  x:field.location.x,y:field.location.y,dispatchAt:fd.dispatchAt,
  ...(fd.departedAt!=null?{departedAt:fd.departedAt}:{}),...(fd.arrivedAt!=null?{arrivedAt:fd.arrivedAt}:{})}:null;
 return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),
  ...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),
   ...(previous.length?{previousDispatches:previous}:{}),
   status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,
   ...(intakeRoute?{intakeRoute}:{}),...(dispatchStatus?stages:finished?{completedAt:own.review.finishedAt}:assigned?{assignedAt:own.review.at,...(deskConfirmed?{}:{reviewDeskConfirmed:false})}:{})}}:{}),
  ...(fieldAssignment?{fieldAssignment}:{}),
  ...(queue?{reviewQueue:queue}:{}),revision:law.revision,statutes:law.statutes};
}
const helpKinds=new Map([['hazard','现场险情'],['property','财物纠纷'],['help','请求协助']]);
function recordPoliceCall(s,id,p,a,spot,check,formal){
 check(helpKinds.has(a.kind),'请选择报警事由');
 const subjectScope=identity(p),current=ownCall(p);
 check(subjectScope,'当前角色身份尚未确认');
 check(!dispatchActive(s,id,current,s.now),'现有出警任务尚未结束，请等待处理或由警员退回');
 // Review leases can start late and outlive the original caller cooldown.
 const inReview=scopedSubject(p,current)&&current.review?.actor!==id&&current.dispatch?.resolvedAt==null&&
  !finishedReview(current,s.now)&&activeReview(s,current,reviewLocation(current,s.now),s.now);
 check(!inReview,'现有来电正在核实，请等待本次处理结束后再登记新请求。');
 check(!current||s.now>=current.at+180000,'接警台已收到你的请求，请稍后再拨');
 // The caller can reach the in-game desk without a known offence. Location,
 // when present, is only a visual lead, not evidence or authority to dispatch.
 const location=typeof spot?.room==='string'&&[spot.x,spot.y].every(Number.isFinite)
  ?{room:spot.room,x:Math.round(spot.x),y:Math.round(spot.y)}:null;
 const stationCity=stationDeskCity(location),stationIntake=formal&&stationDeskAvailable(s,stationCity);
 const number=formal&&(deskCity(location)!=null||stationIntake)?(s.policeDeskSeq=(s.policeDeskSeq??0)+1):null;
 p.policeCall={at:s.now,kind:a.kind,status:'awaiting-review',location,subjectScope,...(number!=null?{number}:{}),...(stationIntake?{intakeRoute:'station-desk'}:{})};
 if(stationIntake)return '游戏接警台已记录警局一楼室内求助，待同城在岗警员初核；未派警。';
 if(formal&&location&&number==null)return '游戏接警台已记录位置，但暂未归属可接手辖区，未派警。';
 return location?'游戏接警台已记录，待核实现场。':'游戏接警台已记录；未同步到位置，暂未派警。';
}

export function legalAction(s,id,p,a,spot,peers,check,log,formal=false,clock=null){
 if(a.op==='call')return recordPoliceCall(s,id,p,a,spot,check,formal);
 if(['reviewCall','finishCallReview','dispatchCall'].includes(a.op))return handleReview(s,id,a,spot,check,formal);
 if(['departCall','arriveCall','resolveCall','releaseCall'].includes(a.op))return handleField(s,id,a,spot,check,formal,clock);
 if(a.op==='testify')return testify(s,id,a,check);
 if(a.op==='enact')return enact(s,p,a,check,log);
 check(spot&&!p.tram,'请在步行位置同步后再操作');
 if(a.op==='report'){
  const e=(s.legalEvents||[]).find(q=>q.number===a.number);
  check(e&&e.until>s.now&&e.room===spot.room&&Math.hypot(spot.x-e.x,spot.y-e.y)<=195,'请在事发现场报警');
  check(!(spot.alias&&e.alias===spot.alias)&&e.actor!==id,'不能对自己的行为报警');
  check(!e.reported,'事件已受理');
  const status=report(s,e,'player');
  check(status!=='law',e.enabled?'对应条文已经变更，警方不予受理':'该行为没有生效条文，警方不予受理');
  check(status!=='in-custody'&&status!=='pending','当事人已有在办案件，本案尚未受理');
  check(status==='accepted','当事人记录不存在');
  return '游戏事件已受理；本回执不确认警员出勤或到场。';
 }
 check(a.op==='verbal'&&typeof a.target==='string','请选择明确的互动对象');
 const target=peers.find(q=>q.alias===a.target)||participantsNear(s,spot).find(q=>q.id===a.target);
 check(target&&Math.hypot(spot.x-target.x,spot.y-target.y)<=150,'对方已经走远');
 check(!(p.nextVerbal>s.now),'对话还在继续');
 p.nextVerbal=s.now+5*seconds;
 observeCase(s,id,spot,'discrimination','针对性取向的言语攻击');
 const event=s.legalEvents.at(-1);
 event.target=a.target;
 if(event.enabled){
  event.witness=selectNpcReporter(s,spot,a.target);
  event.after=s.now+5*seconds;
 }
 if(target.id?.startsWith('civic-')){
  const listener=s.npcs[Number(target.id.slice(6))];
  if(listener)listener.memory='我拒绝了针对性取向的冒犯性言语。';
 }
 return '已发生言语冲突';
}
export function progressReports(s){
 let changed=false;
 for(const e of s.legalEvents||[]){
  if(e.reported||!e.witness||e.until<=s.now||!Number.isSafeInteger(e.after)||e.after>s.now)continue;
  changed=report(s,e,'npc')==='accepted'||changed;
 }
 return changed;
}
