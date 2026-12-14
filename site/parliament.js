(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const parent=$('parliament');
  if(!parent)return;
  const levels=parent.querySelector('.pl-levels');
  const buttons=Array.from(levels.querySelectorAll('button'));
  const svg=$('pl-seats');
  function draw(button){
    const total=Number(button.dataset.seats), independent=Number(button.dataset.reserved);
    const label=button.querySelector('b').textContent;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
    $('pl-title').textContent=label;
    parent.dispatchEvent(new CustomEvent('xile:chamber-tier',{detail:{tier:button.dataset.tier}}));
    $('pl-scope').textContent=label+' · 参选与任职';
    $('pl-ratio').textContent='每个圆点代表一席。左侧为独立人士专席，右侧为政党名单席位。独立专席占 '+(100*independent/total).toFixed(1)+'%。';
    $('pl-count').textContent=total;
    $('pl-independent').textContent=independent+' 席';
    $('pl-other').textContent=(total-independent)+' 席';
    svg.setAttribute('aria-label',label+'席位设置：共 '+total+' 席，其中独立人士专席 '+independent+' 席。不是选举结果。');
    // Fit rings by arc length. Cumulative rounding gives exactly total dots,
    // with each ring receiving a proportional share of reserved seats.
    const rings=Math.max(3,Math.round(Math.sqrt(total/4)));
    const radii=Array.from({length:rings},(_,i)=>87+i*128/(rings-1));
    const sum=radii.reduce((a,b)=>a+b,0);
    const group=(lane,label)=>{
      const g=document.createElementNS('http://www.w3.org/2000/svg','g');
      g.setAttribute('data-seat-lane',lane);g.setAttribute('aria-label',label);return g;
    };
    const reservedDots=group('independent','独立人士专席'),partyDots=group('party','政党名单席位');
    const gap=.09, split=(Math.PI-gap)*independent/total;
    let used=0,allocated=0,running=0;
    for(const r of radii){
      running+=r;
      const n=Math.round(total*running/sum)-used;
      const reserve=Math.round(independent*running/sum)-allocated;
      for(let i=0;i<n;i++){
        const inReserved=i<reserve;
        // Keep a real visual break, with a separate SVG group for each lane.
        const a=inReserved?(i+.5)*split/reserve:split+gap+(i-reserve+.5)*(Math.PI-split-gap)/(n-reserve);
        const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
        dot.setAttribute('cx',(230-r*Math.cos(a)).toFixed(2));
        dot.setAttribute('cy',(228-r*Math.sin(a)).toFixed(2));
        dot.setAttribute('r',Math.min(9.5, .376*Math.PI*r/n, .376*128/(rings-1)).toFixed(2));
        dot.setAttribute('class',inReserved?'pl-reserved':'pl-remaining');
        (inReserved?reservedDots:partyDots).append(dot);
      }
      used+=n;allocated+=reserve;
    }
    svg.replaceChildren(reservedDots,partyDots);
  }
  const selectTier=()=>{
    const tier=new URL(location.href).searchParams.get('tier');
    draw(buttons.find(b=>b.dataset.tier===tier)||buttons[0]);
  };
  for(const b of buttons)b.addEventListener('click',()=>{
    draw(b);
    const u=new URL(location.href);
    u.searchParams.set('tier',b.dataset.tier);
    try{history.replaceState(history.state,'',u)}catch{}
  });
  selectTier();levels.hidden=false;
  window.addEventListener('popstate',selectTier);
  window.addEventListener('pageshow',e=>{if(e.persisted)selectTier()});
})();

(() => {
 'use strict';
 const section=document.getElementById('chamber-election-panel');if(!section)return;
 const get=id=>document.getElementById(id);
 const cardList=get('chamber-election-cards'),partyRegistry=get('chamber-election-parties'),notice=get('chamber-election-notice');
 const ownerPanel=get('chamber-owner-panel'),ownerForm=get('chamber-owner-form'),ownerStatus=get('chamber-owner-status');
 const endpoint='/api/world/chamber-elections';
 const names={scheduled:'即将开始',open:'投票中',counting:'逐站计票中','counted-awaiting-certification':'已计完，待认证',
   'awaiting-signed-ballot':'候选票面尚未核准',cancelled:'已取消'};
 const messages={SUPER_ADMIN_REQUIRED:'只有超级管理员能发起全国议会选举。',APPROVED_PROPOSAL_NOT_FOUND:'未找到已审核的正式提案。',
  AUTHENTICATION_REQUIRED:'请先登录。',BALLOT_NOT_AUTHORIZED:'你不在本场的有效名册中。',BALLOT_ALREADY_CAST:'你的选票已登记。',
  BALLOT_NOT_OPEN:'投票尚未开始或已截止。',INVALID_BALLOT_CHOICE:'请选择一项有效候选。',
  POLLING_STATION_MINUTE_FULL:'本站办理中，请稍候再提交。未受理前不会计票。',
  CHAMBER_NOT_RELEASED:'本级正式选举尚未启用。',CHAMBER_UNAVAILABLE:'暂时读不到议会选举；请稍后刷新。'};
 const d=(name,txt)=>{const e=document.createElement(name);if(txt!==undefined)e.textContent=String(txt);return e;};
 const fmt=n=>Number.isSafeInteger(n)?n.toLocaleString('zh-CN'):'—';
 const stamp=ms=>Number.isFinite(ms)?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(ms):'—';
 let tier=document.querySelector('#parliament [data-tier][aria-pressed="true"]')?.dataset.tier??'federal',epoch=0,active=false,refreshing=false;
 const cards=new Map(),voted=new Set();
 const badge=(p)=>names[p?.stage]??'等待公告';
 const closed=p=>p?.stage==='counting'||p?.stage==='counted-awaiting-certification';
 async function api(path='',data){
  const opts={cache:'no-store',credentials:'same-origin'};
  if(data){opts.method='POST';opts.headers={'content-type':'application/json'};opts.body=JSON.stringify(data);}
  const res=await fetch(endpoint+path,opts);
  return res.json();
 }
 const partyForm=get('chamber-party-form'),registration=get('chamber-party-registration'),partyStatus=get('chamber-party-status');
 async function loadParties(){
  if(!partyRegistry||!registration)return;
  try{
   const out=await api('?partyRegistry=1');
   if(out.ok!==true||!Array.isArray(out.parties))throw Error('registry');
   const ul=d('ul');
   for(const p of out.parties){
    const li=d('li',p.name);
    if(p.manifesto)li.append(d('p',p.manifesto));ul.append(li);
   }
   partyRegistry.replaceChildren(ul);
   registration.hidden=out.canRegisterParty!==true;
  }catch{
   if(!partyRegistry.querySelector('ul'))partyRegistry.textContent='暂时无法读取政党名录。';
  }
 }
 let partyRequest=null;
 partyForm?.addEventListener('submit',async e=>{
   e.preventDefault();if(registration.hidden)return;
   const fields=new FormData(partyForm),name=fields.get('name'),manifesto=fields.get('manifesto');
   const fingerprint=JSON.stringify([name,manifesto]);
   if(!partyRequest||partyRequest.fingerprint!==fingerprint)partyRequest={fingerprint,id:crypto.randomUUID()};
   const button=partyForm.querySelector('button');if(button.disabled)return;button.disabled=true;
   try{
    const out=await api('',{action:'register-party',name,manifesto,requestId:partyRequest.id});
    partyStatus.textContent=out.ok?'政党「'+out.party.name+'」已登记。':messages[out.code]??'暂未确认登记，请保留表单重试。';
    if(out.ok){partyForm.reset();partyRequest=null;await loadParties();}
   }catch{partyStatus.textContent='登记状态未确认，请保留表单重试。';}
   finally{button.disabled=false;}
 });
 function update(card,p){
  if(!p)return;
  card.stage=p.stage;card.state.textContent=badge(p);
  const t=p.timeBasis==='server'?'北京时间：':'游戏时间（UTC+8）：';
  card.time.textContent=t+stamp(p.opensAtMs)+' 至 '+stamp(p.closesAtMs);
  card.turnout.textContent=Number.isSafeInteger(p.cast)&&Number.isSafeInteger(p.registered)
   ?'已投 '+fmt(p.cast)+' 人；投票率 '+((p.turnout??0)*100).toFixed(2)+'%。':'尚未到公布参与人数的阶段。';
  card.station.textContent=closed(p)&&Number.isSafeInteger(p.reportingStations)&&Number.isSafeInteger(p.totalStations)
   ?'已公布 '+p.reportingStations+' / '+p.totalStations+' 个投票站。'+(Number.isSafeInteger(p.openedVotes)?' 已开出 '+fmt(p.openedVotes)+' 票。':''):'';
  card.results.hidden=!closed(p);
  card.results.replaceChildren();
  if(closed(p)&&(p.choices??[]).length){
   const heading=d('h5','逐站公布的联合得票');card.results.append(heading);
   const total=p.choices.reduce((n,c)=>n+(c.votes??0),0);
   for(const item of p.choices){
    const label=card.labels.get(item.lane+':'+item.id);if(!label)continue;
    const row=d('div');row.className='result-line';
    const caption=d('span',label+'：'+fmt(item.votes)+' 票');
    const bar=d('progress');bar.max=Math.max(total,1);bar.value=item.votes;bar.setAttribute('aria-label',label+'得票');
    row.append(caption,' ',bar);card.results.append(row);
   }
  }
  if(card.form)for(const control of card.form.elements)control.disabled=p.stage!=='open'||voted.has(card.id)||card.submitting;
 }
 function makeContest(model,viewer){
  const node=d('article');node.className='card';
  const title=d('h4',model.title),state=d('p'),time=d('p'),turnout=d('p'),station=d('p'),results=d('div'),feedback=d('p');
  feedback.setAttribute('role','status');node.append(title,state,time,turnout,station);
  const form=d('form'),labels=new Map();
  const voteAllowed=viewer&&model.eligible===true&&model.progress?.stage==='open'&&!voted.has(model.id);
  let serial=0;
  function lane(name,kind,items){
   const field=d('fieldset'),legend=d('legend',name);field.append(legend);
   if(!items?.length)field.append(d('p','暂无核准候选。'));
   for(const x of items??[]){
    labels.set(kind+':'+x.id,x.label);
    const label=d('label'),line=d('div');
    if(voteAllowed){
     const radio=d('input');radio.type='radio';radio.name='choice';radio.value=String(++serial);
     radio.dataset.option=x.id;radio.dataset.kind=kind;label.append(radio,' ');
    }
    label.append(d('b',x.label));line.append(label);
    if(x.names?.length)line.append(d('small','名单：'+x.names.join('、')));
    field.append(line);
   }
   form.append(field);
  }
  lane('本级政党名单','party',model.parties);lane('本级独立候选名单','independent',model.independents);
  const card={id:model.id,node,state,time,turnout,station,results,labels,form:voteAllowed?form:null,submitting:false,stage:null};
  if(voteAllowed){
   form.append(d('p','两份名单合计只选一项，提交后不能改票。'));
   const submit=d('button','确认选票');submit.type='submit';submit.className='as-button';form.append(submit);
   let pending=null;
   form.addEventListener('submit',async e=>{
    e.preventDefault();
    const selected=form.querySelector('input:checked');
    if(!selected||card.submitting||card.stage!=='open')return;
    const id=selected.dataset.option, kind=selected.dataset.kind, key=kind+':'+id;
    if(!window.confirm('你将投给 '+labels.get(key)+'，提交后不能改票。确认？'))return;
    if(!pending||pending.key!==key)pending={key,requestId:crypto.randomUUID()};
    card.submitting=true;for(const el of form.elements)el.disabled=true;
    try{
     const result=await api('',{action:'cast',contestId:model.id,requestId:pending.requestId,
      [kind==='party'?'partySlateId':'independentNominationId']:id});
     feedback.textContent=result.ok?'已登记你的选票。':messages[result.code]??'暂未确认；可保留此选择重试。';
     if(result.ok||result.code==='BALLOT_ALREADY_CAST')voted.add(model.id);
    }catch{feedback.textContent='连接中断，保留此选择即可重试。';}
    finally{
     card.submitting=false;
     for(const el of form.elements)el.disabled=card.stage!=='open'||voted.has(model.id);
     void live();
    }
   });
  }else if(model.progress?.stage==='open'){
   feedback.textContent=viewer?(voted.has(model.id)?'已登记你的选票。':'当前账号不能在本场投票。'):'登录后可查验投票资格。';
  }
  node.append(form,feedback,results);update(card,model.progress);return card;
 }
 async function snapshot(force=false){
  if(!force&&section.contains(document.activeElement))return;
  const id=++epoch;
  try{
   const val=await api('?tier='+encodeURIComponent(tier));
   if(id!==epoch)return;
   active=val.ok===true;ownerPanel.hidden=!active||tier!=='federal'||val.canPublish!==true;
   if(!active){notice.textContent=messages[val.code]??'暂时读不到正式选举公告。';cards.clear();cardList.replaceChildren();return;}
   cards.clear();const entries=[];
   for(const x of val.contests??[]){
    if(x.tier!==tier)continue;const card=makeContest(x,val.viewer===true);cards.set(x.id,card);entries.push(card.node);
   }
   notice.textContent=val.awaitingVerification?'有公告仍在核验签名，未核验的票面不开放。':entries.length?'每位合资格选民一票，可从两个名单中选择一项。':'本级还没有已核准公告的正式选举。';
   cardList.replaceChildren(...entries);
  }catch{if(id===epoch){notice.textContent='暂时读不到正式选举公告。';ownerPanel.hidden=true;}}
 }
 async function live(){
  if(!active||refreshing||document.hidden)return;
  const current=epoch, updating=[...cards.values()].filter(c=>['scheduled','open','counting'].includes(c.stage));
  if(!updating.length)return;
  refreshing=true;
  try{
   let needSnapshot=false;
   await Promise.allSettled(updating.map(async card=>{
    const out=await api('?contest='+encodeURIComponent(card.id));
    if(current!==epoch)return;
    if(!out.ok){if(card.form)for(const el of card.form.elements)el.disabled=true;return;}
    if(card.stage==='scheduled'&&out.progress.stage==='open')needSnapshot=true;
    update(card,out.progress);
   }));
   if(needSnapshot&&current===epoch)void snapshot(true);
  }finally{refreshing=false;}
 }
 ownerForm.addEventListener('submit',async e=>{
  e.preventDefault();if(ownerPanel.hidden)return;
  const approvedProposalId=new FormData(ownerForm).get('proposal');
  if(typeof approvedProposalId!=='string'||!approvedProposalId)return;
  if(!window.confirm('发起这个已审核的全国议会选举？'))return;
  const btn=ownerForm.querySelector('button');btn.disabled=true;
  try{
   const result=await api('',{action:'publish-federal',approvedProposalId:approvedProposalId.trim()});
   ownerStatus.textContent=result.ok?'赛程已登记。签名票面核准后才进入公告和投票。':messages[result.code]??'暂未能发起，请核对批准记录。';
   if(result.ok)void snapshot(true);
  }catch{ownerStatus.textContent='未确认发起状态，使用同一编号重试不会重复发起。';}
  finally{btn.disabled=false;}
 });
 document.getElementById('parliament').addEventListener('xile:chamber-tier',e=>{
  if(e.detail?.tier===tier)return;tier=e.detail.tier;ownerPanel.hidden=true;ownerStatus.textContent='';void snapshot(true);
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){void snapshot();void live();}});
 setInterval(live,2000);setInterval(snapshot,20000);setInterval(loadParties,60000);void snapshot(true);void loadParties();
})();
