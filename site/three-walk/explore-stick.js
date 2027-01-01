(() => {
 'use strict';
 const base=document.getElementById('exp-stick'),thumb=document.getElementById('exp-stick-thumb'),stage=document.getElementById('exp-view');
 if(!base||!thumb||!stage)return;
 const state={forward:0,side:0,active:false};
 let pointer=null;
 const DEAD=.14;
 function apply(clientX,clientY){
  const rect=base.getBoundingClientRect(),radius=Math.max(1,Math.min(rect.width,rect.height)*.33);
  const dx=(clientX-rect.left-rect.width/2)/radius,dy=(clientY-rect.top-rect.height/2)/radius;
  const len=Math.hypot(dx,dy),dist=Math.min(1,len),out=dist<=DEAD?0:(dist-DEAD)/(1-DEAD);
  state.side=len?dx/len*out:0;state.forward=len?-dy/len*out:0;
  thumb.style.transform='translate('+((len?dx/len:0)*dist*radius).toFixed(2)+'px,'+((len?dy/len:0)*dist*radius).toFixed(2)+'px)';
  const value=Math.round(out*100);
  base.setAttribute('aria-valuetext',value?'移动 '+value+'%':'居中');
 }
 function stop(event){
  if(event&&event.pointerId!==pointer)return;
  const own=pointer;
  pointer=null;state.forward=state.side=0;state.active=false;thumb.style.transform='translate(0,0)';
  base.setAttribute('aria-valuetext','居中');delete base.dataset.engaged;
  if(own!==null&&base.hasPointerCapture?.(own)){try{base.releasePointerCapture(own);}catch{}}
 }
 base.addEventListener('pointerdown',event=>{
  if(pointer!==null||(event.pointerType==='mouse'&&event.button!==0))return;
  event.preventDefault();event.stopPropagation();
  try{base.setPointerCapture(event.pointerId)}catch{stop(null);return}
  pointer=event.pointerId;state.active=true;base.dataset.engaged='yes';
  apply(event.clientX,event.clientY);
 });
 base.addEventListener('pointermove',event=>{
  if(event.pointerId!==pointer)return;event.preventDefault();event.stopPropagation();apply(event.clientX,event.clientY);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])base.addEventListener(name,stop);
 window.addEventListener('blur',()=>stop(null));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(null);});
 window.XileWalkStick={read:()=>({forward:state.forward,side:state.side,active:state.active}),reset:()=>stop(null)};
 stage.classList.add('exp-analog-ready');
})();
