(() => {
  'use strict';
  const main=document.getElementById('assembly');
  if(!main)return;
  const endpoint='/api/assembly';
  const options={yes:'赞成',no:'反对',abstain:'弃权',unfilled:'未分配'};
  const entries=Object.entries(options);
  const drafts=new Map();
  const $=id=>document.getElementById(id);
  const make=(tag,txt,cls)=>{
    const node=document.createElement(tag);
    if(txt!==undefined)node.textContent=txt;
    if(cls)node.className=cls;
    return node;
  };
  const button=(label,fn,secondary=false)=>{
    const node=make('button',label,'as-button'+(secondary?' as-outline':''));
    node.type='button';
    node.addEventListener('click',fn);
    return node;
  };
  const timeFmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const valid=(x)=>Number.isSafeInteger(x)&&x>=0;
  function millis(value){
    if(value===null||value===undefined||value==='')return NaN;
    if(typeof value==='number'||/^\d{10,13}$/.test(value)){
      const n=Number(value);return n<1e12?n*1000:n;
    }
    const bare=/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;
    const s=String(value);
    return Date.parse(bare.test(s)?s.replace(' ','T')+'Z':s);
  }
  function dateText(value){
    const t=millis(value);
    return Number.isFinite(t)?timeFmt.format(t)+'（UTC+8）':'时间未提供';
  }
  const expired=(proposal,at=Date.now())=>Number.isFinite(millis(proposal.closesAt))&&at>=millis(proposal.closesAt);
  const displayNumber=n=>valid(n)?String(n):'—';
  const safeShape=(data)=>data&&valid(data.seatCount)&&valid(data.npcSeats)&&valid(data.residentSeats)
    &&typeof data.eligible==='boolean'&&typeof data.canGovern==='boolean'&&Array.isArray(data.proposals)&&Array.isArray(data.activePolicies);
  let model=null,filter='all',seq=0,busy=false,reading=false,manualStatus='',queued=null;
  const modal=$('as-confirm');
  const submit=$('as-confirm-submit'),cancel=$('as-confirm-cancel');

  function status(text,bad=false){
    const node=$('as-status');
    node.textContent=text;
    node.dataset.tone=bad?'error':'ok';
  }
  function readable(data){
    return data?.message&&typeof data.message==='string'?data.message:data?.error&&typeof data.error==='string'?data.error:'暂时不能处理此请求。';
  }
  async function api(command){
    const cfg={credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}};
    if(typeof AbortSignal.timeout==='function')cfg.signal=AbortSignal.timeout(9000);
    if(command){
      cfg.method='POST';
      cfg.headers['Content-Type']='application/json';
      cfg.body=JSON.stringify(command);
    }
    const response=await fetch(endpoint,cfg);
    let data;
    try{data=await response.json();}catch{throw new Error('议会服务器没有返回可读取的记录。');}
    if(!response.ok||data?.ok===false||(!safeShape(data)&&data?.error)){
      const err=new Error(readable(data));
      err.response=true;err.code=response.status;
      throw err;
    }
    if(!safeShape(data))throw new Error('议会记录格式不完整。');
    return data;
  }
  function note(text,cls='as-note'){return make('p',text,cls);}
  function badgeOf(p){
    if(p.stage==='enacted')return ['已执行','enacted'];
    if(p.stage==='closed'){
      if(p.passed===true)return ['已通过，待执行','passed'];
      if(p.passed===false)return ['未通过','rejected'];
      return ['已结案','closed'];
    }
    if(p.stage==='open')return expired(p)?['已截止，待结案','closed']:['表决中','open'];
    return ['状态未明','closed'];
  }
  function lineOf(counts,fields){
    return fields.map(([id,label])=>label+' '+displayNumber(counts?.[id])).join('　');
  }
  function stat(title,text){
    const node=make('div',undefined,'as-stat');
    node.append(make('h4',title),make('p',text));
    return node;
  }
  function renderTally(p){
    const tallies=make('div',undefined,'as-tallies');
    tallies.append(stat('居民原始票数',lineOf(p.counts,entries.slice(0,3))),stat('居民代表席位',lineOf(p.represented,entries)),stat(p.stage==='open'?'全议席暂计':'全议席最终表决',lineOf(p.seats,entries)));
    const bar=make('div',undefined,'as-seatbar');bar.setAttribute('aria-hidden','true');
    for(const [id] of entries){
      const n=p.seats?.[id];
      if(valid(n)&&n>0){
        const part=make('span');part.dataset.vote=id;part.style.flexGrow=n;bar.append(part);
      }
    }
    return [tallies,bar];
  }
  function publicNpcVotes(p){
    if(!Array.isArray(p.npcMembers)||!p.npcMembers.length)return null;
    const members=p.npcMembers.filter(x=>typeof x?.uid==='string'&&/^NPC-\d{3}$/.test(x.uid)&&['yes','no','abstain'].includes(x.vote));
    if(!members.length)return null;
    const details=make('details',undefined,'as-npc-votes');
    details.append(make('summary','查看 '+members.length+' 个 NPC 席位的模拟票'));
    const list=make('ul');
    for(const x of members)list.append(make('li',x.uid+'：'+options[x.vote]));
    details.append(list);
    return details;
  }
  function request(command,p){
    if(busy)return;
    queued=command;
    $('as-confirm-title').textContent=command.action==='vote'?'确认居民投票':command.action==='close'?'确认结束表决':'确认执行议案';
    const prefix='「'+(p.title||'本议案')+'」';
    $('as-confirm-body').textContent=command.action==='vote'
      ?prefix+'：你将投 '+options[command.choice]+'。这是全站选票；提交后不能改票。'
      :command.action==='close'
        ?prefix+'：结案后将确认议会结果，但不会自动生效。'
        :prefix+'：执行后进入 7 天试行期；涉及价格的政策不改变已提交的旧订单。';
    submit.disabled=false;cancel.disabled=false;
    if(!modal.open)modal.showModal();
    cancel.focus();
  }
  function renderBallot(p){
    const knownVote=Object.hasOwn(options,p.myVote)&&p.myVote!=='unfilled';
    if(knownVote)return note('你的居民票：'+options[p.myVote]+'。已记录，不可重复或修改。');
    if(p.stage!=='open'||expired(p))return note('这份议案已不接受选票。');
    if(!model.eligible){
      const info=note('尚不能为这份议案投票。');
      info.append(' ',Object.assign(make('a','开通联邦 ID'),{href:'/telecom#identity'}));
      return info;
    }
    const form=make('form'), field=make('fieldset',undefined,'as-vote');
    field.appendChild(make('legend','投出你的居民票'));
    for(const [id,name] of entries.slice(0,3)){
      const row=make('label'), input=make('input');input.type='radio';input.name='choice';input.value=id;
      input.required=true;input.checked=drafts.get(p.id)===id;input.disabled=busy;
      input.addEventListener('change',()=>drafts.set(p.id,id));
      row.append(input,document.createTextNode(name));
      field.appendChild(row);
    }
    const preview=make('button','核对居民投票','as-button');preview.type='submit';preview.disabled=busy;
    form.append(field,preview);
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const choice=new FormData(form).get('choice');
      if(busy||!Object.hasOwn(options,choice)||choice==='unfilled')return;
      if(expired(p)){render();status('本议案已到截止时间，不能再投票。',true);return;}
      request({action:'vote',id:p.id,choice},p);
    });
    return form;
  }
  function renderGovernment(p){
    if(!model.canGovern)return null;
    const root=make('div',undefined,'as-government');
    root.append(make('strong','政府操作'));
    if(p.stage==='open'){
      const when=expired(p);
      root.append(note(when?'投票期限已到，可以结案。':'只能在表决截止后结案。'));
      const close=button('核对结案',()=>request({action:'close',id:p.id},p),true);
      close.disabled=!when||busy;
      root.append(close);
    }else if(p.stage==='closed'&&p.passed===true){
      root.append(note('议案已通过，可单独确认执行。'));
      const enact=button('核对执行',()=>request({action:'enact',id:p.id},p),true);
      enact.disabled=busy;root.append(enact);
    }else{
      root.append(note(p.stage==='enacted'?'已经执行，不能重办。':'未通过的议案不能执行。'));
    }
    return root;
  }
  function renderOne(p){
    const item=make('article',undefined,'as-proposal');item.dataset.proposal=String(p.id??'');
    const head=make('header',undefined,'as-proposal-head');
    const [label,style]=badgeOf(p), badge=make('span',label,'as-badge');badge.dataset.status=style;
    head.append(make('h3',p.title||'未命名议案'),badge);item.append(head);
    if(p.description)item.appendChild(make('p',p.description));
    const dates=[];
    if(p.openedAt)dates.push('开放 '+dateText(p.openedAt));
    if(p.closesAt)dates.push('截止 '+dateText(p.closesAt));
    if(p.closedAt)dates.push('结案 '+dateText(p.closedAt));
    if(p.enactedAt)dates.push('执行 '+dateText(p.enactedAt));
    if(dates.length)item.appendChild(note(dates.join(' · '),'as-dates'));
    item.append(...renderTally(p));
    const npcRecord=publicNpcVotes(p);
    if(npcRecord)item.appendChild(npcRecord);
    if(p.stage==='open')item.appendChild(note('表决中显示的是暂计。通过与否以截止后的正式结案为准。'));
    item.appendChild(renderBallot(p));
    const government=renderGovernment(p);
    if(government)item.appendChild(government);
    return item;
  }
  function render(){
    $('as-reload').disabled=busy||reading;
    if(!model)return;
    $('as-seats').textContent=model.seatCount;
    $('as-npcs').textContent=model.npcSeats;
    $('as-residents').textContent=model.residentSeats;
    $('as-majority').textContent=Math.floor(model.seatCount/2)+1+' 席赞成';
    $('as-eligibility-text').textContent=model.eligible
      ?'已核对联邦 ID，可为开放议案投票。'
      :'目前可以浏览。有联邦 ID 的账号才可投居民票。';
    $('as-id-link').hidden=model.eligible;
    $('as-filters').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.filter===filter)));
    const proposals=model.proposals.filter(p=>filter==='all'||p.stage===filter);
    $('as-list').replaceChildren(...(proposals.length?proposals.map(renderOne):[note(filter==='all'?'目前没有议案。':'这个状态暂时没有议案。')]));
    const active=model.activePolicies.map(policy=>{
      const row=make('li');row.append(make('strong',policy.title||'未命名政策'),' · 有效至 '+dateText(policy.until));return row;
    });
    $('as-policy-items').replaceChildren(...(active.length?active:[make('li','暂无正在生效的试行政策。')]));
    $('as-content').hidden=false;
  }
  async function refresh({quiet=false}={}){
    if(busy||reading)return;
    const version=++seq;reading=true;
    $('as-reload').disabled=true;
    if(!quiet)status('正在读取全站议会记录…');
    try{
      const data=await api();
      if(version!==seq)return;
      model=data;
      if(!quiet||!manualStatus)status('已读取全站议会记录。截止和投票结果以服务器为准。');
    }catch(err){
      if(version!==seq)return;
      status('未能读取议会：'+err.message+(model?' 当前画面为上次读取的结果。':''),true);
      if(!model)$('as-eligibility-text').textContent='暂时未核对资格，请刷新；有联邦 ID 才能投票。';
    }finally{
      if(version===seq){reading=false;render();}
    }
  }
  function applied(command,data){
    const proposal=data.proposals.find(p=>p.id===command.id);
    return proposal&&(command.action==='vote'?proposal.myVote===command.choice:command.action==='close'?['closed','enacted'].includes(proposal.stage):proposal.stage==='enacted');
  }
  const outcomes={vote:'居民票已在服务器记录，不能改票。',close:'议案已结案，请查看正式表决结果。',enact:'政府执行已记录，请查看政策的试行期限。'};
  async function commit(){
    if(!queued||busy)return;
    const command=queued;busy=true;reading=false;seq++;
    submit.disabled=true;cancel.disabled=true;submit.textContent='正在提交…';
    try{
      model=await api(command);
      drafts.delete(command.id);
      manualStatus=outcomes[command.action];status(manualStatus);
    }catch(err){
      if(!err.response){
        try{
          const latest=await api();model=latest;
          if(applied(command,latest)){
            drafts.delete(command.id);
            manualStatus=outcomes[command.action];status(manualStatus);
          }else{
            manualStatus='未确认本次提交。已重新读取服务器，请核对当前记录后再试。';status(manualStatus,true);
          }
        }catch{
          manualStatus='连接中断，无法确认是否已提交。请先刷新议会记录，不要连续重投。';status(manualStatus,true);
        }
      }else{
        try{model=await api();}catch{}
        manualStatus=err.message;status(manualStatus,true);
      }
    }finally{
      busy=false;queued=null;submit.disabled=false;cancel.disabled=false;submit.textContent='确认提交';
      if(modal.open)modal.close();
      render();
    }
  }
  $('as-reload').addEventListener('click',()=>{manualStatus='';refresh();});
  $('as-filters').addEventListener('click',event=>{
    const choice=event.target.closest('button[data-filter]');
    if(choice){filter=choice.dataset.filter;render();}
  });
  submit.addEventListener('click',commit);
  cancel.addEventListener('click',()=>{if(!busy){queued=null;modal.close();}});
  modal.addEventListener('cancel',event=>{if(busy)event.preventDefault();else queued=null;});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!modal.open)refresh({quiet:true});});
  setInterval(()=>{
    if(!document.hidden&&!modal.open&&!main.contains(document.activeElement))refresh({quiet:true});
  },30000);
  refresh();
})();
