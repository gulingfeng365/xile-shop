import {aimZone,relativeAim} from './city2d-aim-gesture.js';
import {bindTapAim,fireJoystickIntent,weaponFireDelayMs} from './city2d-combat-controls.js?v=w63owner2-r149-pr71-tap-aim-1';

let activePractice=null;
// This modal owns its timers and never reads or modifies the player's loadout.
export function openAimPractice(){
 if(activePractice?.dialog.open&&activePractice.dialog.isConnected){
  activePractice.pad.focus({preventScroll:true});
  return activePractice.dialog;
 }
 activePractice?.dispose();
 const make=(tag,text='',css='')=>{
  const node=document.createElement(tag);node.textContent=text;node.style.cssText=css;return node
 };
 const dialog=make('dialog','','box-sizing:border-box;width:min(510px,96vw);max-height:94dvh;overflow:auto;padding:14px;background:#102e34;color:#f5f9e9;border:1px solid #699b96;border-radius:18px;font:15px/1.45 system-ui');
 const row='display:flex;align-items:center;gap:6px;justify-content:space-between;flex-wrap:wrap';
 const head=make('div','',row),buttons=make('div','',row);
 const title=make('h2','射击练习','font-size:19px;margin:0'),score=make('strong','','color:#ffdb89');
 dialog.setAttribute('aria-label',title.textContent);head.append(title,score);
 const canvas=make('canvas','','display:block;position:static;width:100%;height:auto;cursor:crosshair;touch-action:none;margin:10px auto;border-radius:12px');
 canvas.width=800;canvas.height=550;canvas.setAttribute('aria-label','圆靶练习区，轻点瞄准，再点发射');
 const ctx=canvas.getContext('2d');
 if(!ctx)throw new Error('practice canvas unavailable');
 const btn=label=>{
  const el=make('button',label,'position:static;width:auto;min-height:42px;padding:7px 12px;background:#dbefe4;color:#123637;border:0;border-radius:10px;font:600 14px system-ui;touch-action:none;user-select:none;cursor:pointer');
  el.type='button';return el
 };
 const pad=btn('开火'),mode=btn('连发'),back=btn('返回'),reset=btn('重来');
 const knob=make('span','开火','display:grid;place-items:center;background:#ffdc93;border-radius:50%;width:49px;height:49px;pointer-events:none');
 pad.replaceChildren(knob);pad.style.cssText+=';display:grid;place-items:center;width:96px;height:96px;padding:0;background:#285456;border:1px solid #85c8bb;border-radius:50%';
 const status=make('div','','font-size:14px;margin-bottom:5px;min-height:21px');
 status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
 const note=make('p','轻点靶面瞄准，再点发射。连发模式按住靶面持续发射，松手停止。也可按 J 开火。轻拖摇杆瞄准，推到外圈开火，收回中心取消。连发模式下按住中心也可连续射击。练习不消耗弹药。','margin:8px 0 0;color:#b8cece;font-size:13px');
 buttons.append(mode,reset,back,pad);dialog.append(head,canvas,status,buttons,note);
 const events=new AbortController();
 const on=(el,type,fn)=>el.addEventListener(type,fn,{capture:true,signal:events.signal});
 const origin={x:400,y:447},targets=[[400,132],[154,241],[646,241],[285,141],[515,141]];
 let point={x:400,y:132},hits=0,total=0,auto=true,until=0,source=null,gesture=null,pulse,raf,last,hitAt=0;
 const now=()=>performance.now();
 const ring=(x,y,r,fill)=>{
  ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
 };
 function paint(){
  ctx.fillStyle='#1a444b';ctx.fillRect(0,0,800,550);
  ctx.strokeStyle='#28535c';ctx.lineWidth=2;
  ctx.beginPath();
  for(let x=0;x<=800;x+=50){ctx.moveTo(x,0);ctx.lineTo(x,550)}
  for(let y=0;y<=550;y+=50){ctx.moveTo(0,y);ctx.lineTo(800,y)}
  ctx.stroke();
  const [x,y]=targets[hits%targets.length];
  for(const [r,color] of [[80,'#11363b'],[74,'#f2ebd6'],[59,'#e17a54'],[43,'#f2ebd6'],[25,'#d65c42'],[10,'#ffde7e']])ring(x,y,r,color);
  const line=(a,b,c,d,color,w)=>{
   ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()
  };
  line(origin.x,origin.y,point.x,point.y,'#79bab0',3);
  ring(origin.x,origin.y,24,'#0b272c');ring(origin.x,origin.y,16,'#8ad6cc');
  if(last&&now()<hitAt+180){
   line(origin.x,origin.y,last.x,last.y,'#ffe69b',6);
   ring(last.x,last.y,13,last.hit?'#8affcb':'#ff9b87')
  }
  ctx.strokeStyle='#092c32';ctx.lineWidth=9;ctx.beginPath();ctx.arc(point.x,point.y,24,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#ffffff';ctx.lineWidth=4;ctx.stroke();
  for(const s of [-1,1]){
   line(point.x+s*13,point.y,point.x+s*34,point.y,'#fff',4);
   line(point.x,point.y+s*13,point.x,point.y+s*34,'#fff',4)
  }
  const t=now(),progress=Math.min(1,Math.max(0,1-(until-t)/delay()));
  ctx.fillStyle='#0c3035';ctx.fillRect(44,508,712,10);
  ctx.fillStyle=progress<1?'#edb56c':'#77d1ae';ctx.fillRect(44,508,712*progress,10);
  const scoreText='命中 '+hits+' / '+total;if(score.textContent!==scoreText)score.textContent=scoreText;
  cancelAnimationFrame(raf);
  if(progress<1||last&&t<hitAt+180)raf=requestAnimationFrame(paint)
 }
 const delay=()=>weaponFireDelayMs(auto?'ak47':'glock18');
 function shoot(){
  const time=now();
  if(document.hidden||!dialog.open||until>time)return;
  until=time+delay();total++;
  const [x,y]=targets[hits%targets.length],hit=Math.hypot(x-point.x,y-point.y)<=74;
  last={...point,hit};hitAt=time;
  if(hit)hits++;
  status.textContent=(hit?'命中，寻找下一靶':'脱靶，调整准星')+' · 命中率 '+Math.round(hits/total*100)+'%';
  paint()
 }
 function stop(){
  source=null;clearTimeout(pulse)
 }
 function start(id){
  if(source!==null)return;
  source=id;
  const repeat=()=>{
   if(source!==id||!dialog.open||document.hidden)return stop();
   shoot();
   if(auto)pulse=setTimeout(repeat,Math.max(16,Math.ceil(until-now())))
  };
  repeat()
 }
 function clear(){
  taps.reset();stop();clearTimeout(gesture?.timer);gesture=null;knob.style.transform=''
 }
 function aim(e){
  const r=canvas.getBoundingClientRect();
  if(![e.clientX,e.clientY,r.left,r.top,r.width,r.height].every(Number.isFinite)||r.width<=0||r.height<=0)return false;
  point={x:(e.clientX-r.left)*800/r.width,y:(e.clientY-r.top)*550/r.height};
  paint();return true
 }
 const taps=bindTapAim(canvas,{
  scope:()=>dialog.open&&(source===null||source==='map')?(auto?'auto':'single'):null,
  canPress:()=>!gesture,auto:()=>auto,aim,fire:shoot,start:()=>start('map'),stop:()=>{if(source==='map')stop()},
  ready:()=>{status.textContent='已瞄准，再点发射。';paint()},signal:events.signal
 });
 on(canvas,'pointermove',e=>{if(!gesture&&e.pointerType==='mouse'&&source===null)aim(e)});
 on(pad,'pointerdown',e=>{
  if(e.button!==0||gesture||source!==null)return;
  if(taps.pressed()){taps.reset();return}
  e.preventDefault();pad.setPointerCapture(e.pointerId);
  const g=gesture={id:e.pointerId,start:{x:e.clientX,y:e.clientY},zone:'idle',dragged:false,used:false};
  if(auto)g.timer=setTimeout(()=>{if(gesture===g&&!g.dragged){g.used=true;start('pad')}},210)
 });
 on(pad,'pointermove',e=>{
  const g=gesture;
  if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.start.x,dy=e.clientY-g.start.y;
  const zone=aimZone(dx,dy,48,g.zone);
  if(zone==='idle'&&!g.dragged)return;
  g.dragged=true;clearTimeout(g.timer);
  if(zone!=='idle'){
   point=relativeAim(origin,g.start,{dx,dy},p=>[p.clientX,p.clientY],390);
   const k=330/Math.hypot(point.x-origin.x,point.y-origin.y);
   point={x:origin.x+k*(point.x-origin.x),y:origin.y+k*(point.y-origin.y)}
  }
  const scale=21/Math.max(21,Math.hypot(dx,dy));
  knob.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
  const intent=fireJoystickIntent({zone,previousZone:g.zone,auto});g.zone=zone;
  if(intent.fire==='stop')stop();
  if(intent.fire==='once'||intent.fire==='auto'){g.used=true;start('pad')}
  paint()
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(pad,type,e=>{
  if(gesture?.id!==e.pointerId)return;
  if(type==='pointerup'&&!gesture.used&&!gesture.dragged){
   clearTimeout(gesture.timer);gesture=null;taps.tap()
  }else clear()
 });
 on(window,'keydown',e=>{
  if(!dialog.open||e.code!=='KeyJ'||e.ctrlKey||e.metaKey||e.altKey)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat&&!gesture&&!taps.pressed())start('J')
 });
 on(window,'keyup',e=>{if(e.code==='KeyJ'&&source==='J')stop()});
 window.addEventListener('blur',clear,{signal:events.signal});
 on(document,'visibilitychange',()=>{
  clear();
  if(document.hidden){cancelAnimationFrame(raf);raf=null}
  else if(dialog.open)paint();
 });
 mode.onclick=()=>{clear();auto=!auto;mode.textContent=auto?'连发':'单发';status.textContent='已切换至'+mode.textContent;paint()};
 reset.onclick=()=>{clear();until=total=hits=0;last=null;point={x:400,y:132};status.textContent='轻点瞄准，再点发射，按住可连发';paint()};
 // Keyboard/assistive activation of the real button. Pointer events
 // already handle this input; a later generated click must not count twice.
 pad.onclick=e=>{if(e.detail===0)shoot()};
 let disposed=false;
 const dispose=()=>{
  if(disposed)return;
  disposed=true;clear();events.abort();cancelAnimationFrame(raf);dialog.remove();
  if(activePractice?.dialog===dialog)activePractice=null;
 };
 back.onclick=()=>dialog.close();dialog.onclose=dispose;
 document.body.append(dialog);
 try{dialog.showModal()}catch(error){dispose();throw error}
 activePractice={dialog,pad,dispose};reset.onclick();
 return dialog
}
