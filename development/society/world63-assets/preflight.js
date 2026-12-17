const panel=document.querySelector('#world63-authority');
try{
 const response=await fetch('/api/world/society',{cache:'no-store',credentials:'same-origin',redirect:'error'});
 if(!response.ok)throw Error('unavailable');
 const status=await response.json();
 if(status.readOnly!==true||!Number.isSafeInteger(status.worldMs)||typeof status.paused!=='boolean')throw Error('invalid');
 const time=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'}).format(status.worldMs);
 const account=status.account?(' · 银行存款 '+status.account.deposit+' 联邦币'+(status.account.frozen?'（已冻结）':'')):'';
 panel.textContent='63 城只读预检 · '+time+'（游戏时钟'+(status.paused?'已暂停':'快照')+'）'+account
}catch{
 panel.textContent='63 城只读预检 · 暂不能核对正式世界'
}
