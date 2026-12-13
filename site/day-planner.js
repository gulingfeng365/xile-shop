(() => {
'use strict';
const $=id=>document.getElementById(id);
const node=(tag,label)=>{const n=document.createElement(tag);n.textContent=label;return n};
const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
let state=null,draft=[],edit=[],dirty=false,pending=null,busy=false;
const report=(message,error=false,slot=$('notice'))=>{slot.textContent=message;slot.classList.toggle('error',error)};
const item=id=>state.catalog.find(x=>x.id===id);
const current=()=>state?.plan&&state.plan.mode!=='closed'?state.plan:null;
function status(on){
 busy=on;
 for(const n of document.querySelectorAll('button,textarea'))n.disabled=on;
 if(!on){
  $('save').disabled=!state?.authenticated||(!current()&&!draft.length);
  document.querySelectorAll('[data-boundary]').forEach(b=>b.disabled=true);
 }
}
// Local vocabulary only. No original sentences ever leave this tab.
const vocab=[
 ['borrow',/去?(?:图书馆|阅览室)?借(?:一本|本)?书|借阅(?:全本|一本书|图书)?|图书馆|阅览室/g],
 ['stock',/超市理货|上架|补货|理货|摆货/g],
 ['study',/上(?:一节)?课|生活课|去学校|学习|答题/g],
 ['join',/报名(?:参加)?(?:街坊)?活动|参加(?:街坊)?活动|报个名/g],
 ['transit',/订票|约车票|预留(?:交通)?(?:座位|车票)|预订(?:座位|车票)|订个座/g]
];
function parse(){
 const raw=$('sentence').value.normalize('NFKC').trim();
 const parts=raw.split(/[,。;、\n！!]|然后|接着|最后|之后|再去|再到/).map(s=>s.trim()).filter(Boolean);
 const found=[];let uncertain=0;
 for(const p of parts){
  if(/不|没|别|取消|撤|拒绝|改天|略过|无需|不要|避免|[?？]|或者|还是|如果|明天|后天|下周/.test(p)){uncertain++;continue}
  const hits=[];
  for(const [id,re] of vocab)for(const m of p.matchAll(re))hits.push({id,index:m.index,token:m[0]});
  if(!hits.length){uncertain++;continue}
  let rest=p;
  for(const h of hits.sort((a,b)=>a.index-b.index)){
    if(!found.includes(h.id))found.push(h.id);
    rest=rest.replace(h.token,'')
  }
  if(rest.replace(/今天|想要|帮我|我|请|先去|先|再|去|到|和|一起|一下|吧|各|要|\s/g,''))uncertain++
 }
 if(found.length)draft=found;
 report(found.length?uncertain?'只列出识别到的事项，有些字句或条件没有采用。请逐项确认。':'草稿已生成，检查后再保存。':'没有识别到明确事项，原草稿未改。',!!uncertain||!found.length,$('recognized'));
 render();
}
function rows(steps,done=[],readOnly=false){
 const frag=document.createDocumentFragment();
 for(const d of done){
  const li=node('li',''),label=node('div','');
  label.append(node('strong',item(d.step).title),node('small',d.status==='verified'?'已核对 · '+stamp(d.worldMs):'已略过 · 未完成'));
  li.append(label);frag.append(li)
 }
 steps.forEach((id,i)=>{
   const li=node('li',''),label=item(id).title;li.dataset.step=id;
   li.append(node('strong',String(done.length+i+1).padStart(2,'0')+'　'+label));
   if(!readOnly){
    const controls=node('div','');controls.className='controls';
    const move=(offset,text,desc)=>{
      const b=node('button',text);b.setAttribute('aria-label',desc+label);
      const dest=i+offset;
      if(dest<0||dest>=steps.length)b.dataset.boundary='1';
      b.onclick=()=>{
        if(busy||b.dataset.boundary)return;
        if(offset===0)steps.splice(i,1);
        else [steps[i],steps[dest]]=[steps[dest],steps[i]];
        if(current())dirty=steps.join()!==current().remaining.join();
        render()
      };
      controls.append(b)
    };
    if(steps.length>1){move(-1,'↑','提前');move(1,'↓','推后')}
    if(!current())move(0,'×','移除');
    li.append(controls)
   }
   frag.append(li)
 });
 return frag
}
function render(){
 if(!state)return;
 $('clock').textContent=stamp(state.worldMs)+' · 世界时间 UTC+8';
 $('login').hidden=state.authenticated;
 const plan=current(),steps=plan?edit:draft;
 $('draft').hidden=!!plan;$('current').hidden=!plan;$('board').hidden=false;
 $('title').textContent=plan?'我的步骤':'待确认';
 $('save').textContent=plan?'保存新顺序':'确认并保存日程';
 $('save').hidden=!!plan&&!dirty;
 if(plan){
  const paused=plan.mode==='paused',v=item(plan.remaining[0]);
  $('headline').textContent=stamp(plan.started)+' 开始 · '+(paused?'已中断':'进行中');
  $('next').textContent=dirty?'顺序待保存':v.title;
  $('tip').textContent=dirty?'保存后再办理，刷新可放弃调整。':v.tip;
  $('go').href=v.href;
  for(const key of ['go','verify','skip','how'])$(key).hidden=paused||dirty;
  $('pause').textContent=paused?'继续日程':'暂时中断';$('pause').hidden=dirty
 }else{
  const buttons=state.catalog.map(v=>{
    const b=node('button',v.title);b.dataset.id=v.id;b.setAttribute('aria-pressed',String(draft.includes(v.id)));
    b.onclick=()=>{if(busy)return;draft=draft.includes(v.id)?draft.filter(id=>id!==v.id):[...draft,v.id];render()};return b
  });
  $('options').replaceChildren(...buttons)
 }
 $('steps').replaceChildren(rows(steps,plan?.processed||[]));
 if(!steps.length)$('steps').append(node('li','选好事项后，可以用箭头调整顺序。'));
 const history=plan?state.history:[state.plan,...state.history].filter(Boolean);
 $('archive').hidden=!history.length;
 $('history').replaceChildren(...history.map(h=>{
   const details=node('details',''),body=node('ol',''),verified=h.processed.filter(s=>s.status==='verified').length;
   details.append(node('summary',stamp(h.started)+' · 已核对 '+verified+' / '+h.processed.length));
   body.append(rows([],h.processed,true));details.append(body);return details
 }));
 status(busy)
}
async function api(cmd){
 const response=await fetch('/api/world/day-planner',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000),
   ...(cmd?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(cmd)}:{})});
 const json=await response.json();
 if(!response.ok||!json.ok)throw Object.assign(new Error(json.error||'暂不可用。'),{status:response.status});
 return json
}
function clear(){
 state=null;draft=[];edit=[];pending=null;dirty=false;
 $('sentence').value='';$('clock').textContent='';report('',false,$('recognized'));
 for(const id of ['draft','current','board','archive','login'])$(id).hidden=true;
 for(const id of ['history','steps','options'])$(id).replaceChildren()
}
async function load(){
 const data=await api();
 if(state?.actorRef!==data.actorRef)clear();
 state=data;edit=[...(current()?.remaining||[])];dirty=false;
 if(current()){draft=[];$('sentence').value='';report('',false,$('recognized'))}
 render()
}
async function refresh(){
 if(busy)return;
 status(true);
 try{await load();report('')}
 catch{clear();report('日程读取失败，请稍后刷新。',true)}
 finally{status(false)}
}
async function act(action){
 if(busy||!state?.authenticated)return;
 const actorRef=state.actorRef,rev=state.plan?.rev||0;
 const fields={action,actorRef,rev,...(action==='create'?{steps:draft}:action==='reorder'?{steps:edit}:{})};
 const sig=JSON.stringify(fields);
 if(pending?.sig!==sig)pending={sig,requestId:crypto.randomUUID()};
 status(true);
 let committed=false;
 try{
  const result=await api({...fields,requestId:pending.requestId});pending=null;committed=true;
  await load();
  if(state.actorRef!==actorRef)return report('账号已更换，请查看当前日程。',true);
  const copy={create:'日程已保存。',reorder:'顺序已更新。',pause:'日程已中断，进度保留。',resume:'可以接着办了。',verify:'已核对办理记录。',skip:'这一步已略过，不计作完成。'};
  report(result.replayed?'原操作已保存，没有重复记入。':copy[action]);
  if(!current()&&state.history)$('history').querySelector('details')?.setAttribute('open','');
 }catch(e){
  if(e.status===401||e.status===409){try{await load()}catch{clear()}}
  if(committed){clear();report('已保存，请刷新读取最新状态。',true)}
  else report(e.status?e.message:'暂未收到确认，保持原操作重试即可。',true)
 }finally{status(false)}
}
$('parse').onclick=parse;$('reset').onclick=()=>{draft=[];$('sentence').value='';report('',false,$('recognized'));render()};
$('reload').onclick=refresh;$('save').onclick=()=>act(current()?'reorder':'create');
$('pause').onclick=()=>act(current()?.mode==='paused'?'resume':'pause');
$('verify').onclick=()=>act('verify');
$('skip').onclick=()=>{if(confirm('略过这一步？将记录为未完成。'))act('skip')};
window.addEventListener('pagehide',clear);window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
})();
