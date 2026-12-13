(() => {
 'use strict';
 const el=id=>document.getElementById(id);
 const dialog=el('exp-bag'), menu=el('exp-bag-items'), show=el('exp-bag-open'), message=el('exp-bag-message'), bagAccount=el('exp-bag-account');
 const stage=el('exp-held-stage'),fore=el('exp-held-view'), pic=el('exp-held-pic'), itemName=el('exp-held-name'), putAway=el('exp-put-away'), status=el('exp-player-status'), scope=el('exp-player-area');
 if(!dialog||!fore)return;
 const round=window.XilePracticeRounds;
 const use=el('exp-consume');
 const bar=el('exp-practice-bar'),meter=el('exp-practice-state'),action=el('exp-practice-action');
 const balance=el('exp-practice-stock'),practiceNote=el('exp-practice-note');
 let state=false, loaded=false, busy=false, items=[], held=null, opponent=null, own=3, marks=new Map(), nextTurn=0, turns=0, using=false, rules={}, pendingFood=null;
 let zoneEpoch=0,unresolved=null,practiceBusy=false;
 const stock=round.makeStock(()=>{
  paintPractice();
  const n=menu.querySelector('.exp-stock-item small'),remaining=stock.state.remaining;
  if(n&&remaining!==null)n.textContent='剩余 '+remaining+' 发';
 });
 let heldModel=null,showingPhone=false;
 const phonePose={id:"carry-phone",name:"随身手机"};
 const legacyIds=new Set(['dog','notes','postcard','bookmark','pair-bookmark','tea','soda','snack','noodles','letter-card','chapter-cover']);
 function renderHeld(item){
  heldModel?.destroy();heldModel=null;
  const specialized=window.XileCarry?.show(item?.id);
  fore.toggleAttribute("hidden",!item||!!specialized);
  if(specialized){pic.removeAttribute("href");return;}
  if(!item){pic.removeAttribute('href');return;}
  const detail=[...(window.XileSupermarket||[]),...(window.XileRangeProps||[])].find(p=>p.id===item.id);
  if(detail)heldModel=window.XileMarketInspect?.mount(stage,detail,asset(item.id),{held:true});
  else if(legacyIds.has(item.id))heldModel=window.XileTurntable?.mount(stage,item.id);
  const canvas=stage.querySelector('canvas');
  if(canvas)canvas.tabIndex=-1;
  if(heldModel){heldModel.zoom(detail?1.16:1.36);pic.removeAttribute('href');}
  else pic.setAttribute('href',asset(item.id));
 }
 const motion=el('exp-view');
 const isMoving=active=>{if((motion.dataset.walking==='true')!==active)motion.dataset.walking=String(active);};
 const asset=id=>'/item-art/'+encodeURIComponent(id)+'.svg?v=city-goods-20261213-v17';
 const range=item=>round.isGear(item?.id);
 const say=t=>{if(status.textContent!==t)status.textContent=t;};
 function foodUI(statusData){
  if(!statusData||!Number.isInteger(statusData.satiation)||!Number.isInteger(statusData.thirst))return;
  for(const key of ['satiation','thirst']){
   el('exp-'+key).value=statusData[key];el('exp-'+key+'-value').textContent=statusData[key]+'/100';
  }
  el('exp-vitals').hidden=false;
 }
 function setUse(){
  const kind=!showingPhone&&held&&(held.nutrition||rules[held.id])?.kind;
  use.hidden=kind!=='food'&&kind!=='drink';use.disabled=using;
  use.textContent=kind==='drink'?'喝一份':'吃一份';
 }
 async function getVitals(){
  try{
   const r=await fetch('/api/nutrition',{credentials:'same-origin',cache:'no-store'});
   if(!r.ok)return;const d=await r.json();rules=d.rules||{};foodUI(d.status);setUse();
  }catch{}
 }
 getVitals();
 addEventListener('pageshow',event=>{if(event.persisted){loaded=false;getVitals();}});
 function syncHands(){
  const visible=showingPhone?phonePose:held;
  putAway.hidden=!visible;putAway.textContent=showingPhone?'收回手机':'收回物品';
  itemName.textContent=visible?visible.name:'空手';
  if(visible)fore.dataset.item=visible.id;else delete fore.dataset.item;
  renderHeld(visible);
  setUse();paintPractice();
 }
 function equip(item){
  if(unresolved&&item?.id!==unresolved.gearId){unresolved=null;stock.abandon();}
  held=item;showingPhone=false;syncHands();
 }
 function showPhone(){
  if(!window.XileCarry||range(held)||showingPhone||using)return;
  showingPhone=true;syncHands();say('已拿出随身手机。');
 }
 function draw(){
  const li=(tag,txt)=>{const n=document.createElement(tag);n.textContent=txt;return n;};
  menu.replaceChildren();
  for(const item of items){
   if(item.id===round.roundId){
    const row=document.createElement('li');row.className='exp-stock-item';
    const icon=li('span','✧');icon.setAttribute('aria-hidden','true');
    row.append(icon,li('strong',item.name),li('small','剩余 '+item.quantity+' 发'),li('span','发射时自动使用'));menu.append(row);continue;
   }
   const row=document.createElement('li'),button=li('button','拿出');button.type='button';
   button.setAttribute('aria-label','拿出'+item.name);button.disabled=range(item)&&!state;
   const image=document.createElement('img');image.src=asset(item.id);image.alt='';
   row.append(image,li('strong',item.name),li('small',range(item)&&!state?'仅能在对练区拿出':'持有 ×'+item.quantity),button);
   button.addEventListener('click',()=>{if(!range(item)||state){equip(item);say('已拿出'+item.name+'。');dialog.close();}});menu.append(row);
  }
 }
 async function open(){
  if(!dialog.open)dialog.showModal();
  if(busy)return;
  busy=true;loaded=false;menu.replaceChildren();message.textContent='正在读取你的背包…';bagAccount.hidden=true;
  try{
   const res=await fetch('/api/orders',{credentials:'same-origin',cache:'no-store'});
   if(res.status===401){message.textContent='登录后可拿出自己拥有的物品。';bagAccount.hidden=false;return;}
   if(!res.ok)throw Error('unavailable');
   const data=await res.json();
   items=(Array.isArray(data.inventory)?data.inventory:[]).filter(x=>typeof x.id==='string'&&/^[a-z0-9-]{1,70}$/.test(x.id)&&typeof x.name==='string'&&Number(x.quantity)>0);
   if(data.user?.username)el('exp-player-label').textContent=data.user.username;
   message.textContent=items.length?'拿出物品不扣库存。已购训练弹只在发射时使用。':'背包是空的。购买商品后会出现在这里。';
   loaded=true;draw();stock.refresh();
  }catch{message.textContent='暂时读不到背包。请关掉窗口，再打开重试。';}
  finally{busy=false;}
 }
 function stow(){
  if(showingPhone){showingPhone=false;syncHands();say('已收回随身手机。');show.focus();return;}
  if(!held)return;equip(null);say('物品已收回背包。');show.focus();
 }
 function inZone(active){
  if(state===active)return;
  state=active;zoneEpoch++;unresolved=null;stock.abandon();opponent=null;own=3;turns=0;nextTurn=0;marks.clear();practiceNote.textContent='';paintPractice();scope.textContent=state?'对练区 · 已加入':'生活区 · 安全';
  el('exp-view').dataset.inArena=String(state);
  if(!state&&held&&range(held)){equip(null);say('已退出对练，装备已收回背包。');}
  else say(state?'已通过北侧标线加入对练。':'已回到生活区并退出对练。');
  if(state)stock.refresh();
  if(dialog.open&&loaded)draw();
 }
 function paintPractice(){
  bar.hidden=!state;
  if(!state)return;
  const remain=opponent?2-(marks.get(opponent.uid)||0):0;
  const line=opponent?'护盾 '+own+'/3 · '+opponent.name+' '+remain+'/2':'护盾 '+own+'/3 · 附近暂无对练对手';
  if(meter.textContent!==line)meter.textContent=line;
  const label=stock.message();if(balance.textContent!==label)balance.textContent=label;
  const driving=motion.dataset.driving==='true';
  action.disabled=practiceBusy||driving||!(opponent&&held&&range(held))||Date.now()<nextTurn||!stock.canAttempt();
  const caption=unresolved?'核对上一次发射':'发射 · 使用 1 发';if(action.textContent!==caption)action.textContent=caption;
  action.title=held&&range(held)?(stock.state.remaining===0&&!unresolved?'前往道具店补充游戏训练弹':'只对自愿报名的 NPC 使用'):'先从背包拿出对练装备';
 }
 function seePractice(list){
  if(!state)return;
  const next=list.find(a=>a.detail.voluntary&&a.z>=15&&a.distance<=5.5&&(marks.get(a.uid)||0)<2);
  opponent=next?{uid:next.uid,name:next.detail.name,equipped:!!next.detail.canPractice,active:next.detail.homeDistrict==='arena'}:null;paintPractice();
 }
 action.addEventListener('click',async()=>{
  if(!state||motion.dataset.driving==='true'||practiceBusy||!opponent||!held||!range(held)||Date.now()<nextTurn||!stock.canAttempt())return;
  const target=unresolved?.target||opponent,gearId=held.id,stamp=zoneEpoch;
  if(unresolved&&(unresolved.gearId!==gearId||unresolved.epoch!==stamp)){unresolved=null;stock.abandon();paintPractice();return;}
  const requestId=unresolved?.requestId||globalThis.crypto?.randomUUID?.();
  practiceBusy=true;paintPractice();
  const out=await stock.spend(gearId,requestId);
  practiceBusy=false;
  if(stamp!==zoneEpoch||motion.dataset.driving==='true'||held?.id!==gearId){
   unresolved=null;stock.abandon();paintPractice();
   if(out.ok){loaded=false;say('刚才的 1 发已确认使用；对练状态已改变，未结算命中。');if(state)practiceNote.textContent='对练状态已改变，本次未结算命中。';}
   return;
  }
  unresolved=out.retry?{requestId,gearId,target,epoch:stamp}:null;
  if(!out.ok){practiceNote.textContent=out.error;paintPractice();return;}
  loaded=false;
  if(dialog.open)open();
  if(opponent?.uid!==target.uid){practiceNote.textContent='刚才的 1 发已确认使用；对手已离开范围，未结算命中。';paintPractice();return;}
  practiceNote.textContent='';
  nextTurn=Date.now()+650;
  turns++;const hit=(marks.get(target.uid)||0)+1;marks.set(target.uid,hit);
  round.glow(el('exp-practice-glow'));
  if(round.mayAnimate())el('exp-practice-mark').animate?.([{opacity:1,transform:'translate(48px,17px)'},{opacity:0,transform:'translate(-58px,-25px)'}],{duration:250});
  if(hit>=2){
    try{sessionStorage.setItem('xile-npc-last-respawn:'+target.uid,String(Date.now()));}catch{}
    say(target.name+'的游戏护盾耗尽，已回家复活。');opponent=null;
  }else if(target.equipped&&(target.active||turns%2===0)){
    own--;
    if(own<=0){(window.XileRespawn?.returnHome||(()=>location.assign('/home?return=arena')))();return;}
    say('双方护盾各少了一格。');
  }else say('你点亮了'+target.name+'的一格护盾。');
  paintPractice();
 });
 window.XileHands=Object.freeze({inZone,seePractice,isMoving,showPhone});
 stock.watch();
 use.addEventListener('click',async()=>{
  const item=held, rule=item&&(item.nutrition||rules[item.id]);
  if(!item||!rule||using||showingPhone)return;
  using=true;setUse();
  pendingFood=pendingFood?.id===item.id?pendingFood:{id:item.id,key:crypto.randomUUID()};
  try{
   const result=await fetch('/api/nutrition',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:item.id,quantity:1,requestId:pendingFood.key})});
   const data=await result.json();
   if(!result.ok){if(result.status<500)pendingFood=null;loaded=false;throw Error(data.error||'现在无法使用这件物品。');}
   pendingFood=null;foodUI(data.status);say((rule.kind==='drink'?'已喝':'已吃')+'一份'+item.name+'。');
   loaded=false;items=items.map(x=>x.id===item.id?{...x,quantity:Math.max(0,x.quantity-1)}:x);
   const remainder=items.find(x=>x.id===item.id);
   if(held?.id===item.id)equip(remainder?.quantity>0?remainder:null);
  }catch(e){say(e.message||'连接中断。再按一次可查询同一笔使用记录。');}
  finally{using=false;setUse();}
 });
 show.addEventListener('click',open);putAway.addEventListener('click',stow);
 addEventListener('keydown',event=>{
  if(event.repeat||event.ctrlKey||event.altKey||event.metaKey||event.defaultPrevented||event.target?.matches?.('input,textarea,select,[contenteditable]'))return;
  if(event.key.toLowerCase()!=='b'||document.querySelector('dialog[open]:not(#exp-bag)'))return;
  event.preventDefault();if(dialog.open)dialog.close();else open();
 });
})();
