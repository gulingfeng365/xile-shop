(() => {
  'use strict';
  const open=document.getElementById('exp-phone'),dialog=document.getElementById('exp-phone-dialog'),host=document.getElementById('exp-phone-frame');
  if(!open||!dialog||!host)return;
  let loaded=false;
  function takeOut(){
    if(dialog.open||open.closest('[hidden]'))return;
    if(!loaded){host.src='/phone?embed=explore';loaded=true;}
    dialog.showModal();
    window.XileHands?.showPhone?.();
  }
  open.addEventListener('click',takeOut);
  document.getElementById('exp-phone-close').addEventListener('click',()=>dialog.close());
  addEventListener('keydown',event=>{
    if(open.closest('[hidden]')||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.repeat||event.key.toLowerCase()!=='p')return;
    if(event.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
    event.preventDefault();if(dialog.open)dialog.close();else takeOut();
  });
  dialog.addEventListener('close',()=>{open.focus();});
})();
