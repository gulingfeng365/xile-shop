// Protected vocational campus rehearsal; a single authoritative isolated school.
const labels={'teacher-start':'教师从家出发','teacher-step':'教师继续步行','teacher-wait':'等待合法上班时间',
 'teacher-checkin':'教师签到','learner-route':'学生按地图真实计算分步抵达','hold-shift':'学校预留本班工资','advance-work':'确认十分钟实际工作',
 'settle-wage':'结算本班工资','begin':'开课','lesson':'记录教师授课','attend':'确认完整出勤','mark':'批改','practice':'实习实践','graduate':'申请毕业考核'};
const mounts=new WeakMap();
const schools=Object.freeze([{name:'学前班',title:'学前班',path:'/api/world/world63/pop-campus-kindergarten'},{name:'小学',title:'小学',path:'/api/world/world63/pop-campus-primary'},{name:'初中',title:'中学',path:'/api/world/world63/pop-campus-secondary-junior'},{name:'高中',title:'中学',path:'/api/world/world63/pop-campus-secondary-senior'},{name:'职业实训',title:'职业实训',path:'/api/world/world63/pop-campus-vocational'},{name:'科研实习',title:'科研实习',path:'/api/world/world63/pop-campus-research'}]);
function verifiedSchool(v,index){
 if(v?.ok!==true||v.formal!==false||v.scope!=='isolated-nonplayer-v1'||v.title!==schools[index]?.title||!v.phase||
    ![v.intervals,v.school,v.paid].every(n=>Number.isSafeInteger(n)&&n>=0))return false;
 // Missing next is not a receipt. Only a finished class and its settled shift are final.
 if(v.next===null)return v.phase==='complete'&&v.status==='paid'&&v.intervals===24&&
  v.settlements===1&&v.paid>0&&v.wallet===v.paid;
 return v.next==='answer'?Array.isArray(v.question?.choices)&&v.question.choices.length>0:
  typeof v.next==='string'&&Object.hasOwn(labels,v.next);
}
export function mountVocationalCampusPanel(container,{isActive=()=>false}={}){
 mounts.get(container)?.();
 const admitted=()=>isActive()&&document.querySelector('[data-world63-pop-campus-vocational="1"]');
 if(!admitted())return;
 const root=document.createElement('section');root.setAttribute('aria-label','职业培训校区教学和工资独立试点');root.style.cssText='padding:10px;border:1px solid #8198bf;border-radius:8px;margin:8px 0;max-width:100%;overflow-wrap:anywhere';
 container.append(root);
 let selected=4,pending=null,screen=null,suspended=document.hidden;
 const lifetime=new AbortController(),events={signal:lifetime.signal};
 const visible=()=>!lifetime.signal.aborted&&!suspended&&!document.hidden&&root.isConnected&&admitted();
 const expanded=()=>!!document.querySelector('[data-world63-pop-campus-team="1"]');
 const current=job=>pending===job&&selected===job.campus&&visible()&&(selected===4||expanded());
 const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
 function render(v){
  const frame=screen={campus:selected};
  root.replaceChildren(el('h3',(expanded()?'学校教学和薪资':'职业培训校区教学和薪资')+'（独立合成人物）'));
  root.append(el('p',expanded()?'六所独立校区（不影响正式学生、工资或资质）':'仅开放职业培训独立校区（不影响正式学生、工资或资质）'));
  if(expanded()){const picker=el('select');picker.setAttribute('aria-label','选择独立校区');schools.forEach((school,n)=>{const option=el('option',school.name);option.value=String(n);option.selected=n===selected;picker.append(option)});picker.onchange=()=>{const n=Number(picker.value);if(frame!==screen||n===selected||!schools[n]||!visible()||!expanded())return;pending?.controller.abort();pending=null;screen=null;selected=n;request()};root.append(picker)}
  if(!v?.ok){
   root.append(el('p',v?.reason??'正在核对当前职业培训校区…'));
   if(v?.reason){
    const retry=el('button','重新核对');retry.type='button';
    retry.onclick=()=>{if(screen===frame&&!pending)request()};root.append(retry);
   }
   return;
  }
  root.append(el('p',v.title+'｜课程 '+v.minutes+'分钟｜阶段 '+v.phase),el('p','教师步行 '+v.teacherMetres+'m，经过 '+v.doors+'个门；学生验算路线 '+v.learnerMetres+'m，'+v.learnerFrames+'段，'+(v.learnerArrived?'已抵达':'尚未抵达')),el('p','实际工作 '+v.intervals+'/24 段；已付 '+v.paid+' 联邦币；学校余额 '+v.school+' 联邦币'));
  if(v.graded!==null)root.append(el('p','课业分数 '+v.graded+(v.graduated?'，考核已通过（非正式许可证）':'')));
  if(v.next===null){root.append(el('p','本独立班次完成'));return}
  const trigger=(name,choice)=>{const b=el('button',name);b.type='button';b.style.cssText='display:block;margin:8px 0;white-space:normal;max-width:100%;min-height:40px';b.onclick=()=>{
   if(frame!==screen||frame.campus!==selected||pending||!visible())return;
   const body={action:v.next,requestId:crypto.randomUUID()};if(choice)body.selection=choice;
   request(body);
  };root.append(b)};
  if(v.question){root.append(el('p',v.question.title));v.question.choices.forEach((choice,i)=>trigger(choice,'answer-'+i))}
  else trigger(labels[v.next]??v.next);
 }
 async function request(body){
  if(!visible()||(selected!==4&&!expanded())||pending?.write||body&&pending)return;
  pending?.controller.abort();
  const job=pending={campus:selected,write:!!body,controller:new AbortController()};
  render();
  try{
   const response=await globalThis.fetch(schools[job.campus].path,{
    credentials:'same-origin',cache:'no-store',redirect:'error',signal:job.controller.signal,
    method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{})
   });
   if(!current(job))return;
   if(!response.ok||(job.campus!==4&&response.headers.get('X-Xile-Campus-Index')!==String(job.campus)))throw Error('unavailable');
   const {pilot:v}=await response.json();
   if(!current(job))return;
   if(!verifiedSchool(v,job.campus))throw Error('unverified');
   pending=null;render(v);
  }catch{
   if(current(job)){
    pending=null;
    render({reason:body?'操作结果未确认，请重新核对当前职业培训校区。':'当前职业培训校区未开放或权限待核验。'});
   }
  }finally{
   if(pending===job){pending=null;screen=null;root.replaceChildren()}
  }
 }
 function pause(){
  suspended=true;screen=null;pending?.controller.abort();pending=null;root.replaceChildren();
 }
 function resume(){
  if(document.hidden||!suspended)return;
  suspended=false;request();
 }
 function remove(){
  if(lifetime.signal.aborted)return;
  pause();lifetime.abort();if(mounts.get(container)===remove)mounts.delete(container);root.remove();
 }
 mounts.set(container,remove);
 root.closest('dialog')?.addEventListener('close',remove,events);
 document.addEventListener('visibilitychange',()=>document.hidden?pause():resume(),events);
 window.addEventListener('pagehide',pause,events);
 window.addEventListener('pageshow',event=>{if(event.persisted)resume()},events);
 request();return Object.freeze({root,remove});
}
