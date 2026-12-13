const $=s=>document.querySelector(s);
const api='/api/world/mutual-aid',desk=$('#desk'),notice=$('#status');
let data,filter='all',tab='review',active='',busy=false,pending=null;
const node=(tag,cls,text)=>{
 const n=document.createElement(tag);
 if(cls)n.className=cls;if(text!==undefined)n.textContent=text;
 return n;
};
const link=(href,text)=>{const n=node('a','button',text);n.href=href;return n};
const button=(title,event,cls='')=>{
 const n=node('button',cls,title);n.type='button';n.addEventListener('click',event);return n;
};
const station=k=>data.stations.find(s=>s.id===k);
const label=k=>station(k).name;
const two=n=>String(n).padStart(2,'0');
const minutes=n=>two(Math.floor(n/60))+':'+two(n%60);
const stamp=(ms,clock=false)=>{
 const d=new Date(ms+28800000),s=two(d.getUTCHours())+':'+two(d.getUTCMinutes());
 return clock?s:two(d.getUTCMonth()+1)+'月'+two(d.getUTCDate())+'日 '+s;
};
const day=ms=>Math.floor((ms+28800000)/86400000);
const moment=ms=>(day(ms)>day(data.worldMs)?'明日 ':'')+stamp(ms,true);
const route=e=>label(e.legs[0].from)+' → '+label(e.stop);
function status(message,error=false){
 notice.textContent=message;notice.className=error?'error':'';
 if(message)notice.focus({preventScroll:false});
}
function lock(flag){
 busy=flag;desk.setAttribute('aria-busy',String(flag));desk.inert=flag;$('#refresh').disabled=flag;
}
function legsOf(e,live){
 const path=node('div','track');
 for(const l of live?e.next:e.legs){
   const n=node('div','leg');
   n.append(node('small','',l.line+'　'+label(l.from)+' → '+label(l.to)),
     node('b','',live?moment(l.departure)+' – '+moment(l.arrival):minutes(l.leave)+' – '+minutes(l.arrive)));
   path.append(n);
 }
 return path;
}
function earned(e){
 const tile=node('article'),head=node('div','row'),actions=node('div','actions');
 head.append(node('h3','',route(e)),node('span','tag',e.legs.length===1?'直达':(e.legs.length-1)+' 次换乘'));
 tile.append(head);
 if(e.next.length){
   const duration=Math.round((e.next.at(-1).arrival-e.next[0].departure)/60000);
   tile.append(node('p','',duration+' 分钟 · 按 '+stamp(data.worldMs)+' 的班表推算'),legsOf(e,true));
   actions.append(button('打印这张指南',()=>{
     tile.classList.add('printing');
     try{window.print()}finally{tile.classList.remove('printing')}
   }));
 }else tile.append(node('p','muted','接下来一天没有衔接班次，可查交通站。'));
 tile.append(node('small','',stamp(e.posted)+' 揭牌 · 原图全程 '+e.elapsed+' 分钟，换乘等候 '+e.waiting+' 分钟。非车票，不保留座位。'));
 actions.append(link('/transit','查余位'));tile.append(actions);return tile;
}
function publicBoard(){
 const eligible=data.entries.filter(e=>e.posted!==null);
 const row=$('#stations');row.replaceChildren();
 for(const place of [{id:'all',name:'全部'},...data.stations]){
   const count=eligible.filter(e=>place.id==='all'||e.stop===place.id).length;
   const n=button(place.name+' '+count,()=>{filter=place.id;publicBoard()});
   n.setAttribute('aria-pressed',String(filter===place.id));n.dataset.stop=place.id;row.append(n);
 }
 const list=$('#board');list.replaceChildren();
 if(filter!=='all'&&station(filter).paused)list.append(node('p','muted','本站暂停收图，已有指南仍可使用。'));
 const show=eligible.filter(e=>filter==='all'||e.stop===filter);
 if(!show.length){
   const n=node('div','empty');
   n.append(node('p','','还没有揭牌的指南。你可以核对一张待办图，或从招募站带回自己的作品。'));
   list.append(n);
 }
 const more=button('再看四张',()=>chunk());
 let offset=0;
 function chunk(){
   more.remove();for(const e of show.slice(offset,offset+4))list.append(earned(e));
   offset+=4;if(offset<show.length)list.append(more);
 }
 chunk();
}
function review(e){
 const form=node('form'),counts=node('div','counts');
 for(const [id,name] of [['elapsed','全程（分钟）'],['waiting','换乘等待（分钟）']]){
   const l=node('label','',name),n=node('input');
   n.name=id;n.type='number';n.inputMode='numeric';n.min=id==='elapsed'?'1':'0';n.max='1440';n.step='1';n.required=true;
   l.append(n);counts.append(l);
 }
 const submit=node('button','primary','核对并揭牌');submit.type='submit';
 form.append(node('p','muted','按上面的原图计算。全程从首段发车算到末段到站；只累计中途等车的时间，直达填 0。'),counts,submit);
 form.addEventListener('submit',ev=>{
   ev.preventDefault();
   send({op:'review',stop:e.stop,card:e.id,elapsed:form.elements.elapsed.valueAsNumber,waiting:form.elements.waiting.valueAsNumber});
 });
 return form;
}
function volunteer(){
 const main=$('#workspace');main.replaceChildren();
 const entries=data.entries;
 $('#mine').textContent=data.signedIn?
   '我的记录：已捐图 '+entries.filter(e=>e.pledged!==null&&e.mine).length+' 张 · 已核对 '+entries.filter(e=>e.reviewed).length+' 张。':
   '登录后可交出自己的线路图，或核对其他街坊的作品。';
 if(!data.signedIn){main.append(link('/account#desk','登录参与'));return}
 const tasks={review:entries.filter(e=>e.pledged!==null&&e.posted===null&&!e.mine),
     pledge:entries.filter(e=>e.pledged===null&&e.mine),
     record:entries.filter(e=>e.mine&&e.pledged!==null||e.reviewed)};
 const toggle=node('div','actions');
 for(const [key,text] of Object.entries({review:'帮忙核对',pledge:'我的图卡',record:'贡献档案'})){
   const b=button(text+' '+tasks[key].length,()=>{tab=key;active='';volunteer()});
   b.dataset.tab=key;b.setAttribute('aria-pressed',String(tab===key));toggle.append(b);
 }
 main.append(toggle);
 const list=tasks[tab];
 if(!list.length){
   main.append(node('p','empty',tab==='pledge'?'暂时没有可捐出的图卡，到招募站完成一张线路图吧。':tab==='review'?'暂无其他街坊待核对的图卡。已有制图作品？在“我的图卡”中提交。':'参加互助后，这里会留下你的贡献记录。'),link('/jobs','去招募站'));
   return;
 }
 const select=node('select');select.setAttribute('aria-label','选择线路图');
 for(const e of list){
   const o=node('option','',route(e)+' · '+minutes(e.legs[0].leave)+' · '+e.legs.map(l=>l.line).join('/'));
   o.value=e.id;select.append(o);
 }
 if(list.some(e=>e.id===active))select.value=active;
 select.onchange=()=>{active=select.value;volunteer()};
 const e=list.find(e=>e.id===select.value),tile=node('article'),head=node('div','row');
 head.append(node('h3','',route(e)),node('span','tag',e.pledged===null?'可捐图':e.posted===null?'待核对':'已揭牌'));
 tile.append(head,node('small','','招募站原图  /  '+e.id),legsOf(e,false));
 if(tab==='record'){
   tile.append(node('p','',(e.mine?'我捐出图卡 · '+stamp(e.pledged):'我核对了时间 · '+stamp(e.posted))+(e.posted===null?'，等待另一位街坊。':'')));
   if(e.posted!==null)tile.append(button('查看本站指南',()=>{filter=e.stop;publicBoard();$('#commons').scrollIntoView()}));
 }else if(station(e.stop).paused)tile.append(node('p','muted','本站暂停接件，稍后再来。'));
 else if(tab==='review')tile.append(review(e));
 else tile.append(node('p','muted','你的线路图将匿名交给街坊核对。每张仅捐一次，不影响招募站原作，提交后无法撤回。'),
  button('捐出这张线路图',()=>send({op:'pledge',stop:e.stop,card:e.id}),'primary'));
 main.append(select,tile);
}
function management(){
 $('#owner').hidden=!data.canManage;const box=$('#management');box.replaceChildren();
 if(!data.canManage)return;
 for(const s of data.stations){
   const act=s.paused?'恢复':'暂停',b=button(s.name+' · '+act+'接件',()=>{
     if(window.confirm('确认'+act+s.name+'接件？'))send({op:s.paused?'resume':'pause',stop:s.id});
   });
   b.dataset.manage=s.id;box.append(b);
 }
}
function draw(){
 $('#clock').textContent='世界时间 '+stamp(data.worldMs);
 const stats=$('#stats');stats.replaceChildren();
 const published=data.entries.filter(e=>e.posted!==null);
 for(const [k,v] of [['已揭牌',published.length],['待核对',data.entries.filter(e=>e.pledged!==null&&e.posted===null).length],['已覆盖站点',new Set(published.map(e=>e.stop)).size+'/4']]){
   const n=node('span');n.append(node('b','',String(v)),k);stats.append(n);
 }
 publicBoard();volunteer();management();
}
async function refresh(msg=''){
 if(busy)return;lock(true);
 try{
   const r=await fetch(api,{cache:'no-store'}),v=await r.json();
   if(!r.ok||!v.ok)throw Error();
   if(v.context!==data?.context){pending=null;active='';tab='review'}
   data=v;
   if(data.entries.some(e=>e.mine&&e.pledged===null)&&!data.entries.some(e=>!e.mine&&e.pledged!==null&&e.posted===null)&&tab==='review')tab='pledge';
   draw();status(msg);
 }catch{
   data=null;desk.hidden=true;status(msg?msg+' 新记录暂时读不到，请刷新。':'问路亭暂时无法访问，请刷新。',true);
 }finally{desk.hidden=!data;lock(false)}
}
async function send(body){
 if(busy||!data)return;
 const input={...body,context:data.context,epoch:station(body.stop).epoch};
 const key=JSON.stringify(input);
 if(pending?.key!==key)pending={key,cmd:{...input,requestId:crypto.randomUUID()}};
 lock(true);
 let msg='';
 try{
   const r=await fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(pending.cmd)});
   if(r.status>=500)throw Error();
   const v=await r.json();pending=null;
   if(r.ok&&v.ok){
     msg=v.message;
     if(body.card){active=body.card;filter=body.stop;tab='record'}
   }else if([401,403,409].includes(r.status))msg=v.error;
   else status(v.error||'请核对提交内容。',true);
 }catch{status('提交尚未确认。保持内容不变可重试，或刷新核对。',true)}
 finally{lock(false)}
 if(msg)await refresh(msg);
}
$('#refresh').onclick=()=>refresh();
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
