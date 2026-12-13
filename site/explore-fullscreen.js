(() => {
 'use strict';
 const b=document.getElementById('exp-fullscreen'),view=document.getElementById('exp-view');
 if(!b||!view)return;
 let active=false;
 const previous=document.body.style.overflow;
 function switchView(next){
  active=next;
  document.body.classList.toggle('exp-fullscreen-mode',active);
  document.body.style.overflow=active?'hidden':previous;
  b.textContent=active?'退出全屏':'全屏漫游';b.setAttribute('aria-pressed',String(active));
  if(!active)b.focus({preventScroll:true});
 }
 b.addEventListener('click',()=>switchView(!active));
 addEventListener('keydown',e=>{
  if(e.key==='Escape'&&active&&!document.querySelector('dialog[open]')&&!e.defaultPrevented){
   e.preventDefault();switchView(false);
  }
 });
 addEventListener('pagehide',()=>{if(active)switchView(false);});
})();
