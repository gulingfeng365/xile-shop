import {stickGeometry,stickFromDelta} from './city2d-map-hud.js';
import {createStreetTransmission,steerStreet,streetMotion} from './city2d-steering.js?v=street-dr-2';
import {automobile} from './city2d-vehicles.js';
import {fleet} from './city2d-fleet.js';

// Local exercise. Never open a garage, start a trip or persist a vehicle.
export function openDrivePractice(){
 const make=(tag,text='',css='')=>{
  const el=document.createElement(tag);el.textContent=text;el.style.cssText=css;return el
 };
 const dialog=make('dialog','','box-sizing:border-box;width:min(570px,96vw);max-height:94dvh;overflow:auto;padding:14px;background:#102e34;color:#f5f9e9;border:1px solid #699b96;border-radius:18px;font:15px/1.45 system-ui');
 const row='display:flex;align-items:center;gap:7px;justify-content:space-between;flex-wrap:wrap';
 const head=make('div','',row),actions=make('div','','display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px');
 const title=make('h2','驾驶练习','font-size:19px;margin:0');
 dialog.setAttribute('aria-label',title.textContent);
 const canvas=make('canvas','','display:block;position:static;width:100%;height:auto;max-height:46dvh;object-fit:contain;margin:9px auto;border-radius:12px');
 canvas.width=1000;canvas.height=690;
 canvas.setAttribute('aria-label','练习车道，沿直线驶入黄色停车区');
 const ctx=canvas.getContext('2d');
 const speed=make('strong','','font:700 17px system-ui;color:#f7d789');
 const status=make('div','','margin:4px 0 10px;font-size:14px;font-variant-numeric:tabular-nums');
 const info=make('p','摇杆上推前进，下拉倒车。换向时持续推住，停稳后自动换挡。键盘 W/S 换向，A/D 转向，空格刹车。练习不消耗车辆或点数。','margin:9px 0 0;font-size:13px;color:#b8cece');
 const button=(label,fill='#dbefe4')=>{
  const el=make('button',label,'position:static;min-height:44px;width:auto;padding:7px 9px;background:'+fill+';color:#123637;border:0;border-radius:10px;font:600 14px system-ui;touch-action:none;user-select:none;cursor:pointer');
  el.type='button';return el
 };
 const back=button('返回'),reset=button('重来'),gear=button('倒挡','#f7d789');
 const transmission=createStreetTransmission();
 const keys=new Set(),touch=new Map(),pads=new Map(),events=new AbortController();
 const on=(node,type,fn)=>node.addEventListener(type,fn,{capture:true,signal:events.signal});
 const [name,limit,accel,turn,style]=fleet[0];
 let car,then,raf,noticeUntil=0;
 const stick=make('div','','width:clamp(96px,24vw,120px);aspect-ratio:1;flex:none;border-radius:50%;background:radial-gradient(circle,#244b53 40%,#16363e 41%,#27575b 68%,#8ecfc1 69%);display:grid;place-items:center;touch-action:none;user-select:none');
 stick.setAttribute('aria-label','练习方向摇杆');
 stick.setAttribute('role','group');
 const knob=make('span','方向','display:grid;place-items:center;width:44%;aspect-ratio:1;border-radius:50%;font:600 13px system-ui;background:#bce6de;color:#143c3c;pointer-events:none');
 stick.append(knob);
 let pointer=null,axis={x:0,y:0};
 function center(){
  transmission.reset();pointer=null;axis={x:0,y:0};knob.style.transform=''
 }
 function move(e){
  if(pointer!==e.pointerId)return;
  const r=stick.getBoundingClientRect();
  axis=stickFromDelta(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,stickGeometry(r.width,r.height));
  knob.style.transform='translate('+axis.knobX+'px,'+axis.knobY+'px)'
 }
 on(stick,'pointerdown',e=>{
  if(e.button!==0||pointer!==null)return;
  e.preventDefault();stick.setPointerCapture(e.pointerId);pointer=e.pointerId;move(e)
 });
 on(stick,'pointermove',move);
 for(const event of ['pointerup','pointercancel','lostpointercapture'])on(stick,event,e=>{if(e.pointerId===pointer)center()});
 stick.oncontextmenu=e=>e.preventDefault();
 on(window,'resize',center);
 const clear=()=>{touch.clear();keys.clear();center()};
 function restart(){
  clear();noticeUntil=0;car={x:0,y:0,speed:0,heading:-Math.PI/2,yawRate:0,wheelTurn:0,reverse:false,spin:0};
  gear.textContent='倒挡';then=0
 }
 function shift(){
  if(car.speed>1){noticeUntil=performance.now()+1400;return}
  transmission.reset();noticeUntil=0;car.reverse=!car.reverse;gear.textContent=car.reverse?'前进挡':'倒挡'
 }
 for(const [label,code,fill] of [['左转','KeyA'],['右转','KeyD'],['刹车','Space','#ffb49e'],['前进','KeyW','#83e5bc']]){
  const el=button(label,fill);actions.append(el);pads.set(code,el);
  on(el,'pointerdown',e=>{
   if(e.button!==0)return;
   e.preventDefault();el.setPointerCapture(e.pointerId);touch.set(e.pointerId,code)
  });
  for(const type of ['pointerup','lostpointercapture','pointercancel'])on(el,type,e=>touch.delete(e.pointerId));
  el.oncontextmenu=e=>e.preventDefault()
 }
 const controls=new Set([...pads.keys(),'KeyS','KeyR','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
 for(const type of ['keydown','keyup'])on(window,type,e=>{
  if(!dialog.open||e.metaKey||e.altKey||e.ctrlKey||!controls.has(e.code))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(type==='keyup')keys.delete(e.code);
  else if(e.code==='KeyR'){if(!e.repeat)shift()}
  else if(!e.repeat)keys.add(e.code)
 });
 window.addEventListener('blur',clear,{signal:events.signal});on(document,'visibilitychange',()=>{clear();then=0});
 gear.onclick=shift;reset.onclick=restart;back.onclick=()=>dialog.close();
 dialog.onclose=()=>{events.abort();cancelAnimationFrame(raf);dialog.remove()};
 const bottom=make('div','',row+';margin-top:8px');
 bottom.append(gear,reset,back);head.append(title,speed);
 const controlsRow=make('div','',row+';flex-wrap:nowrap;margin-top:8px');
 actions.style.gridTemplateColumns='repeat(2,minmax(0,1fr))';actions.style.flex='1';actions.style.minWidth='0';
 controlsRow.append(stick,actions);
 dialog.append(head,canvas,status,controlsRow,bottom,info);
 document.body.append(dialog);restart();dialog.showModal();
 function paint(now,braking){
  const {x,y,heading,speed:v,wheelTurn,spin,reverse}=car;
  ctx.fillStyle='#527c61';ctx.fillRect(0,0,1000,690);
  ctx.save();ctx.translate(500-x,450-y);
  const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  rect('#c3c1a8',-310,y-460,620,720);
  rect('#404f55',-270,y-460,540,720);
  for(const sign of [-1,1]){
   rect('#e7e9d6',sign*252-3,y-460,6,720);
   for(let i=Math.floor(y/140)-4;i<=Math.floor(y/140)+2;i++){
    rect('#dce7db',sign*91-3,140*i,6,66);
    rect('#efc055',sign*279-8,140*i,16,32);
    rect('#f6f0d5',sign*279-8,140*i+12,16,9);
    ctx.fillStyle='#315f54';ctx.beginPath();ctx.arc(sign*370,140*i,44,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#739d63';ctx.beginPath();ctx.arc(sign*370-6,140*i-9,36,0,Math.PI*2);ctx.fill()
   }
  }
  const distance=(y+1440)/24;
  const inside=Math.abs(y+1440)<=84&&Math.abs(x)<=53;
  rect(inside?'#429f80':'#a4833d',-91,-1572,182,264);
  ctx.strokeStyle='#ffdf85';ctx.lineWidth=6;ctx.strokeRect(-91,-1572,182,264);
  ctx.font='bold 32px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff6d6';ctx.fillText('停 车',0,-1500);
  for(let m=10;m<=60;m+=10){
   ctx.fillStyle='#f2edd9';ctx.fillText(m+' m',175,-1440+m*24);
   rect('#eae8da',105,-1440+m*24+8,140,4)
  }
  automobile(ctx,x,y,heading,'#80dafa',braking,style,{steer:wheelTurn,spin,time:now,reverse});
  ctx.restore();
  speed.textContent=(reverse?'R':'D')+' · '+Math.round(v*.15)+' km/h';
  const tip=now<noticeUntil?'请先刹停再换挡':inside&&v<1?'已停稳，练习成功':Math.abs(x)>253?'驶出车道，请转向返回或重来':
    inside?'刹车停稳':distance<0?'已越过中心，停车后可倒车':'将车停在黄色区域';
  const label=tip+' · '+(distance<0?'超过':'距中心 ')+Math.abs(distance).toFixed(1)+' 米';
  if(status.textContent!==label)status.textContent=label
 }
 function frame(now){
  if(!dialog.open)return;
  const held=new Set([...keys,...touch.values()]);
  for(const [code,el] of pads){
   const active=held.has(code);
   el.style.filter=active?'brightness(.69)':'none'
  }
  const inputX=axis.x+Number(held.has('ArrowRight'))-Number(held.has('ArrowLeft'));
  const inputY=axis.y+Number(held.has('ArrowDown'))-Number(held.has('ArrowUp'));
  const dt=then?Math.min(.1,(now-then)/1000):0;then=now;
  const {input,shiftTo}=transmission.frame({mode:'auto',enabled:true,keys:held,
   inputX,inputY,a:inputX,b:inputY,heading:car.heading,reverse:car.reverse,speed:car.speed,dt,
   touchWheelbase:pointer===null?null:54,touchTime:now});
  if(shiftTo!==null&&shiftTo!==car.reverse)shift();
  Object.assign(car,steerStreet(input,dt,car.heading,car.speed,turn,car.reverse,car.yawRate,car.wheelTurn));
  const motion=streetMotion(car.speed,dt,input,false,car.reverse?156:limit,accel,car.heading);
  const ds=motion.distance*(car.reverse?-1:1);
  car.speed=motion.speed;car.x+=ds*Math.cos(car.heading);car.y+=ds*Math.sin(car.heading);car.spin+=ds/8;
  paint(now,input.brake);raf=requestAnimationFrame(frame)
 }
 raf=requestAnimationFrame(frame)
}
