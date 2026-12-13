// Only the study service owns enrollment, exercise order, grading and saved progress.
const $=id=>document.getElementById(id),endpoint='/api/world/study';
let data=null,busy=false,sequence=0,controller=null;
const pending=new Map();
const txt=(id,value)=>$(id).textContent=value;
const show=(id,on)=>$(id).hidden=!on;
const present=s=>typeof s==='string'&&!!s.trim()&&s.length<=2000;
const millis=n=>Number.isSafeInteger(n)&&n>=0&&n<=253402271999999;
function valid(r){
  const c=r?.course,p=r?.progress,q=r?.exercise;
  if(r?.ok!==true||typeof r.authenticated!=='boolean'||!millis(r.worldMs)||c?.id!=='street-101'||
     !present(c.title)||!present(c.description)||!Array.isArray(c.units)||c.units.length!==c.unitCount||
     !c.unitCount||c.unitCount>50||!c.units.every(u=>present(u?.id)&&present(u.title)))return false;
  if(p===null)return q===null;
  if(!r.authenticated||!millis(p?.enrolledAt)||!Number.isInteger(p.done)||p.done<0||p.done>c.unitCount||
     !millis(p.durationMs)||p.enrolledAt>r.worldMs||p.durationMs!==(p.completedAt??r.worldMs)-p.enrolledAt)return false;
  if(p.done===c.unitCount)return q===null&&millis(p.completedAt)&&p.completedAt<=r.worldMs;
  return p.completedAt===null&&q?.id===c.units[p.done].id&&present(q.title)&&present(q.reading)&&present(q.prompt)&&
    Array.isArray(q.options)&&q.options.length===3&&new Set(q.options.map(v=>v?.id)).size===3&&
    q.options.every(v=>/^[abc]$/.test(v?.id)&&present(v?.label))
}
function stamp(ms){
  // This game uses a fixed UTC+08 day, independent of the player's device zone.
  return new Date(ms+28800000).toISOString().slice(0,19).replace('T',' ')
}
function elapsed(ms){
  const s=Math.floor(ms/1000),parts=[
    [Math.floor(s/86400),'天'],[Math.floor(s/3600)%24,'小时'],[Math.floor(s/60)%60,'分'],[s%60,'秒']
  ];
  return parts.filter(([v])=>v>0).map(([v,k])=>v+k).join('')||'不足 1 秒'
}
function status(msg='',error=false){
  txt('status',msg);$('status').dataset.error=String(error);show('status',!!msg)
}
function note(text='',kind=''){
  txt('feedback',text);$('feedback').dataset.kind=kind;show('feedback',!!text)
}
function lock(b){
  busy=b;$('workspace').setAttribute('aria-busy',String(b));
  for(let id of ['enroll','problem','reload'])$(id).disabled=b;
  $('answer').disabled=b||!document.querySelector('input[name=option]:checked')
}
function clear(){
  data=null;document.body.classList.remove('active');
  for(let id of ['progress','lesson','directory','complete','record','login','enroll','badge'])show(id,false);
  for(let id of ['lessonTitle','prompt','reading','enrolledAt','completedAt','duration','step','fraction','badge','intro'])txt(id,'');
  txt('count','街区课堂');txt('title','银杏中学课堂');
  $('options').replaceChildren();$('units').replaceChildren();note()
}
function render(r,feedback=null){
  clear();data=r;
  const {authenticated:member,course:c,progress:p,exercise:q}=r,done=p?.done===c.unitCount;
  document.body.classList.toggle('active',!!q);
  txt('title',c.title);txt('intro',c.description);txt('count','街区课堂 · '+c.unitCount+' 节');
  show('badge',true);txt('badge',!p?'开放报名':done?'已结课':'学习中');
  show('progress',!!p);show('record',!!p);show('lesson',!!q);show('complete',done);show('directory',!q);
  show('enroll',member&&!p);show('login',!member);
  txt('reload',member?'刷新进度':'登录后刷新');
  status(member?'':'登录后可以报名，学习进度会保存在你的账户里。');
  if(feedback&&member)note(feedback.feedback,feedback.correct===false?'incorrect':'success');
  if(p){
    txt('step',done?'全部完成':'第 '+(p.done+1)+' 节');txt('fraction','已完成 '+p.done+' / '+c.unitCount);
    $('bar').max=c.unitCount;$('bar').value=p.done;
    txt('enrolledAt','报名：'+stamp(p.enrolledAt)+'（街区时间 UTC+8）');
    if(done)txt('completedAt','结课：'+stamp(p.completedAt)+'（UTC+8）');
    txt('duration','报名至'+(done?'结课':'上次读取')+'经过 '+elapsed(p.durationMs)+' 街区时间，含离线时段。')
  }
  if(!q){
    for(const [i,u] of c.units.entries()){
      const li=document.createElement('li'),index=document.createElement('span'),label=document.createElement('span');
      if(done)li.className='done';
      index.textContent=done?'✓':String(i+1).padStart(2,'0');label.textContent=u.title;
      li.append(index,label);$('units').append(li)
    }
  }else{
    txt('lessonTitle',q.title);txt('reading',q.reading);txt('prompt',q.prompt);
    for(const option of q.options){
      const radio=document.createElement('input'),label=document.createElement('label'),text=document.createElement('span');
      radio.type='radio';radio.name='option';radio.value=option.id;radio.required=true;text.textContent=option.label;
      label.append(radio,text);$('options').append(label)
    }
    txt('answer',feedback?.correct===false?'再次提交':'提交答案')
  }
}
async function request(payload){
  const ctrl=new AbortController();controller=ctrl;
  const timeout=setTimeout(()=>ctrl.abort(),12000);
  try{
    const response=await fetch(endpoint,{method:payload?'POST':'GET',mode:'same-origin',credentials:'same-origin',
      cache:'no-store',redirect:'error',signal:ctrl.signal,
      headers:payload?{Accept:'application/json','Content-Type':'application/json'}:{Accept:'application/json'},
      body:payload?JSON.stringify(payload):undefined});
    if(!response.ok)throw {code:response.status,wait:Number(response.headers.get('retry-after'))};
    if(!response.headers.get('content-type')?.includes('application/json'))throw Error('not_json');
    return await response.json()
  }finally{clearTimeout(timeout);if(controller===ctrl)controller=null}
}
async function load(feedback=null,notice=''){
  const id=++sequence;controller?.abort();lock(true);
  status('正在读取课程与进度…');
  try{
    const r=await request();
    if(id!==sequence)return;
    if(!valid(r))throw Error('bad_state');
    render(r,feedback);
    if(notice)status(notice,true);
    if(feedback){
      const target=r.exercise?$('lessonTitle'):$('completeTitle');
      target.focus({preventScroll:true});
      if($('workspace').getBoundingClientRect().top<0)$('workspace').scrollIntoView({block:'start'})
    }
  }catch{
    if(id!==sequence)return;
    clear();txt('reload','重新读取课程');
    status((feedback?'服务器已接收上次提交。':'')+'暂时无法读取课程，请稍后重试。',true)
  }finally{if(id===sequence)lock(false)}
}
async function submit(op){
  if(busy||!data?.authenticated)return;
  if(!window.crypto?.randomUUID){status('请通过 HTTPS 打开本站后再提交。',true);return}
  const id=++sequence,key=JSON.stringify(op);
  if(!pending.has(key))pending.set(key,crypto.randomUUID());
  lock(true);note();status(op.action==='answer'?'正在提交答案…':'正在报名…');
  try{
    const result=await request({...op,requestId:pending.get(key)});
    if(id!==sequence)return;
    if(result?.ok!==true||!present(result.feedback)||(op.action==='answer'?typeof result.correct!=='boolean':result.correct!==null))throw Error('bad_receipt');
    pending.delete(key);
    await load(result)
  }catch(err){
    if(id!==sequence)return;
    if(err.code===401||err.code===409){
      pending.clear();clear();
      await load(null,err.code===401?'登录已过期，请重新登录。':'课程进度有变化，已重新读取。');return
    }
    const wait=Number.isInteger(err.wait)&&err.wait>0&&err.wait<=60?err.wait+' 秒后':'稍后';
    status(({400:'请检查选项或刷新课程。',403:'当前无法提交，请从本站重新进入课堂。',429:'提交太频繁，请'+wait+'再试。'})[err.code]||
      '暂时无法确认提交结果。可刷新进度或重试相同内容。',true)
  }finally{if(id===sequence)lock(false)}
}
$('enroll').onclick=()=>{if(data?.progress===null)submit({action:'enroll'})};
$('exercise').onchange=()=>{if(!busy)lock(false)};
$('exercise').onsubmit=e=>{
  e.preventDefault();
  const q=data?.exercise,v=document.querySelector('input[name=option]:checked')?.value;
  if(q?.options.some(o=>o.id===v))submit({action:'answer',exerciseId:q.id,optionId:v})
};
$('reload').onclick=()=>{if(!busy)load()};
addEventListener('pagehide',()=>{sequence++;controller?.abort();pending.clear();clear()});
addEventListener('pageshow',e=>{if(e.persisted)load()});
load()
