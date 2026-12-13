const el=id=>document.getElementById(id);
const make=(name,text)=>{const x=document.createElement(name);x.textContent=text;return x};
const api='/api/world/mediation-desk',dialog=document.querySelector('dialog');
const stamp=t=>new Date(t+28800000).toISOString().slice(0,19).replace('T',' ');
const title={inbox:'待我答复',ready:'可发起',sent:'等对方',done:'回执'};
const hints={inbox:'请先核对物品与交接时间。',ready:'最近 48 次送领操作中，最多列出 24 笔已完成的交接。',sent:'对方答复前可以撤回。',done:'查看双方最近发起的记录，各取最近 32 笔中的回执。'};
const states={ask:'待答复',ready:'交接已完成',agree:'双方已确认',decline:'未达成一致',withdraw:'已撤回'};
const verbs={ask:'发起核对',agree:'确认交接',decline:'拒绝确认',withdraw:'撤回申请'};
const impact={ask:'你认可这笔交接并请对方核对。对方可确认或拒绝。',agree:'你认可这笔交接，双方将各自收到确认记录。',decline:'双方将看到「未达成一致」。物品不会退回。',withdraw:'双方将看到「已撤回」。这笔交接不能再次发起核对。'};
const recipe={bookmark:'银杏书签',postcard:'石桥明信片',sketchbook:'街景速写本'};
const group=r=>r.status==='ask'?(r.initiated?'sent':'inbox'):r.status==='ready'?'ready':'done';
const titleOf=r=>(r.outgoing?'我赠出的':'我收到的')+recipe[r.recipe];
const code=r=>'物品 '+r.item.slice(0,8).toUpperCase()+' · 交接版次 '+r.revision;
const info=r=>titleOf(r)+'，'+code(r);
const msg=(s,bad=false)=>{el('status').className=bad?'bad':'';el('status').textContent=s};
let view,tab,round=0,pending,controller;
function render(){
 const rows=view.records;
 const count=t=>rows.filter(x=>group(x)===t).length;
 if(!tab)tab=['inbox','ready','sent','done'].find(count)||'ready';
 for(const b of document.querySelectorAll('[data-tab]')){
   const key=b.dataset.tab;b.textContent=title[key]+' · '+count(key);b.setAttribute('aria-pressed',String(tab===key));
 }
 const list=el('list');list.replaceChildren();el('hint').textContent=hints[tab];
 const visible=rows.filter(r=>group(r)===tab).sort((a,b)=>(b.closed??b.opened??b.handover)-(a.closed??a.opened??a.handover));
 if(!visible.length)list.append(make('p',({inbox:'暂时没有新申请。',ready:'暂无可核对的交接。赠礼被领取后，双方都能发起。',sent:'没有等待答复的申请。',done:'还没有回执。'})[tab]));
 if((tab==='inbox'||tab==='sent')&&visible.length>=32)el('hint').textContent+=' 待办较多时先列最早 32 笔，办理后刷新。';
 for(const r of visible){
   const card=document.createElement('article');
   card.append(make('b',states[r.status]),make('h2',titleOf(r)),make('p',code(r)),make('p','交接　'+stamp(r.handover)));
   if(r.opened)card.append(make('p',(r.initiated?'我发起':'对方发起')+'　'+stamp(r.opened)));
   if(r.closed)card.append(make('p','办结　'+stamp(r.closed)));
   const actions={inbox:['agree','decline'],ready:['ask'],sent:['withdraw'],done:[]}[tab];
   for(const action of actions){
     const b=make('button',verbs[action]);b.dataset.action=action;
     if(action==='agree'||action==='ask')b.className='primary';
     b.onclick=()=>{
       dialog.returnValue='';el('question').textContent=verbs[action]+'？';el('impact').textContent=impact[action];
       el('summary').textContent=info(r)+'，交接于 '+stamp(r.handover)+'（世界时间）。';
       pending={item:r.item,revision:r.revision,session:view.session,action,requestId:crypto.randomUUID()};
       dialog.showModal();
     };
     card.append(b);
   }
   list.append(card);
 }
}
function clear(){
 controller?.abort();round++;pending=null;view=null;el('desk').hidden=el('login').hidden=true;el('list').replaceChildren();
 if(dialog.open)dialog.close();el('summary').textContent='';
}
async function load(body){
 clear();const task=round;
 controller=new AbortController();const signal=controller.signal;
 el('refresh').disabled=true;msg(body?'正在提交…':'正在核对手作记录…');
 let note='',bad=false;
 try{
   const send=async b=>{
     const response=await fetch(api,{signal:AbortSignal.any([signal,AbortSignal.timeout(11000)]),cache:'no-store',credentials:'same-origin',redirect:'error',
       ...(b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:{})});
     const data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'未能核实，请刷新。');return data;
   };
   if(body){
     try{await send(body);tab=body.action==='ask'?'sent':'done';note='已记录。'}
     catch(e){bad=true;note=(e.message?.match(/[\u4e00-\u9fa5]/)?e.message:'未确认是否成功，请刷新核对。')+' '}
   }
   const data=await send();if(task!==round)return;
   if(!data.authenticated){el('login').hidden=false;msg('登录后只显示你参与的交接。');return}
   view=data;render();el('desk').hidden=false;msg(note+'世界时间 '+stamp(data.worldMs)+'（UTC+8）',bad);
 }catch{if(task===round)msg(note+'暂时无法读取，请刷新。',true)}
 finally{if(task===round)el('refresh').disabled=false}
}
dialog.onclose=()=>{const b=pending;pending=null;el('summary').textContent='';if(b&&dialog.returnValue==='yes')load(b)};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;render()};
el('refresh').onclick=()=>load();
window.addEventListener('pagehide',()=>{clear();msg('正在重新核对…')});
window.addEventListener('pageshow',e=>{if(e.persisted){tab=null;load()}});
load();
