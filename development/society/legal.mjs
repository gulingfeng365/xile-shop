import {invitations,testify} from './testimony.mjs';
import {freshArmory,reportHealthIncident} from './armory-law.mjs';
import {codeView,enact,observeCase,openCaseRule,publicCases} from './statutes.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {participantsNear,selectNpcReporter} from './armory-impact.mjs';
import {seconds} from '../../site/city2d-armory.js';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {column,row} from '../../site/city2d-region.js';
import {areaAt} from '../../site/city2d-atlas.js';
import {coreI,coreJ,national} from '../../site/city2d-grid.js';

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

// No automatic deployment: the existing public-service missions and
// road-control orders do not certify response to an individual player call.
const reviewLease=180000,shiftFreshness=600000;
function deskCity(location){
 if(!national||location?.room!=='street'||![location.x,location.y].every(Number.isSafeInteger))return null;
 const i=column(location.x),j=row(location.y);
 if(i===coreI&&j===coreJ)return 0;
 const city=areaAt(i,j)?.city;
 return Number.isSafeInteger(city)&&city>=0&&city<63?city:null;
}
function reviewOfficer(s,id,now,spot){
 const p=Object.hasOwn(s.people,id)?s.people[id]:null,unit=s.firms[p?.firm],work=p?.work;
 if(!p||p.suspended||p.incident||inCustody(p.armory?.case)||!unit||unit.sector!==1||
  unit.owner!=null||unit.publicOffice||unit.privateOwner||unit.open!==true||unit.sealed||
  !Number.isSafeInteger(unit.city)||unit.city<0||unit.city>=63||p.firm!==unit.city*12+1||!unit.staff?.includes(id)||
  !Number.isSafeInteger(p.role)||p.role<0||p.role>4||!work||work.done||work.offSite!==false||
  !(work.elapsed>=0&&work.elapsed<shiftMs)||!Number.isSafeInteger(work.last)||work.last>now||now-work.last>shiftFreshness)
  return null;
 if(spot!==undefined&&spot?.room!==address(unit.city,1).id+':1')return null;
 return unit.city;
}
const reviewLocation=(call,now)=>Number.isSafeInteger(call?.number)&&call.number>0&&
 Number.isSafeInteger(call.at)&&call.at<=now&&helpKinds.has(call.kind)?deskCity(call.location):null;
function activeReview(s,call,city,now){
 const r=call?.review;
 return city!=null&&r&&typeof r.actor==='string'&&Number.isSafeInteger(r.at)&&r.at>=call.at&&r.at<=now&&
  Number.isSafeInteger(r.until)&&r.until-r.at===reviewLease&&r.until>now&&reviewOfficer(s,r.actor,now)===city;
}
const finishedReview=(call,now)=>!!(call?.review&&Number.isSafeInteger(call.review.finishedAt)&&
 call.review.finishedAt>=call.review.at&&call.review.finishedAt<call.review.until&&call.review.finishedAt<=now);
function handleReview(s,id,a,spot,check,formal){
 check(formal,'仅正式游戏接警台可接手核实');
 const city=reviewOfficer(s,id,s.now,spot??null);
 check(city!=null,'须由已到本市警察局的一楼正式在岗人员操作');
 check(Number.isSafeInteger(a.number)&&a.number>0,'请选择待核实来电');
 const target=Object.entries(s.people).find(([caller,q])=>caller!==id&&q.policeCall?.number===a.number);
 const call=target?.[1]?.policeCall;
 check(reviewLocation(call,s.now)===city,'这条接警记录不存在或未归属本市');
 check(!finishedReview(call,s.now),'这条接警记录已完成初核');
 if(a.op==='finishCallReview'){
  check(activeReview(s,call,city,s.now)&&call.review.actor===id,'只有仍在本市值班台的接手人员可以完成初核');
  call.review.finishedAt=s.now;
  return '已完成来电初核，未派警。';
 }
 check(!activeReview(s,call,city,s.now),'这条记录已经有人接手核实');
 call.review={actor:id,at:s.now,until:s.now+reviewLease};
 return '已接手核实这条游戏接警记录，未派警。';
}
// Only a comparison for the caller's own receipt. Coordinates and the room
// key stay on the server; a recent game location does not certify an incident.
function callReceiptScene(recorded,presence){
 const valid=spot=>typeof spot?.room==='string'&&!!spot.room&&[spot.x,spot.y].every(Number.isFinite);
 if(!valid(recorded)||!valid(presence))return 'unconfirmed';
 return recorded.room===presence.room&&Math.hypot(recorded.x-presence.x,recorded.y-presence.y)<=195
  ?'near-submission':'away-from-submission';
}
const policePresence=(db,actor)=>db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')
 .bind(actor,Date.now()-5000).first();

// The standalone phone uses the exact same projection as the map phone, but
// does not enumerate public events, witness invitations, or the duty queue.
export async function ownPoliceCallReceipt(db,s,id,{worldMs},formal=false,at=undefined){
 const own=Object.hasOwn(s.people,id)?s.people[id]?.policeCall:null;
 if(!own||!helpKinds.has(own.kind))return null;
 const incomingCity=formal?reviewLocation(own,worldMs):null;
 const finished=incomingCity!=null&&finishedReview(own,worldMs);
 const assigned=!finished&&activeReview(s,own,incomingCity,worldMs)&&
  reviewOfficer(s,own.review.actor,worldMs,(await policePresence(db,own.review.actor))??null)===incomingCity;
 const scene=formal&&own.location
  ?callReceiptScene(own.location,at===undefined?await policePresence(db,id):at):null;
 return {at:own.at,reason:helpKinds.get(own.kind),
  status:finished?'review-completed':assigned?'review-assigned':'awaiting-review',
  locationAttached:!!own.location,...(scene?{scene}:{}),
  ...(finished?{completedAt:own.review.finishedAt}:assigned?{assignedAt:own.review.at}:{})};
}
// Presence scopes visible scene notices; it is not proof of any new offense.
export async function caseDesk(db,s,id,clock,formal=false){
 const {worldMs,paused}=clock,at=(await policePresence(db,id))??null;
 const clocked={...s,now:worldMs},law=codeView(s,Object.hasOwn(s.people,id)?s.people[id]:{});
 const call=await ownPoliceCallReceipt(db,s,id,clock,formal,at);
 const city=formal?reviewOfficer(s,id,worldMs,at??null):null;
 const queue=city==null?null:Object.entries(s.people).flatMap(([caller,p])=>{
  const q=p.policeCall;
  if(caller===id||reviewLocation(q,worldMs)!==city||finishedReview(q,worldMs))return [];
  const active=activeReview(s,q,city,worldMs);
  return !active||q.review.actor===id
   ?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),...(active?{mine:true}:{})}]:[];
 }).sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||a.at-b.at||a.number-b.number).slice(0,12);
 return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),
  ...(call?{call}:{}),
  ...(queue?{reviewQueue:queue}:{}),revision:law.revision,statutes:law.statutes};
}
const helpKinds=new Map([['hazard','现场险情'],['property','财物纠纷'],['help','请求协助']]);
function recordPoliceCall(s,p,a,spot,check,formal){
 check(helpKinds.has(a.kind),'请选择报警事由');
 check(!p.policeCall||s.now>=p.policeCall.at+180000,'接警台已收到你的请求，请稍后再拨');
 // The caller can reach the in-game desk without a known offence. Location,
 // when present, is only a visual lead, not evidence or authority to dispatch.
 const location=typeof spot?.room==='string'&&[spot.x,spot.y].every(Number.isFinite)
  ?{room:spot.room,x:Math.round(spot.x),y:Math.round(spot.y)}:null;
 const number=formal&&deskCity(location)!=null?(s.policeDeskSeq=(s.policeDeskSeq??0)+1):null;
 p.policeCall={at:s.now,kind:a.kind,status:'awaiting-review',location,...(number!=null?{number}:{})};
 return location?'游戏接警台已记录，待核实现场。':'游戏接警台已记录；未同步到位置，暂未派警。';
}

export function legalAction(s,id,p,a,spot,peers,check,log,formal=false){
 if(a.op==='call')return recordPoliceCall(s,p,a,spot,check,formal);
 if(a.op==='reviewCall'||a.op==='finishCallReview')return handleReview(s,id,a,spot,check,formal);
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
  return '已受理，警员出勤';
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
