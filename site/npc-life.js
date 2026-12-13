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
 if(!/^NPC-(00[1-9]|0[1-9][0-9]|1[0-4][0-9]|150)$/.test(uid))uid='NPC-001';
 const name=id=>data.people.find(p=>p.uid===id).name;
 const to=id=>{
  const b=node('button',name(id));b.dataset.person=id;
  b.onclick=()=>{if(!busy){uid=id;load();$('who').focus();}};return b;
 };
 async function call(body){
  const r=await fetch(endpoint+'?scope=street&uid='+uid,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  const x=await r.json();
  if(!r.ok||!x.ok)throw new Error(x.error||'暂时无法核对，请刷新。');return x;
 }
 const slips={draft:'写好初稿，放进待校架',proof:'核对通过，等编者取回',query:'发现疑点，退回补注',correction:'已补上注释，请人复核',shelf:'把校过的索引放上书架'};
 function renderSlip(x,line){
  line.append(to(x.who),' · ',slips[x.action]);
  const who=x.who===x.editor?x.reviewer:x.editor;
  if(who)line.append(' · ',x.who===x.editor?'校对：':'编者：',to(who));
  return x.topic+' · '+x.slip+(x.sourceAt?' · 上一步 '+time(x.sourceAt):'');
 }
 function updateDesk(){
  const s=data.card.state;
  $('editor-title').textContent=data.editor?'编目手记':'上回聊的主意';
  if(data.editor){
   const note={waiting:'等人校对',approved:'校对通过，等下次到馆上架',revise:'待补注，之后重新送校'};
   $('source').textContent=s?.desk?s.desk.topic+' · '+note[s.desk.status]+'。':'到馆时可起草索引，或给同伴校对。';
   $('next').textContent=s?'已上架 '+(s.editions||0)+' 份 · 校对 '+(s.reviews||0)+' 次。'+(s.lastEdition?' 最近一份由'+name(s.lastEdition.reviewer)+'校对，'+time(s.lastEdition.at)+' 上架。':''):'';
   $('pass').hidden=true;
  }
  $('desk').hidden=!data.desk;
  if(data.desk)records('slips',data.desk.log,data.desk.opened==null?'登录后开班。':'两天里还没有人交稿。');
 }
 function records(id,rows,empty){
  const list=$(id);list.replaceChildren();
  if(!rows.length)list.append(node('p',empty));
  for(const x of rows){
   const item=node('article'),left=node('small',time(x.at)+' · '+places[x.place]),copy=node('div'),line=node('p','');
   let detail=why[x.why];
   if(x.slip)detail=renderSlip(x,line);
   else if(x.peer)line.append(to(x.who),' 和 ',to(x.peer),' 交流了做事的窍门');
   else line.textContent=x.action==='trial'?'试用「'+x.topic+'」的新主意':x.action==='study'?study[x.place]:x.action==='rest'?'坐下来休息':shift[x.place];
   const energy=x.who===uid?' · 精力 '+x.before+' → '+x.after:'';
   copy.append(line,node('small',detail+energy));item.append(left,copy);item.dataset.event=x.id;list.append(item);
  }
 }
 function ordinaryCard(){
  if(!data.ordinary)return;
  const s=data.card.state;
  $('editor-title').textContent='生活小组 '+data.circle+' · 18 人';
  $('source').textContent=s?.peer.length?'最常碰见'+name(s.peer[0].uid)+'，已经一起交流过 '+s.peer[0].times+' 次。':'在同一地方遇见同伴，也要两个人都有精力、愿意聊，才会一起交流。';
  $('next').textContent='可以在约簿里相约、帮忙或留言。';
  $('pass').hidden=true;
 }
 function filter(){
  const key=$('search').value.trim().toUpperCase();
  const rows=data.people.filter(p=>p.uid.includes(key)||p.name.toUpperCase().includes(key));
  const options=rows.map(p=>new Option(p.name+'　'+p.uid,p.uid));
  if(!rows.some(p=>p.uid===uid))options.unshift(new Option(rows.length?'选择一位街坊':'没有匹配的街坊',''));
  $('who').replaceChildren(...options);
  $('who').value=rows.some(p=>p.uid===uid)?uid:'';
  $('hits').textContent=key?'找到 '+rows.length+' 人':'共 '+rows.length+' 人';
 }
 $('search').addEventListener('input',()=>{if(data&&!busy)filter()});
 $('search').addEventListener('keydown',e=>{
  if(e.key!=='Enter'||busy)return;
  const rows=[...$('who').options].filter(x=>x.value);
  if(rows.length===1){uid=rows[0].value;load()}
 });
 function paint(){
  const c=data.card,s=c.state,m=data.mine,p=data.people.find(q=>q.uid===c.uid);
  $('search').value='';filter();history.replaceState(null,'','/npc-life?uid='+uid);
  $('who').value=c.uid;$('name').textContent=c.name;$('role').textContent=c.role;
  $('clock').textContent='街区时间　'+time(data.worldMs);
  $('visit').textContent=(p.starts>data.worldMs?'下次到访：'+time(p.starts)+' · ':'现在在')+places[p.place];
  $('traits').textContent='好奇心 '+c.curiosity+'　合群 '+c.social+'　勤勉 '+c.diligence;
  $('stats').replaceChildren();
  if(s)for(const [k,v] of [['精力',s.energy],['经验',s.skills],['帮班',s.shifts],['试用主意',s.plans]])if(v!=null)$('stats').append(node('span',k+' '+v));
  $('lasting').textContent=s?.peer.length?'常碰到的人：'+s.peer.slice(0,3).map(row=>name(row.uid)+'（'+row.times+' 次）').join('、'):'';
  $('diary').href='/neighborhood-diary?uid='+uid;
  $('go-talk').href='/npc-conversations?uid='+encodeURIComponent(uid);
  $('go-talk').hidden=!/^NPC-(00[1-8]|14[789]|150)$/.test(uid);
  $('source').textContent=m?time(m.world_ms)+'，你们在'+places[m.place]+'商量过「'+m.topic+'」。':'赴约或当面帮过忙，就能请对方试试你的主意。';
  $('next').textContent=m?.due?
    (m.applied?'已试用 · '+time(m.due)+'。'+(m.choice===0?'多学到两点经验。':'更愿意主动找人交流。'):'安排在 '+time(m.due)+' · '+places[m.place]) :
    m?'托付后，访客可看到这条主意的主题和试用时间，不显示你的名字。每个游戏日可托付一次。':'';
  $('pass').hidden=!m||!!m.due||data.opened==null||!!data.backlog;
  $('login').hidden=data.authenticated;
  $('recent-title').textContent=c.name+'的足迹';
  records('recent',data.recent,'还没留下足迹。到访时再来看。');
  records('pairs',data.pairs,'这两天还没有碰面的记录。');
  updateDesk();ordinaryCard();$('board').hidden=false;
 }
 async function load(pass=false){
  if(busy)return;busy=true;
  const lock=on=>document.querySelectorAll('button,select,input').forEach(x=>x.disabled=on);
  const status=$('status');status.textContent='';lock(true);$('board').setAttribute('aria-busy','true');
  try{
   if(pass)await call({action:'suggest',viewer:data.viewer,uid,starts:data.mine.starts});
   let next=await call();
   if(next.authenticated&&next.streetOpened===null){
    await call({action:'beginStreet',viewer:next.viewer});next=await call();
   }
   if(next.authenticated&&next.ordinary&&next.backlog){
    await call({action:'syncCircle',uid,viewer:next.viewer});next=await call();
   }
   if(next.authenticated&&!next.ordinary&&(next.backlog||next.opened==null||next.desk?.backlog||next.desk?.opened==null)){
    await call({action:'sync',viewer:next.viewer});next=await call();
   }
   data=next;
   status.textContent=data.opened==null?'还没有开班。登录后开始记录。':data.backlog?
    '还有 '+data.backlog+' 天待核对。'+(data.authenticated?'点「看近况」继续更新。':'登录后可继续更新。'):pass?'已把主意托付给'+data.card.name+'。':'';
   if(data.desk?.backlog)status.textContent='编目组还有 '+data.desk.backlog+' 天待核对。登录后点「看近况」继续。';
   paint();
  }catch(err){
   if(!pass)$('board').hidden=true;
   status.textContent=(err.message.includes('。')?err.message:'暂时无法核对。')+'请点「看近况」核对记录。';
  }finally{busy=false;lock(false);$('board').removeAttribute('aria-busy');}
 }
 $('who').onchange=()=>{if(busy||!$('who').value)return;uid=$('who').value;load();};
 $('pass').onclick=()=>load(true);$('refresh').onclick=()=>load();
 window.addEventListener('pageshow',e=>{if(e.persisted)load();});load();
})();
