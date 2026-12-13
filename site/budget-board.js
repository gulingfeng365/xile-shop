const $=s=>document.querySelector(s),api='/api/world/budget-board',desk=$('#desk');
let data,busy=false,pending=null,timer;
const node=(tag,cls,text)=>{
 const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;
};
const link=(href,title,cls='button')=>{const n=node('a',cls,title);n.href=href;return n};
const btn=(title,event,cls='')=>{const b=node('button',cls,title);b.type='button';b.onclick=event;return b};
const two=n=>String(n).padStart(2,'0');
const time=ms=>{const d=new Date(ms+28800000);return two(d.getUTCMonth()+1)+'月'+two(d.getUTCDate())+'日 '+two(d.getUTCHours())+':'+two(d.getUTCMinutes())};
const name=key=>data.services[key].label;
const today=()=>data.plans.filter(p=>p.day===data.day);
const remain=()=>data.capacity-data.used;
const amount=p=>p.hours+' 小时 × '+p.slots+' 栏 = '+p.units+' 格';
function status(text,bad=false){
 const n=$('#status');n.textContent=text;n.className=bad?'error':'';if(text)n.focus();
}
function lock(v){busy=v;desk.inert=v;desk.setAttribute('aria-busy',String(v));$('#refresh').disabled=v}
function overview(){
 $('#clock').textContent='世界时间 '+time(data.worldMs);
 $('#summary').textContent='还剩 '+remain()+' 格 · 已分配 '+data.used+' 格';
 const bar=$('#meter');bar.replaceChildren();
 for(let i=0;i<data.capacity;i++)bar.append(node('i',i<data.used?'used':''));
 const target=$('#panels');target.replaceChildren();
 if(!data.panels.length)target.append(node('p','empty','当前没有开放的展位。申请通过后，公告会在这里刊出。'));
 for(const p of data.panels){
   const a=node('article');
   a.append(node('h3','',name(p.service)),node('p','muted',p.slots+' 栏 · 至 '+time(p.expires)));
   for(const item of p.items){
     const note=node('div','announcement');note.append(node('b','',item.title),node('span','muted',item.detail),
        node('span','muted',({jobs:'交图',calendar:'开始',transit:'发车'})[p.service]+'：'+time(item.at)));
     a.append(note);
   }
   if(p.items.length<p.slots)a.append(node('p','muted','还有 '+(p.slots-p.items.length)+' 栏等待新消息。'));
   a.append(link(data.services[p.service].href,'前往'+name(p.service)));target.append(a);
 }
}
const values=()=>({hours:Number($('#hours').value),slots:Number($('#slots').value),service:$('#service').value});
function preview(){
 if(!data)return;
 const {hours,slots}=values(),fees=hours*slots,my=today().filter(p=>p.mine);
 const no=my.some(p=>p.outcome==='pending')?'已有申请在等审核。':my.length>=3?'今天已提过三次。':today().length>=32?'今天已收满三十二份。':
   fees>remain()?'剩余额度不够。':data.worldMs+hours*3600000>data.closes?'时长会跨日，请缩短或明天再来。':'';
 const text=$('#preview');
 text.textContent=hours+' 小时 × '+slots+' 栏 = '+fees+' 格。'+(no||'若现在通过，今天还剩 '+(remain()-fees)+' 格。');
 text.className=no?'warn':'';$('#submit').disabled=!!no;
}
function queue(){
 $('#proposal').hidden=!data.signedIn;
 const sign=$('#login');sign.replaceChildren();
 if(!data.signedIn)sign.append(link('/account#desk','登录后申请'));
 const eligible=$('#eligibility');
 eligible.replaceChildren();
 if(data.qualified)eligible.append(node('p','muted','你已结课，可以审阅其他街坊的提案。'));
 else if(data.signedIn)eligible.append(link('/school','完成银杏路生活课后可审核 ↗',''));
 else eligible.append(node('p','muted','登录后可查看审核资格。'));
 const area=$('#requests');area.replaceChildren();
 const waiting=today().filter(p=>p.outcome==='pending');
 if(!waiting.length)area.append(node('p','empty','暂时没有待审提案。'));
 for(const p of waiting){
   const tile=node('article'),heading=node('div','row');
   heading.append(node('h3','',name(p.service)),node('span','',p.mine?'我的提案':'待审'));
   tile.append(heading,node('p','',amount(p)),node('p','muted',time(p.opened)+' 提交'));
   if(p.mine)tile.append(btn('撤回申请',()=>send({op:'withdraw',id:p.id}),'withdraw'));
   else if(data.qualified){
     const reason=p.units>remain()?'配额不足。':data.worldMs+p.hours*3600000>data.closes?'剩余时长不够。':
       data.panels.some(f=>f.service===p.service)?'本项目正在展示，结束后可再审。':'';
     if(reason)tile.append(node('p','muted',reason));
     else tile.append(btn('通过并分配 '+p.units+' 格',()=>send({op:'approve',id:p.id}),'primary approve'));
     const l=node('label','','退回理由'),sel=node('select','comment');
     for(const [key,title] of Object.entries(data.reasons)){const option=node('option','',title);option.value=key;sel.append(option)}
     l.append(sel);tile.append(l,btn('按此理由退回',()=>send({op:'decline',id:p.id,comment:sel.value}),'decline'));
   }
   area.append(tile);
 }
 preview();
}
function journal(){
 const a=$('#archive');a.replaceChildren();
 const archive=data.plans.filter(p=>p.outcome!=='pending').sort((x,y)=>(y.decided||y.opened)-(x.decided||x.opened));
 if(!archive.length)a.append(node('p','empty','今天和昨天还没有审结记录。'));
 for(const p of archive){
   const card=node('div','entry'),top=node('div','row'),passed=p.outcome==='approve';
   const verdict={approve:p.active?'展出中':'已结束',decline:'已退回',withdraw:'已撤回',expired:'换期未审'}[p.outcome];
   top.append(node('b','',name(p.service)),node('span',passed?'approved':'',verdict));
   card.append(top,node('p','',passed?amount(p):'申请 '+p.units+' 格 · 未使用'));
   if(p.comment)card.append(node('p','muted',data.reasons[p.comment]));
   card.append(node('p','muted',(p.mine?'我的提案 · ':p.acted?'我审核 · ':'')+time(p.decided||p.opened)+(p.expires?' 至 '+time(p.expires):'')));
   a.append(card);
 }
}
function draw(){
 overview();queue();journal();
 clearTimeout(timer);
 // A client timer never closes an allocation. It only prompts a fresh read.
 const end=Math.min(data.closes,...data.panels.map(p=>p.expires));
 timer=setTimeout(()=>{
   if(data&&!busy){$('#panels').replaceChildren(node('p','empty','展示时段可能已变化，刷新后查看。'));$('#refresh').textContent='刷新时段 ↻'}
 },Math.max(1000,(end-data.worldMs)/data.rate+100));
}
async function refresh(msg=''){
 if(busy)return;lock(true);
 try{
   const r=await fetch(api,{cache:'no-store'}),v=await r.json();if(!r.ok||!v.ok)throw Error();
   if(v.context!==data?.context||v.day!==data?.day)pending=null;
   data=v;draw();desk.hidden=false;status(msg);
 }catch{
   data=null;desk.hidden=true;$('#summary').textContent='暂时读不到配额';$('#clock').textContent='';$('#meter').replaceChildren();
   status(msg?msg+' 暂时读不到新记录，请刷新。':'展板暂不可用，请稍后刷新。',true);
 }finally{lock(false)}
}
async function send(body){
 if(!data||busy)return;
 const info={...body,context:data.context,day:data.day},key=JSON.stringify(info);
 if(pending?.key!==key)pending={key,cmd:{...info,requestId:crypto.randomUUID()}};
 lock(true);let msg='';
 try{
   const r=await fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(pending.cmd)});
   if(r.status>=500)throw Error();
   const v=await r.json();pending=null;
   if(r.ok&&v.ok)msg=v.replayed?'已核对原收据，未重复登记。':v.message;
   else if([401,403,409].includes(r.status))msg=v.error;
   else status(v.error||'请检查提交内容。',true);
 }catch{status('尚未确认。请保持内容不变重试，或刷新核对。',true)}
 finally{lock(false)}
 if(msg)await refresh(msg);
}
$('#refresh').onclick=()=>refresh();
$('#proposal').onchange=()=>preview();
$('#proposal').onsubmit=e=>{e.preventDefault();send({op:'submit',...values()})};
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
