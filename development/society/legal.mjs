import {invitations,testify} from './testimony.mjs';
import {freshArmory,reportHealthIncident} from './armory-law.mjs';
import {codeView,enact,observeCase,openCaseRule,publicCases} from './statutes.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {participantsNear,selectNpcReporter} from './armory-impact.mjs';
import {seconds} from '../../site/city2d-armory.js';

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

// Presence scopes visible scene notices; it is not proof of any new offense.
export async function caseDesk(db,s,id,{worldMs,paused}){
 const at=await db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')
  .bind(id,Date.now()-5000).first();
 const clocked={...s,now:worldMs},law=codeView(s,Object.hasOwn(s.people,id)?s.people[id]:{});
 const own=Object.hasOwn(s.people,id)?s.people[id]?.policeCall:null;
 return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),
  ...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),status:own.status,locationAttached:!!own.location}}:{}),
  revision:law.revision,statutes:law.statutes};
}
const helpKinds=new Map([['hazard','现场险情'],['property','财物纠纷'],['help','请求协助']]);
function recordPoliceCall(s,p,a,spot,check){
 check(helpKinds.has(a.kind),'请选择报警事由');
 check(!p.policeCall||s.now>=p.policeCall.at+180000,'接警台已收到你的请求，请稍后再拨');
 // The caller can reach the in-game desk without a known offence. Location,
 // when present, is only a visual lead, not evidence or authority to dispatch.
 const location=typeof spot?.room==='string'&&[spot.x,spot.y].every(Number.isFinite)
  ?{room:spot.room,x:Math.round(spot.x),y:Math.round(spot.y)}:null;
 p.policeCall={at:s.now,kind:a.kind,status:'awaiting-review',location};
 return location?'游戏接警台已记录，待核实现场。':'游戏接警台已记录；未同步到位置，暂未派警。';
}

export function legalAction(s,id,p,a,spot,peers,check,log){
 if(a.op==='call')return recordPoliceCall(s,p,a,spot,check);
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
