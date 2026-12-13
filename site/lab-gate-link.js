(()=>{
 const slot=document.querySelector('#xile-lab-slot'), badge=document.querySelector('#account-role');
 if(!slot||!badge)return;
 let serial=0,pending;
 async function update(){
  const seq=++serial;
  pending?.abort();slot.replaceChildren();
  if(badge.hidden||badge.textContent.trim()!=='最高管理员')return;
  const controller=new AbortController();
  pending=controller;
  try{
   const r=await fetch('/api/world/lab-access',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
   if(seq!==serial||badge.hidden||!r.ok||(await r.json())?.available!==true||seq!==serial)return;
   const entry=document.createElement('a');
   entry.id='xile-lab-entry';entry.href='/lab';entry.className='button button-outline';entry.textContent='管理员实验室';
   const budget=document.createElement('a');budget.id='xile-resource-entry';budget.href='/resource-desk';budget.className='button button-outline';budget.textContent='资源工作台';
   slot.replaceChildren(entry,budget);
  }catch{}
 }
 new MutationObserver(update).observe(badge,{attributes:true,attributeFilter:['hidden'],childList:true,subtree:true,characterData:true});
 addEventListener('pageshow',update);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
 update();
})();
