const $=id=>document.getElementById(id),space=$('workspace'),message=$('message'),api='/api/world/parties';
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
   const r=await fetch(api,{credentials:'same-origin',cache:'no-store',signal:controller.signal,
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
  session=d.session;
  render(d);tell(text);if(text)message.scrollIntoView({block:'nearest'});
  if(d.motions[0]?.open)timer=setTimeout(()=>load(),Math.max(3000,(d.motions[0].closes-d.worldMs)/d.rate+350));
 }catch{
  space.replaceChildren();$('time').textContent='尚未同步';tell(text+' 名册尚未同步，请刷新。');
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
const decode=(v,i)=>Math.floor(v/3**i)%3;
function detail(d,platform,old){
 const box=el('div','','policy');
 d.axes.forEach(([axis,options],i)=>{
  const row=el('div'),a=options[decode(platform,i)],b=old==null?null:options[decode(old,i)];
  row.append(el('span',axis),el('b',b&&b!==a?b+' → '+a:a));box.append(row);
 });
 return box;
}
function editor(d,c){
 const node=card('editor',c?'提议修订纲领':'创办党团'),names=d.names.map((n,i)=>[i,n]).filter(([i])=>!d.clubs.some(g=>g.label===i));
 if(!c&&(d.foundToday||!names.length)){
   node.append(note(d.foundToday?'今天已创办过党团。可以加入已有党团。':'街区名称已用完。'));return node;
 }
 const label=c?null:addSelect(node,'社名','society',names);
 const options=el('div','','fields axes');
 const selects=d.axes.map(([title,arr],i)=>{
  const sel=addSelect(options,title,'axis'+i,arr.map((t,j)=>[j,t]));
  sel.value=String(decode(c?.platform??0,i));return sel;
 });
 const encode=()=>selects.reduce((sum,s,i)=>sum+Number(s.value)*3**i,0);
 const submit=btn(c?'核对修订':'核对登记',()=>{
  const platform=encode();
  if(c&&platform===c.platform)return;
  const group=c?d.names[c.label]:d.names[+label.value],outline=d.axes.map(([,opts],i)=>opts[decode(platform,i)]).join('、');
  confirmAt(node,group+' · '+outline+(c?'。提案发布后，成员有 24 个世界小时表决。':'。登记后你将成为首任召集人。'),c?'确认发起':'确认登记',
    c?cmd('propose',{club:c.club,ticket:c.ticket,motion:d.motions[0]?.motion??null,base:c.platform,platform}):cmd('found',{label:+label.value,platform}),
    c?'已开放成员表决。':'党团已登记，其他玩家可查看纲领并加入。');
 },'primary');
 const update=()=>{submit.disabled=!!c&&encode()===c.platform;$('confirm')?.remove()};
 for(const sel of [...selects,label].filter(Boolean))sel.onchange=update;
 update();node.append(options,note(c?'至少修改一项。只有表决通过后才更新公开纲领。':'社名与以下三项纲领将公开。每个世界日可创办一次。'),actions(submit));
 return node;
}
function render(d){
 const mine=d.clubs.find(c=>c.ticket),head=d.motions[0];
 $('time').textContent='世界时间 '+time(d.worldMs)+' · '+d.rate+'×';
 space.replaceChildren();
 if(!d.signedIn){
  const guest=card('guest','街坊自治');
  guest.append(note('在游戏里组建党团、加入街坊、表决纲领。党团成员不自动获得参选资格或管理权限。'),link('登录后参与','/account#desk','link primary'));
  space.append(guest);
 }
 if(mine){
  const c=mine,node=card('mine',d.names[c.label],c.leader?'召集人':'成员');
  node.append(note('现行纲领 · '+c.n+' 名成员 · '+time(c.founded)+' 成立'),detail(d,c.platform));
  const desc=c.n===1?'最后一人离开，党团将归档。':c.leader?'资历最久的其他成员将接任召集人。':'';
  node.append(actions(btn('退出党团',()=>confirmAt(node,desc+'离开后不能补投当前提案，已投票继续有效。','确认退出',cmd('leave',{club:c.club,ticket:c.ticket}),'已退出党团。'),'rust')));
  space.append(node);
  if(head?.open){
    const m=head,b=card('ballot','纲领修订案','表决中');
    b.append(note(time(m.closes)+' 截止 · '+m.eligible+' 人登记，至少 '+(Math.floor(m.eligible/2)+1)+' 票赞成方可通过。'),detail(d,m.platform,m.base));
    if(m.voted)b.append(tag('已投票，截止后查看结果','ready'));
    else if(!m.admitted)b.append(note('提案开始后加入或重新加入，本次不能投票。'));
    else b.append(actions(...['赞成','反对'].map((name,i)=>btn(name,()=>confirmAt(b,'投票后不可更改。仅本团表决，不是议会或公投选票。','确认'+name,
     cmd('vote',{club:c.club,ticket:c.ticket,motion:m.motion,choice:1-i}),'你的表决已登记。'),i?'':'primary'))));
    space.append(b);
  }
  if(d.motions.some(m=>!m.open)){
   const hist=card('history','近期表决');
   for(const m of d.motions.filter(m=>!m.open)){
    const box=el('details');box.open=!head.open&&!hist.querySelector('details');
    box.append(el('summary',time(m.closes)+' · '+(m.passed?'通过':'未通过')),note('赞成 '+m.yes+' · 反对 '+m.no+' · 未投 '+(m.eligible-m.yes-m.no)),detail(d,m.platform,m.base));
    hist.append(box);
   }
   space.append(hist);
  }
  if(!head?.open&&c.leader){
   if(c.n>=2)space.append(editor(d,c));else node.append(note('满两名成员后，可发起纲领修订。'));
  }
 }
 const directory=card('directory','街区名册',d.clubs.length+' 团');
 if(d.clubs.length){
  const cards=el('div','','grid');
  for(const c of d.clubs){
   const row=el('article');
   row.append(bar(el('h3',d.names[c.label]),tag(c.ticket?'已加入':c.n+' / 64 人')),note(time(c.founded)+' 成立'),detail(d,c.platform));
   if(!mine&&d.signedIn&&c.n<64)row.append(btn('加入'+d.names[c.label],()=>confirmAt(row,'每个账户同时只能参加一个党团。','确认加入',cmd('join',{club:c.club,base:c.platform}),'已加入'+d.names[c.label]+'。'),'primary'));
   cards.append(row);
  }
  directory.append(cards);
 }else directory.append(note('还没有人登记党团。'));
 if(d.signedIn&&!mine){directory.append(link('创办党团 ↓','#editor','link'));space.append(directory,editor(d,null))}
 else space.append(directory);
}
function reset(){
 epoch++;session=null;clearTimeout(timer);space.replaceChildren();tell('');$('time').textContent='正在刷新名册…';
}
$('refresh').onclick=()=>load();
document.addEventListener('visibilitychange',()=>document.hidden?reset():load());
window.addEventListener('pagehide',reset);window.addEventListener('pageshow',e=>{if(e.persisted)void load()});
void load();
