import {testify} from './testimony.mjs';
import {freshArmory,reportHealthIncident} from './armory-law.mjs';
import {enact,observeCase,statute} from './statutes.mjs';
import {participantsNear,selectNpcReporter} from './armory-impact.mjs';
import {seconds} from '../../site/city2d-armory.js';

function report(s,event,reporter){
 const accused=s.people[event.actor]||s.npcs[event.npc];
 if(!accused)return false;
 accused.armory??=freshArmory();
 const c=statute(s,event.law);
 reportHealthIncident(s,accused,event,{law:event.law,label:event.detail,loss:6,
  level:c.classification==='犯罪'?3:1,severity:1,evidence:event.number});
 event.reported=reporter;
 return true;
}
export function legalAction(s,id,p,a,spot,peers,check,log){
 if(a.op==='testify')return testify(s,id,a,check);
 if(a.op==='enact')return enact(s,p,a,check,log);
 check(spot&&!p.tram,'请在步行位置同步后再操作');
 if(a.op==='report'){
  const e=(s.legalEvents||[]).find(q=>q.number===a.number);
  check(e&&e.until>s.now&&e.room===spot.room&&Math.hypot(spot.x-e.x,spot.y-e.y)<=195,'请在事发现场报警');
  check(e.speaker!==spot.alias&&e.actor!==id,'不能对自己的行为报警');
  check(e.enabled&&statute(s,e.law)?.enabled,'该行为没有生效条文，警方不予受理');
  check(!e.reported,'事件已受理');
  check(report(s,e,'player'),'当事人记录不存在');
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
  if(e.reported||!e.witness||e.until<=s.now||e.after>s.now)continue;
  if(!e.enabled||!statute(s,e.law)?.enabled)continue;
  changed=report(s,e,'npc')||changed;
 }
 return changed;
}
