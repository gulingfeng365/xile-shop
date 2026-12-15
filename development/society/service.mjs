import {branches,calls} from '../../site/city2d-service.js';
import {towns} from '../../site/city2d-jobs.js';
import {forecast} from './weather.mjs';
export const serviceActions=['enlist','resign','dispatch','decline','assist','appoint','volunteerCall'];
function add(s,city,kind){
 const d=s.districts[city];
 const mission={id:city+'-'+s.tick,city,kind,start:s.tick,due:s.tick+4,progress:[0,0,0],people:{},lines:[]};
 d.call=mission;
 return mission
}
function close(s,q,success,log){
 const d=s.districts[q.city],base=q.city*12;
 const detail=calls[q.kind];
 q.result=success?'完成':'未赶上期限';
 const label=towns[q.city]+' · '+detail.name+' · '+q.result;
 d.support=Math.max(0,Math.min(100,d.support+(success?2:-2)));
 if(success){
  if(q.kind===1)d.housingUntil=Math.max(d.housingUntil||0,s.tick+6);
  if(q.kind===2)s.firms[base+4].stock+=3;
  if(q.kind===3)d.schoolUntil=Math.max(d.schoolUntil||0,s.tick+6);
  if(q.kind===4)d.passUntil=Math.max(d.passUntil||0,s.tick+4);
  if(q.kind===5)s.firms[base+10].stock+=3
 }else{
  const contractor=s.firms[base+detail.sector],bill=Math.min(s.treasury,45);
  contractor.cash+=bill;s.treasury-=bill;
  q.lines.unshift('财政委托当地单位善后，支付 '+bill)
 }
 for(const [id,entry] of Object.entries(q.people)){
  const p=s.people[id];
  if(entry.points){
   if(success){
    p.service=(p.service||0)+1;
    if(entry.enlisted)p.record[entry.branch]=(p.record[entry.branch]||0)+1
   }
   p.history.unshift(label);p.history.length=Math.min(12,p.history.length)
  }
 }
 log(s,label)
}
function step(s,q,branch,line,amount,log){
 q.progress[branch]=Math.min(2,q.progress[branch]+amount);
 q.lines.unshift(line);q.lines.length=Math.min(q.lines.length,9);
 if(q.progress.every(x=>x===2))close(s,q,true,log)
}
export function advanceServices(s,log){
 for(const [city,d] of s.districts.entries()){
  const q=d.call,front=forecast(s.tick,city);
  if(q&&!q.result){
   if(s.tick>=q.due){close(s,q,false,log);continue}
   // A different off-duty crew covers a missing post each shift.
   for(let b=0;b<3;b++){
    const n=s.npcs[city*60+branches[b].sector*5+(s.tick+b)%5];
    if(q.progress[b]>=2||n.energy<15||(n.trust+s.tick+b)%5===0)continue;
    n.memory=calls[q.kind].actions[b];n.energy-=5;
    step(s,q,b,branches[b].names[city]+' · '+n.memory,1,log);
    if(q.result)break
   }
  }else if(!q||s.tick%6===city||front.until===3){
   add(s,city,front.alert?4:[0,1,2,3,5][(Math.floor(s.tick/6)+city)%5])
  }
 }
}
function leader(s,city,branch){
 return Object.values(s.people).find(p=>p.unit?.city===city&&p.unit.branch===branch&&p.unit.role===4&&!p.suspended)
}
export function unitsView(s,id){
 const p=s.people[id];
 return [0,1,2].map(city=>{
  const q=s.districts?.[city]?.call;
  const units=branches.map((b,i)=>({leader:leader(s,city,i)?'在任主管':b.names[city]+'（代理）'}));
  if(!q)return {units};
  const {people,...call}=q;
  const order=people[id];
  return {units,call:{...call,mine:order&&{points:order.points,declined:order.declined},assigned:p?.unit?.city===city&&q.priority===p.unit.branch}}
 })
}
export function perform(s,p,id,a,check,log){
 const u=p.unit;
 if(a.type==='enlist'){
  check(!u&&Number.isInteger(a.city)&&towns[a.city]&&Number.isInteger(a.branch)&&branches[a.branch]&&Number.isInteger(a.role)&&a.role>=0&&a.role<4);
  p.unit={city:a.city,branch:a.branch,role:a.role};p.record??={};
  return '报到成功 · '+towns[a.city]+branches[a.branch].posts[a.role]
 }
 if(a.type==='resign'){
  check(u&&!p.assignment,'请先完成勤务交班');
  delete p.unit;
  return '已办理离队，保留服务履历'
 }
 if(a.type==='appoint'){
  check(u&&p.record[u.branch]>=3&&!leader(s,u.city,u.branch),'需完成本部门三次协作，且当地主管空缺');
  u.role=4;
  const text=towns[u.city]+branches[u.branch].posts[4]+'获任命';
  log(s,text);return text
 }
 check(Number.isInteger(a.city));
 const q=s.districts[a.city]?.call;
 check(q&&!q.result&&q.id===a.call,'这次行动已结束');
 const enlisted=u?.city===a.city,branch=enlisted?u.branch:a.branch;
 check(Number.isInteger(branch)&&branches[branch]);
 if(a.type==='dispatch'){
  check(enlisted&&u.role===4&&q.priority==null&&Number.isInteger(a.team)&&branches[a.team]&&s.treasury>=18&&q.progress[a.team]<2);
  q.priority=a.team;
  const hub=s.firms[q.city*12+8];
  check(hub.open&&!hub.sealed);
  hub.cash+=18;s.treasury-=18;
  q.lines.unshift('调拨接驳车，优先支援'+branches[a.team].name);
  return '调度完成，单位收到交通经费 18'
 }
 const entry=q.people[id]??={branch,enlisted,points:0};
 check(!entry.points&&!entry.declined);
 if(a.type==='decline'){
  check(enlisted&&q.priority===branch);
  entry.declined=true;
  q.lines.unshift('一位队员拒绝调派，候补人员接手');
  return '已拒绝调派，保留原职'
 }
 check(q.progress[branch]<2,'这一组已完成任务');
 const specialist=enlisted&&(u.role===4||u.role+5*branch===calls[q.kind].experts[branch])||
  (s.firms[p.firm]?.sector===1&&branch===0)||(s.firms[p.firm]?.sector===4&&branch===2);
 const cost=specialist?5:10;
 check(p.energy>=cost,'体力不足');p.energy-=cost;
 entry.points=specialist||q.priority===branch?2:1;
 if(p.assignment&&enlisted)p.assignment.done=true;
 const line=(enlisted?branches[branch].posts[u.role]:'热心居民')+' · '+calls[q.kind].actions[branch];
 step(s,q,branch,line,entry.points,log);
 return line+'，消耗 '+cost+' 体力'
}

// Finance one four-hour shift from the municipal account. The employee must
// collect it personally. Ordinary employment and duty cannot overlap.
export function publicShift(s,p,id,a,check,period){
 const u=p.unit,w=p.assignment;
 if(a.type==='reportIn'){
  check(u&&!p.work&&!w&&p.energy>=5,'需有队籍，且当前没有工作或勤务班次');
  const call=s.districts[u.city].call;
  check(call&&!call.result&&!call.people[id]&&call.progress[u.branch]<2,'没有待处理的本队任务');
  const amount=14+u.role*2;
  check(s.treasury>=amount,'本期勤务预算已用完');
  s.treasury-=amount;
  p.assignment={elapsed:0,last:s.now,amount,done:false};
  return [0,'到岗，请协助本城行动，完成四小时勤务后领取津贴']
 }
 check(w);
 if(a.type==='cancelDuty'){
  s.treasury+=w.amount;delete p.assignment;
  return [0,'已交班，未领津贴归还财政']
 }
 check(w.done&&w.elapsed===period,'请完成协作并达到四小时在线时长');
 delete p.assignment;
 return [w.amount,'勤务津贴到账 +'+w.amount]
}
