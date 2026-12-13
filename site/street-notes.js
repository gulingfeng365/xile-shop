const api='/api/world/street-notes',el=id=>document.getElementById(id);
const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const stamp=t=>new Date(t+28800000).toISOString().slice(0,16).replace('T',' ');
const states={cancelled:'主持人已取消',upcoming:'尚未开始',running:'处于登记时段',elapsed:'登记时段已过'};
const finding={present:'亲历到访',relay:'公开转述',unknown:'未能确认',none:'无在场来源'};
const activity={study:'学习',shift:'工作',rest:'休息',trial:'试用建议',exchange:'交谈'};
const msg=(s,bad=false)=>{el('status').textContent=s;el('status').className=bad?'bad':''};
const name=uid=>data.people.find(p=>p.uid===uid)?.name||uid;
let data,task=0,abort;
const hide=()=>{el('answer').hidden=true;el('answer').replaceChildren()};
function clear(){
 abort?.abort();task++;data=null;hide();
 for(const id of ['desk','mine','login','ask','empty'])el(id).hidden=true;
 for(const p of document.querySelectorAll('#desk > .guest'))p.remove();for(const id of ['list','post','person'])el(id).replaceChildren();
}
function line(r){
 if(r.finding==='present')return '我当时确实在阅览室。至于读书会办没办，单凭这一点可说不准。';
 if(r.finding==='relay')return '我只能转述你给我看的快讯：上面登记了读书会。我没法替你确认现场。';
 if(r.finding==='unknown')return '日程上有这一趟，但还没有能核对的到访记录。我可不敢凭印象说。';
 return '那段时间我没排到阅览室，现场的情况我说不上来。';
}
function trace(r){
 return make('p',stamp(r.seen)+' · 阅览室 · '+activity[r.activity]+' · '+r.trace);
}
function archive(r){
 const card=document.createElement('article');
 card.append(make('b',stamp(r.saved)+' 核对 · '+finding[r.finding]),make('h2',name(r.npc)+' · 读书会'),
   make('p','快讯发布 '+stamp(r.published)),make('p','日历开始 '+stamp(r.starts)),make('p','核对时：'+states[r.calendar]));
 if(r.seen)card.append(trace(r));
 if(r.current!==r.calendar)card.append(make('strong','日历现况：'+states[r.current]));
 if(r.removed)card.append(make('strong','原快讯已于 '+stamp(r.removed)+' 撤回'));
 el('list').append(card);
}
function show(x,selected){
 data=x;el('desk').hidden=false;el('login').hidden=x.authenticated;el('mine').hidden=!x.authenticated;
 el('empty').hidden=!!x.news.length;
 const select=el('post');
 select.replaceChildren();el('person').replaceChildren();el('list').replaceChildren();
 if(!x.authenticated){
   for(const r of x.news){const p=make('p','读书会 '+stamp(r.starts)+' · '+states[r.current]);p.className='guest';el('desk').append(p)}
   return;
 }
 for(const r of x.news)select.append(new Option(stamp(r.starts)+' · 读书会',r.post));
 for(const p of x.people)el('person').append(new Option(p.name+' · '+p.uid,p.uid));
 if(selected&&x.news.some(n=>n.post===selected.post)){select.value=selected.post;el('person').value=selected.npc}
 el('ask').hidden=!x.news.length;
 for(const r of x.notes)archive(r);
 if(!x.notes.length)el('list').append(make('p','还没有查证卡。'));
}
function ask(x){
 const r=x.record,answer=el('answer'),btn=make('button','对照活动日历');
 answer.hidden=false;answer.replaceChildren(make('b',finding[r.finding]+' · '+name(r.npc)),make('h2',line(r)));
 if(r.seen)answer.append(trace(r));
 answer.append(make('p','快讯发布于 '+stamp(r.published)),btn);
 btn.onclick=()=>{
   const aside=document.createElement('aside');
   aside.append(make('strong','日历原记录：'+states[r.calendar]),make('p','银杏路阅览室 · '+stamp(r.starts)+' 至 '+stamp(r.ends)));
   if(!r.seen&&r.finding==='unknown')aside.append(make('p','只认已归档的街坊日程。游戏跨日后可回到街坊日程更新记录。'));
   const save=make('button','存入我的查证簿');save.className='primary';
   const body={action:'save',post:r.post,npc:r.npc,proof:x.proof,requestId:crypto.randomUUID(),session:data.session};
   save.onclick=()=>request(body);btn.replaceWith(aside,save);
 };
}
async function request(body){
 const seq=++task;abort?.abort();abort=new AbortController();
 const signal=abort.signal;
 const lock=busy=>{for(const node of document.querySelectorAll('button,select'))node.disabled=busy};
 lock(true);msg('核对中…');
 async function send(b){
   const r=await fetch(api,{signal:AbortSignal.any([signal,AbortSignal.timeout(11000)]),cache:'no-store',credentials:'same-origin',redirect:'error',
     ...(b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}:{})});
   const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'暂时无法核对。');return d;
 }
 try{
   const x=await send(body);if(seq!==task)return;
   if(body?.action==='inspect'){ask(x);msg('仅核对到访和公开记录。');return}
   const d=body?await send():x;if(seq!==task)return;
   hide();show(d,body);msg((body?'已保存。':'')+'世界时间 '+stamp(d.worldMs)+'（UTC+8）');
 }catch(e){
   if(seq!==task)return;
   el('desk').hidden=el('mine').hidden=true;hide();
   msg((e.message?.match(/[\u4e00-\u9fa5]/)?e.message:'无法核实，请刷新记录。'),true);
 }finally{if(seq===task)lock(false)}
}
el('ask').onchange=hide;
el('ask').onsubmit=e=>{e.preventDefault();request({action:'inspect',post:el('post').value,npc:el('person').value,session:data.session})};
el('refresh').onclick=()=>{clear();request()};
window.addEventListener('pagehide',()=>{clear();msg('正在核对…')});
window.addEventListener('pageshow',e=>{if(e.persisted)request()});
request();
