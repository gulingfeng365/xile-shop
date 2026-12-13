'use strict';
(()=>{
 const $=id=>document.getElementById(id),url='/api/world/neighborhood-diary';
 const link={bank:'/bank',shop:'/shop',reading:'/reading',archive:'/archive'};
 const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
 const fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const time=x=>fmt.format(x),span=r=>time(r.starts)+' 至 '+time(r.ends).split(' ').at(-1);
 const label={help:'见面讨论',promise:'约定',note:'留言',cancel:'取消约定'};
 let data=null,busy=false,retry=null,uid=new URLSearchParams(location.search).get('uid');
 if(!/^NPC-\d{3}$/.test(uid)||uid<'NPC-001'||uid>'NPC-150')uid=null;
 function lock(on){
  busy=on;
  document.querySelectorAll('button,select').forEach(e=>e.disabled=on||!!retry&&!['again','verify'].includes(e.id));
  $('retry').hidden=!retry;
 }
 function person(id){return data.people.find(p=>p.uid===id)}
 function roster(){
  const where=$('filter').value,rows=data.people.filter(p=>!where||p.place===where);
  const select=$('people');select.replaceChildren();
  if(!rows.some(p=>p.uid===uid))select.append(new Option('选择一位街坊',''));
  for(const p of rows)select.append(new Option((p.starts<=data.worldMs?'现在':'稍后')+' · '+p.name+' · '+p.uid,p.uid));
  select.value=rows.some(p=>p.uid===uid)?uid:'';
  $('available').textContent=rows.filter(p=>p.starts<=data.worldMs).length+' 人正在这里，另有 '+rows.filter(p=>p.starts>data.worldMs).length+' 人稍后来。';
 }
 function showHistory(id,rows){
  const root=$(id);root.replaceChildren();
  if(!data.authenticated){root.append(node('p','登录后查看自己的记录。'));return}
  if(!rows.length)root.append(node('p','还没有往来。'));
  for(const r of rows){
   const item=node('article');
   item.append(node('strong',person(r.uid).name+' · '+data.places[r.place]+' · '+r.topic),
    node('p',time(r.at)+'　'+label[r.verb]),node('p',r.feedback));
   if(r.verb==='promise')item.append(node('small','相约时段：'+span(r)));
   root.append(item);
  }
 }
 function action(text,verb,choice){
  const b=node('button',text);b.dataset.verb=verb;
  if(verb==='promise'||verb==='help')b.className='solid';
  b.onclick=()=>save({viewer:data.viewer,uid,starts:data.selected.starts,action:verb,choice,requestId:crypto.randomUUID()});
  $('actions').append(b);
 }
 function paint(){
  const p=data.selected;uid=p.uid;
  const live=p.starts<=data.worldMs,r=data.current,choices=data.task.slice(2);
  $('app').hidden=false;$('clock').textContent='街区时间　'+time(data.worldMs);
  const old=$('filter').value;$('filter').replaceChildren(new Option('全部场所',''));
  for(const [k,v] of Object.entries(data.places))$('filter').append(new Option(v,k));
  if(old===p.place)$('filter').value=old;
  roster();$('venue').href=link[p.place];$('venue').textContent='去'+data.places[p.place]+' ↗';
  $('stamp').textContent=(live?'现在 · ':'下次 · ')+data.places[p.place];$('code').textContent=uid;
  $('person').textContent=p.name+' · '+p.interest;
  $('topic').textContent=span(p)+'　'+data.task[0];
  const m=data.memory;
  $('memory').textContent=m&&m.at!==r?.at?'还记得吗？'+time(m.at)+'，咱们在'+data.places[m.place]+'一起聊过「'+m.topic+'」。':'';
  $('question').textContent=data.task[1];
  $('state').textContent='';$('actions').replaceChildren();
  if(!data.authenticated){
   const a=node('a','登录后再约 ↗');a.href='/account#desk';$('actions').append(a);
  }else if(r&&r.verb!=='promise')$('state').textContent=r.feedback;
  else if(live){
   $('state').textContent=r?'约定时间到了。选个主意和对方聊聊。':'选个主意，当面聊聊。';
   choices.forEach((text,i)=>action(text,'help',i));
  }else if(r){
   $('state').textContent='已约好。到时刷新，回来赴约。';action('取消约定','cancel');
  }else{
   action('约好当面聊','promise');
   $('state').textContent='也可以直接留言，留言后这次就不再约见。';
   choices.forEach((text,i)=>action('留言：'+text,'note',i));
  }
  $('promises').hidden=!data.meetings.length;$('upcoming').replaceChildren();
  for(const meeting of data.meetings){
   const b=node('button',person(meeting.uid).name+' · '+data.places[meeting.place]+' · '+(meeting.starts<=data.worldMs?'可赴约':time(meeting.starts)));
   b.onclick=()=>load(meeting.uid,true);$('upcoming').append(b);
  }
  showHistory('specific',data.history);showHistory('recent',data.recent);
 }
 async function fetchData(q,payload){
  const res=await fetch(url+q,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000),...(payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})});
  const x=await res.json();if(!res.ok||!x.ok)throw Object.assign(new Error(x.error||'暂时无法读取。'),{status:res.status});return x;
 }
 async function read(which,text=''){
  $('app').hidden=true;$('status').textContent='正在核对约簿…';data=null;
  try{data=await fetchData(which?'?uid='+encodeURIComponent(which):'');paint();$('status').textContent=text}
  catch{data=null;$('app').hidden=true;$('status').textContent=text+' 暂时无法取回记录，请刷新。'}
 }
 async function load(which,center=false){
  if(busy)return;retry=null;lock(true);
  try{await read(which);if(center&&data)$('card').scrollIntoView({block:'center'})}finally{lock(false)}
 }
 async function save(payload){
  if(busy||!data)return;
  lock(true);$('status').textContent='正在保存…';
  try{
   const x=await fetchData('',payload);retry=null;
   await read(uid,(x.replayed?'已核对原记录。':'')+x.event.feedback);
  }catch(e){
   if(e.status>=400&&e.status<500){retry=null;await read(uid,e.message)}
   else{retry=payload;$('status').textContent='未收到回执。可重试原操作或只查记录。'}
  }finally{lock(false);$('status').scrollIntoView({block:'nearest'})}
 }
 $('people').onchange=e=>{if(e.target.value)load(e.target.value)};
 $('filter').onchange=()=>{roster();const first=$('people').querySelector('option:not([value=""])');if(first&&first.value!==uid)load(first.value)};
 $('refresh').onclick=$('verify').onclick=()=>load(uid);
 $('again').onclick=()=>{if(retry)save(retry)};
 addEventListener('pagehide',()=>{$('app').hidden=true;data=null});
 addEventListener('pageshow',e=>{if(e.persisted)load(uid)});load(uid);
})();
