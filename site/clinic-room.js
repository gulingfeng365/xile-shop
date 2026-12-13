const $=id=>document.getElementById(id);
const endpoint='/api/world/clinic-room';
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const names={music:'耳机',window:'靠垫'},status={open:'可以签到',waiting:'已预约',resting:'休整中',missed:'已过期',complete:'已完成',canceled:'已取消'};
const date=(t,full=false)=>new Date(t+28800000).toISOString().slice(full?0:5,16).replace('T',' ');
const time=t=>date(t).slice(-5);
const span=v=>date(v.slot)+' 至 '+time(v.slot+1320000);
const tabs=['visits','support','records'];
let data=null,tab='visits',busy=false,retry=null,seq=0,abort=null,refreshAt=0,update=0,sampled=0;
function clearTimers(){clearTimeout(refreshAt);clearInterval(update)}
function clear(){
 clearTimers();data=null;
 $('work').hidden=$('guest').hidden=true;
 $('board').replaceChildren();$('summary').replaceChildren();$('clock').textContent='街区时间';
}
function lock(on){
 busy=on;$('work').setAttribute('aria-busy',String(on));
 for(const b of document.querySelectorAll('button')){
   if(on){b.dataset.was=String(b.disabled);b.disabled=true}
   else if(b.hasAttribute('data-was')){b.disabled=b.dataset.was==='true';delete b.dataset.was}
 }
}
function note(msg,bad=false){$('msg').className=bad?'bad':'';$('msg').textContent=msg}
function action(text,body,confirmText='',secondary=false){
 const b=node('button',text,secondary?'':'primary');b.type='button';b.dataset.action=body.action;
 if(body.activity)b.dataset.activity=body.activity;
 if(body.slot)b.dataset.slot=body.slot;
 b.onclick=()=>{
   if(busy||!data?.authenticated||confirmText&&!confirm(confirmText))return;
   const key=JSON.stringify(body);if(key!==retry?.key)retry={key,body:{...body,requestId:crypto.randomUUID()}};
   sync(retry.body);
 };
 return b;
}
function progress(value,max,label){
 const bar=node('progress');bar.max=max;bar.value=value;bar.setAttribute('aria-label',label);return bar;
}
function prep(){
 const s=$('summary');
 s.append(node('h2','帮街坊加一个座'),node('p','每场有两个固定座位，另有一把折叠椅。开场前选一件公用物品，布置第三席。'),
 node('p','靠垫配窗边小憩，耳机配弦乐。用对装备，第三席额外恢复 4 点体力。'),
 node('p','每场一位志愿者，每个街区日最多两班。布置后不能收回，也不能预约同一场。','sub'));
}
function visits(){
 const s=$('summary'),v=data.active;
 const line=node('div','','row');
 line.append(node('h2','休整室体力'),node('strong',data.stamina+' / 100'));
 s.append(line,progress(data.stamina,100,'休整室体力'));
 if(!v){
   const recent=data.history.find(x=>x.status==='complete');
   if(recent)s.append(node('p','上次休整 · '+data.types[recent.activity].name+'，体力 '+recent.stamina+' → '+recent.after+'。'));
   s.append(node('p','只记本室的游戏体力。首次为 55，休整后每过一小时减 1，最低 20。','sub'));
   if(tab==='visits')s.append(node('p','今天还可预约 '+data.allowance+' 次。取消或错过也计一次。','sub'));
   return;
 }
 s.append(node('h3',status[v.status]+' · '+v.seat+' 号座'),node('p',span(v)+' 签到'));
 if(v.status==='resting'){
   const delta=node('p','','sub'),bar=progress(0,v.done-v.arrived,'休整进度');
   s.append(node('p',data.types[v.activity].name+' · '+time(v.done)+' 结束'),bar,delta,node('p','离开后也会按时完成。','sub'));
   function draw(){
     const left=Math.max(0,v.done-data.worldMs-(performance.now()-sampled)*data.rate);
     bar.value=bar.max-left;
     delta.textContent=left?'预计还有 '+Math.ceil(left/data.rate)+' 秒（现实时间）':'正在核对休整结果…';
   }
   draw();update=setInterval(draw,250);return;
 }
 if(v.status==='open'){
   const bonus=v.seat===3?data.slots.find(x=>x.slot===v.slot)?.kit:null;
   s.append(node('p','选择一项签到，体力最多恢复到 100。','sub'));
   if(bonus)s.append(node('span','这把椅子配有'+names[bonus]+'。','tag'));
   for(const [id,t] of Object.entries(data.types)){
     s.append(action(t.name+' · '+t.minutes+' 分钟 · +'+(t.gain+(bonus===id?4:0)),{action:'arrive',ticket:v.ticket,activity:id}));
   }
 }else s.append(node('p','开场后回来签到。未签到的预约会自动过期。','sub'));
 s.append(action('取消预约',{action:'cancel',ticket:v.ticket},'确认释放 '+date(v.slot)+' 的座位？',true));
}
function slots(){
 const helper=tab==='support',s=$('board'),u=node('ul');
 s.append(node('h2',helper?'挑一班布置加座':'选择签到时段'),
 node('p',helper?'物品由休整室提供，不动个人背包。':'每半小时一场，前 22 分钟可签到。一次只能预约一场，想换时间请先取消。','sub'));
 for(const v of data.slots){
   if(helper&&v.slot<=data.worldMs||!helper&&v.until<=data.worldMs)continue;
   const li=node('li'),left=node('div');
   const own=data.active?.slot===v.slot;
   left.append(node('h3',helper?date(v.slot)+' 开场':span(v)));
   let desc='余 '+v.remaining+' / '+v.capacity+' 席';
   if(v.kit)desc+=' · 加座配'+names[v.kit];
   if(!helper&&v.slot<=data.worldMs)desc+=' · 本场';
   left.append(node('small',desc));li.append(left);
   if(v.mine)li.append(node('span','你已布置','tag'));
   else if(own)li.append(node('span',status[data.active.status],'tag'));
   else if(helper){
     if(v.helper)li.append(node('span','已有人布置','tag'));
     else if(v.covered>=2)li.append(node('span','当天已值两班','tag'));
     else {
       const row=node('div','','row');
       for(const id of ['window','music'])row.append(action('放'+names[id],{action:'help',slot:v.slot,activity:id},'为 '+date(v.slot)+' 开场的街坊放好'+names[id]+'？布置后你不能预约这一场。',id==='music'));
       li.append(row);
     }
   }else if(data.history.some(x=>x.slot===v.slot&&x.status==='complete'))li.append(node('span','已参加','tag'));
   else if(!v.remaining)li.append(node('span','已满','tag'));
   else if(!data.active&&data.allowance)li.append(action('预约',{action:'book',slot:v.slot}));
   u.append(li);
 }
 s.append(u);
}
function records(){
 const s=$('board'),u=node('ul');
 s.append(node('h2','最近的预约'),node('p','最近十二次，按预约时间排列。','sub'));
 for(const v of data.history){
   const li=node('li'),txt=node('div');txt.append(node('h3',date(v.slot,true)+' · '+v.seat+' 号座'));
   if(v.arrived)txt.append(node('small',time(v.arrived)+' 至 '+time(v.done)+' · '+data.types[v.activity].name));
   if(v.after!=null)txt.append(node('p','体力 '+v.stamina+' → '+v.after+(v.extra?' · 加座用品匹配':'') ));
   li.append(txt,node('span',status[v.status],'tag'));u.append(li);
 }
 if(!data.history.length)u.append(node('li','还没预约过。','sub'));s.append(u);
 const h=node('ul');s.append(node('h2','最近的志愿班次'),node('p','最多显示八班。只看加座有无使用。','sub'));
 for(const v of data.shifts){
   const li=node('li');li.append(node('h3',date(v.slot,true)+' · '+names[v.kit]),node('span',v.served?'街坊已签到':data.worldMs>=v.slot+1320000?'无人使用':'等街坊到来','tag'));
   h.append(li);
 }
 if(!data.shifts.length)h.append(node('li','还没有布置过加座。','sub'));s.append(h);
}
function paint(){
 clearTimers();
 $('clock').textContent='同步于 '+date(data.worldMs,true)+' · UTC+8';
 $('work').hidden=!data.authenticated;$('guest').hidden=data.authenticated;
 $('board').replaceChildren();$('summary').replaceChildren();
 if(!data.authenticated){tab='visits';return}
 for(const id of tabs)$(id).setAttribute('aria-pressed',String(tab===id));
 if(tab==='support')prep();else visits();
 if(tab==='records')records();else slots();
 // One wake at a real transition of an active ticket, never a background poll.
 const a=data.active;
 if(a){
   const t=a.done??(a.status==='waiting'?a.slot:a.slot+1320000);
   refreshAt=setTimeout(()=>{if(!document.hidden&&!busy)sync()},Math.max(800,(t-data.worldMs)/data.rate-(performance.now()-sampled)+120));
 }
}
async function request(body){
 abort=new AbortController();const timer=setTimeout(()=>abort?.abort(),10000);
 try{
   const r=await fetch(endpoint,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},credentials:'same-origin',cache:'no-store',signal:abort.signal,body:body?JSON.stringify(body):undefined});
   const d=await r.json();if(!r.ok||!d.ok){
     const e=new Error();if(r.status>=400&&r.status<500)e.reason=d.error||'请求未完成。';throw e;
   }
   return d;
 }finally{clearTimeout(timer)}
}
async function sync(body){
 if(busy)return;
 const run=++seq;lock(true);clearTimers();let msg='',bad=false;
 note(body?'正在核对…':'');
 try{
   if(body){
     try{
       await request(body);
       msg={book:'已为你留座。',cancel:'已取消，可以重新选一场。',arrive:'签到成功。',help:'加座已开放，可在我的记录里看使用情况。'}[body.action];
       retry=null;
       if(body.action==='book')tab='visits';
     }catch(e){if(!e.reason)throw e;retry=null;bad=true;msg=e.reason}
   }
   if(run!==seq)return;
   const next=await request();if(run!==seq)return;
   if(!next.authenticated){retry=null;msg=''}
   if(data?.active?.status==='resting'&&next.history?.some(v=>v.ticket===data.active.ticket&&v.status==='complete'))msg='休整结束，已记下这次体力变化。';
   data=next;sampled=performance.now();paint();note(msg,bad);
   if(body&&!bad)window.scrollTo(0,Math.max(0,$('msg').getBoundingClientRect().top+scrollY-20));
 }catch{
   if(run!==seq)return;
   clear();note(msg?msg+' 请刷新查看。':body?'还没收到确认，请先刷新查看结果。':'休整室暂时没连上，请刷新。',true);
 }finally{if(run===seq)lock(false)}
}
$('refresh').onclick=()=>sync();
for(const id of tabs)$(id).onclick=()=>{if(!busy&&data){tab=id;note('');paint()}};
window.addEventListener('pagehide',()=>{seq++;abort?.abort();lock(false);clear()});
window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)sync()});
sync();
