import {continuationBlocked,continuationBlockedMessage} from './world63-life-policy.mjs';
import {extendedFamilyKeys,extraFamilyPlans} from '../../site/city2d-family.js';
import {playerProfile,residentProfile,heightBand} from '../../site/city2d-avatar.js';
import {habitView} from './habits.mjs';
import {across,deep,north} from '../../site/city2d-grid.js';
import {transferRoute} from '../../site/city2d-escort.js';
import {duel,spendEffort} from '../../site/city2d-body.js';
import {permitted,specialPermit,fleet} from '../../site/city2d-fleet.js';
import {avenues} from '../../site/city2d-corridors.js';
import {shiftMs,address,towns} from '../../site/city2d-jobs.js';
export const incidentActions=['attemptSpecial','challengeRide','rideDecision','interveneRide','continueLife','keepFit','estatePay'];
const realSecond=50000;
const roll=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const road=e=>avenues[e.city*2].road;
function family(p,id,now){
 const gen=p.generation||1;
 const surname=[...(p.display||'林')][0];
 const names=['清和','晚晴','小满','夏生','嘉禾','安宁','星野','一帆'];
 const parent=playerProfile(id,p.avatar,gen,now);
 return ['家姐','弟弟','表亲'].map((kin,i)=>{
  const trait=residentProfile('kin-'+id+'-'+gen+'-'+i,0);
  const age=Math.max(6,parent.age+[3,-2,1][i]);
  const [min,max]=heightBand(age);
  const height=Math.min(max,Math.max(min,Math.round((parent.height*2+trait.height)/3)));
  const avatar={...trait,age,height,gender:['女','男',trait.gender][i]};
  return {kin,name:surname+names[(gen*3+i)%names.length],avatar}
 })
}
function additionalFamily(p,id,now){
 const gen=p.generation||1,owner=playerProfile(id,p.avatar,gen,now);
 const surname=[...(p.display||'林')][0];
 return extendedFamilyKeys(id,gen).map(key=>{
  const {kin,given,ageOffset,gender}=extraFamilyPlans[key];
  const trait=residentProfile('kin-'+id+'-'+gen+'-'+key,0);
  const age=Math.max(6,owner.age+ageOffset),[min,max]=heightBand(age);
  const height=Math.min(max,Math.max(min,Math.round((owner.height*2+trait.height)/3)));
  return {key,kin,name:surname+given,avatar:{...trait,age,height,gender:gender??trait.gender}}
 });
}
export function incidentView(s,p,id){
 const life={...habitView(p),name:p.display||'林青',generation:p.generation||1,health:p.health??100,fitness:p.fitness??50,
  family:family(p,id,s.now),additionalFamily:additionalFamily(p,id,s.now),record:p.recordLife||[],report:p.incident,estatePay:p.estatePay||0};
 const events=[];
 for(const who of Object.values(s.people)){
  const e=who.incident;
  if(!e||!['driving','lastCall'].includes(e.stage)||s.now>e.broadcastUntil)continue;
  events.push({number:e.number,stage:e.stage,city:e.city,station:e.station,dir:e.dir,start:e.start,powerAt:e.powerAt,
   mine:who===p,aid:!!e.aid,team:!!e.team})
 }
 return {life,streetAlerts:events.slice(-32)}
}
function history(p,entry){
 (p.recordLife??=[]).unshift(entry);p.recordLife.length=Math.min(12,p.recordLife.length)
}
function detention(s,p,e,detail,seconds){
 if(['intercept','driving','lastCall','warning'].includes(e.stage)){
  e.escortAt=s.now;
  if(e.stage==='warning')e.start=s.now;
  const {dest,arrival,remote}=transferRoute(e);
  e.journey={dest,arrival,remote}
 }
 e.stage='custody';e.detail=detail;e.due=(e.journey?.arrival??s.now)+seconds*realSecond;
 history(p,towns[e.city]+' · '+detail+'，拘留 '+seconds+' 秒');
 return detail+' · 前往'+(e.journey?.dest.name||address(e.city,1).name)
}
function succeed(s,id,p,e,a,check){
 check(e.stage==='dead','当前角色仍在世');
 const relatives=family(p,id,s.now);
 let name;
 if(a.heir==='new'){
  name=typeof a.name==='string'?a.name.trim():'';
  check(/^[\p{L}·]{2,10}$/u.test(name),'请填写 2 至 10 个字的虚构姓名')
 }else{
  check(Number.isInteger(a.heir)&&relatives[a.heir],'请选择游戏亲属');
  name=relatives[a.heir].name
 }
 const previous=p.display||'林青';
 const f=s.firms[p.firm];
 if(f){
  f.staff=f.staff.filter(actor=>actor!==id);
  if(p.work?.escrow){
   if(p.work.elapsed===shiftMs)p.estatePay=(p.estatePay||0)+p.work.escrow;
   else f.cash+=p.work.escrow
  }
 }
 if(p.assignment)s.treasury+=p.assignment.amount;
 delete p.assignment;delete p.unit;
 p.work=null;p.firm=null;p.role=null;p.xp={};p.training={};p.record={};
 // Retain the account, all property, independent businesses and liabilities.
 // No duplicate bank account, cash credit, title transfer or copied inventory.
 p.generation=(p.generation||1)+1;p.display=name;
 if(a.heir==='new')delete p.avatar;
 else p.avatar={...relatives[a.heir].avatar,since:s.now};
 if(p.armory?.case&&e.cause==='shooting'){
  delete p.armory.case;
  p.armory.selected=null;
 }
 delete p.lastGameHit;
 delete p.railContacts;delete p.railJourney;delete p.railWarnings;delete p.letter;delete p.console;delete p.arcade;delete p.habits;delete p.habitAt;
 p.fitness=50;p.energy=70;p.health=100;delete p.effort;delete p.runSeconds;delete p.challenge;delete p.entry;delete p.nextContest;delete p.contests;
 // Natural shield belongs to the new life. Preserve retained gear and its wear.
 if(p.vitals&&typeof p.vitals==='object'&&Object.hasOwn(p.vitals,'natural')){
  p.vitals={...p.vitals};delete p.vitals.natural;
 }
 delete p.incident;
 const entry=previous+' → '+name+' · '+(a.heir==='new'?'新角色':relatives[a.heir].kin)+'接续资产与债务';
 history(p,entry);return entry
}
export function handleIncident(s,id,p,a,check,log,random=roll,lifeRule=null){
 if(a.type==='continueLife')check(!continuationBlocked(lifeRule),continuationBlockedMessage);
 const e=p.incident;
 if(a.type==='estatePay'){
  check(!e&&p.estatePay>0);
  const money=p.estatePay;delete p.estatePay;
  return [money,'已领取上代结清的工资 '+money]
 }
 if(a.type==='keepFit'){
  check(!e&&!p.work&&!p.assignment&&!p.tram&&p.trainedAt!==s.tick&&p.energy>=7&&(p.fitness??50)<90,'每班可锻炼一次，需要 7 点体力');
  p.trainedAt=s.tick;p.energy-=7;p.fitness=Math.min(90,(p.fitness??50)+4);
  return [0,'完成街区慢跑，体魄 '+p.fitness]
 }
 if(a.type==='interveneRide'){
  const active=Object.values(s.people).find(other=>other.incident?.number===a.number);
  const q=active?.incident;
  check(!e&&q&&['driving','lastCall'].includes(q.stage)&&q.broadcastUntil>=s.now,'现场已移交');
  const med=a.help==='aid',key=med?'aid':'team';
  check((med||a.help==='team')&&!q[key]&&p.energy>=5);
  const role=s.firms[p.firm],branch=p.unit;
  const trained=med?(role?.city===q.city&&role.sector===4||branch?.city===q.city&&branch.branch===2):
    (role?.city===q.city&&role.sector===1||branch?.city===q.city&&branch.branch===0);
  check(!p.suspended);
  q[key]=trained?2:1;p.energy-=5;
  log(s,road(q)+(med?' · 急救支援已到场':' · 乘客已得到协助'));
  return [0,trained?'专业支援已到场':'已协助工作人员']
 }
 if(a.type==='attemptSpecial'){
  check(!e&&!p.tram&&Number.isInteger(a.city)&&towns[a.city]&&Number.isInteger(a.model)&&specialPermit(a.model));
  check(!permitted(a.model,p,s.firms[p.firm]),'你已有该车的驾驶资格');
  const number=s.nextIncident=(s.nextIncident||0)+1;
  const q=p.incident={number,model:a.model,city:a.city,stage:'intercept',start:s.now};
  const {roadX,roadY,row}=a;
  check(Number.isSafeInteger(roadX)&&roadX>=0&&roadX<across*840&&Number.isSafeInteger(row)&&row>=-north&&row<deep&&
   Number.isSafeInteger(roadY)&&Math.abs(roadY-row*720-300)<200,'街道位置无效');
  Object.assign(q,{roadX,roadY,row});
  const name=fleet[a.model][0];
  q.detail='民警制止了未经许可驾驶'+name+'的行为';
  q.due=s.now+realSecond*4;
  q.detain=random()<.55;
  return [0,q.detail]
 }
 if(a.type==='challengeRide'){
  const line=Number.isInteger(a.city)&&avenues[a.city*2];
  check(!e&&!p.tram&&line&&Number.isInteger(a.station)&&line.stops[a.station]&&[-1,1].includes(a.dir)&&line.stops[a.station+a.dir],'当前不在可用的乘车区段');
  const number=s.nextIncident=(s.nextIncident||0)+1;
  p.incident={city:a.city,station:a.station,dir:a.dir,stage:'warning',number,start:s.now};
  return [0,'乘务员提醒你立即停止干扰驾驶']
 }
 check(e&&a.number===e.number&&a.stage===e.stage,'事件已更新，请查看最新状态');
 if(a.type==='continueLife')return [0,succeed(s,id,p,e,a,check)];
 const choice=a.choice;
 if(e.stage==='intercept'){
  check(choice==='finish'&&s.now>=e.due,'正在处理');
  if(e.detain)return [0,detention(s,p,e,e.detail,36)];
  history(p,e.detail+'，警告后放行');delete p.incident;
  return [0,'已交还车辆，民警警告后放行']
 }
 if(e.stage==='warning'){
  if(choice==='withdraw'){
   delete p.incident;return [0,'已听从劝告，未产生拘留记录']
  }
  check(choice==='continue','请先确认警告');
  const driver=s.npcs[e.city*60+40];
  const q=e.test=duel(p,{...driver,fitness:56+2*e.city},'steering',s.now,random);
  e.strength=q.left.total;
  e.contest=q.right.total+q.chance;
  spendEffort(p,'steering',s.now);spendEffort(driver,'steering',s.now);
  const district=s.districts[e.city];
  driver.memory='驾驶台受到干扰，向调度报告了情况';
  s.npcs[e.city*60+43].memory='收到司机报告，协助安排接驳车';
  p.disrupted=s.tick;
  district.disruptions=(district.disruptions||0)+1;
  district.delayUntil=s.now+realSecond*60;
  log(s,road(e)+' · 行车受到干扰，临时增派接驳车');
  if(!q.won)return [0,detention(s,p,e,'乘务员与民警制止了争抢',36)];
  e.stage='driving';e.start=s.now;e.arrival=s.now+5*realSecond;e.broadcastUntil=s.now+90*realSecond;
  return [0,'你取得了电车控制权，警方正在赶来']
 }
 if(['driving','lastCall'].includes(e.stage)){
  if(choice==='power'){
   check(e.stage==='driving'&&s.now<e.arrival&&e.powerAt==null,'已结束牵引');
   e.powerAt=s.now;
   return [0,'已牵引加速，仍可制动停车']
  }
  if(choice==='stop')return [0,detention(s,p,e,'停车配合，民警接管电车',36)];
  check(choice==='refuse'&&s.now>=e.arrival,'请等待现场处置');
  if(e.stage==='driving'){
   e.stage='lastCall';e.arrival=s.now+3*realSecond;
   return [0,'拒停后风险升高，请立即停车']
  }
  const outcome=random()+.09*(e.aid||0)+.05*(e.team||0);
  if(outcome<.18&&!continuationBlocked(lifeRule)){
   p.health=0;e.stage='dead';
   e.detail='拒停后现场发生冲突，警察开枪。角色经抢救无效去世。';
   history(p,road(e)+' · 角色死亡');
   log(s,road(e)+' · 发生人员伤亡，现场已移交调查');
   return [0,'本代角色去世，等待本人选择接续角色']
  }
  if(outcome<.7){
   p.health=continuationBlocked(lifeRule)?Math.max(1,Math.min(p.health??100,35)):35;e.stage='hospital';e.due=s.now+24*realSecond;
   e.detail='冲突升级，角色受伤。急救人员已送你入院。';
   return [0,e.detail]
  }
  return [0,detention(s,p,e,'民警制止了危险行为',72)]
 }
 check(choice==='finish'&&s.now>=e.due,'尚未到办理时间');
 if(e.stage==='hospital'){
  p.health=80;return [0,detention(s,p,e,'治疗结束，移送警察局',60)]
 }
 check(e.stage==='custody');delete p.incident;
 return [0,'已办离所，可继续生活']
}
