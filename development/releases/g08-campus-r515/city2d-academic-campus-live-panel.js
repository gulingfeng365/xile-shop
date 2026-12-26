// Protected campus rehearsal; select six independent stores by exact index.
const names=['幼儿园','小学','初中','高中','职业培训','研究院'];
const labels={'teacher-start':'教师从家出发','teacher-step':'教师继续步行','teacher-wait':'等待合法上班时间',
 'teacher-checkin':'教师签到','learner-route':'学生按地图真实计算分步抵达','hold-shift':'学校预留本班工资','advance-work':'确认十分钟实际工作',
 'settle-wage':'结算本班工资','begin':'开课','lesson':'记录教师授课','attend':'确认完整出勤','mark':'批改','practice':'实习实践','graduate':'申请毕业考核'};
export function mountCampusTeamPanel(container,{isActive=()=>false}={}){
 if(!isActive()||!document.querySelector('[data-world63-pop-campus-team="1"]'))return;
 const root=document.createElement('section');root.setAttribute('aria-label','六校区教学和工资独立试点');root.style.cssText='padding:10px;border:1px solid #8198bf;border-radius:8px;margin:8px 0;max-width:100%;overflow-wrap:anywhere';
 container.append(root);let selected=Number(sessionStorage.getItem('campus-team-choice')??0)||0,busy=false;
 const path=()=>'/api/world/world63/pop-campus-team?campus='+selected;
 const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
 async function read(){let r=await globalThis.fetch(path(),{headers:{'X-Xile-Map-Mode':'national-63'},credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('未开放或无授权');return (await r.json()).pilot}
 function render(v){
  root.replaceChildren(el('h3','六校区教学和薪资（独立合成人物）'));
  const select=el('select');select.setAttribute('aria-label','选择独立学校');names.forEach((name,i)=>{const o=el('option',name);o.value=i;select.append(o)});select.value=selected;select.disabled=busy;
  select.onchange=()=>{selected=Number(select.value);sessionStorage.setItem('campus-team-choice',String(selected));refresh()};root.append(select);
  if(!v?.ok){root.append(el('p',v?.reason??'读取中'));return}
  root.append(el('p',v.title+'｜课程 '+v.minutes+'分钟｜阶段 '+v.phase),el('p','教师步行 '+v.teacherMetres+'m，经过 '+v.doors+'个门；学生验算路线 '+v.learnerMetres+'m，'+v.learnerFrames+'段，'+(v.learnerArrived?'已抵达':'尚未抵达')),el('p','实际工作 '+v.intervals+'/24 段；已付 '+v.paid+' 联邦币；学校余额 '+v.school+' 联邦币'));
  if(v.graded!==null)root.append(el('p','课业分数 '+v.graded+(v.graduated?'，考核已通过（非正式许可证）':'')));
  if(!v.next){root.append(el('p','本独立班次完成'));return}
  const trigger=(name,choice)=>{const b=el('button',name);b.type='button';b.disabled=busy;b.style.cssText='display:block;margin:8px 0;white-space:normal;max-width:100%;min-height:40px';b.onclick=()=>command(v.next,choice);root.append(b)};
  if(v.question){root.append(el('p',v.question.title));v.question.choices.forEach((choice,i)=>trigger(choice,'answer-'+i))}
  else trigger(labels[v.next]??v.next);
 }
 async function refresh(){try{render(await read())}catch(e){render({reason:e.message})}}
 async function command(action,selection){if(busy||!isActive())return;busy=true;root.querySelectorAll('button,select').forEach(x=>x.disabled=true);
  try{const body={action,requestId:crypto.randomUUID()};if(selection)body.selection=selection;const r=await globalThis.fetch(path(),{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},credentials:'same-origin',body:JSON.stringify(body)});
   if(!r.ok)throw Error('操作被拒绝');const v=(await r.json()).pilot;if(!v?.ok)throw Error(v?.reason??'操作未完成');busy=false;render(v);
  }catch(e){busy=false;await refresh();root.append(el('p',e.message))}}
 refresh();return root;
}

