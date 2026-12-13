'use strict';
(()=>{
 const $=id=>document.getElementById(id),endpoint='/api/world/npc-life';
 const places={archive:'文学档案馆',shop:'喜乐便利店',reading:'阅读室',bank:'原耽银行'};
 const shift={shop:'帮忙整理陈列',reading:'替读书角值班',archive:'帮忙编目',bank:'整理账簿样张'};
 const study={shop:'琢磨货架标记',reading:'独自读书',archive:'核对旧资料',bank:'学着记小账'};
 const why={tired:'精力不足',late:'歇一会儿再忙',learn:'想学点新东西',duty:'轮到自己的工作时段',task:'更喜欢上手做',meet:'双方都想聊聊',friend:'又碰到了熟人',replan:'没找到合适的搭档，改了主意',advice:'记得在约簿里收到的主意'};
 const fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const time=t=>fmt.format(t),node=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x;};
 let data=null,busy=false,uid=new URLSearchParams(location.search).get('uid');
 if(!/^NPC-(00[1-8]|14[789]|150)$/.test(uid))uid='NPC-001';
 const name=id=>data.people.find(p=>p.uid===id).name;
 const to=id=>{
  const b=node('button',name(id));b.dataset.person=id;
  b.onclick=()=>{if(!busy){uid=id;load();$('who').focus();}};return b;
 };
 async function call(body){
  const r=await fetch(endpoint+'?uid='+uid,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  const x=await r.json();
  if(!r.ok||!x.ok)throw new Error(x.error||'暂时无法核对，请刷新。');return x;
 }
 function records(id,rows,empty){
  const list=$(id);list.replaceChildren();
  if(!rows.length)list.append(node('p',empty));
  for(const x of rows){
   const item=node('article'),left=node('small',time(x.at)+' · '+places[x.place]),copy=node('div'),line=node('p','');
   if(x.peer)line.append(to(x.who),' 和 ',to(x.peer),' 交流了做事的窍门');
   else line.textContent=x.action==='trial'?'试用「'+x.topic+'」的新主意':x.action==='study'?study[x.place]:x.action==='rest'?'坐下来休息':shift[x.place];
   const energy=x.who===uid?' · 精力 '+x.before+' → '+x.after:'';
   copy.append(line,node('small',why[x.why]+energy));item.append(left,copy);item.dataset.event=x.id;list.append(item);
  }
 }
 function paint(){
  const c=data.card,s=c.state,m=data.mine,p=data.people.find(q=>q.uid===c.uid);
  $('who').replaceChildren(...data.people.map(q=>new Option(q.name+'　'+q.uid,q.uid)));
  $('who').value=c.uid;$('name').textContent=c.name;$('role').textContent=c.role;
  $('clock').textContent='街区时间　'+time(data.worldMs);
  $('visit').textContent=(p.starts>data.worldMs?'下次到访：'+time(p.starts)+' · ':'现在在')+places[p.place];
  $('traits').textContent='好奇心 '+c.curiosity+'　合群 '+c.social+'　勤勉 '+c.diligence;
  $('stats').replaceChildren();
  if(s)for(const [k,v] of [['精力',s.energy],['经验',s.skills],['帮班',s.shifts],['试用主意',s.plans]])$('stats').append(node('span',k+' '+v));
  $('lasting').textContent=s?.peer.length?'常碰到的人：'+s.peer.slice(0,3).map(row=>name(row.uid)+'（'+row.times+' 次）').join('、'):'';
  $('diary').href='/neighborhood-diary?uid='+uid;
  $('source').textContent=m?time(m.world_ms)+'，你们在'+places[m.place]+'商量过「'+m.topic+'」。':'赴约或当面帮过忙，就能请对方试试你的主意。';
  $('next').textContent=m?.due?
    (m.applied?'已试用 · '+time(m.due)+'。'+(m.choice===0?'多学到两点经验。':'更愿意主动找人交流。'):'安排在 '+time(m.due)+' · '+places[m.place]) :
    m?'托付后，小组会看到这条主意的主题和试用时间，不显示你的名字。每个游戏日可托付一次。':'';
  $('pass').hidden=!m||!!m.due||data.opened==null||!!data.backlog;
  $('login').hidden=data.authenticated;
  $('recent-title').textContent=c.name+'的足迹';
  records('recent',data.recent,'还没留下足迹。到访时再来看。');
  records('pairs',data.pairs,'这两天还没有碰面的记录。');
  $('board').hidden=false;
 }
 async function load(pass=false){
  if(busy)return;busy=true;
  const lock=on=>document.querySelectorAll('button,select').forEach(x=>x.disabled=on);
  const status=$('status');status.textContent='';lock(true);$('board').setAttribute('aria-busy','true');
  try{
   if(pass)await call({action:'suggest',viewer:data.viewer,uid,starts:data.mine.starts});
   let next=await call();
   if(next.authenticated&&(next.backlog||next.opened==null)){
    await call({action:'sync',viewer:next.viewer});next=await call();
   }
   data=next;
   status.textContent=data.opened==null?'还没有开班。登录后开始记录。':data.backlog?
    '还有 '+data.backlog+' 天待核对。'+(data.authenticated?'点「看近况」继续更新。':'登录后可继续更新。'):pass?'已把主意托付给'+data.card.name+'。':'';
   paint();
  }catch(err){
   if(!pass)$('board').hidden=true;
   status.textContent=(err.message.includes('。')?err.message:'暂时无法核对。')+'请点「看近况」核对记录。';
  }finally{busy=false;lock(false);$('board').removeAttribute('aria-busy');}
 }
 $('who').onchange=()=>{uid=$('who').value;load();};
 $('pass').onclick=()=>load(true);$('refresh').onclick=()=>load();
 window.addEventListener('pageshow',e=>{if(e.persisted)load();});load();
})();
