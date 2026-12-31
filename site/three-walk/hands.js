import {mountPoses} from './hand-poses.js?v=m45-street3';
const legacy=new Set(['dog','notes','postcard','bookmark','pair-bookmark','tea','soda','snack','noodles','letter-card','chapter-cover']);
const art=id=>'/item-art/'+encodeURIComponent(id)+'.svg?v=m39';
const phone={id:'carry-phone',name:'随身手机'};
const GET={cache:'no-store',credentials:'same-origin'};
const safeId=id=>typeof id==='string'&&/^[a-z0-9-]{1,70}$/.test(id);
function el(tag,text){const node=document.createElement(tag);node.textContent=text;return node}
function actor(payload){return payload?.user?.id==null?null:String(payload.user.id)}
function pendingKey(uid,id){return 'xile-nutrition-v1:'+encodeURIComponent(uid)+':'+id}
const pending=new Map();
function lookup(key){
 const stored=pending.get(key);
 if(stored)return stored;
 try{
  const found=sessionStorage.getItem(key);
  if(/^[0-9a-f-]{36}$/.test(found))return found;
 }catch{}
 return null;
}
function remember(key,requestId){
 if(requestId)pending.set(key,requestId);else pending.delete(key);
 try{if(requestId)sessionStorage.setItem(key,requestId);else sessionStorage.removeItem(key);}catch{}
}
// Private inventory, request IDs and action state belong to a verified session, never to the shared map.
export function install({view,resetKeys,driving,request,returnToStreet}){
 const $=id=>document.getElementById(id);
 const carrier=el('div',''),panel=el('div',''),dialog=el('dialog','');
 const aborter=new AbortController(),opts={signal:aborter.signal};
 const alive=()=>!opts.signal.aborted&&document.fullscreenElement===view;
 carrier.id='hand-carrier';carrier.setAttribute('aria-hidden','true');
 const poses=mountPoses(carrier);
 const generic=el('div','');
 generic.id='exp-held-view';
 generic.hidden=true;
 generic.innerHTML=`<svg viewBox="0 0 330 250" aria-hidden="true">
  <path d="M330 257H166l58-73 33-11z" fill="#39564c" stroke="#243933" stroke-width="2"/>
  <path d="m191 223 28-42 44 2 12 35q-47-15-84 5" fill="#658074" stroke="#365245" stroke-width="1.6"/>
  <path d="M236 203q-23-9-42-23l-60 6q-16-4-27-34l1-33q9-9 21 16l57-3 32-23q12-6 11 12l-5 16q18 5 25 29l10 24z" stroke="#88574a" stroke-width="1.6" fill="#ba7c60"/>
  <foreignObject x="53" y="5" width="223" height="182"><div id="exp-held-stage" xmlns="http://www.w3.org/1999/xhtml"></div></foreignObject>
  <path d="M244 208q-27-9-49-24l-24-12-29-12q-13-10 1-14l13 2 24 8 15-6q10-8 18-22 7-7 12 2 1 7-6 20l15 15 16 22 6 10z" fill="#d89b75" stroke="#85543d" stroke-width="1.6"/>
  <path d="M144 150q16 2 33 10m31-8q11-14 10-19m-25 36 11 5" fill="none" stroke="#ffddb5" opacity=".7" stroke-linecap="round" stroke-width="2"/>
 </svg>`;
 carrier.append(generic);view.insertBefore(carrier,$('hud'));
 panel.id='hand-panel';
 panel.innerHTML=`<div class="hand-actions"><button id="exp-bag-open" type="button" aria-haspopup="dialog" aria-keyshortcuts="B">背包</button>
  <button id="exp-put-away" type="button" hidden>收回物品</button>
  <button id="exp-consume" type="button" hidden>食用</button></div>
  <div id="hand-details" hidden><span id="exp-held-name" hidden></span><span id="exp-vitals" hidden>饱腹 <b id="exp-satiation"></b>　口渴 <b id="exp-thirst"></b></span></div>
  <span role="status" id="exp-player-status"></span>`;
 $('hud').append(panel);
 dialog.id='exp-bag';dialog.setAttribute('aria-labelledby','exp-bag-title');
 dialog.innerHTML=`<header><h2 id="exp-bag-title">随身背包</h2><button type="button" id="exp-bag-close" autofocus>返回街景</button></header>
  <p id="exp-bag-message" role="status"></p><a id="exp-bag-account" href="/account#desk" hidden>去登录 →</a>
  <ul id="exp-bag-items"></ul>`;
 view.append(dialog);
 const show=$('exp-bag-open'),use=$('exp-consume'),put=$('exp-put-away'),menu=$('exp-bag-items'),msg=$('exp-bag-message'),login=$('exp-bag-account'),stage=$('exp-held-stage'),status=$('exp-player-status'),name=$('exp-held-name'),vitals=$('exp-vitals');
 let owner=null,held=null,model=null,reading=0,using=false,withPhone=false,timer=0,renderId=0,inventory=[];
 function say(text){
   clearTimeout(timer);status.textContent=text;
   if(text)timer=setTimeout(()=>{status.textContent=''},3800);
 }
 function details(){$('hand-details').hidden=name.hidden&&vitals.hidden}
 function paintVitals(data){
   if(![data?.satiation,data?.thirst].every(n=>Number.isInteger(n)&&n>=0&&n<=100))return;
   $('exp-satiation').textContent=String(data.satiation);
   $('exp-thirst').textContent=String(data.thirst);
   vitals.hidden=false;details();
 }
 let healthRead=0;
 async function refreshVitals(){
   const id=++healthRead;
   try{
    const response=await fetch('/api/nutrition',{...GET,...opts});
    const data=response.ok?await response.json():null;
    if(id!==healthRead||!alive())return;
    if(response.status===401)clear();
    if(data)paintVitals(data.status);
   }catch{}
 }
 async function render(item){
   const id=++renderId;
   model?.destroy();model=null;stage.replaceChildren();
   const specialized=poses.show(item?.id);generic.hidden=true;
   if(!item||specialized)return;
   try{
    const isLegacy=legacy.has(item.id);
    if(isLegacy)await import('/item-turntable.js?v=market-20261213s');
    else await Promise.all([import('/supermarket-data.js?v=market-20261213s'),import('/supermarket-inspector.js?v=merge36')]);
    if(!alive()||id!==renderId)return;
    generic.hidden=false;
    const detail=window.XileSupermarket?.find(p=>p.id===item.id);
    model=isLegacy?window.XileTurntable?.mount(stage,item.id):detail&&window.XileMarketInspect?.mount(stage,detail,art(item.id),{held:true});
    if(!model)throw Error('missing item model');
    model.zoom(isLegacy?1.22:1.12);
    const canvas=stage.querySelector('canvas');if(canvas)canvas.tabIndex=-1;
   }catch{
    if(!alive()||id!==renderId)return;
    generic.hidden=true;held=null;sync();say('这件物品暂时无法展示，仍保留在背包中。');
   }
 }
 function sync(){
   const active=withPhone?phone:held;
   if(active)view.dataset.heldId=active.id;else delete view.dataset.heldId;
   put.hidden=!active;put.textContent=withPhone?'收回手机':'收回物品';
   use.hidden=withPhone||!['drink','food'].includes(held?.nutrition?.kind);
   use.textContent=using?'核对中':(!use.hidden&&lookup(pendingKey(owner,held.id)))?'核对上次':held?.nutrition?.kind==='drink'?'喝一份':'吃一份';
   put.disabled=show.disabled=use.disabled=using;
   name.hidden=!active;name.textContent=active?.name||'';name.title=name.textContent;
   details();render(active);
 }
 function clear(){
  owner=null;held=null;vitals.hidden=true;inventory=[];menu.replaceChildren();sync();
 }
 function populate(){
   menu.replaceChildren();
   for(const item of inventory){
    const row=el('li',''),icon=el('img',''),take=el('button','拿出');
    icon.src=art(item.id);icon.alt='';icon.loading='lazy';
    take.type='button';take.setAttribute('aria-label','拿出'+item.name);
    const line=el('div','');
    line.append(el('strong',item.name),el('small','持有 × '+item.quantity));
    row.append(icon,line,take);
    take.addEventListener('click',()=>{
     if(!alive()||using||!dialog.open||driving()||!inventory.includes(item))return;
     returnToStreet();held=item;withPhone=false;sync();say('');dialog.close();
    });
    menu.append(row);
   }
 }
 async function read(){
   const id=++reading;
   menu.replaceChildren();login.hidden=true;msg.textContent='正在读取背包…';
   try{
    const response=await fetch('/api/orders',{...GET,...opts});
    const data=response.ok?await response.json():null;
    if(id!==reading||!alive())return;
    if(response.status===401){clear();msg.textContent='登录后可拿出自己拥有的物品。';login.hidden=false;return;}
    if(!actor(data)||!Array.isArray(data?.inventory))throw Error('inventory unavailable');
    if(owner!==actor(data)){clear();owner=actor(data);}
    inventory=data.inventory.filter(item=>safeId(item?.id)&&!item.id.startsWith('range-')&&item.id!=='game-practice-round'&&item.id!==phone.id&&typeof item.name==='string'&&Number.isSafeInteger(item.quantity)&&item.quantity>0);
    if(held)held=inventory.find(r=>r.id===held.id)||null;
    sync();refreshVitals();
    if(dialog.open){
     msg.textContent=inventory.length?'只拿出物品不会扣库存。':'暂无可手持的日常物品。';
     populate();
    }
   }catch{
    if(id===reading&&alive()){clear();msg.textContent='暂时读不到背包，请关闭后重试。';}
   }
 }
 function open(){
   if(!alive()||driving()||using||view.querySelector('dialog[open]'))return;
   resetKeys();if(document.pointerLockElement)document.exitPointerLock();
   $('tips').hidden=true;returnToStreet();say('');dialog.showModal();read();
 }
 async function consume(){
   if(!alive()||withPhone||!held||using||use.hidden||driving()||view.querySelector('dialog[open]'))return;
   const item=held,uid=owner,key=pendingKey(uid,item.id);
   using=true;++reading;++healthRead;sync();say('');
   try{
    const auth=await fetch('/api/session',{...GET,...opts});
    if(!auth.ok)throw Error('auth');
    if(actor(await auth.json())!==uid){clear();say('账户已变更，请重新打开背包。');return;}
    if(!alive()||held!==item)return;
    const requestId=lookup(key)||crypto.randomUUID();
    remember(key,requestId);
    const response=await fetch('/api/nutrition',{...GET,method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({productId:item.id,quantity:1,requestId})});
    if(!alive())return;
    const data=await response.json();
    if(!response.ok){
     if(response.status>=500)throw Error('pending');
     if(response.status===401){clear();say('请重新登录后再打开背包。');return;}
     if(response.status===409||response.status===422){remember(key,null);held=null;sync();refreshVitals();}
     say(data.error||'请重新打开背包核对库存。');return;
    }
    if(data?.consumption?.requestId!==requestId||data.consumption.productId!==item.id||data.consumption.quantity!==1)throw Error('receipt');
    remember(key,null);
    if(!data.replayed)paintVitals(data.status);
    held=null;sync();
    await read();
    if(!alive()||owner!==uid)return;
    held=inventory.find(r=>r.id===item.id)||null;
    say((data.replayed?'已核对上次使用，未重复扣除':item.nutrition.kind==='drink'?'已喝一份'+item.name:'已吃一份'+item.name)+'。');
   }catch{if(alive())say(lookup(key)?'结果待核对，再点一次不会重复扣除。':'暂时无法核对账户，请重试。');}
   finally{if(alive()){using=false;sync()}}
 }
 function showPhone(){
   if(!alive()||driving())return;
   returnToStreet();withPhone=true;$('tips').hidden=true;sync();
 }
 const api=Object.freeze({showPhone});
 window.XileHands=api;
 show.addEventListener('click',open,opts);
 $('exp-bag-close').addEventListener('click',()=>dialog.close(),opts);
 dialog.addEventListener('close',()=>{menu.replaceChildren();if(alive())show.focus({preventScroll:true})},opts);
 put.addEventListener('click',()=>{if(using)return;if(withPhone)withPhone=false;else held=null;sync();say('');show.focus({preventScroll:true});},opts);
 use.addEventListener('click',consume,opts);
 addEventListener('keydown',e=>{
   if(view.dataset.interior==='true'||!alive()||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||e.target?.matches?.('input,textarea,select,[contenteditable]'))return;
   const key=e.key.toLowerCase();
   if(key==='p'&&view.querySelector('dialog[open]:not(#exp-phone-dialog)')){e.preventDefault();e.stopImmediatePropagation();return;}
   if(dialog.open&&key==='b'){
    e.preventDefault();e.stopImmediatePropagation();if(key==='b'&&!e.repeat)dialog.close();return;
   }
   if(!e.repeat&&key==='b'&&!view.querySelector('dialog[open]')){e.preventDefault();open();}
 },{...opts,capture:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&alive()&&!using&&(held||dialog.open))read();},opts);
 refreshVitals();
 return {
  motion(moving){if((view.dataset.walking==='true')!==moving)view.dataset.walking=String(moving)},
  dispose(){
   aborter.abort();clearTimeout(timer);poses.dispose();model?.destroy();
   if(dialog.open)dialog.close();
   panel.remove();carrier.remove();dialog.remove();
   delete view.dataset.heldId;delete view.dataset.walking;
   if(window.XileHands===api)delete window.XileHands;
  }
 };
}
