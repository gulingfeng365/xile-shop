(() => {
 const pane=document.getElementById('referendum-admin');
 if(!pane)return;
 const form=pane.querySelector('form'),status=pane.querySelector('[role="status"]'),stage=pane.querySelector('[data-review]');
 const review=pane.querySelector('[data-review-action]'),approve=pane.querySelector('[data-approve-action]'),publish=pane.querySelector('[data-publish-action]');
 const description=pane.querySelector('[data-review-description]');
 const root='/api/admin/governance/referendums/', validId=v=>/^c38-ref-[0-9a-f-]{36}$/.test(v??''), hash=v=>/^[0-9a-f]{64}$/.test(v??'');
 let tag=null,draft=null,decision=null,pending=null,approved=false,busy=false;
 const fmt=new Intl.NumberFormat('zh-CN');
 function zone(value){
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))throw Error('请填写完整时间。');
  const date=new Date(value+':00+08:00');
  if(!Number.isFinite(+date)||new Date(+date+28800000).toISOString().slice(0,16)!==value)throw Error('请检查日期。');
  return date.toISOString();
 }
 function reset(){
  draft=null;decision=null;pending=null;approved=false;description.textContent='';
 }
 function render(){
  stage.hidden=!draft;review.disabled=busy||approved;approve.hidden=!decision||approved;
  approve.disabled=busy;publish.hidden=!approved;publish.disabled=busy;
  form.querySelector('fieldset').disabled=busy;
 }
 async function post(url,{body,digest}={}){
  const headers={Accept:'application/json','X-Xile-Civic-Session':tag};
  if(body)headers['Content-Type']='application/json';
  if(digest)headers['X-Xile-Civic-Review']=digest;
  const response=await fetch(root+url,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
   headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  if(!response.ok){const e=Error('request');e.status=response.status;throw e;}
  return response.json();
 }
 async function run(doing,action,onError){
  if(busy||!tag)return;
  const session=tag;busy=true;render();status.textContent=doing;
  try{await action(()=>tag===session);}
  catch(e){if(tag===session)status.textContent=onError(e);}
  finally{busy=false;render();}
 }
 document.addEventListener('xile-election-session',event=>{
  const next=hash(event.detail?.tag)?event.detail.tag:null;
  if(next!==tag){reset();form.reset();status.textContent='';}
  tag=next;pane.hidden=!tag;if(!tag)pane.open=false;render();
 });
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(busy||!tag)return;
  let proposal;
  try{
   const f=new FormData(form),title=String(f.get('title')??'').normalize('NFC').trim(),opensAt=zone(f.get('opens')),closesAt=zone(f.get('closes'));
   if(!title||opensAt>=closesAt)throw Error('请核对标题和起止时间。');
   proposal={title,opensAt,closesAt};
  }catch(e){status.textContent=e.message;return;}
  const key=JSON.stringify(proposal);
  if(!pending||pending.key!==key){
   if(pending?.uncertain){status.textContent='草案是否保存尚未确认。请用原内容重试。';return;}
   pending={key,id:crypto.randomUUID(),uncertain:false};
  }
  run('正在保存草案…',async isCurrent=>{
   const id='c38-ref-'+pending.id;
   const data=await post('drafts',{body:{...proposal,sessionTag:tag,requestId:pending.id}});
   if(!isCurrent())return;
   if(data?.id!==id||data.status!=='draft'||data.published!==false)throw Error('draft unconfirmed');
   draft=data;decision=null;pending=null;approved=false;
   description.textContent='「'+data.title+'」尚未发布。';
   status.textContent='草案已保存。名册准备好后即可审阅。';
  },e=>{
   if(pending)pending.uncertain=!e.status||e.status>=500;
   return pending?.uncertain?'草案是否保存尚未确认。请用原内容重试。':'未能保存草案，请核对账号和时间。';
  });
 });
 review.addEventListener('click',()=>{
  if(!validId(draft?.id)||approved)return;
  run('正在核对选民名册…',async isCurrent=>{
   decision=null;
   const result=await post(draft.id+'/review');
   if(!isCurrent())return;
   if(result?.id!==draft.id||result.title!==draft.title||result.opensAt!==draft.opensAt||result.closesAt!==draft.closesAt
     ||!hash(result.reviewDigest)||!Number.isSafeInteger(result.player)||result.player<0
     ||!Number.isSafeInteger(result.politicalNpc)||result.politicalNpc<0)throw Error('review data mismatch');
   decision=result;
   description.textContent='「'+draft.title+'」：玩家 '+fmt.format(result.player)+' 人，NPC '+fmt.format(result.politicalNpc)+' 人。';
   status.textContent='选民名册已核对。确认后仍需单独发布。';
  },()=> '暂不能审阅。请稍后重试，草案未发布。');
 });
 approve.addEventListener('click',()=>{
  if(!validId(draft?.id)||!decision||approved||busy||!tag)return;
  run('正在确认审批…',async isCurrent=>{
   const result=await post(draft.id+'/approve',{digest:decision.reviewDigest});
   if(!isCurrent())return;
   if(result?.id!==draft.id||result.approved!==true||result.reviewDigest!==decision.reviewDigest)throw Error('approval not confirmed');
   approved=true;status.textContent='已审批，尚未发布。';
  },()=> '未确认审批成功，请先重新审阅。');
 });
 publish.addEventListener('click',()=>{
  if(!validId(draft?.id)||!approved||busy||!tag||!window.confirm('正式发布「'+draft.title+'」？'))return;
  run('正在发布公投…',async isCurrent=>{
   const result=await post(draft.id+'/publish');
   if(!isCurrent())return;
   if(result?.id!==draft.id||!Number.isSafeInteger(result.opensAt)||!Number.isSafeInteger(result.closesAt)||result.opensAt>=result.closesAt)throw Error('publication not confirmed');
   reset();form.reset();status.textContent='已发布。';document.getElementById('refresh-elections')?.click();
  },()=> '未确认是否发布。请刷新公告核对，或对同一场公投重试。');
 });
 render();
})();
