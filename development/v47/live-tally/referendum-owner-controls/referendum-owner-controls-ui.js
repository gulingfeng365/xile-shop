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
 const entry=document.getElementById('publish-entry'),entryHelp=document.getElementById('publish-entry-help');
 entry?.addEventListener('click',event=>{
   event.preventDefault();
   if(!tag){if(entryHelp)entryHelp.hidden=false;location.href='/account#desk';return;}
   pane.hidden=false;pane.open=true;history.replaceState(null,'','#referendum-admin');pane.scrollIntoView({block:'start'});
 });
 const picker=document.createElement('select');picker.name='rosterId';
 const base=document.createElement('option');base.value='';base.textContent='沿用已上传的玩家与 NPC 名册';picker.append(base);
 const holder=document.createElement('label');holder.append(document.createTextNode('名册'),picker);
 const fset=form.querySelector('fieldset');const info=[...fset.querySelectorAll('p')].find(x=>(x.textContent.includes('不含 NPC')||x.textContent.includes('复用所选的玩家与 NPC 名册')));
 if(info){info.textContent='玩家和 NPC 同场，公开结果只显示合计。此表单目前仍使用旧版计票，新版 2,080 站流程尚未接通。';info.before(holder);}else fset.append(holder);
 const submissionBox=document.createElement('section');
 submissionBox.hidden=true;submissionBox.style.marginTop='1rem';submissionBox.style.overflowWrap='anywhere';
 const submissionHeading=document.createElement('h3');submissionHeading.textContent='最近提交';
 const submissionHint=document.createElement('p');submissionHint.textContent='仅站长可见。未正式发布的场次不会出现在公开列表。';
 const submissionRows=document.createElement('ul');
 submissionBox.append(submissionHeading,submissionHint,submissionRows);form.after(submissionBox);
 let submissionRefresh=0;
 const recentFormat=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 async function loadSubmissions(bound){
  if(!bound)return;const seq=++submissionRefresh;
  try{
   const r=await fetch('/api/elections/referendum',{cache:'no-store',credentials:'same-origin',headers:{'X-Xile-Native-Status':'recent','X-Xile-Civic-Session':bound}});
   const j=await r.json();if(seq!==submissionRefresh||tag!==bound)return;
   if(!r.ok||!Array.isArray(j.submissions)){submissionBox.hidden=true;return;}
   const labels={draft:'草案已保存',signed:'已签发，站点待核验',expired:'开票时间已过，未发布',published:'已正式发布',revoked:'已撤销'};
   const rows=j.submissions.map(x=>{
    const li=document.createElement('li'),name=document.createElement('strong');
    name.textContent=x.title;li.append(name,document.createTextNode(' · '+(labels[x.state]??'状态待核对')));
    const schedule=document.createElement('small');schedule.style.display='block';
    schedule.textContent='计划开票 '+recentFormat.format(new Date(x.opensAt))+'（北京时间）';li.append(schedule);return li;
   });
   if(!rows.length){const li=document.createElement('li');li.textContent='还没有新版提交。';rows.push(li);}
   submissionRows.replaceChildren(...rows);submissionBox.hidden=false;
  }catch{/* Keep the form usable if the history request fails. */}
 }

 const ownerTools=document.createElement('details');
 const ownerCaption=document.createElement('summary');ownerCaption.textContent='草案与场次管理';
 const ownerHint=document.createElement('p');ownerHint.textContent='取消会立即停止收票。归档只撤下公开公告，不删除已登记选票、签名或审核记录。';
 const ownerStatus=document.createElement('p');ownerStatus.setAttribute('role','status');
 const draftIndex=document.createElement('ul'),liveIndex=document.createElement('ul');
 const draftHeading=document.createElement('h3');draftHeading.textContent='未发布草案';
 const contestHeading=document.createElement('h3');contestHeading.textContent='已签发的新版公投';
 const save=document.createElement('button');save.type='button';save.textContent='保存当前草案';
 const reset=document.createElement('button');reset.type='button';reset.textContent='新建空白草案';
 const reload=document.createElement('button');reload.type='button';reload.textContent='刷新管理列表';
 ownerTools.hidden=true;ownerTools.append(ownerCaption,ownerHint,ownerStatus,save,reset,reload,draftHeading,draftIndex,contestHeading,liveIndex);
 submissionBox.after(ownerTools);
 let editingId=null,revision=0,ownerTick=0,draftAttempt=null,ownerBusy=false;
 const ownerActions=new Map();
 const localTime=iso=>new Date(Date.parse(iso)+28800000).toISOString().slice(0,16);
 async function ownerRequest(bound,payload){
  const headers={'X-Xile-Owner-Controls':'v1','X-Xile-Civic-Session':bound};
  if(payload)headers['Content-Type']='application/json';
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5500);
  try{
   const r=await fetch('/api/elections/referendum',{method:payload?'POST':'GET',headers,cache:'no-store',credentials:'same-origin',redirect:'error',
    signal:ctrl.signal,...(payload?{body:JSON.stringify(payload)}:{})});
   return await r.json();
  }finally{clearTimeout(timer);}
 }
 function chooseDraft(d){
  if(pending?.uncertain||busy||ownerBusy){ownerStatus.textContent='请先核对上一次提交，避免重复发布。';return;}
  if(d){
   editingId=d.id;revision=d.revision;draftAttempt=null;
   form.elements.namedItem('title').value=d.title;
   form.elements.namedItem('options').value=d.options.join('\n');
   form.elements.namedItem('opens').value=localTime(d.opensAt);
   form.elements.namedItem('closes').value=localTime(d.closesAt);
   if(![...picker.options].some(x=>x.value===d.rosterId)){
    const o=document.createElement('option');o.value=d.rosterId;o.textContent='草案原名册（发布时重新核验）';picker.append(o);
   }
   picker.value=d.rosterId;
   ownerStatus.textContent='已载入未发布草案。仍需使用原表点击发布。';
  }else{
   editingId=null;revision=0;draftAttempt=null;form.reset();ownerStatus.textContent='正在新建未发布草案。';
  }
 }
 async function manageContest(x,action,button){
  if(!tag||button.disabled)return;
  if(!window.confirm(action==='cancel'?'取消「'+x.title+'」？会立即停止收票，已投记录保留。':'将「'+x.title+'」撤下公开公告？历史记录与选票保留。'))return;
  const key=action+':'+x.id, requestId=ownerActions.get(key)??crypto.randomUUID(), bound=tag;
  ownerActions.set(key,requestId);button.disabled=true;
  try{
   const r=await ownerRequest(bound,{action,electionId:x.id,requestId});if(bound!==tag)return;
   ownerStatus.textContent=r.ok?(action==='cancel'?'已取消，停止收票。':'已归档，历史未被删除。'):r.error??'尚未确认。';
   if(r.ok){ownerActions.delete(key);document.getElementById('refresh-elections')?.click();}
   void loadOwnerTools(bound);
  }catch{if(tag===bound)ownerStatus.textContent='连接中断，请刷新管理列表核对。';}
  finally{button.disabled=false;}
 }
 async function loadOwnerTools(bound){
  if(!bound)return;const seq=++ownerTick;
  try{
   const r=await ownerRequest(bound);
   if(seq!==ownerTick||bound!==tag||!r.ok||!Array.isArray(r.drafts)||!Array.isArray(r.contests))return;
   ownerTools.hidden=false;
   draftIndex.replaceChildren(...r.drafts.map(d=>{
    const row=document.createElement('li'),b=document.createElement('button');b.type='button';
    b.textContent='载入「'+d.title+'」第 '+d.revision+' 版';b.onclick=()=>chooseDraft(d);row.append(b);return row;
   }));
   liveIndex.replaceChildren(...r.contests.map(x=>{
    const row=document.createElement('li');
    row.textContent=x.title+(x.archived?' · 已归档':x.cancelled?' · 已取消':' · '+recentFormat.format(new Date(x.opensAt)));
    for(const [ok,action,label] of [[x.canCancel,'cancel','取消'],[x.canArchive,'archive','归档']])if(ok){
     const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>void manageContest(x,action,b);row.append(' ',b);
    }
    return row;
   }));
  }catch{/* A management request must not affect the existing publisher. */}
 }
 reset.onclick=()=>chooseDraft(null);reload.onclick=()=>void loadOwnerTools(tag);
 save.onclick=async()=>{
  if(!tag||ownerBusy||busy)return;
  let payload;
  try{
   const values=new FormData(form),options=String(values.get('options')??'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   payload={action:'save-draft',draftId:editingId??crypto.randomUUID(),expectedRevision:revision,
    title:String(values.get('title')??'').trim(),options,opensAt:zone(values.get('opens')),closesAt:zone(values.get('closes')),rosterId:picker.value};
  }catch(e){ownerStatus.textContent=e.message;return;}
  const identity=JSON.stringify({...payload,draftId:editingId});
  if(!draftAttempt||draftAttempt.identity!==identity)draftAttempt={identity,draftId:payload.draftId,requestId:crypto.randomUUID()};
  payload.draftId=draftAttempt.draftId;payload.requestId=draftAttempt.requestId;
  const bound=tag;ownerBusy=true;save.disabled=true;
  try{
   const r=await ownerRequest(bound,payload);if(bound!==tag)return;
   ownerStatus.textContent=r.ok?'草案已保存，尚未申请签发或公开。':r.error??'暂未确认草案保存。';
   if(r.ok){editingId=r.draft.id;revision=r.draft.revision;draftAttempt=null;void loadOwnerTools(bound);}
  }catch{if(bound===tag)ownerStatus.textContent='连接中断，保留表单可重试同一请求。';}
  finally{ownerBusy=false;save.disabled=false;}
 };

 async function loadRosters(bound){
  try{const r=await fetch('/api/elections/mixed-rosters',{cache:'no-store',credentials:'same-origin',headers:{'X-Xile-Civic-Session':bound}});
   const j=await r.json();if(tag!==bound||!r.ok||!Array.isArray(j.rosters))return;
   const keep=picker.value;picker.replaceChildren(base);
   for(const x of j.rosters){if(!/^c38-ref-[0-9a-f-]{36}$/.test(x.id))continue;const o=document.createElement('option');o.value=x.id;
     const clock=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(x.opensAt));
     o.textContent=clock+' · '+x.title;picker.append(o);}
   if([...picker.options].some(x=>x.value===keep))picker.value=keep;
  }catch{/* Default audited roster remains usable. */}}
 
 document.addEventListener('xile-election-session',event=>{
  const d=event.detail;
  const changed=tag!==d.tag;if(changed){pending=null;editingId=null;revision=0;draftAttempt=null;ownerActions.clear();}
  tag=d.tag;if(changed&&tag){void loadRosters(tag);void loadSubmissions(tag);void loadOwnerTools(tag);}
  pane.hidden=!tag;if(entryHelp)entryHelp.hidden=!!tag;
  if(!tag){pane.open=false;form.reset();status.textContent='';submissionRefresh++;submissionBox.hidden=true;submissionRows.replaceChildren();ownerTick++;ownerTools.hidden=true;draftIndex.replaceChildren();liveIndex.replaceChildren();ownerStatus.textContent='';}else if(location.hash==='#referendum-admin'){pane.open=true;pane.scrollIntoView({block:'start'});}
 });
 let pollSequence=0;
 async function followNative(id,bound){
  const sequence=++pollSequence;
  const labels={queued:'已提交，正在自动核验。',published:'已正式发布。',expired:'开始时间已过，本场没有发布。',failed:'后台核验未通过，本场没有发布。',draft:'草案已保存，正式发布尚未确认。',signed:'已验签，正在等发布处理。',revoked:'本场已取消或撤销，不再收票。'};
  for(let i=0;i<180&&sequence===pollSequence&&tag===bound;i++){
   try{
    const r=await fetch('/api/elections/referendum',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Native-Status':id,'X-Xile-Civic-Session':bound}});
    if(r.ok){const x=await r.json();if(sequence!==pollSequence||tag!==bound)return;if(labels[x.state])status.textContent=labels[x.state];
     if(['published','expired','failed','revoked'].includes(x.state)){void loadSubmissions(bound);if(x.state==='published')document.getElementById('refresh-elections').click();return;}}
   }catch{}
   await new Promise(r=>setTimeout(r,5000));
  }
 }
 async function sendOriginal(proposal,attempt,bound){
  const id='c38-ref-'+attempt;
  const endpoint='/api/elections/referendum';
  const payload=JSON.stringify({...proposal,requestId:attempt,sessionTag:bound});
  async function inspect(){
   try{
    const res=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4500),headers:{'X-Xile-Native-Status':id,'X-Xile-Civic-Session':bound}});
    if(res.ok){const data=await res.json();if(data.id===id&&typeof data.state==='string')return data.state;}
   }catch{}
   return null;
  }
  const known=state=>{
   if(state==='published')return {response:{ok:true,status:200},data:{ok:true,id,published:true,npcIncluded:true}};
   if(state==='queued')return {response:{ok:true,status:202},data:{ok:true,id,queued:true}};
   if(state==='expired'||state==='failed')return {response:{ok:false,status:409},data:{error:state==='expired'?'开始时间已过，本场没有发布。':'后台核验未通过，本场没有发布。'}};
   return null;
  };
  for(let n=0;n<2;n++){
   if(tag!==bound)throw new Error('session-changed');
   try{
    const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',Accept:'application/json'},body:payload});
    if([502,504].includes(response.status))throw new Error('gateway');
    return {response,data:await response.json()};
   }catch{
    const state=await inspect();
    if(tag!==bound)throw new Error('session-changed');
    const terminal=known(state);if(terminal)return terminal;
    if(n>0||Date.now()+2000>=Date.parse(proposal.opensAt)){
     const e=new Error('unconfirmed');e.notice='发布连接中断，尚未确认。请保留原表单，先看「最近提交」。';throw e;
    }
   }
  }
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||!tag)return;
  let proposal;
  try{
   const values=new FormData(form);
   proposal={title:values.get('title').trim(),options:values.get('options').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),opensAt:zone(values.get('opens')),closesAt:zone(values.get('closes'))};if(picker.value)proposal.rosterId=picker.value;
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
   const {response,data}=await sendOriginal(proposal,pending.id,tag);
   if(response.ok&&data.ok===true){
    pending=null;editingId=null;revision=0;draftAttempt=null;form.reset();void loadSubmissions(tag);void loadOwnerTools(tag);status.textContent=data.npcPreparing===true?(data.countingDispatch==='retry-needed'?'已正式发布，玩家投票不受影响；NPC 后台任务等待恢复。':'已正式发布。到了开票时间，玩家可投票；NPC 正在后台准备。'):data.queued===true?'已提交新版公投，系统将在核验后自动发布。':data.npcIncluded?'已发布，玩家和 NPC 同场计票。':'已发布。';
    if(data.queued===true&&typeof data.id==='string')void followNative(data.id,tag);
    document.getElementById('refresh-elections').click();
   }else if(response.status<500){
    pending=null;status.textContent=data.error||'发布失败。';
   }else {const message=new Error();message.notice=typeof data?.error==='string'?data.error:'';throw message;}
  }catch(error){
   if(pending)pending.uncertain=true;
   status.textContent=error?.notice||'未确认是否发布，请用原表重试。';
  }finally{busy=false;fields.disabled=false;}
 });
})();