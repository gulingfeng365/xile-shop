// Both street renderers mount this only after entering native fullscreen.
let orientationOwner;
const glyphs={
  sprint:'M2 7h5M1 11h4m5 0 3-4 4 4h4M7 8l6-1-3 7 5 2-2 5M9 16l-2 3H2M16 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 1 1 0 3',
  crouch:'M19 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 20h11M5 16l7-8 4 5 5-2M5 16l9-2-2 6',
  zoom:'M16 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Zm-2 5 6 6M7 10h5m-2.5-2.5v5',
  jump:'M5 11l7-7 7 7m-7-6v14M4 20h4m8 0h4',
  practice:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v4m0 12v4M2 12h4m12 0h4M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  rotate:'M4 6h16q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Zm14 4v4M5 12h9m-3-3 3 3-3 3'
};
function button(id,label,toggle=false){
  const b=document.createElement('button');
  b.id='pad-'+id;b.type='button';
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[id]+'"/></svg><span>'+label+'</span>';
  if(toggle)b.setAttribute('aria-pressed','false');
  return b;
}
export function mountPad({view,request,clearInput,driving}){
  if(document.fullscreenElement!==view)return null;
  const controls=document.createElement('div'),tools=document.createElement('div');
  const hint=document.createElement('div'),dialog=document.createElement('dialog');
  const sprint=button('sprint','疾跑',true),crouch=button('crouch','下蹲',true);
  const zoom=button('zoom','放大',true),jump=button('jump','跳跃'),practice=button('practice','靶场');
  const rotate=button('rotate','横屏',true);
  controls.id='pad-actions';controls.setAttribute('role','group');controls.setAttribute('aria-label','街景动作');
  controls.append(sprint,crouch,zoom,jump,practice);
  // Browsers generally synthesize a click only for the first finger. A thumb
  // on the stick must not swallow a simultaneous action with the other hand.
  const secondary=new Map();
  controls.addEventListener('click',e=>{
    if(e.isTrusted&&e.pointerType==='touch'&&secondary.get(e.pointerId)===e.target.closest('button')&&secondary.has(e.pointerId)){
      secondary.delete(e.pointerId);e.preventDefault();e.stopImmediatePropagation()
    }
  },true);
  controls.addEventListener('pointerdown',e=>{
    secondary.delete(e.pointerId);
    if(e.pointerType!=='touch'||e.isPrimary)return;
    const key=e.target.closest('button');
    if(!key)return;
    e.preventDefault();
    // This is an immediate action. A failing pointer capture must not
    // consume the second thumb or disturb the captured joystick.
    try{key.setPointerCapture(e.pointerId)}catch{}
    if(secondary.size>=12)secondary.delete(secondary.keys().next().value);
    secondary.set(e.pointerId,key);
    key.click();
  });
  tools.id='pad-tools';tools.append(rotate);
  hint.id='pad-hint';hint.setAttribute('role','status');
  dialog.id='pad-challenge';dialog.setAttribute('aria-label','星光靶场 · 免费光球');
  dialog.innerHTML='<form method="dialog"><button type="submit" autofocus>× 返回街景</button></form>';
  view.append(controls,tools,hint,dialog);
  view.dataset.pad=view.querySelector('#world')?'three':'classic';
  const pressed=b=>b.getAttribute('aria-pressed')==='true';
  const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
  const set=(b,on,label)=>{press(b,on);b.lastElementChild.textContent=label;};
  let airborne=0,rise=0,timer,disposed=false,locked=false,locking=false;
  function reset(){
    cancelAnimationFrame(airborne);airborne=rise=0;
    press(sprint,false);set(crouch,false,'下蹲');set(zoom,false,'放大');
    request();
  }
  sprint.onclick=()=>{
    press(sprint,!pressed(sprint));set(crouch,false,'下蹲');request();
  };
  crouch.onclick=()=>{
    if(airborne)return;
    press(sprint,false);set(crouch,!pressed(crouch),pressed(crouch)?'下蹲':'起身');request();
  };
  zoom.onclick=()=>{set(zoom,!pressed(zoom),pressed(zoom)?'放大':'还原');request();};
  jump.onclick=()=>{
    if(airborne||driving())return;
    set(crouch,false,'下蹲');
    // A short vertical arc. Street collision and door coordinates stay on the ground.
    const start=performance.now();
    const tick=now=>{
      const t=Math.min(1,Math.max(0,(now-start)/620));
      rise=2.2*t*(1-t);
      airborne=t===1?0:requestAnimationFrame(tick);
      request();
    };
    airborne=requestAnimationFrame(tick);
  };
  practice.setAttribute('aria-haspopup','dialog');
  practice.onclick=()=>{
    if(disposed||document.fullscreenElement!==view||driving()||dialog.open)return;
    clearInput();
    if(document.pointerLockElement)document.exitPointerLock();
    const game=document.createElement('iframe');
    game.title='星光靶场 · 免费光球';game.src='/range?quick=1';
    dialog.append(game);dialog.showModal();
  };
  dialog.onclose=()=>{dialog.querySelector('iframe')?.remove();clearInput();};

  function notify(message){
    clearTimeout(timer);hint.textContent=message;
    timer=setTimeout(()=>{hint.textContent='';},3000);
  }
  const orientation=screen.orientation,owner={};
  function unlock(){
    if(locked&&orientationOwner===owner){
      orientationOwner=null;
      try{orientation.unlock()}catch{}
    }
    locked=false;press(rotate,false);rotate.title='锁定横屏';
  }
  async function landscape(manual){
    if(locked){unlock();notify('已恢复自动旋转');return;}
    if(disposed||locking||document.fullscreenElement!==view)return;
    locking=true;orientationOwner=owner;
    try{
      await orientation.lock('landscape');
      if(orientationOwner!==owner)return;
      locked=true;
      if(disposed||document.fullscreenElement!==view)unlock();
      else{press(rotate,true);rotate.title='取消横屏锁定';}
    }catch{
      if(orientationOwner===owner)orientationOwner=null;
      if(!disposed&&(manual||innerHeight>innerWidth))
        notify(innerHeight>innerWidth?'请开启自动旋转，将手机横过来':'已是横屏，浏览器不支持锁定方向');
    }finally{locking=false;}
  }
  rotate.title='锁定横屏';
  rotate.onclick=()=>landscape(true);
  if(matchMedia('(pointer:coarse)').matches)landscape(false);
  const resized=()=>{if(!disposed)clearInput();};
  window.addEventListener('resize',resized);
  function dispose(){
    if(disposed)return;
    disposed=true;clearTimeout(timer);cancelAnimationFrame(airborne);
    dialog.onclose=null;dialog.querySelector('iframe')?.remove();
    if(dialog.open)dialog.close();
    window.removeEventListener('resize',resized);
    window.removeEventListener('pagehide',dispose);
    document.removeEventListener('fullscreenchange',checkFullscreen);
    unlock();controls.remove();tools.remove();hint.remove();dialog.remove();delete view.dataset.pad;
  }
  function checkFullscreen(){if(document.fullscreenElement!==view)dispose();}
  document.addEventListener('fullscreenchange',checkFullscreen);
  window.addEventListener('pagehide',dispose);
  return {
    get speed(){return disposed?1:pressed(sprint) ? 1.6 : pressed(crouch) ? .55 : 1;},
    get height(){return disposed||driving()?0:pressed(crouch)?-.49:rise;},
    get zoom(){return !disposed&&!driving()&&pressed(zoom)?1.56:1;},
    reset,dispose
  };
}
