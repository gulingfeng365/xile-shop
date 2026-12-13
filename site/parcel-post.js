const $=id=>document.getElementById(id),space=$('workspace'),message=$('message'),api='/api/world/parcel-post';
const el=(tag,text,cls='')=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n};
const link=(title,url,style='')=>{const a=el('a',title,style);a.href=url;return a};
const btn=(name,fn,style='')=>{const b=el('button',name,style);b.type='button';b.onclick=fn;return b};
const note=t=>el('p',t,'note'),tag=(t,c='')=>el('span',t,'chip '+c);
const time=ms=>new Date(ms+8*3600000).toISOString().slice(5,16).replace('T',' ').replace('-','/');
function bar(...children){const r=el('div','','row');r.append(...children);return r}
function actions(...children){const r=el('div','','buttons');r.append(...children);return r}
function card(id,title,label){const s=el('section','','card');s.id=id;const h=el('h2',title);s.append(label?bar(h,tag(label)):h);return s}
function addSelect(root,title,id,options){
 const label=el('label',title),s=el('select');s.id=id;
 for(const [v,t] of options)s.add(new Option(t,v));
 label.append(s);root.append(label);return s;
}
const labels={sorting:'待分拣',queued:'待发车',moving:'运输中',transfer:'转运中',ready:'已到站',cancelled:'已撤回',picked:'已领取'};
let busy=false,epoch=0,timer;
const cmd=(op,data={})=>({op,requestId:crypto.randomUUID(),...data});
function tell(text,retry){
 message.hidden=!text;message.replaceChildren();if(!text)return;
 message.append(document.createTextNode(text));if(retry)message.append(btn('重试原操作',retry));
}
function lock(on){
 busy=on;space.setAttribute('aria-busy',String(on));space.inert=on;$('refresh').disabled=on;
 for(const b of message.querySelectorAll('button'))b.disabled=on;
}
async function fetchJSON(body){
 const controller=new AbortController(),alarm=setTimeout(()=>controller.abort(),12000);
 try{
   const r=await fetch(api,{credentials:'same-origin',cache:'no-store',signal:controller.signal,
    ...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
   const d=await r.json();if(r.status>=500)throw Error();
   if(!r.ok||!d.ok){const e=Error(typeof d.error==='string'?d.error:'操作失败，请刷新。');e.safe=true;throw e}
   return d;
 }finally{clearTimeout(alarm)}
}
async function load(text='',secret=null,anchor=null){
 if(busy||document.hidden)return;
 const id=epoch;clearTimeout(timer);lock(true);
 try{
   const d=await fetchJSON();
   if(id!==epoch)return;
   if(!Number.isSafeInteger(d.worldMs)||!Number.isInteger(d.rate)||d.rate<1||typeof d.signedIn!=='boolean')throw Error();
   render(d,secret);tell(text);
   if(text)(anchor&&$(anchor)?$(anchor):message).scrollIntoView({block:'nearest'});
   if(!d.signedIn||secret)return;
   const future=d.open.flatMap(p=>[p.sent+3600000,...p.legs.flatMap(l=>[l.departure,l.arrival])]).filter(t=>t>d.worldMs);
   if(future.length)timer=setTimeout(()=>load(),Math.max(4500,(Math.min(...future)-d.worldMs)/d.rate+400));
 }catch{
   space.replaceChildren();$('time').textContent='尚未同步';tell(text+' 邮件记录未同步，请刷新。');
 }finally{
   lock(false);if(id!==epoch&&!document.hidden)void load();
 }
}
async function act(body,success,anchor){
 if(busy)return;
 const id=epoch;clearTimeout(timer);lock(true);tell('正在核对…');
 let result,text;
 try{
  result=await fetchJSON(body);text=body.op==='invite'&&!result.code?'收件码已生成。如未看到，请换一枚。':success;
 }catch(e){
  if(e.safe){text=e.message;anchor=null}
  else if(epoch===id){
    tell('未收到确认。可重试同一笔，或刷新查看结果。',()=>act(body,success,anchor));message.scrollIntoView({block:'nearest'});
  }
 }finally{
  lock(false);
  if(epoch!==id){if(!document.hidden)void load();return}
  if(text)await load(text,result?.code?{value:result.code,id:body.requestId}:null,anchor);
  else space.inert=true;
 }
}
function office(d){
 const n=card('counter','站点领取',d.collected?'今天已领':'每日 1 件');
 if(d.collected){n.append(note('下一个世界日可再领一份。'));return n}
 const choices=el('div','','choice');
 const stop=addSelect(choices,'选择站点物资','collectStop',Object.entries(d.stops).map(([v,t])=>[v,t+' · '+d.goods[v]]));
 n.append(choices,actions(btn('领取物资',()=>act(cmd('collect',{stop:stop.value}),'物资已入邮柜。','dispatch'),'primary')));
 return n;
}
function receive(d,secret){
 const n=card('receive','请朋友寄给我');
 n.append(note('选好收件站，把站名和一次性收件码私下发给寄件人。'));
 const options=el('div','','choice'),stop=addSelect(options,'收件站','recvStop',Object.entries(d.stops));n.append(options);
 if(d.invite){
   stop.value=d.invite.station;
   n.append(note('当前收件站：'+d.stops[d.invite.station]+' · 有效至 '+time(d.invite.expires)));
   if(secret?.id===d.invite.issued){
     const pin=el('code',secret.value.match(/.{4}/g).join(' '));pin.id='privateCode';
     n.append(pin,note('只显示这一次。切换页面前请先复制。'));
     const copy=btn('复制收件码',async()=>{
       try{await navigator.clipboard.writeText(secret.value);copy.textContent='已复制'}catch{copy.textContent='请长按上方收件码复制'}
     });n.append(actions(copy));
   }
 }
 const line=actions(btn(d.invite?'换一枚收件码':'生成收件码',()=>act(cmd('invite',{stop:stop.value,previous:d.invite?.issued??null}),'收件码已生成。','receive'),'primary'));
 if(d.invite)line.append(btn('停用旧码',()=>act(cmd('disable',{previous:d.invite.issued}),'原收件码已停用。')));
 n.append(line);return n;
}
function dispatch(d){
 const n=card('dispatch','我的邮柜',d.stock.length+' 件可寄');
 if(!d.stock.length){n.append(note('柜内没有可寄物资。先在站点领取一件，或等朋友寄来。'));return n}
 const grid=el('div','','fields');
 const item=addSelect(grid,'物资与所在站','item',d.stock.map(g=>[g.item,d.goods[g.origin]+' · '+d.stops[g.station]+' / '+g.item.slice(0,4)]));
 const dest=addSelect(grid,'送到哪一站','dest',[]);
 const who=addSelect(grid,'收件方式','receiver',[['self','调拨到自己的邮柜'],['gift','转交给另一位玩家']]);
 const label=el('label','对方收件码'),pin=el('input');pin.id='pin';pin.autocomplete='off';pin.maxLength=32;pin.spellcheck=false;pin.placeholder='24 位收件码';label.append(pin);grid.append(label);
 const get=()=>d.stock.find(g=>g.item===item.value);
 const check=el('div','','buttons'),describe=note('');
 function reset(){
   label.hidden=who.value==='self';if(label.hidden)pin.value='';
   check.replaceChildren(btn('核对寄件',review,'primary'));
   describe.textContent='按城际班次运输。首班发出前可以撤回。';
 }
 function stations(){
   dest.replaceChildren();for(const [v,t] of Object.entries(d.stops))if(v!==get().station)dest.add(new Option(t,v));
   reset();
 }
 function review(){
   const g=get(),personal=who.value==='self',code=personal?null:pin.value.replace(/[\s-]/g,'').toUpperCase();
   if(!personal&&!/^[0-9A-F]{24}$/.test(code)){describe.textContent='请粘贴对方提供的 24 位收件码。';pin.focus();return}
   const request=cmd('send',{item:g.item,rev:g.rev,stop:dest.value,code});
   describe.textContent=d.goods[g.origin]+'：'+d.stops[g.station]+' → '+d.stops[dest.value]+(personal?'，到站后请自己领取。':'，对方领取后原件归对方所有。');
   check.replaceChildren(btn(personal?'确认调拨':'确认转交',()=>act(request,'已交邮，发车时间见下方。','tracker'),'primary'),btn('返回修改',reset));
 }
 item.onchange=stations;dest.onchange=who.onchange=pin.oninput=reset;stations();n.append(grid,describe,check);return n;
}
function tracker(d){
 const n=card('tracker','包裹追踪',d.open.length+' 件');
 if(!d.open.length)n.append(note('暂时没有在途或待取的包裹。'));
 for(const p of d.open){
   const b=el('article','','shipment');
   const relation=p.own?(p.incoming?'调拨':'寄出'):'收件';
   b.append(bar(el('h3',relation+' · '+d.goods[p.origin]),tag(labels[p.state],p.state==='ready'?'ready':'')));
   b.append(el('p',[d.stops[p.src],...p.legs.map(l=>d.stops[l.to])].join(' → '),'path'));
   for(const l of p.legs)b.append(note(l.line+'　'+time(l.departure)+' → '+time(l.arrival)));
   if(p.sorted!==null)b.append(note('志愿者于 '+time(p.sorted)+' 分拣，已改走更早抵达的班次。'));
   if(p.state==='sorting')b.append(note('可由志愿者加急，最迟 '+time(p.sent+3600000)+' 分拣。'));
   if(p.incoming&&p.state==='ready')b.append(actions(btn('到站领取',()=>act(cmd('pickup',{ship:p.ship}),'已放入目的站邮柜。','dispatch'),'primary')));
   if(p.own&&d.worldMs<p.depart){
     const line=actions(btn('撤回包裹',()=>line.replaceChildren(btn('确认撤回',()=>act(cmd('cancel',{ship:p.ship}),'包裹已退回原站。','dispatch')),btn('继续寄送',()=>load()))));
     b.append(line);
   }
   n.append(b);
 }
 if(d.history.length){
   const list=el('details');list.append(el('summary','近期记录'));
   for(const p of d.history)list.append(note(time(p.closed)+' · '+d.goods[p.origin]+' · '+d.stops[p.src]+' → '+d.stops[p.dst]+' · '+labels[p.state]));
   n.append(list);
 }
 return n;
}
function sorting(d){
 const n=card('sorting','志愿分拣','今日已分拣 '+d.sortedCount+' 件');n.classList.add('paper');
 if(!d.queue.length){n.append(note('此刻没有可提前送达的他人包裹。'));return n}
 n.append(note('核对分拣表，将邮件放到首程抵达站的格口。接驳时，首程站可能不是终点。'));
 const key=el('div','','panel');
 for(const l of d.lines)if(d.queue.some(p=>p.src===l.from))key.append(el('div',l.line+'　'+d.stops[l.from]+' → '+d.stops[l.to]));
 n.append(key);
 for(const [i,p] of d.queue.entries()){
   const b=el('article','','sortjob');
   b.append(bar(el('h3',d.stops[p.src]+' → '+d.stops[p.dst]),tag('首程 '+p.line)));
   b.append(note('预计到站 '+time(p.arrive)+'，现在分拣可提前至 '+time(p.proposed)+'。'));
   const line=el('div','','fields');
   const via=addSelect(line,'分拣格口','via'+i,[['','请选择首程抵达站'],...Object.entries(d.stops).filter(([s])=>s!==p.src)]);
   const submit=btn('放入格口',()=>act(cmd('sort',{job:p.job,via:via.value}),'分拣完成，已换到更早抵达的班次。'),'primary');
   submit.disabled=true;via.onchange=()=>submit.disabled=!via.value;
   line.append(actions(submit));b.append(line);n.append(b);
 }
 return n;
}
function render(d,secret){
 $('time').textContent='世界时间 '+time(d.worldMs)+' · '+d.rate+'×';
 const root=document.createDocumentFragment();
 if(!d.signedIn){
   const n=card('guest','把小城的物产寄出去');
   n.append(note('在四座驿站领取物资，转到自己的另一站，或用一次性收件码交给朋友。也可以帮街坊分拣，让包裹早一点到。'));
   n.append(actions(link('登录账户','/account#desk','link primary'),link('查看车站','/transit','link')));root.append(n);
 }else{
   const tabs=el('div','','tabs');tabs.append(link('寄件','#dispatch'),link('收件码','#receive'),link('追踪','#tracker'),link('分拣','#sorting'));root.append(tabs);
   if(d.open.length)root.append(tracker(d));
   const g=el('div','','grid');g.append(office(d),receive(d,secret));root.append(g,dispatch(d));
   if(!d.open.length)root.append(tracker(d));
   root.append(sorting(d));
 }
 space.replaceChildren(root);
}
space.addEventListener('focusin',()=>clearTimeout(timer));space.addEventListener('pointerdown',()=>clearTimeout(timer));
$('refresh').onclick=()=>load();
function hide(){epoch++;clearTimeout(timer);space.replaceChildren();tell('');$('time').textContent='等待同步…'}
window.addEventListener('pagehide',hide);
window.addEventListener('pageshow',e=>{if(e.persisted)void load()});
document.addEventListener('visibilitychange',()=>document.hidden?hide():void load());
load();
