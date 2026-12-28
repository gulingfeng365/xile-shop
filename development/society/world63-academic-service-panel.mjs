// Private life dialog. User choices carry only an action, authorized local
// selector and a new idempotency key. Time, grades, attendance and money
// always come back from the service.
const url='/api/world/world63/pop-academic-team';
const time=ms=>new Date(ms+28800000).toISOString().slice(11,19);
const progress={
 admission:'入学登记',lecture:'大学课堂',homework:'课后作业',grade:'作业批阅',revise:'作业订正',
 travel:'校际步行',campus:'研究院报到',stairs:'前往实训台',workshop:'专业实习',practice:'实习作答',
 retry:'重新练习',verify:'实习核验',exam:'答辩准备',defense:'博士答辩',archive:'毕业审核',completed:'毕业归档'
};
const alerts={'resource-unavailable':'座位、练习册或实习名额不足','staff-unavailable':'当班人员不足',
 'no-funded-offer':'没有符合条件的岗位','incomplete-work-evidence':'本班工时证据不完整',
 'missing-teaching-interval':'课程时长记录不完整','shift-expired':'已错过本班签到时间'};
const panels=new WeakMap();
export function mountAcademicService(host,{admitted=false,fetcher=(...args)=>globalThis.fetch(...args),isActive=()=>true}={}){
 panels.get(host)?.remove();
 if(!host?.ownerDocument||!host.appendChild||admitted!==true||typeof fetcher!=='function')return null;
 const doc=host.ownerDocument;
 const add=(parent,tag,label='')=>{const el=doc.createElement(tag);el.textContent=label;parent.appendChild(el);return el};
 const button=(parent,name,fn)=>{const b=add(parent,'button',name);b.type='button';b.onclick=fn;return b};
 const root=add(host,'section');root.dataset.academicTeam='1';root.setAttribute('aria-label','大学与研究院独立试点');
 add(root,'h3','松泽市大学 · 研究生联合课程');
 add(root,'p','独立合成班次。学生已有研究院访学资格，试点免学费。成绩和联邦币仅在本次演练生效。');
 const status=add(root,'p','正在读取课表…');status.setAttribute('role','status');
 const actions=add(root,'div'),detail=add(root,'div'),history=add(root,'details');
 const summary=add(history,'summary','查看学习记录'),entries=add(history,'ol');
 const refresh=button(root,'重新核对',()=>run());
 const lifetime=new AbortController(),events={signal:lifetime.signal};
 let pending=null,display=null,suspended=doc.hidden;
 const live=()=>!lifetime.signal.aborted&&!suspended&&!doc.hidden&&isActive()&&root.isConnected;
 const current=job=>pending===job&&live();
 function clear(message){
  display=null;root.dataset.operation='retry';status.textContent=message;
  actions.replaceChildren();detail.replaceChildren();entries.replaceChildren();summary.textContent='学习记录待核对';
 }
 const output=text=>add(detail,'p',text);
 function show(v){
  if(!live())return;
  const {student:s,worker:w,next,staffing:f,resources:m}=v;
  if(![v.paidWages,v.settled,f.assigned,f.offers].every(n=>Number.isSafeInteger(n)&&n>=0)||
     v.settled>f.assigned||f.assigned>f.offers||(v.settled===0)!==(v.paidWages===0)||
     v.completed&&(v.completed!==true||v.phase!=='completed'||next!==null||!v.settled||v.settled!==f.offers))
   throw Error('unverified payroll');
  const frame=display={},op=next?.action;
  root.dataset.operation=op??(v.completed?'completed':'blocked');
  status.textContent=time(v.worldMs)+' · '+progress[v.phase]+' · '+(v.completed?'本班已结算':
   next?next.role+' · '+(next.question??next.label):(alerts[v.blocked]??'当前缺少有效凭据'));
  detail.replaceChildren();
  output('教职工 '+f.assigned+'/'+f.offers+' 人 · 已结算 '+v.settled+' 人，共 '+v.paidWages+' 联邦币');
  if(next?.wageOffer)output('本班报价 '+next.wageOffer+' 联邦币，须核验在岗工时。');
  if(w)output(w.role+'已步行 '+w.walkedMetres.toFixed(1)+' 米 · 经过 '+w.doors+' 道门');
  output(s.school+' · '+(s.graduated?'已毕业 · '+s.major:s.enrolled?'已入学 · '+s.major:'等待教务员审核'));
  if(s.room)output('学生已步行 '+s.walkedMetres.toFixed(1)+' 米 · 经过 '+s.doors+' 道门');
  if(v.lesson)output('银杏观察课 '+time(v.lesson.start)+' 至 '+time(v.lesson.end)+' · '+(v.lesson.attended?'全程出勤':'出勤待核验'));
  if(s.enrolled)output('掌握度 '+s.mastery+' · 体力 '+s.energy+' · 作业 '+(s.homework==null?'待批阅':s.homework+' 分'));
  output('可用座位 '+m.seats+' · 练习册 '+m.notebooks+' · 实习名额 '+m.placements);
  if(s.lastResult)output(s.lastResult);
  if(s.placement)output(s.placement+'实习已通过研究员核验。');
  if(s.graduated){
   output('毕业成绩 '+s.score+' 分 · 学历等级 '+s.eligibility.education);
   output('对应专业报名所需答对题数由 '+s.eligibility.requiredBefore+' 降至 '+s.eligibility.requiredAfter+
    '。岗位、执照和任用仍需单独审核。');
  }
  const rows=v.records.filter(r=>!r.operation.startsWith('walk-'));
  summary.textContent='查看学习记录（'+rows.length+'）';entries.replaceChildren();
  for(const r of rows)add(entries,'li',time(r.at)+' '+r.role+' · '+r.label);
  actions.replaceChildren();
  for(const q of v.choices){
   if(!v.capabilities.includes(q.action))continue;
   const continuous=['advance-commute','student-step','teacher-step','walk-campus','walk-workshop','advance-work'].includes(q.action);
   const main=button(actions,continuous?'继续至本段结束':q.label,()=>run(q,continuous,frame));main.dataset.academicAction=q.action;
   if(continuous)button(actions,'推进一步',()=>run(q,false,frame));
  }
 }
 async function request(job,input){
  if(!current(job))throw Error('inactive');
  const r=await fetcher(url,{signal:job.controller.signal,method:input?'POST':'GET',cache:'no-store',credentials:'same-origin',redirect:'error',
   headers:{'X-Xile-Map-Mode':'national-63',...(input?{'Content-Type':'application/json'}:{})},
   ...(input?{body:JSON.stringify(input)}:{})});
  if(!current(job)||!r.ok)throw Error('unavailable');
  const {pilot:v}=await r.json();
  if(!current(job)||v?.ok!==true||v.formal!==false||v.synthetic!==true||v.clock!=='private-discrete-test-clock')throw Error('changed');
  return v;
 }
 async function run(next,continuous=false,frame){
  if(pending||!live()||next&&display!==frame)return;
  const job=pending={controller:new AbortController(),stop:false};
  display=null;refresh.disabled=true;
  try{
   let view;
   for(let i=0;i<64&&current(job)&&!job.stop;i++){
    actions.replaceChildren();
    if(continuous)button(actions,'暂停',()=>{job.stop=true});
    if(next){
     const {action,selection}=next;
     await request(job,{action,selection,requestId:crypto.randomUUID()});
     if(!current(job))return;
    }
    view=await request(job);
    if(!current(job))return;
    if(!continuous||view.next?.action!==next.action||view.next.selection!==next.selection||view.next.label!==next.label)break;
    status.textContent=time(view.worldMs)+' · '+next.role+' · '+next.label;
   }
   if(view&&current(job))show(view);
  }catch{
   if(current(job))clear('尚未确认，请重新核对课程。');
  }finally{
   if(job===pending){
    pending=null;refresh.disabled=!live();
    if(!live())clear('课程已暂停。');
   }
  }
 }
 function pause(){
  suspended=true;pending?.controller.abort();pending=null;refresh.disabled=true;
  clear('课程已暂停，返回后重新核对。');
 }
 function resume(){
  if(!suspended||doc.hidden)return;
  suspended=false;run();
 }
 const panel=Object.freeze({remove(){
  if(lifetime.signal.aborted)return;
  pause();lifetime.abort();panels.delete(host);root.remove();
 },refresh:()=>run()});
 panels.set(host,panel);
 doc.addEventListener('visibilitychange',()=>doc.hidden?pause():resume(),events);
 doc.defaultView.addEventListener('pagehide',pause,events);
 doc.defaultView.addEventListener('pageshow',event=>{if(event.persisted)resume()},events);
 if(suspended)pause();else run();
 return panel;
}
