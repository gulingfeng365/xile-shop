(() => {
 'use strict';
 const get=id=>document.getElementById('duel-'+id), ui={};
 for(const k of ['opponent','gear','start','court','own','other','rival','status','shoot','protect','stop','home','beam','shot-effects','player-gear','rounds','warm-glow'])ui[k]=get(k);
 if(!ui.court)return;
 const round=window.XilePracticeRounds;
 const street=new URLSearchParams(location.search).get('venue')==='street';
 if(street){const heading=document.querySelector('h1');heading.textContent='街区自愿对练';}

 const fallback=['NPC-001','NPC-002','NPC-003','NPC-004'];
 const list=Array.isArray(window.XileNpcGear?.participants)?window.XileNpcGear.participants:fallback;
 const participants=list.filter(uid=>/^NPC-\d{3}$/.test(uid));
 const activeResident=uid=>!!uid&&window.XileNpcDirectory?.get(uid)?.homeDistrict==='arena';
 const names=uid=>window.XileNpcDirectory?.get(uid)?.name??uid;
 const defaultGear={itemId:'range-glow-launcher',itemName:'流光靶场发射器'};
 const equipment=uid=>window.XileNpcGear?.get(uid)??defaultGear;
 for(const uid of [...new Set(participants)]){
  const option=document.createElement('option');option.value=uid;option.textContent=names(uid)+' · '+uid+(activeResident(uid)?' · 对练区住户':'');ui.opponent.append(option);
 }
 let phase='idle', own=3, other=2, turn=0, violations=0, selected=null, actionTimer=0, pending=false;
 let match=0, unresolved=null;
 const stock=round.makeStock(draw);
 const say=t=>{ui.status.textContent=t;};
 function shotEffect(gearId=''){
  const holder=ui['shot-effects'];
  if(!holder)return;
  const player=document.querySelector('.duel-player-ring');
  const court=ui.court.getBoundingClientRect(),pr=player?.getBoundingClientRect();
  if(!pr||!court.width||!court.height)return;
  const x=pr.left+pr.width*.5-court.left;
  const y=pr.top+pr.height*.2-court.top;
  const reduced=!round.mayAnimate();
  const add=(className,left=x,top=y)=>{const node=document.createElement('span');node.className=className;node.style.left=left+'px';node.style.top=top+'px';node.dataset.gear=gearId||'free';holder.append(node);return node;};
  const flash=add('duel-shot-flash');
  const smoke=add('duel-shot-smoke',x+2,y-7);
  const casing=add('duel-shell-casing',x+pr.width*.32,y+pr.height*.45);
  const remove=node=>node?.remove();
  if(typeof flash.animate!=='function'||reduced){
   flash.style.opacity='.86';smoke.style.opacity='.34';casing.style.opacity='.8';
   setTimeout(()=>[flash,smoke,casing].forEach(remove),170);return;
  }
  const fx=flash.animate([
   {opacity:0,transform:'translate(-50%,-50%) scale(.16) rotate(-14deg)'},
   {opacity:1,transform:'translate(-50%,-50%) scale(1.08) rotate(8deg)',offset:.22},
   {opacity:0,transform:'translate(-50%,-50%) scale(1.7) rotate(28deg)'}
  ],{duration:155,easing:'cubic-bezier(.2,.7,.3,1)'});
  const sm=smoke.animate([
   {opacity:.64,transform:'translate(-50%,-50%) scale(.25)'},
   {opacity:.25,transform:'translate(-36%,-92%) scale(.92)',offset:.48},
   {opacity:0,transform:'translate(15%,-150%) scale(1.42)'}
  ],{duration:430,easing:'ease-out'});
  fx.onfinish=fx.oncancel=()=>remove(flash);sm.onfinish=sm.oncancel=()=>remove(smoke);
  const direction=gearId==='range-grayridge-r1'?1:-1;
  const shell=casing.animate([
   {opacity:0,transform:'translate(-50%,-50%) rotate(15deg) scale(.7)'},
   {opacity:1,transform:`translate(calc(-50% + ${direction*3}px),calc(-50% + 3px)) rotate(${direction*38}deg) scale(1)`,offset:.18},
   {opacity:1,transform:`translate(calc(-50% + ${direction*26}px),calc(-50% + 26px)) rotate(${direction*188}deg)`,offset:.74},
   {opacity:0,transform:`translate(calc(-50% + ${direction*32}px),calc(-50% + 34px)) rotate(${direction*245}deg) scale(.86)`}
  ],{duration:650,easing:'cubic-bezier(.18,.72,.32,1)'});
  shell.onfinish=shell.oncancel=()=>remove(casing);
 }
 function pulse(direction){
  if(!round.mayAnimate()||!ui.beam.animate)return;
  const reverse=direction==='right';
  ui.beam.dataset.moving='';
  for(const old of ui.beam.getAnimations())old.cancel();
  const animation=ui.beam.animate([
    {opacity:1,transform:'translateX('+(reverse?'96%':'0%')+')'},
    {opacity:1,transform:'translateX('+(reverse?'0%':'96%')+')',offset:.85},
    {opacity:0,transform:'translateX('+(reverse?'0%':'96%')+')'}
  ],{duration:245});
  animation.onfinish=animation.oncancel=()=>{if(!ui.beam.getAnimations().some(a=>a!==animation&&a.playState==='running'))delete ui.beam.dataset.moving;};
 }
 let shownId=null;
 function previewSelection(){
  const selector=ui['player-gear'], id=selector.value;
  if(id===shownId)return;
  shownId=id;
  document.getElementById('duel-portrait')?.remove();
  if(!round.isGear(id))return;
  round.gearPortrait(selector).then(portrait=>{
   if(!portrait||selector.value!==id||get('portrait'))return;
   portrait.id='duel-portrait';
   portrait.style.cssText+='display:block;width:min(100%,10rem);height:auto;filter:drop-shadow(0 3px 4px #020e24aa)';
   selector.after(portrait);
  });
 }
 function draw(){
  previewSelection();
  ui.own.textContent=own+' / 3';ui.other.textContent=other+' / 2';
  ui.rival.textContent=selected?names(selected):'NPC 玩家';
  const equipped=round.isGear(ui['player-gear'].value);
  ui.shoot.disabled=pending||stock.state.busy||(phase!=='stopped'&&(phase!=='match'||!equipped||!stock.canAttempt()));
  ui.shoot.textContent=phase==='stopped'?'已停赛 · 不得发射':(unresolved&&phase==='match'?'核对上一次发射':'发射 · 使用 1 发训练弹');
  ui.protect.disabled=pending||stock.state.busy||!!unresolved||phase!=='match';
  ui.stop.disabled=phase!=='match';ui.start.disabled=phase==='match'||phase==='sent-home'||pending||stock.state.busy||!equipped;
  ui.opponent.disabled=phase==='match';
  ui['player-gear'].disabled=phase==='match'||stock.state.busy||ui['player-gear'].options.length<=1;
  const label=stock.message();if(ui.rounds.textContent!==label)ui.rounds.textContent=label;
 }
 function leave(reason=''){
  phase='sent-home';draw();say(reason+'护盾耗尽，立即回自己的家复活。');
  (window.XileRespawn?.returnHome||(()=>location.assign('/home?return=arena')))();
 }
 function rememberHome(uid){
  try{sessionStorage.setItem('xile-npc-last-respawn:'+uid,Date.now().toString());}catch{}
  ui.home.href=window.XileRespawn?.homeUrl(uid)??('/home?return=arena&npc='+encodeURIComponent(uid));ui.home.hidden=false;
 }
 function stop(reason){
  clearTimeout(actionTimer);pending=false;phase='stopped';match++;unresolved=null;stock.abandon();draw();
  say(reason+' 裁判已叫停。此后请勿发射。');
 }
 function counter(guard){
  const current=turn;
  const hit=activeResident(selected)?current%5!==0:current%3!==0;
  pending=true;draw();
  // Pure arcade timing; skips when the player leaves or stops the match.
  actionTimer=setTimeout(()=>{
   pending=false;
   if(phase!=='match')return;
   pulse('right');
   if(hit&&!guard){own--;if(own<=0){leave();return;}say(names(selected)+'的游戏子弹碰到你的护盾。');}
   else say(guard?'你守住了护盾。':names(selected)+'的游戏子弹没有点亮你的护盾。');
   draw();
  },round.mayAnimate()?330:0);
 }
 ui.start.addEventListener('click',()=>{
  const uid=ui.opponent.value;if(!participants.includes(uid)||!round.isGear(ui['player-gear'].value)||stock.state.busy)return;
  clearTimeout(actionTimer);selected=uid;phase='match';match++;own=3;other=2;turn=violations=0;pending=false;unresolved=null;ui.home.hidden=true;draw();
  say('裁判已开场。'+names(uid)+'携带'+(equipment(uid).itemName||defaultGear.itemName)+'参赛。'+(stock.state.remaining===0?'你没有可用游戏训练弹，仍可守护或停赛。':''));
 });
 ui.stop.addEventListener('click',()=>{if(phase==='match')stop('你请求停赛。');});
 ui.shoot.addEventListener('click',async()=>{
  if(pending||stock.state.busy)return;
  if(phase==='stopped'){
   violations++;
   if(violations===1){say('执勤警员警告：比赛已停止，请勿继续。');return;}
   own--;if(own<=0){leave('执勤警员介入。');return;}draw();
   say('执勤警员介入，游戏内拦截使你的游戏护盾少了一格。');return;
  }
  if(phase!=='match'||!stock.canAttempt())return;
  const gearId=ui['player-gear'].value,stamp=match;
  const requestId=unresolved||globalThis.crypto?.randomUUID?.();
  const out=await stock.spend(gearId,requestId);
  if(stamp!==match||phase!=='match'){
   stock.abandon();
   if(out.ok)say('刚才的 1 发已确认使用；裁判已叫停，未结算命中。');
   return;
  }
  unresolved=out.retry?requestId:null;draw();
  if(!out.ok){say(out.error);return;}
  round.glow(ui['warm-glow']);
  shotEffect(gearId);
  pulse('left');turn++;if(turn%3!==1)other--;
  if(other<=0){rememberHome(selected);stop(names(selected)+'护盾耗尽，已在自己的家复活。');return;}
  counter(false);
 });
 ui.protect.addEventListener('click',()=>{if(phase==='match'&&!pending&&!stock.state.busy&&!unresolved){turn++;counter(true);}});
 ui.opponent.addEventListener('change',showGear);
 function showGear(){const p=equipment(ui.opponent.value);ui.gear.textContent=p?(activeResident(ui.opponent.value)?'对练区住户 · 积极型 | ':'')+'装备：'+p.itemName:'尚未选对手';}
 ui['player-gear'].addEventListener('change',draw);
 async function loadGear(){
  if(phase==='match'||stock.state.busy)return;
  try{
   const ids=await round.ownedGear();if(phase==='match'||stock.state.busy)return;
   const selector=ui['player-gear'],last=selector.value;
   for(const o of [...selector.options].slice(1))o.remove();
   for(const id of ids){const o=document.createElement('option');o.value=id;o.textContent=round.gearNames[id];selector.append(o);}
   selector.value=ids.includes(last)?last:(ids[0]||'');
   draw();
  }catch{if(phase==='idle')say('暂时读不到已购装备，稍后刷新页面再试。');}
 }
 showGear();draw();stock.watch();loadGear();
 addEventListener('pageshow',event=>{if(event.persisted)loadGear();});
})();
