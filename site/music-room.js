(()=>{
'use strict';
const $=id=>document.getElementById(id),make=name=>document.createElement(name);
const tones={pluck:'拨弦',reed:'簧风琴',bell:'风铃'},pitch=['','C4','D4','E4','F4','G4','A4','B4','C5'];
const small=matchMedia('(max-width:740px),(pointer:coarse) and (max-width:900px)');
const blank=()=>({notes:'0'.repeat(16),tone:'pluck',bpm:96});
const same=(a,b)=>!!a&&!!b&&a.notes===b.notes&&a.tone===b.tone&&a.bpm===b.bpm;
const copy=s=>({notes:s.notes,tone:s.tone,bpm:s.bpm});
let draft=blank(),session=null,undo=[],side=0,busy=false,changed=false;
let context=null,playing=null,cursor=-1;
const report=(msg,bad=false)=>{$('status').textContent=msg;$('status').classList.toggle('bad',bad)};
function unlock(){
  const mine=session?.score,shown=!!mine?.shown,clean=same(mine,draft);
  $('refresh').disabled=busy;
  $('login').hidden=session?.authenticated!==false;
  $('save').disabled=busy||!session?.authenticated||shown||clean||!/[1-8]/.test(draft.notes);
  $('restore').hidden=!mine||clean;
  $('consent').hidden=!clean||shown;
  $('hide').hidden=!shown;
  $('erase').hidden=!mine||shown;
  for(const id of ['restore','confirm','show','hide','erase'])$(id).disabled=busy;
  $('show').disabled=busy||!$('confirm').checked||!clean||shown;
  for(const el of document.querySelectorAll('[data-note],[data-tone],#tempo'))el.disabled=busy;
  $('clear').disabled=busy||!/[1-8]/.test(draft.notes);
  $('undo').disabled=busy||!undo.length;
  $('play').disabled=!/[1-8]/.test(draft.notes);
  $('stop').disabled=!playing;
}
function highlight(step){
  cursor=step;
  $('position').textContent=String(step+1).padStart(2,'0')+' / 16';
  if(step>=0&&small.matches&&Math.floor(step/8)!==side){side=Math.floor(step/8);pads();return}
  for(const el of document.querySelectorAll('[data-col]'))el.classList.toggle('now',Number(el.dataset.col)===step);
}
function pads(){
  const nodes=[],left=small.matches?side*8:0,right=small.matches?left+8:16;
  for(const btn of document.querySelectorAll('[data-side]'))btn.setAttribute('aria-pressed',String(+btn.dataset.side===side));
  for(let n=9;n>=1;n--){
    const label=make('span');label.textContent=pitch[n]||'';nodes.push(label);
    for(let i=left;i<right;i++){
      const el=make(n===9?'span':'button');
      el.dataset.col=i;el.classList.toggle('now',cursor===i);
      if(n===9)el.textContent=String(i+1);
      else{
        el.dataset.note=n;
        el.setAttribute('aria-label','第 '+(i+1)+' 格 '+pitch[n]);
        el.classList.toggle('off',Math.floor(i/4)%2===1);
        el.onclick=()=>{
          const note=draft.notes[i]===String(n)?'0':String(n);
          edit({...draft,notes:draft.notes.slice(0,i)+note+draft.notes.slice(i+1)});
        };
      }
      nodes.push(el);
    }
  }
  $('pads').replaceChildren(...nodes);draw();
}
function draw(){
  for(const el of document.querySelectorAll('[data-note]')){
    const on=draft.notes[el.dataset.col]===el.dataset.note;
    el.setAttribute('aria-pressed',String(on));el.textContent=on?'●':'';
  }
  for(const el of document.querySelectorAll('[data-tone]'))el.setAttribute('aria-pressed',String(draft.tone===el.dataset.tone));
  $('tempo').value=String(draft.bpm);
  $('confirm').checked=false;
  unlock();
}
function edit(next,history=true){
  if(busy||same(draft,next))return;
  stop();
  if(history){undo.push(draft);if(undo.length>48)undo.shift()}
  draft=next;changed=!same(draft,session?.score);
  report(session?.score?.shown&&changed?'已展演的版本未改变。请先撤下，再保存新谱。':changed?'有未保存的改动。':'');
  draw();
}
function stop(){
  if(playing){
    const p=playing;playing=null;
    cancelAnimationFrame(p.frame);
    for(const osc of p.voices){try{osc.stop()}catch{}osc.disconnect()}
    p.bus?.disconnect();p.button.textContent=p.label;
    highlight(-1);$('stop').disabled=true;
  }
}
function voice(p,hz,t,d,preset){
  // [wave, partial, amplitude, attack fraction, sustain, tail length]
  const layers={
    pluck:[['triangle',1,.17,.015,.12,1],['sine',2,.055,.01,.025,.5]],
    reed:[['sine',1,.12,.16,.9,.95],['triangle',2,.042,.16,.8,.9],['sine',3,.025,.13,.72,.95]],
    bell:[['sine',1,.1,.025,.5,2],['sine',2.76,.048,.02,.18,1.2],['sine',4.08,.029,.02,.12,.8]]
  };
  for(const [wave,ratio,peak,attack,hold,tail] of layers[preset]){
    const o=context.createOscillator(),g=context.createGain();
    o.type=wave;o.frequency.value=hz*ratio;
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(peak,t+d*attack);
    g.gain.exponentialRampToValueAtTime(hold*peak,t+d*tail*.72);
    g.gain.exponentialRampToValueAtTime(.0001,t+d*tail);
    o.connect(g);g.connect(p.bus);p.voices.push(o);
    o.start(t);o.stop(t+d*tail+.003);
  }
}
async function listen(score,button,editing){
  const toggle=!editing&&playing?.button===button;
  stop();if(toggle)return;
  $('sound').textContent='';
  const p=playing={button,label:button.textContent,voices:[]};
  button.textContent=editing?'↻ 重播':'■ 停止';$('stop').disabled=false;
  try{
    if(!context||context.state==='closed')context=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state!=='running')await context.resume();
    if(playing!==p)return;
    p.bus=context.createGain();p.bus.gain.value=.68;p.bus.connect(context.destination);
    const zero=context.currentTime+.055,d=30/score.bpm;
    for(let i=0;i<16;i++){
      const note=Number(score.notes[i]);
      if(note)voice(p,261.625565*Math.pow(2,[0,0,2,4,5,7,9,11,12][note]/12),zero+i*d,d,score.tone);
    }
    let last=-1;
    const tick=()=>{
      if(playing!==p)return;
      const step=Math.floor((context.currentTime-zero)/d);
      if(step>=16+(score.tone==='bell'?1:0))return stop();
      if(editing&&last!==step){last=step;highlight(Math.min(step,15))}
      p.frame=requestAnimationFrame(tick);
    };
    tick();
  }catch{
    if(playing===p){stop();$('sound').textContent='浏览器无法播放，请允许音频后重试。'}
  }
}
function roll(s){
  const el=make('div');el.className='roll';
  el.setAttribute('role','img');el.setAttribute('aria-label',[...s.notes].map(n=>pitch[n]||'休止').join(' '));
  for(const n of s.notes){
    const bar=make('i');if(n==='0')bar.style.opacity='0';bar.style.setProperty('--offset',8-Number(n));el.append(bar);
  }
  return el;
}
function shelf(){
  // Never reveal a previous account's draft between a visibility change and auth revalidation.
  const masked=document.hidden||(!session&&!!draftOwner);
  document.querySelector('.instrument').hidden=masked;
  if(masked)session=null;
  $('sheet').replaceChildren();$('concert').replaceChildren();$('meta').textContent='';
  if(!session){$('state').textContent='尚未读取。';draw();return}
  const s=session.score;
  $('state').textContent=s?('第 '+session.rev+' 版 · '+(s.shown?'展演中':'仅自己可见')):'还没有保存的乐谱。';
  if(s){
    $('sheet').append(roll(s));
    const stamp=new Date(s.updated+28800000).toISOString().slice(0,16).replace('T',' ');
    $('meta').textContent=tones[s.tone]+' · '+s.bpm+' BPM　世界时间 '+stamp;
  }
  if(!session.concert.length)$('concert').textContent='还没有作品登台。';
  session.concert.forEach((item,i)=>{
    const card=make('article'),title=make('strong'),btn=make('button');
    title.textContent=String(i+1).padStart(2,'0')+'　'+tones[item.tone]+' · '+item.bpm+' BPM';
    btn.textContent='▶ 听这一段';btn.onclick=()=>listen(item,btn,false);
    card.append(title,roll(item),btn);$('concert').append(card);
  });
  draw();
}
async function api(cmd){
  const res=await fetch('/api/world/music-room',{method:cmd?'POST':'GET',cache:'no-store',credentials:'same-origin',
    headers:cmd?{'Content-Type':'application/json'}:{},body:cmd?JSON.stringify(cmd):undefined});
  const data=await res.json();
  if(!res.ok||!data.ok)throw Object.assign(Error(data.error||'操作未完成。'),{status:res.status});
  return data;
}
let draftOwner=null,refreshPending=false;
async function reload(){
  const next=await api();
  stop();
  if(draftOwner&&draftOwner!==next.actorRef){draft=blank();changed=false;undo=[]}
  if(!changed){draft=next.score?copy(next.score):blank();undo=[]}
  draftOwner=next.actorRef;session=next;if(!$('pads').childElementCount)pads();shelf();
}
function finish(){
  busy=false;unlock();
  if(refreshPending&&!document.hidden){refreshPending=false;refresh()}
}
async function refresh(){
  if(busy){refreshPending=true;return}
  busy=true;unlock();
  try{await reload();report(changed?'已刷新。未保存的改动仍在编辑区。':'')}
  catch{session=null;shelf();report('暂时无法读取乐谱，请稍后刷新。',true)}
  finally{finish()}
}
async function write(action){
  if(busy||!session?.authenticated)return;
  const {actorRef,rev}=session;
  const cmd={action,actorRef,rev};
  if(action==='save')Object.assign(cmd,draft);
  if(action==='show'){
    if(!$('confirm').checked||!same(draft,session.score))return;
    cmd.confirm=true;
  }
  if(action==='erase'){
    if(!confirm('删除已存乐谱？删除后无法找回。'))return;
    cmd.confirm=true;
  }
  busy=true;unlock();stop();
  let result;
  try{
    result=await api(cmd);
    if(action==='save'||action==='erase')changed=false;
    await reload();
    if(actorRef!==session.actorRef||session.rev!==result.rev)return report('状态又有变化，请核对最新乐谱。',true);
    report(result.replayed?'已确认上次操作，未重复写入。':({save:'已私密保存。',show:'已在街坊音乐会登台。',hide:'已撤下展演。',erase:'已删除乐谱。'})[action]);
  }catch(e){
    if(result||e.status===401||e.status===409){
      try{await reload()}catch{session=null;shelf()}
    }
    report(result?'操作已保存，请刷新核对。':e.status?e.message:'暂未收到确认，请保持原操作重试。',true);
  }finally{finish()}
}
for(const el of document.querySelectorAll('[data-tone]'))el.onclick=()=>edit({...draft,tone:el.dataset.tone});
for(const el of document.querySelectorAll('[data-side]'))el.onclick=()=>{stop();side=Number(el.dataset.side);pads()};
small.onchange=pads;
$('tempo').onchange=()=>edit({...draft,bpm:Number($('tempo').value)});
$('clear').onclick=()=>edit({...draft,notes:blank().notes});
$('undo').onclick=()=>{if(undo.length)edit(undo.pop(),false)};
$('play').onclick=()=>listen(copy(draft),$('play'),true);
$('stop').onclick=stop;
$('refresh').onclick=refresh;
$('save').onclick=()=>write('save');
$('confirm').onchange=unlock;
$('consent').onsubmit=e=>{e.preventDefault();write('show')};
$('hide').onclick=()=>write('hide');
$('erase').onclick=()=>write('erase');
$('restore').onclick=()=>{stop();draft=copy(session.score);changed=false;undo=[];draw();report('已读回乐谱。')};
function conceal(){stop();session=null;shelf();$('pads').replaceChildren();report('')}
window.addEventListener('pagehide',conceal);
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)conceal();else refresh()});
pads();refresh();
})();
