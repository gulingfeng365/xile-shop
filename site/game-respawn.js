(() => {
 'use strict';
 function homeUrl(actor){
  const u=new URLSearchParams({return:'arena'});
  if(typeof actor==='string'&&/^NPC-\d{3}$/.test(actor)){
   const n=Number(actor.slice(4));if(n>=1&&n<=150)u.set('npc',actor);
  }
  return '/home?'+u.toString();
 }
 const bar=document.getElementById('exp-health'),label=document.getElementById('exp-health-value');
 function showLife(life){
  if(!bar||!label)return;
  bar.value=life;bar.textContent=life+'/100';label.textContent=life+'/100';
 }
 if(bar)window.addEventListener('pageshow',()=>showLife(100));
 function returnHome(actor){
  if(!actor)showLife(0);
  location.assign(homeUrl(actor));
 }
 window.XileRespawn=Object.freeze({homeUrl,returnHome});
})();
