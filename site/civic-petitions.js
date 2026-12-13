const $=id=>document.getElementById(id),space=$('workspace'),message=$('message'),api='/api/world/civic-petitions';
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
let session=null,busy=false,epoch=0,timer;
const cmd=(op,data={})=>({op,session,requestId:crypto.randomUUID(),...data});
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
   const r=await fetch(api+(body?'':location.search),{credentials:'same-origin',cache:'no-store',signal:controller.signal,
    ...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
   const d=await r.json();if(r.status>=500)throw Error();
   if(!r.ok||!d.ok){const e=Error(typeof d.error==='string'?d.error:'操作失败，请刷新。');e.safe=true;throw e}
   return d;
 }finally{clearTimeout(alarm)}
}
async function load(text=''){
 if(busy||document.hidden)return;
 const id=epoch;clearTimeout(timer);lock(true);
 try{
  const d=await fetchJSON();
  if(id!==epoch)return;
  session=d.session??null;
  render(d);tell(text);if(text)message.scrollIntoView({block:'nearest'});
  const future=d.items?.filter(i=>i.closes>d.worldMs).map(i=>i.closes)??[];
  if(future.length)timer=setTimeout(()=>load(),Math.max(3000,(Math.min(...future)-d.worldMs)/d.rate+350));
 }catch(e){
  space.replaceChildren();$('time').textContent='尚未同步';tell(e.safe?e.message:text+' 联署簿尚未同步，请刷新。');space.append(link('返回联署簿','/civic-petitions','link'));
 }finally{
  lock(false);if(id!==epoch&&!document.hidden)void load();
 }
}
async function act(body,success){
 if(busy)return;
 const id=epoch;clearTimeout(timer);lock(true);tell('正在核对…');
 let text;
 try{const r=await fetchJSON(body);text=r.replayed?'这次操作已登记，以下是最新状态。':success}
 catch(e){
  if(e.safe)text=e.message;
  else if(id===epoch){
    tell('尚未收到确认。请重试原操作，或刷新核对。',()=>act(body,success));message.scrollIntoView({block:'nearest'});
  }
 }finally{
  lock(false);
  if(id!==epoch){if(!document.hidden)void load();return}
  if(text)await load(text);
  else space.inert=true;
 }
}
function confirmAt(node,prompt,label,body,result){
 $('confirm')?.remove();
 const q=el('div');q.id='confirm';q.tabIndex=-1;
 q.append(el('p',prompt),actions(btn(label,()=>act(body,result),'primary'),btn('返回',()=>q.remove())));
 node.append(q);q.focus({preventScroll:true});q.scrollIntoView({block:'nearest'});
}
const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
const href=p=>'/civic-petitions?receipt='+encodeURIComponent(p.receipt);
const title=(d,p)=>d.scopes[p.scope][0]+' · '+d.themes[p.topic][0];
function editor(d){
 const root=card('editor','发起联署','每日 1 案');
 if(d.opened){root.append(note('今天已发起过联署。下个世界日可再发起。'));return root}
 const fields=el('div','','fields');
 const subject=addSelect(fields,'议题','topic',d.themes.map(([t],i)=>[i,t]));
 const area=addSelect(fields,'适用范围','scope',d.scopes.map(([t,n],i)=>[i,t+' · '+n+' 人送审']));
 const summary=el('p','','panel'),hint=note('');
 const send=btn('核对提案',()=>{
   const topic=+subject.value,scope=+area.value;
   confirmAt(root,d.scopes[scope][0]+' · '+d.themes[topic][1]+' 公开征集 '+d.scopes[scope][1]+' 人联署，不自动计入你的签名。',
    '确认发起',cmd('open',{topic,scope}),'已发起联署。你可以自愿签名。');
 },'primary');
 function update(){
   $('confirm')?.remove();
   const topic=+subject.value,scope=+area.value;
   const p=d.items.find(i=>i.topic===topic&&i.scope===scope&&i.closes>d.worldMs);
   send.disabled=!!p;summary.textContent=d.themes[topic][1];
   hint.textContent=p?'同一范围已发起这一议题，'+stamp(p.closes)+' 后可再发起。':'征集期 3 个世界日。达标后自动送审，不等于批准。';
 }
 subject.onchange=area.onchange=update;update();
 root.append(fields,summary,hint,actions(send));return root;
}
function printReceipt(d,p){
 const root=card('receipt','送审回执','已送审 · 待审查');
 root.append(el('h3',title(d,p)),el('p',d.themes[p.topic][1]),el('p','有效签名 '+p.total+' 人，达到 '+p.threshold+' 人门槛。','panel'),
  note('发起：'+stamp(p.opened)),note('送审：'+stamp(p.sent)),note('原截止：'+stamp(p.closes)),
  note('资格：登录游戏账户，每个账户限一份有效签名。范围仅指建议适用地。'),
  note('本案已锁定，结果仅说明达到送审门槛，不代表议会批准或公投通过。'),
  el('p','送审编号'),el('p',p.receipt,'number'),link('返回联署簿','/civic-petitions','link primary'));
 return root;
}
function entry(d,p){
 const row=el('article'),expired=p.closes<=d.worldMs;
 row.id='file-'+p.id;row.dataset.topic=p.topic;row.dataset.scope=p.scope;
 row.append(bar(el('h3',title(d,p)),tag(p.sent?'已送审':expired?'已截止':p.signed?'我已签名':p.mine?'我发起的':'征集中',p.sent||p.signed?'ready':'')),
  el('p',d.themes[p.topic][1]));
 const progress=el('progress');progress.max=p.threshold;progress.value=p.total;progress.setAttribute('aria-label','有效签名');
 row.append(progress,note('有效签名 '+p.total+' / '+p.threshold+' 人'));
 if(p.sent)row.append(link('查看送审回执',href(p),'link'));
 else if(expired)row.append(note('未达门槛，未送审。'));
 else{
  row.append(note('还差 '+(p.threshold-p.total)+' 人 · '+time(p.closes)+' 截止'));
  if(d.signedIn){
   const ask=p.signed?'撤回签名':'参与联署';
   row.append(actions(btn(ask,()=>confirmAt(row,p.signed?'撤署后不再计入人数。':'达标后立即锁定，不能撤回。签名不计为选票。',
     p.signed?'确认撤署':'确认签名',cmd(p.signed?'retract':'sign',{file:p.id,revision:p.revision}),
     p.signed?'签名已撤回。':'签名已登记。'),p.signed?'rust':'primary')));
  }
 }
 return row;
}
function render(d){
 space.replaceChildren();
 if(d.receipt){
   $('time').textContent='公开送审记录 · 只读';space.append(printReceipt(d,d.receipt));return;
 }
 $('time').textContent='世界时间 '+time(d.worldMs)+' · '+d.rate+'×';
 if(!d.signedIn){
   const guest=card('guest','居民联署簿');
   guest.append(note('登录后自愿签名，发起人也不例外。只公布人数和回执，不公示账户。'),link('登录后参与','/account#desk','link primary'));space.append(guest);
 }
 const list=card('petition-list','街坊提案',d.items.filter(p=>!p.sent&&p.closes>d.worldMs).length+' 案征集中');
 list.append(note('银杏路 3 人，全市 5 人。每个账户限签一次，达标即锁定送审。'));
 if(d.signedIn&&!d.opened)list.append(link('发起联署 ↓','#editor','link'));
 const active=el('div','','grid'),past=el('details'),old=el('div','','grid');past.append(el('summary','已结束的征集'),old);
 for(const p of d.items)(p.sent||p.closes<=d.worldMs?old:active).append(entry(d,p));
 if(active.childElementCount)list.append(active);else list.append(note('目前没有正在征集的提案。'));
 if(old.childElementCount)list.append(past);
 space.append(list);
 const queue=card('receipt-list','送审清单','按送审时间');
 queue.append(note('最近 12 案。回执可查阅，未作批准决定。'));
 const cards=el('div','','grid');
 for(const p of d.receipts){
  const row=el('article');
  row.append(el('h3',title(d,p)),note(time(p.sent)+' · '+p.total+' 人联署'),link('查看送审回执',href(p),'link'));
  cards.append(row);
 }
 if(cards.childElementCount)queue.append(cards);else queue.append(note('还没有达到门槛的提案。'));
 space.append(queue);
 if(d.signedIn)space.append(editor(d));
}
function reset(){
 epoch++;session=null;clearTimeout(timer);space.replaceChildren();tell('');$('time').textContent='正在刷新联署簿…';
}
$('refresh').onclick=()=>load();
document.addEventListener('visibilitychange',()=>document.hidden?reset():load());
window.addEventListener('pagehide',reset);window.addEventListener('pageshow',e=>{if(e.persisted)void load()});
void load();
