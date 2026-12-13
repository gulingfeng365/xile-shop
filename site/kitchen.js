const $=id=>document.getElementById(id),endpoint='/api/world/kitchen';
const el=(t,s='',c='')=>{const n=document.createElement(t);n.textContent=s;if(c)n.className=c;return n};
const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
const brief=p=>[state.labels[p.cut],state.labels[p.vessel],state.labels[p.heat],p.minutes+' 分钟'].join(' · ');
let state=null,busy=false,retry=null,page='stove',next=0,progress=0,abort=null,seq=0;
let picked='noodleTomato',settings={cut:'dice',vessel:'soup',heat:'high',minutes:4};
const modes=['stove','shelf','log'];
function note(text,bad=false){$('msg').dataset.fail=String(bad);$('msg').textContent=text}
function stop(){clearTimeout(next);clearInterval(progress)}
function clear(){
  stop();state=null;
  $('work').hidden=$('tray').hidden=document.querySelector('nav').hidden=true;
  for(const id of ['pot','tray','stock','recipes','choices'])$(id).replaceChildren();
  document.body.classList.remove('busy-pot');
  $('clock').textContent='街区时间';
}
function select(mode){if(busy)return;page=mode;paint()}
function button(label,act,primary=false){
  const n=el('button',label,primary?'primary':'');n.type='button';n.onclick=act;return n;
}
function lock(on){
  busy=on;$('work').setAttribute('aria-busy',String(on));
  for(const n of document.querySelectorAll('button,input')){
    if(on){n.dataset.was=String(n.disabled);n.disabled=true}
    else if(n.hasAttribute('data-was')){n.disabled=n.dataset.was==='true';delete n.dataset.was}
  }
}
function choice(group,value,name,checked,func){
  const n=el('label','','option'),input=el('input');input.type='radio';
  input.name=group;input.value=String(value);input.checked=checked;
  input.onchange=()=>{if(input.checked)func(value)};n.append(input,el('span',name));return n;
}
function plan(){
  const r=state.cards.find(x=>x.id===picked),cost=state.labels[r.grain]+' 1 份、'+state.labels[r.side]+' 1 份';
  $('dishName').textContent=r.title+' · '+r.minutes+' 分钟';
  $('tip').textContent=r.tip;
  $('plan').textContent=cost;
  if(!state.authenticated)return;
  const enough=state.stock[r.grain]>0&&state.stock[r.side]>0;
  $('cook').disabled=!enough;
  $('cook').textContent='领料开火 · '+settings.minutes+' 分钟';
  $('why').textContent=enough?'预计占用现实 '+Math.ceil(settings.minutes*60/state.rate)+' 秒。中途离开不影响出锅。':'今天的食材不够了，换道菜，或等到街区时间零点。';
}
function menu(){
  $('recipes').replaceChildren(...state.cards.map(r=>choice('recipe',r.id,r.title,r.id===picked,v=>{picked=v;plan()})));
  $('tune').hidden=!state.authenticated;
  const choices=$('choices');choices.replaceChildren();
  for(const [name,title,values] of [['cut','刀工',['dice','slice']],['vessel','锅具',['soup','pan']],['heat','火候',['high','low']],['minutes','定时',[4,8,12]]]){
    const row=el('div');row.setAttribute('role','group');row.setAttribute('aria-label',title);row.append(el('b',title));
    for(const v of values)row.append(choice(name,v,state.labels[v]||v+' 分',settings[name]===v,val=>{settings[name]=val;plan()}));
    choices.append(row);
  }
  plan();
}
function meal(p){
  const h=el('div','','line'),status={cooking:'在锅里',ready:'已保温',offered:'待领取',served:p.mine?(p.offered?'街坊已用餐':'自己用餐'):'领取并用餐'};
  const tag=el('span',status[p.state],'tag');tag.dataset.err=String(p.quality?.passed===false);
  h.append(el('h3',p.title),tag);return h;
}
function batch(p){
  const n=el('li');n.append(meal(p),el('p',brief(p),'sub'));
  n.append(el('p',stamp(p.served??p.offered??p.started)+' · '+(p.quality?(p.quality.passed?'达标':'未达标')+' '+p.quality.score+' 分':'烹饪中'),'sub'));return n;
}
function tray(){
  const s=$('tray');s.replaceChildren();
  const rows=(list,blank,render=batch)=>{
    const u=el('ul');for(const p of list)u.append(render(p));
    if(!list.length)u.append(el('li',blank,'sub'));s.append(u);
  };
  if(page==='shelf'){
    s.append(el('h2','来取一份街坊做的饭'),el('p','每人每天最多两份，领取后直接在这里用餐。只列别人的餐点，按放入顺序显示前八份。今天还能领 '+state.remaining+' 份。'));
    rows(state.shelf,'柜子里暂时没有可领取的饭。',p=>{
      const n=el('li');n.append(el('h3',p.title+' · '+p.quality.score+' 分'),el('p',p.quality.comment,'sub'),el('p','放入时间：'+stamp(p.offered),'sub'));
      const take=button('领取并用餐',()=>post({action:'take',dish:p.dish}),true);
      take.disabled=state.remaining<1;n.append(take);return n;
    });
    return;
  }
  s.append(el('h2','最近下厨'),el('p','保留最近六锅的做法与去向。时间按街区日历显示。'));rows(state.history,'还没有下过厨。');
  s.append(el('h2','从餐柜领到的饭'),el('p','最近四份，按用餐时间排列。'));rows(state.claims,'还没从餐柜领取过。');
}
function pot(){
  const p=state.pot,s=$('pot');
  s.replaceChildren(meal(p),el('p',brief(p),'sub'));
  if(p.state==='cooking'){
    const bar=el('progress'),caption=el('p','','sub');bar.max=p.ready-p.started;bar.setAttribute('aria-label','烹饪进度');
    s.append(bar,caption,el('p','预计 '+stamp(p.ready)+' 自动关火。离开后可以回来取。'));
    const from=performance.now();
    const draw=()=>{
      // Projection is display-only. Only an actual server read can enable eating.
      const ms=Math.max(0,p.ready-state.worldMs-(performance.now()-from)*state.rate);
      bar.value=bar.max-ms;caption.textContent=ms>0?'估计还要 '+Math.ceil(ms/state.rate)+' 秒（现实时间）':'正在等厨房确认出锅…';
    };
    draw();progress=setInterval(draw,250);
    next=setTimeout(()=>{if(!document.hidden&&!busy)refresh()},Math.max(1000,Math.ceil((p.ready-state.worldMs)/state.rate+120)));
    return;
  }
  const q=p.quality;
  s.append(el('h3',(q.passed?'达到菜谱标准':'没达到菜谱标准')+' · '+q.score+' 分'),el('p',q.comment),
    button('自己用餐',()=>post({action:'eat',dish:p.dish}),true));
  if(q.passed){
    const offer=button('放进共享餐柜',()=>{
      if(confirm('放入后就留给其他街坊了，不能取回。确认分享这份'+p.title+'吗？'))post({action:'offer',dish:p.dish});
    });
    offer.disabled=state.offered>=2;
    s.append(offer,el('p','餐柜里有 '+state.offered+' 份你做的饭等着领取，每人可放两份。','sub'));
  }else s.append(el('p','未达标的菜只供自己品尝，不放进共享餐柜。','sub'));
}
function paint(){
  if(!state)return;
  stop();
  $('pot').replaceChildren();$('tray').replaceChildren();
  $('clock').textContent='同步于 '+stamp(state.worldMs)+' · UTC+8';
  const member=state.authenticated;if(!member)page='stove';
  document.querySelector('nav').hidden=!member;
  for(const m of modes)$(m).setAttribute('aria-pressed',String(m===page));
  $('work').hidden=page!=='stove';$('tray').hidden=page==='stove';
  document.body.classList.toggle('busy-pot',!!state.pot);
  if(page!=='stove'){tray();return}
  $('login').hidden=member;$('work').classList.toggle('guest',!member);
  $('stock').hidden=!member;
  $('stock').replaceChildren(...Object.entries(state.stock||{}).map(([id,n])=>{
    const item=el('div');item.dataset.empty=String(!n);item.append(el('span',state.labels[id]),el('b','×'+n));return item;
  }));
  $('pot').hidden=!state.pot;$('make').hidden=!!state.pot;
  if(state.pot)pot();else menu();
}
const messages={cook:'已经开火。',eat:'用餐已记下，再来时可以看看上次的做法。',offer:'已经放进共享餐柜，其他街坊可以来领。',take:'领到了！这顿饭已记在用餐记录里。'};
async function request(body){
  abort=new AbortController();const t=setTimeout(()=>abort?.abort(),10000);
  try{
    const r=await fetch(endpoint,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},credentials:'same-origin',cache:'no-store',signal:abort.signal,body:body?JSON.stringify(body):undefined});
    const d=await r.json();if(!r.ok||!d.ok){
      const err=new Error();if(r.status>=400&&r.status<500)err.reason=d.error||'请求未完成。';throw err;
    }
    return d;
  }finally{clearTimeout(t)}
}
async function sync(body){
  if(busy)return;
  const run=++seq;lock(true);stop();
  let msg='',bad=false;
  note(body?'正在核对…':'正在查看厨房…');
  try{
    if(body){
      try{await request(body);msg=messages[body.action];retry=null}
      catch(e){
        if(!e.reason)throw e;
        retry=null;msg=e.reason;bad=true;
      }
    }
    const d=await request();if(run!==seq)return;
    if(!d.authenticated)retry=null;
    state=d;paint();note(msg,bad);
  }catch{
    if(run!==seq)return;
    clear();note(msg?msg+' 当前未能刷新，请重新查看。':body?'还没收到确认，请先刷新查看结果。':'暂时看不到厨房，请点击刷新。',true);
  }finally{if(run===seq){lock(false);if(state&&!state.pot&&page==='stove')plan()}}
}
function post(op){
  if(!state?.authenticated||busy)return;
  const key=JSON.stringify(op);
  if(retry?.key!==key)retry={key,body:{...op,requestId:crypto.randomUUID()}};
  sync(retry.body);
}
function refresh(){return sync()}
for(const mode of modes)$(mode).onclick=()=>select(mode);
$('refresh').onclick=refresh;
$('make').onsubmit=e=>{e.preventDefault();if(!state?.pot&&!$('cook').disabled)post({action:'cook',recipe:picked,...settings})};
window.addEventListener('pagehide',()=>{seq++;abort?.abort();lock(false);clear()});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh()});
refresh();
