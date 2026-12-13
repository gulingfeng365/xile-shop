(() => {
 const pane=document.getElementById('referendum-admin');
 const form=pane.querySelector('form'), status=pane.querySelector('[role="status"]');
 const zone = value => {
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))throw new Error('请填写完整时间。');
  const date=new Date(value+':00+08:00');
  const local=new Date(+date+28800000).toISOString().slice(0,16);
  if(local!==value)throw new Error('请检查日期。');
  return date.toISOString();
 };
 let tag=null, pending=null, busy=false;
 document.addEventListener('xile-election-session',event=>{
  const d=event.detail;
  if(tag!==d.tag)pending=null;
  tag=d.tag;
  pane.hidden=!tag;
  if(!tag){pane.open=false;form.reset();status.textContent='';}
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||!tag)return;
  let proposal;
  try{
   const values=new FormData(form);
   proposal={title:values.get('title').trim(),options:values.get('options').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),opensAt:zone(values.get('opens')),closesAt:zone(values.get('closes'))};
   if(!proposal.title||proposal.options.length<2||proposal.options.length>20||new Set(proposal.options).size!==proposal.options.length||proposal.options.some(x=>[...x].length>100)||proposal.opensAt>=proposal.closesAt)throw new Error('请核对标题、选项和起止时间。');
  }catch(error){status.textContent=error.message;return;}
  const key=JSON.stringify(proposal);
  if(!pending||pending.key!==key){
   if(pending?.uncertain){status.textContent='上次发布状态未确认。请恢复原表重试。';return;}
   if(!window.confirm('发布「'+proposal.title+'」？发布后不能修改。'))return;
   pending={key,id:crypto.randomUUID(),uncertain:false};
  }
  busy=true;
  const fields=form.querySelector('fieldset');
  fields.disabled=true;
  status.textContent='正在发布…';
  try{
   const response=await fetch('/api/elections/referendum',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...proposal,requestId:pending.id,sessionTag:tag})});
   const data=await response.json();
   if(response.ok&&data.ok===true){
    pending=null;form.reset();status.textContent='已发布。';
    document.getElementById('refresh-elections').click();
   }else if(response.status<500){
    pending=null;status.textContent=data.error||'发布失败。';
   }else throw new Error();
  }catch{
   if(pending)pending.uncertain=true;
   status.textContent='未确认是否发布，请用原表重试。';
  }finally{busy=false;fields.disabled=false;}
 });
})();
