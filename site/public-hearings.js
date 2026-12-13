const el=id=>document.getElementById(id);
const make=(name,text)=>{const e=document.createElement(name);e.textContent=text;return e};
const api='/api/world/public-hearings',dialog=document.querySelector('dialog');
const stamp=t=>new Date(t+28800000).toISOString().slice(0,19).replace('T',' ');
const title={active:'进行中',archive:'闭会记录',invite:'发起听证'};
const empty={active:'目前没有正在进行的听证。',archive:'暂无闭会记录。',invite:'你采纳街坊答复后，可以在这里发起听证。'};
const pos={support:'认可方案',scope:'有范围疑问',cost:'关注成本'};
const basis={issue:'原建议反映的问题',reply:'街坊提交的方案',missing:'现有资料不足'};
const msg=(s,bad=false)=>{el('status').className=bad?'bad':'';el('status').textContent=s};
let view,catalog,tab='active',round=0,pending,controller;
function choose(label,options,value){
 const field=make('label',label),select=document.createElement('select');
 select.required=true;select.append(new Option('请选择',''));
 for(const [k,v] of Object.entries(options))select.append(new Option(v,k));
 select.value=value??'';field.append(select);return [field,select];
}
function review(heading,description,impact,payload){
 el('question').textContent=heading;el('summary').textContent=description;el('impact').textContent=impact;
 pending={...payload,session:view.session,requestId:crypto.randomUUID()};dialog.returnValue='';dialog.showModal();
}
function archive(card,r){
 card.append(make('strong','出席 '+r.attendance+' 人'));
 if(!r.tally){card.append(make('p',r.attendance?'少于 3 人，意见及待答明细不公开。':'没有人提交意见。'));return}
 const a=r.tally;
 if(a.support+a.scope+a.cost!==r.attendance||a.issue+a.reply+a.missing!==r.attendance||a.questions!==a.scope+a.cost)throw Error();
 const summary=make('div','');summary.className='summary';
 for(const [k,v] of Object.entries(pos)){
   const bar=document.createElement('progress');bar.max=r.attendance;bar.value=a[k];bar.setAttribute('aria-label',v+' '+a[k]+' 人');
   summary.append(make('span',v+' '+a[k]),bar);
 }
 card.append(summary,make('p','待答 '+a.questions+' 条（范围疑问与成本关注）。'),
  make('p','意见依据：原问题 '+a.issue+'、答复方案 '+a.reply+'、资料不足 '+a.missing+'。'));
}
function speak(card,r,description){
 if(!view.authenticated)return;
 if(r.mine?.revision===20){card.append(make('p','已达到本场允许的 20 次提交。'));return}
 const [f1,choice]=choose('我的意见',pos,r.mine?.position),[f2,source]=choose('判断依据',basis,r.mine?.basis);
 const form=document.createElement('form');form.className='speak';
 const button=make('button',r.mine?'修订意见':'提交意见');button.className='primary';
 const update=()=>button.disabled=!(choice.value&&source.value)||(choice.value===r.mine?.position&&source.value===r.mine?.basis);
 form.append(f1,f2,button);form.onchange=update;update();
 form.onsubmit=e=>{
   e.preventDefault();if(button.disabled)return;
   review(button.textContent+'？',description+'：'+pos[choice.value]+'。依据：'+basis[source.value]+'。',
     '闭会后只计入你最后提交的意见。',{action:'speak',meeting:r.id,position:choice.value,basis:source.value,prev:r.mine?.revision??0});
 };
 card.append(form);
}
function render(){
 const groups={active:view.meetings.filter(r=>!r.closed),archive:view.meetings.filter(r=>r.closed),invite:view.available};
 if(!view.authenticated&&tab==='invite')tab='active';
 const list=el('list');list.replaceChildren();
 for(const b of document.querySelectorAll('[data-tab]')){
   const k=b.dataset.tab;b.hidden=k==='invite'&&!view.authenticated;
   b.textContent=title[k]+' '+groups[k].length;b.setAttribute('aria-pressed',String(tab===k));
 }
 el('hint').textContent=tab==='invite'?'最近 40 笔办结工单，最多列出 16 个可发起议题。':'最近 32 场听证。出席以提交意见为准。';
 if(!groups[tab].length){
   const box=make('article','');box.append(make('p',empty[tab]));
   const link=make('a','查看城市建议 →');link.href='/city-notices';box.append(link);list.append(box);
 }
 for(const r of groups[tab]){
   const [domain,place,issue,...plans]=catalog[r.issue],description=place+' · '+plans[r.plan];
   const card=document.createElement('article'),aside=document.createElement('aside');
   aside.append(make('p','原建议：'+issue),make('strong','采纳方案：'+plans[r.plan]),make('time','采纳于 '+stamp(r.adopted)));
   card.append(make('b',domain),make('h2',place),aside);
   if(tab==='invite'){
     const b=make('button','发起听证');b.className='primary';b.onclick=()=>review('发起听证？',description,'即刻开始，持续一个游戏日。每笔建议只能发起一场。',{action:'open',ticket:r.ticket});card.append(b);
   }else{
     card.append(make('p','开始 '+stamp(r.opens)),make('p','截止 '+stamp(r.closes)));
     if(r.mine)card.append(make('p','我的意见：'+pos[r.mine.position]+' · '+basis[r.mine.basis]+'（第 '+r.mine.revision+' 版）'));
     if(r.closed)archive(card,r);else speak(card,r,description);
   }
   list.append(card);
 }
}
function clear(){
 controller?.abort();round++;pending=null;view=null;el('desk').hidden=el('login').hidden=true;el('list').replaceChildren();
 if(dialog.open)dialog.close();el('summary').textContent='';
}
async function load(body){
 clear();const task=round;controller=new AbortController();const signal=controller.signal;
 el('refresh').disabled=true;msg(body?'正在提交…':'正在查阅听证记录…');
 let note='',bad=false;
 try{
   const send=async (url,b)=>{
     const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(11000)]),cache:'no-store',credentials:url===api?'same-origin':'omit',redirect:'error',
       ...(b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:{})});
     const data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'未能核实，请刷新。');return data;
   };
   if(body){
     try{await send(api,body);if(task!==round)return;tab='active';note='已记录。'}
     catch(e){bad=true;note=(e.message?.match(/[\u4e00-\u9fa5]/)?e.message:'未确认是否成功，请刷新核对。')+' '}
   }
   if(!catalog)catalog=(await send('/api/world/city-notices')).catalogue;
   const data=await send(api);if(task!==round)return;
   view=data;render();el('login').hidden=data.authenticated;el('desk').hidden=false;msg(note+'世界时间 '+stamp(data.worldMs)+'（UTC+8）',bad);
 }catch{if(task===round)msg(note+'暂时无法读取，请刷新。',true)}
 finally{if(task===round)el('refresh').disabled=false}
}
dialog.onclose=()=>{const b=pending;pending=null;el('summary').textContent='';if(b&&dialog.returnValue==='yes')load(b)};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;render()};
el('refresh').onclick=()=>load();
window.addEventListener('pagehide',()=>{clear();msg('正在重新核对…')});
window.addEventListener('pageshow',e=>{if(e.persisted){tab='active';load()}});
load();
