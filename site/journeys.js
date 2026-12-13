const $ = id=>document.getElementById(id), workspace=$('workspace');
const endpoint='/api/world/journeys',minute=60000,day=86400000,quarter=15*minute;
const el=(tag,text,cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const link=(href,text,cls='link')=>{const n=el('a',text,cls);n.href=href;return n};
const button=(text,run,cls='')=>{const n=el('button',text,cls);n.type='button';n.onclick=run;return n};
const clock=ms=>new Date(ms+28800000).toISOString().slice(5,16).replace('T',' ').replace('-','/');
const period=(start,end)=>clock(start)+' – '+(clock(start).slice(0,5)===clock(end).slice(0,5)?clock(end).slice(-5):clock(end));
const hh=h=>String(h).padStart(2,'0')+':00';
const hours=a=>a.open===0&&a.close===24?'全天':hh(a.open)+' – '+hh(a.close);
const station=(d,s)=>d.stops[s];
const sounds={planned:'待签到',ready:'可以签到',conflict:'与下程冲突',reserved:'已留座',moving:'在途',transfer:'换乘中',arrived:'已到站'};
const point=(d,id)=>d.catalog.find(a=>a.id===id);
let busy=false,refreshAt,editing=null,visibilityEpoch=0;
function announce(text,retry){
  const n=$('message');n.hidden=!text;n.replaceChildren();
  if(!text)return;
  n.append(document.createTextNode(text));
  if(retry)n.append(button('重试原操作',retry));
}
function lock(v){
 busy=v;
 workspace.setAttribute('aria-busy',String(v));$('refresh').disabled=v;
 for(const c of document.querySelectorAll('#workspace button, #workspace select,#message button')){
   if(v)c.disabled=true;else c.disabled=c.dataset.unavailable==='1';
 }
}
function valid(d){
 return d?.ok===true && typeof d.signedIn==='boolean' && Array.isArray(d.catalog)&&d.catalog.length>0 &&
  Number.isSafeInteger(d.worldMs)&&d.worldMs>=0&&Number.isInteger(d.rate)&&d.rate>0&&
  d.stops&&(!d.signedIn||(Array.isArray(d.lodging?.offers)&&Array.isArray(d.lodging?.beds)))&&Array.isArray(d.trips)&&Array.isArray(d.plans)&&Array.isArray(d.journal)&&
  d.trips.every(t=>Array.isArray(t.legs)&&t.legs.length&&d.stops[t.stop])&&
  [...d.plans,...d.journal].every(p=>point(d,p.activity)?.stop===p.stop);
}
async function request(body){
 const ac=new AbortController(),expiry=setTimeout(()=>ac.abort(),11000);
 try {
   const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',signal:ac.signal,
      ...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
   const d=await r.json();
   if(r.status>=500)throw Error();
   if(!r.ok||!d.ok){
     const e=Error(typeof d.error==='string'?d.error:'操作失败，请刷新。');e.safe=true;throw e;
   }
   return d;
 }finally{clearTimeout(expiry)}
}
async function load(msg=''){
 if(busy||document.hidden)return;
 const epoch=visibilityEpoch;clearTimeout(refreshAt);lock(true);
 try{
   const d=await request();
   if(epoch!==visibilityEpoch)return;
   if(!valid(d))throw Error();
   render(d);announce(msg);
   const future=d.trips.flatMap(t=>t.legs.flatMap(l=>[l.departure,l.arrival])).concat(d.plans.flatMap(p=>[p.start,p.end])).filter(x=>x>d.worldMs);
   if(d.lodging){
      for(const b of d.lodging.beds)for(const edge of [b.entry,b.close,b.exit])if(edge>d.worldMs)future.push(edge);
      for(const o of d.lodging.offers)if(o.close>d.worldMs)future.push(o.close);
   }
   if(future.length)refreshAt=setTimeout(()=>{
     if(!editing&&!document.hidden)load();
   },Math.max(4000,(Math.min(...future)-d.worldMs)/d.rate+500));
 }catch{
   workspace.replaceChildren();$('time').textContent='尚未同步';announce((msg?msg+' ':'')+'暂时读不到行程，请刷新。');
 }finally{
   lock(false);if(epoch!==visibilityEpoch&&!document.hidden)void load();
 }
}
async function send(body){
 if(busy)return;
 const epoch=visibilityEpoch;clearTimeout(refreshAt);lock(true);announce('正在核对行程…');
 let msg='',synced=false;
 try{
   await request(body);
   msg=({lodge:'床位已预留。到站后请在时段内办理入住。',checkin:'入住完成。',leave:'床位已释放，车票不变。',save:'安排已保存。',cancel:'活动已取消，车票不变。',stamp:'已签到，印记收进了旅程册。'})[body.op];synced=true;
 }catch(e){
   if(e.safe){msg=e.message;synced=true}
   else if(epoch===visibilityEpoch){
     announce('没有收到确认。可重试同一笔，或刷新查看是否已经保存。',()=>send(body));
     $('message').scrollIntoView({block:'nearest'});
   }
 }finally{
   lock(false);
   if(epoch!==visibilityEpoch){if(!document.hidden)void load();return}
   if(synced){editing=null;await load(msg);$('message').scrollIntoView({block:'nearest'})}
   else for(const ctrl of workspace.querySelectorAll('button,select'))ctrl.disabled=true;
 }
}
function choices(d,trip,a,plan){
 const out=[],limit=Math.min(253402271999999,d.worldMs+2*day);
 const first=Math.ceil(Math.max(d.worldMs+6*minute,trip.arrival+5*minute)/quarter)*quarter;
 for(let ms=first;ms<=limit;ms+=quarter){
   const time=(ms+28800000)%day,end=ms+a.minutes*minute;
   if(time<a.open*60*minute||time+a.minutes*minute>a.close*60*minute||end>(trip.until??253402271999999))continue;
   if(d.plans.some(p=>p.ticket===trip.id&&p.plan!==plan&&p.start<end&&p.end>ms) ||
      d.journal.some(p=>p.ticket===trip.id&&p.start<end&&p.end>ms))continue;
   out.push(ms);
 }
 return out;
}
function schedule(d){
 const section=el('section','','card'),title=el('h2',editing?.version?'改期或更换活动':'安排一次停留');
 section.id='planner';section.append(title);
 if(d.plans.length>=4&&!editing?.version){
  section.append(el('p','已有四项安排。请先调整或取消其中一项。','note'));return section;
 }
 const form=el('form'),grid=el('div','','fields'),guide=el('p','','detail'),line=el('div','','buttons');
 function field(name,id){
  const label=el('label',name),select=el('select');select.id=id;label.append(select);grid.append(label);return select;
 }
 const ticket=field('目的站','ticket'),activity=field('当地活动','activity'),slot=field('活动时间 · 世界时间','start');
 const submit=el('button',editing?.version?'保存修改':'加入日程','primary');submit.type='submit';submit.id='save';
 const t=()=>d.trips.find(x=>x.id===ticket.value),a=()=>point(d,activity.value);
 for(const trip of d.trips)if(!editing?.version||editing.ticket===trip.id)
   ticket.add(new Option(station(d,trip.stop)+' · '+clock(trip.arrival)+' 到站',trip.id));
 function drawSlots(){
  const dest=t(),venue=a();slot.replaceChildren();
  const available=choices(d,dest,venue,editing?.plan);
  for(const start of available)slot.add(new Option(period(start,start+venue.minutes*minute),String(start)));
  const unavailable=!available.length;
  if(unavailable)slot.add(new Option('暂无符合条件的时段',''));
  for(const control of [submit,slot]){control.disabled=unavailable;control.dataset.unavailable=unavailable?'1':'0'}
  guide.textContent=venue.guide+' '+hours(venue)+' 开放，约 '+venue.minutes+' 分钟。'+
    (dest.until?' 下一程 '+clock(dest.until)+' 出发。':'')+
    (unavailable?' 可改选别的项目或核对下一程发车时间。':'');
 }
 function drawActivities(){
  activity.replaceChildren();
  for(const venue of d.catalog.filter(x=>x.stop===t().stop))activity.add(new Option(venue.title,venue.id));
  if(editing?.activity&&point(d,editing.activity)?.stop===t().stop)activity.value=editing.activity;
  drawSlots();
 }
 function dirty(){if(!editing)editing={};clearTimeout(refreshAt)}
 ticket.onchange=()=>{dirty();drawActivities()};
 activity.onchange=()=>{dirty();drawSlots()};
 slot.onchange=dirty;
 for(const c of [ticket,activity,slot])c.onfocus=dirty;
 if(editing?.ticket)ticket.value=editing.ticket;
 drawActivities();
 if(editing?.start&&[...slot.options].some(x=>x.value===String(editing.start)))slot.value=String(editing.start);
 line.append(submit);if(editing?.version)line.append(button('放弃修改',()=>{editing=null;load()}));
 form.append(grid,guide,line);
 form.onsubmit=e=>{
   e.preventDefault();if(!slot.value||busy)return;
   send({op:'save',requestId:crypto.randomUUID(),ticket:t().id,plan:editing?.plan||crypto.randomUUID(),
     version:editing?.version||0,activity:a().id,start:Number(slot.value)});
 };
 section.append(form);return section;
}
function drawPlans(d,root){
 if(!d.plans.length)return;
 const section=el('section','','card');section.append(el('h2','我的日程'));
 for(const p of d.plans){
   const venue=point(d,p.activity),article=el('article','','slot'),heading=el('div','','row');
   heading.append(el('h3',station(d,p.stop)+' · '+venue.title),el('span',sounds[p.state],'chip '+p.state));
   article.append(heading,el('p',period(p.start,p.end),'mini'));
   if(p.state==='conflict')article.append(el('p','下一程已占用这个时段，签到暂停。可改期或取消活动。','note'));
   if(p.state==='ready')article.append(el('p',venue.guide,'note'));
   const row=el('div','','buttons'),op=key=>send({op:key,ticket:p.ticket,plan:p.plan,version:p.version,requestId:crypto.randomUUID()});
   if(p.state==='ready')row.append(button('签到集章',()=>op('stamp'),'primary'));
   if(d.trips.some(t=>t.id===p.ticket))row.append(button('调整安排',()=>{
     clearTimeout(refreshAt);editing=p;const article=schedule(d);$('planner').replaceWith(article);
     article.scrollIntoView({block:'center'});$('activity').focus({preventScroll:true});
   }));
   row.append(button('取消活动',()=>{
     clearTimeout(refreshAt);
     row.replaceChildren(el('span','车票照常保留。','mini'),button('确定取消',()=>op('cancel')),button('保留',()=>{editing=null;load()}));
   }));
   article.append(row);section.append(article);
 }
 root.append(section);
}
function travel(d,root){
 const section=el('section','','card');
 if(!d.signedIn||!d.trips.length){
  section.append(el('h2','从一张车票开始'),el('p',!d.signedIn?'登录后去车站选个目的地，预留座位，再回来安排停留。':'先去交通站选一程车，再回来安排沿线活动。','note'));
  const row=el('div','','buttons');
  if(!d.signedIn)row.append(link('/account#desk','登录账户','link primary'));
  row.append(link('/transit','去交通站 ↗',d.signedIn?'link primary':'link'));section.append(row);
 }else{
   const head=el('div','','row');head.append(el('h2','可安排的行程'),link('/transit','查班次 ↗',''));section.append(head);
   for(const trip of d.trips){
     const article=el('article','','trip'),line=el('div','','row');
     const points=[trip.legs[0].from,...trip.legs.map(x=>x.to)].map(s=>station(d,s));
     line.append(el('h3',points.join(' → ')),el('span',sounds[trip.state],'chip'));
     article.append(line,el('p',trip.legs.map(l=>l.line).join(' · ')+'　'+period(trip.legs[0].departure,trip.arrival),'mini'));
     section.append(article);
   }
 }
 root.append(section);
}
function hostel(d,root){
 const section=el('section','','card');section.id='hostel';
 const head=el('div','','row');head.append(el('h2','沿线小旅舍'),el('span','每站每晚 2 张床位','chip'));section.append(head);
 section.append(el('p','凭车票免费预留一个床位。21:00 起办理入住，次日 01:00 前未入住就会释放。早上 07:00 或下一程发车时自动退房，取较早者。','note'));
 if(!d.signedIn||!d.trips.length&&!d.lodging.beds.length){
    section.append(el('p','在车站留座后，可查看目的站今晚和明晚的余位。','note'));root.append(section);return;
 }
 const {beds,offers}=d.lodging;
 const labels={held:'已预留',ready:'可以入住',in:'已入住',left:'已退房',done:'已自动退房',missed:'未入住',void:'来程已取消',cancelled:'已取消',conflict:'下程冲突'};
 const stayLine=(b,active)=>{
    const block=el('article','','room'),row=el('div','','row'),line=el('div','','buttons');
    row.append(el('h3',station(d,b.stop)+' · '+b.bed+' 号床'),el('span',labels[b.state],'chip '+b.state));
    block.append(row,el('p',clock(b.night).slice(0,5)+' 夜宿','mini'));
    if(!active)return block;
    const act=op=>send({op,night:b.night,ticket:b.ticket,plan:b.stay,version:b.version,requestId:crypto.randomUUID()});
    if(b.state==='in')block.append(el('p',clock(b.updated)+' 入住 · 最迟 '+clock(b.exit)+' 退房','note'));
    else if(b.state==='conflict')block.append(el('p','下一班车早于入住窗口，请取消床位或调整车票。','note'));
    else block.append(el('p','可入住：'+period(b.entry,b.close)+'。最迟 '+clock(b.exit)+' 退房。','note'));
    if(b.state==='ready')line.append(button('办理入住',()=>act('checkin'),'primary'));
    const label=b.state==='in'?'提前退房':'取消床位';
    line.append(button(label,()=>{clearTimeout(refreshAt);line.replaceChildren(el('span','将立即释放床位。','mini'),
      button('确认'+label,()=>act('leave')),button('保留',()=>{editing=null;load()}))}));
    block.append(line);return block;
 };
 const active=b=>['ready','held','in','conflict'].includes(b.state);
 for(const b of beds.filter(active))section.append(stayLine(b,true));
 if(offers.length){
    const form=el('form','','rooms'),label=el('label','选择住宿日期和目的站'),select=el('select');select.id='night';
    for(const [i,b] of offers.entries()){
      const opt=new Option(clock(b.night).slice(0,5)+' 晚 · '+station(d,b.stop)+' · '+(b.free?'余 '+b.free+' 床':'已满'),String(i));opt.disabled=!b.free;select.add(opt);
    }
    select.selectedIndex=offers.findIndex(o=>o.free>0);
    const detail=el('p','','note'),submit=el('button','预留床位','primary');submit.type='submit';submit.id='lodge';
    const show=()=>{
      const o=offers[select.selectedIndex];submit.disabled=!o;submit.dataset.unavailable=o?'0':'1';
      detail.textContent=o?'可入住：'+period(o.entry,o.close)+'。最迟 '+clock(o.exit)+' 退房。':'这两晚暂无可预留床位。';
    };
    select.onchange=show;select.onfocus=()=>{clearTimeout(refreshAt)};show();
    label.append(select);form.append(label,detail,submit);
    form.onsubmit=event=>{event.preventDefault();const b=offers[select.selectedIndex];if(!b||!b.free||busy)return;
      send({op:'lodge',night:b.night,ticket:b.ticket,plan:crypto.randomUUID(),requestId:crypto.randomUUID(),version:0});
    };
    section.append(form);
 }else if(!beds.some(active))section.append(el('p','暂无能与车次衔接的住宿时段。','note'));
 const past=beds.filter(b=>!active(b));if(past.length){
    const list=el('details','','recent');list.append(el('summary','近期住宿记录'));
    for(const b of past)list.append(stayLine(b,false));section.append(list);
 }
 root.append(section);
}
function journal(d,root){
 if(!d.signedIn)return;
 const section=el('section','','card');section.id='journal';section.append(el('h2','旅程册'));
 if(!d.journal.length) section.append(el('p','在活动时段内回来签到。第一枚旅行印记，就从这里开始。','note'));
 else {
   const grid=el('div','','stamps');
   for(const p of d.journal){
     const venue=point(d,p.activity),card=el('article','','sealcard'),box=el('div');
     box.append(el('h3',station(d,p.stop)+' · '+venue.title),el('p',clock(p.updated)+' 签到','mini'),el('div',station(d,p.origin)+' · '+p.lines.join(' / '),'mini'));
     card.append(el('span',venue.seal,'seal'),box);grid.append(card);
   }
   section.append(grid);
 }
 root.append(section);
}
function guide(d,root){
 const section=el('details','','card');section.open=!d.trips.length;section.append(el('summary','沿线指南'));
 const grid=el('div','','guide');
 for(const [stop,title] of Object.entries(d.stops)){
    const item=el('section','','stop');item.append(el('h3',title));
    for(const a of d.catalog.filter(x=>x.stop===stop)){
       const p=el('p',a.title+' · '+hours(a));p.append(el('span',a.guide));item.append(p);
    }
    grid.append(item);
 }
 section.append(grid);root.append(section);
}
function render(d){
 editing=null;const root=document.createDocumentFragment();
 $('time').textContent='世界时间 '+clock(d.worldMs)+' · '+d.rate+'×';
 const shortcuts=el('div','','shortcuts');
 if(d.trips.length)shortcuts.append(link('#planner','安排停留',''));
 shortcuts.append(link('#hostel','预留住宿',''));if(d.signedIn)shortcuts.append(link('#journal','旅程册',''));
 shortcuts.append(link('/transit','去车站 ↗',''));root.append(shortcuts);
 drawPlans(d,root);travel(d,root);
 if(d.trips.length)root.append(schedule(d));
 hostel(d,root);journal(d,root);guide(d,root);workspace.replaceChildren(root);
}
$('refresh').onclick=()=>{editing=null;load()};
function clearPrivate(){
 ++visibilityEpoch;clearTimeout(refreshAt);workspace.replaceChildren();announce('');editing=null;$('time').textContent='等待同步…';
}
window.addEventListener('pagehide',clearPrivate);
window.addEventListener('pageshow',e=>{if(e.persisted)load()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPrivate();else load()});
load();
