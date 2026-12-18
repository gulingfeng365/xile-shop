import {upright as stand} from './city2d-projection.js';
import {avenues,railways,railY,rail} from './city2d-corridors.js';
import {tramSet,tramSpacing} from './city2d-vehicles.js';
import {originY} from './city2d-region.js';
const $=key=>document.getElementById(key);
const point=n=>Math.min(n,14-n);
const colours=['#4b856b','#a95736','#475c81','#b27239'];
export function tramCab(initial,post,leave){
 let state=initial,velocity=0,distance=0,power=false,hold=false,opening=0,waitUntil=0;
 const line=avenues[state.city*2],colour=railways[state.city*2].color;
 const span=9*840;
 const forward=()=>state.leg<7?1:-1;
 const position=()=>[(line.express[point(state.leg)].i*840+631)+forward()*distance,originY(line.j)+railY(forward())];
 function show(){
  $('tramPower').textContent=power?'滑行':'牵引';
  $('tramPower').setAttribute('aria-pressed',String(power))
 }
 function toggle(){
  if(state.leg===14||distance>=span||performance.now()<waitUntil)return;
  power=!power;show()
 }
 function doors(){
  if(state.leg===14||distance<span||performance.now()<opening)return;
  opening=performance.now()+2400;
  post({type:'openDoors',number:state.number,leg:state.leg+1})
 }
 function stop(){hold=false;power=false;show()}
 function key(code){
  if(code==='KeyE')doors();
  if(code==='Escape')leave();
  if(code==='Space')stop()
 }
 function brake(){power=false;show();hold=true}
 $('tramPower').onclick=toggle;
 $('tramDoor').onclick=doors;
 $('tramPause').onclick=leave;
 $('tramBrake').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);brake()};
 $('tramBrake').onlostpointercapture=()=>{hold=false};
 $('tramBrake').onclick=e=>{if(!e.detail){brake();hold=false;velocity=0}};
 show();
 const label=()=>state.leg===14?'终点 · '+line.express[0].name:'下一站 '+line.express[point(state.leg+1)].name;
 function step(dt,t,thrust,braking){
  const ready=t>=waitUntil&&state.leg<14;
  const remaining=span-distance;
  if(braking||hold)power=false;
  const active=ready&&(power||thrust)&&!hold&&!braking;
  const limit=Math.min(480,Math.sqrt(2*270*remaining));
  velocity=Math.min(limit,Math.max(0,velocity+dt*(braking||hold?-410:active?195:-49)));
  distance=Math.min(span,distance+velocity*dt);
  if(distance>=span-.35){
   distance=span;velocity=0;
   if(power)stop()
  }
  const arrived=distance===span;
  $('tramDoor').disabled=!arrived||t<opening;
  $('tramPower').disabled=!ready||arrived;
  const status=state.leg===14?'往返完成 · 返回车队领薪':!ready?'上下客 '+(state.boarded||0)+' 人':arrived?
   t<opening?'核对站序…':'已停稳 · E 开门':limit<480?'进站制动':Math.ceil((span-distance)/24)+' m';
  const lineText=label()+'　'+status;
  if($('tramNext').textContent!==lineText)$('tramNext').textContent=lineText;
  const text=Math.round(velocity*.15)+' km/h　'+state.leg+'/14 站　'+state.riders+' 人次';
  if($('tramInfo').textContent!==text)$('tramInfo').textContent=text;
  $('tramProgress').value=distance;
  $('tramPanel').dataset.leg=state.leg;
  $('tramPanel').dataset.stopped=String(arrived);
  return position()
 }
 function observe(q,{silent=false}={}){
  if(!q||q.number!==state.number){leave({silent});return}
  if(q.leg!==state.leg){
   waitUntil=performance.now()+2200;distance=velocity=opening=0;stop();
   $('tramPause').textContent=q.leg===14?'交班领薪':'返回车队'
  }
  state=q
 }
 function paint(c,x,y,t,figure){
  const d=forward();
  const open=waitUntil>t?Math.min(1,(waitUntil-t)/400,(2200-waitUntil+t)/400):0;
  tramSet(c,x,y,d,colour,velocity?t:0,open);
  c.save();c.translate(x,y);
  if(waitUntil>t||distance>span-640){
   const waiting=waitUntil>t,walk=waiting?Math.max(0,(waitUntil-t)/2200):1;
   for(let n=0;n<(waiting?state.boarded:4);n++){
    const offset=waiting?0:d*(span-distance);
    figure(c,offset+[-tramSpacing,-9,10,tramSpacing][n],d*(20+(rail.platform-rail.offset-20)*walk),colours[n],waiting?Math.sin(t/85)*3:0,n===1)
   }
  }
  stand(c);
  c.fillStyle='#163f39';c.beginPath();c.roundRect(-64,-123,128,26,9);c.fill();
  c.font='bold 14px system-ui';c.fillStyle='#fff4ca';c.textAlign='center';c.fillText(line.road+' · 值乘',0,-105);
  c.restore()
 }
 return {position,step,observe,paint,key,stop,get direction(){return forward()}}
}
export function peerTram(c,x,y,a,t){
 tramSet(c,x,y,Math.cos(a)<0?-1:1,'#387668',t)
}
