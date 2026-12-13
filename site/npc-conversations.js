const $=id=>document.getElementById(id);
const endpoint='/api/world/npc-conversations';
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const date=t=>new Date(t+28800000).toISOString().slice(5,16).replace('T',' ');
let chosen=new URL(location.href).searchParams.get('uid')||'NPC-001';
let state=null,busy=false,pending=null,seq=0,abort=null,interval;
function note(msg,error=false){$('msg').className=error?'bad':'';$('msg').textContent=msg}
function clean(){
 clearInterval(interval);$('thread').replaceChildren();$('message').value='';
 $('work').hidden=true;state=null;$('profile').replaceChildren();$('intro').replaceChildren();$('friend').replaceChildren();
 $('clock').textContent='银杏路';$('cooldown').textContent='';
}
function lock(on){
 busy=on;$('work').setAttribute('aria-busy',String(on));
 for(const el of document.querySelectorAll('button,input,select'))el.disabled=on;
}
function wait(seconds){
 clearInterval(interval);const until=performance.now()+seconds*1000;
 const draw=()=>{
   const left=Math.max(0,Math.ceil((until-performance.now())/1000));
   $('cooldown').textContent=left?'给对方一点时间，约 '+left+' 秒后再聊。':'';
   $('send').disabled=busy||left>0;
   if(!left)clearInterval(interval);
 };
 if(seconds)interval=setInterval(draw,400);
 draw();
}
function line(text,mine=false){
 const list=$('thread');list.append(node('li',text,mine?'mine':''));
 while(list.children.length>15)list.firstChild.remove();
 list.scrollTop=list.scrollHeight;
}
function draw(d,answer,body){
 const n=d.npc;
 if(state?.viewer!==d.viewer||state?.npc.uid!==n.uid){
   $('thread').replaceChildren();$('message').value='';
   line('我是'+n.name+'。'+(d.memory?'还记得一起聊「'+d.memory.topic+'」那回吗？':d.topic?'上回说到'+d.topic+'，想接着聊吗？':'想聊点什么？'));
 }
 state=d;
 $('work').hidden=false;$('guest').hidden=d.authenticated;$('composer').hidden=!d.authenticated;
 $('clock').textContent='街区时间 '+date(d.worldMs)+' · UTC+8';
 $('friend').replaceChildren(...d.people.map(p=>{
   const o=node('option',p.name+' · '+p.uid);o.value=p.uid;o.selected=p.uid===n.uid;return o;
 }));
 $('meet').href='/neighborhood-diary?uid='+n.uid;
 $('life-log').href='/npc-life?uid='+encodeURIComponent(n.uid);
 const profile=$('profile');profile.replaceChildren(node('h3',(n.current?'本段日程':'下一站')+' · '+n.site),
    node('p',date(n.starts)+' 至 '+date(n.ends).slice(-5),'sub'));
 if(d.memory)profile.append(node('p','上次互助 · '+d.memory.topic),node('p',date(d.memory.at)+' · '+d.memory.place,'sub'));
 const initial=node('div',n.name[0]);initial.id='initial';
 const text=node('div');text.append(node('h2',n.name),node('p',n.role,'sub'));
 $('intro').replaceChildren(initial,text,node('p',d.authenticated?'好感 '+d.affinity:'街坊','sub'));
 if(answer&&d.viewer===body.viewer&&answer.uid===n.uid){
   line(body.message,true);line(answer.reply);$('message').value='';
 }
}
async function request(uid,body){
 abort=new AbortController();const timer=setTimeout(()=>abort?.abort(),10000);
 try{
   const r=await fetch(endpoint+(body?'':'?uid='+encodeURIComponent(uid)),{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},credentials:'same-origin',cache:'no-store',signal:abort.signal,body:body?JSON.stringify(body):undefined});
   const d=await r.json();if(!r.ok||!d.ok){
     const e=new Error();if(r.status>=400&&r.status<500){e.reason=d.error||'请求未完成。';e.status=r.status}throw e;
   }
   return d;
 }finally{clearTimeout(timer)}
}
async function sync(body=null){
 if(busy)return;
 const run=++seq;lock(true);clearInterval(interval);let msg='',answer=null;
 note(body?'正在发送…':'');
 try{
   if(body){
     try{answer=await request(chosen,body);pending=null}
     catch(e){if(!e.reason)throw e;pending=null;msg=e.status===429?'消息发得有些密。':e.reason}
   }
   if(run!==seq)return;
   let d;
   try{d=await request(chosen)}
   catch(e){if(e.status!==404)throw e;chosen='NPC-001';d=await request(chosen);msg='那位街坊暂时没开通聊天，先看看岚见。'}
   if(run!==seq)return;
   if(!d.authenticated||d.viewer!==pending?.viewer||d.npc.uid!==pending?.uid)pending=null;
   if(body&&d.viewer!==body.viewer)msg='登录状态变化，请重新选择街坊。';
   draw(d,answer,body);
   if(pending){$('message').value=pending.message;msg='刚才的消息还没有确认。原样发送可核对上次结果。'}
   note(msg,!!msg);
 }catch{
   if(run!==seq)return;
   clean();note(body?'消息确认中断，请刷新。':'暂时没接通，请刷新。',true);
 }finally{if(run===seq){lock(false);wait(state?.wait||0)}}
}
$('refresh').onclick=()=>sync();
$('friend').onchange=()=>{if(busy)return;chosen=$('friend').value;pending=null;history.replaceState(null,'','/npc-conversations?uid='+chosen);sync()};
for(const text of ['你在哪里？','有什么爱好？','还记得我吗？','然后呢？']){
 const btn=node('button',text);btn.type='button';btn.onclick=()=>{$('message').value=text;$('message').focus()};$('picks').append(btn);
}
$('composer').onsubmit=e=>{
 e.preventDefault();if(busy||!state?.authenticated||$('send').disabled)return;
 const message=$('message').value.trim();
 if(!message)return;
 if(!pending||pending.message!==message||pending.uid!==chosen||pending.viewer!==state.viewer)
   pending={uid:chosen,viewer:state.viewer,message,requestId:crypto.randomUUID()};
 sync(pending);
};
window.addEventListener('pagehide',()=>{seq++;abort?.abort();lock(false);clean();pending=null});
window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)sync()});
sync();
