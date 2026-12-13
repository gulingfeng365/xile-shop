const $=k=>document.getElementById(k);
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e};
const date=t=>new Date(t+28800000).toISOString().slice(0,16).replace('T',' ');
let data=null,run=0,ac,busy=false;
function lock(value){
 busy=value;document.querySelectorAll('button').forEach(b=>b.disabled=value);
}
function note(s,bad=false){$('status').textContent=s;$('status').className=bad?'bad':''}
function clear(){
 data=null;$('stack').replaceChildren();$('box').hidden=true;$('guest').hidden=true;
 $('count').textContent='';$('clock').textContent='银杏路 · 约簿回信';$('notice').textContent='';$('prefs').textContent='';
}
function letter(m,open){
 const entry=node('details','',m.seen===null?'new':'');entry.open=open;
 const title=node('summary'),by=node('div','','by');
 by.append(node('strong',m.name+' · '+m.topic),node('span',m.seen===null?'未读':'已读',m.seen===null?'tag':'muted'));
 title.append(by,node('span',date(m.delivered)+' 收到 · '+m.uid,'muted'));
 const card=node('div','','letter'),actions=node('div','','actions');
 card.append(node('p',m.greeting),node('p',date(m.at)+'，在'+m.place+'，'+(m.kept?'你如约来了。':'')+'谢谢你和我一起想「'+m.topic+'」的事。'),
    node('blockquote',m.feedback),node('p',m.invite),node('p','见面记录来自街坊约簿。下一次碰面由你决定。','muted'));
 if(m.seen===null){
   const btn=node('button','标为已读');btn.onclick=()=>sync({action:'read',viewer:data.viewer,letter:m.letter});actions.append(btn);
 }
 const link=node('a','查看 '+m.name+' 的日程 ↗');link.href='/neighborhood-diary?uid='+m.uid;
 actions.append(link);card.append(actions);entry.append(title,card);return entry;
}
function paint(d,keep){
 const old=data?.viewer;clear();data=d;
 $('clock').textContent='街区时间 '+date(d.worldMs).slice(5)+' · UTC+8';
 $('guest').hidden=d.authenticated;if(!d.authenticated)return;
 $('box').hidden=false;
 $('prefs').textContent=d.enabled?'正在收信':'收信已关闭';
 $('notice').textContent=d.enabled?'关闭后不再收新信。已经收到的信仍可阅读。':d.revision===0?
 '开启后，可收到近 7 个游戏日里你当面帮过的街坊写来的信。':'再次开启，只收新互助的回信。停收期间的事不会补寄。';
 $('switch').textContent=d.enabled?'停止收信':d.revision===0?'同意并开启收信':'重新开启收信';
 $('empty').hidden=d.letters.length>0;$('count').textContent='最近 '+d.letters.length+' 封';
 for(const [i,m] of d.letters.entries())$('stack').append(letter(m,(i===0&&m.seen===null)||(d.viewer===old&&keep===m.letter)));
}
async function request(b){
 const ctrl=ac=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
 try{
   const r=await fetch('/api/world/npc-mail',{method:b?'POST':'GET',body:b?JSON.stringify(b):undefined,
     headers:b?{'content-type':'application/json'}:{},signal:ctrl.signal,cache:'no-store',credentials:'same-origin'});
   const d=await r.json();if(!r.ok||!d.ok){
     const e=new Error();if(r.status>=400&&r.status<500)e.reason=d.error;throw e;
   }
   return d;
 }finally{clearTimeout(timer)}
}
async function sync(body=null){
 if(busy)return;
 const id=++run;lock(true);note('正在核对信箱…');
 try{
   let msg='';
   if(body){
     try{await request(body)}
     catch(e){if(!e.reason)throw e;msg=e.reason}
     if(id!==run)return;
   }
   let d=await request();if(id!==run)return;
   if(body&&body.viewer!==d.viewer)msg='登录已变化，请核对收信状态。';
   let fresh=false;
   if(!msg&&(!body||body.action==='on')&&d.enabled&&d.letters.every(m=>m.seen!==null)){
     const answer=await request({action:'sync',viewer:d.viewer,revision:d.revision,cursor:d.letters[0]?.letter||''});
     if(id!==run)return;
     fresh=answer.received;d=await request();if(id!==run)return;
   }
   paint(d,body?.letter);note(msg||(fresh&&d.letters?.[0]?.seen===null?'收到一封新信。':''),!!msg);
 }catch(e){
   if(id!==run)return;
   clear();note(e.reason||(body?'操作结果尚未确认，请刷新核对。':'暂时读不到信箱，请刷新。'),true);
 }finally{if(id===run)lock(false)}
}
$('refresh').onclick=()=>sync();
$('switch').onclick=()=>{if(data?.viewer&&!busy)sync({viewer:data.viewer,action:data.enabled?'off':'on',revision:data.revision,requestId:crypto.randomUUID()})};
window.addEventListener('pagehide',()=>{run++;ac?.abort();lock(false);clear()});
window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){run++;ac?.abort();lock(false);clear()}else sync()});
sync();
