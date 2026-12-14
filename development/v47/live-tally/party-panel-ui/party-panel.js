(()=>{
'use strict';
const root=document.getElementById('xile-game-party-registry');if(!root)return;
const path='/assembly-party-registry',review='/assembly-party-review',q=x=>root.querySelector(x);
const form=q('[data-party-form]'),questions=q('[data-questions]'),out=q('[data-party-status]'),list=q('[data-party-list]'),admin=q('[data-party-admin]');
const headers={'Content-Type':'application/json'},opts={credentials:'same-origin',cache:'no-store'};
const label=(t,tag='span',cls='')=>{const x=document.createElement(tag);x.textContent=t;if(cls)x.className=cls;return x;};
const tabs=[...root.querySelectorAll('[data-xp-tab]')],groups=[],fields=[],openedPositions=new Set();
let pending=null,view='roster',canReview=false,reviewLoad=0,formVersion=2,firstInvalid=false;
function status(message='',isError=false){out.textContent=message;out.dataset.error=String(isError);}
function selectView(name,{focus=false,load=true}={}){
 const target=tabs.find(b=>b.dataset.xpTab===name&&!b.hidden);
 if(!target)return;
 for(const b of tabs){const selected=b===target;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;q('#'+b.getAttribute('aria-controls')).hidden=!selected;}
 view=name;
 if(focus)target.focus();
 if(name==='admin'&&canReview&&load)void refreshReview();
}
for(const b of tabs)b.addEventListener('click',()=>{if(view!==b.dataset.xpTab)status();selectView(b.dataset.xpTab);});
for(const b of tabs)b.addEventListener('keydown',e=>{
 const order=tabs.filter(t=>!t.hidden),i=order.indexOf(b);
 const next=e.key==='ArrowRight'?order[(i+1)%order.length]:e.key==='ArrowLeft'?order[(i-1+order.length)%order.length]:e.key==='Home'?order[0]:e.key==='End'?order[order.length-1]:null;
 if(next){e.preventDefault();if(view!==next.dataset.xpTab)status();selectView(next.dataset.xpTab,{focus:true});}
});
const error={AUTHENTICATION_REQUIRED:'请重新登录。',INVALID_PARTY_DETAILS:'请填完 30 道题，检查党名和自填长度。',PARTY_NAME_IN_USE:'这个党名已被使用。',PARTY_REQUEST_MISMATCH:'同一提交编号的内容不一致。',REVIEW_OWNER_ONLY:'只有超级管理员可以审核。',INVALID_REVIEW:'标签请每行一个，每项不超 26 个字符；撤下需要写原因。',AI_RETRY_NEEDED:'AI 尚未给出有效标签，请重试分析。',ALREADY_DECIDED:'这条申请已经处理。'};
const st=x=>x==='waiting-ai'?'已提交，等待 AI 语义分析。':x==='waiting-owner'?'AI 已生成建议标签，等待站长审核。':x==='registered'?'已登记。政党可进入后续名单草案。':x==='archive-hidden'?'已从撤下列表移除。历史选票仍保留。':x==='archived'?'已撤下。历史登记和场次不变。':x==='rejected'?'申请已驳回。':'处理完成。';
async function api(p,value){
 const r=await fetch(p,value?{...opts,method:'POST',headers,body:JSON.stringify(value)}:opts);
 const x=await r.json();if(!r.ok||!x.ok)throw Error(error[x.code]??'这次没确认，请保留原表单。');return x;
}
const GROUPS=[
 ['basic','政党定位与民主制度',['purpose','political-priority','political-priorities','priority','government','civil','electoral-system','referendum','implementation']],
 ['economy','经济、财政与工作',['economy','tax','labor','housing','food']],
 ['services','民生与公共服务',['welfare','childcare','pensions','education','healthcare']],
 ['community','文化、平等与家庭',['culture','rights','lgbt-rights','lgbtq-rights','lgbtq','gender-recognition','gender-care','abortion']],
 ['territory','地区、环境与出行',['regional-development','transport','environment','resilience','migration']],
 ['justice','司法、治安与科技',['justice','policing','privacy','technology']]
];
const PARTY_NAMES=new Map();
function updateProgress(){
 let total=0;
 for(const g of groups){
  const done=g.fields.filter(f=>f.sel.value&&(f.sel.value!=='custom'||f.txt.value.trim())).length;
  g.count.textContent=done+' / '+g.fields.length;g.count.dataset.done=String(done===g.fields.length);total+=done;
 }
 const progress=q('#xp-progress');progress.max=fields.length||1;progress.value=total;
 q('[data-progress-text]').textContent='已答 '+total+' / '+fields.length+' 题';
}
function makeQuestions(items){
 if(fields.length)return;
 const groupById=new Map(GROUPS.flatMap(([key,_,ids])=>ids.map(id=>[id,key]))),byKey=new Map();
 for(const [key,title] of [...GROUPS,['other','其他立场']]){
  const detail=document.createElement('details');detail.className='xp-question-group';
  const summary=document.createElement('summary'),count=label('','span','xp-group-count'),body=document.createElement('div');
  body.className='xp-group-body';summary.append(label(title,'span','xp-group-title'),count);detail.append(summary,body);
  byKey.set(key,{detail,count,body,fields:[]});
 }
 for(const [id,title,choices] of items){
  PARTY_NAMES.set(id,title);
  const g=byKey.get(groupById.get(id)??'other');
  const group=document.createElement('fieldset'),sel=document.createElement('select'),txt=document.createElement('textarea');
  group.className='xp-question';group.append(label(title,'legend'));sel.name='q-'+id;sel.required=true;
  for(const [val,s] of [['','请选择'],...choices.map(([k,l])=>[k,l]),['no-position','中立／还没有明确立场'],['custom','自填其他主张']]){
   const option=label(s,'option');option.value=val;sel.append(option);
  }
  txt.hidden=true;txt.disabled=true;txt.maxLength=500;txt.rows=2;txt.placeholder='只填游戏内立场，不要填个人信息';
  txt.setAttribute('aria-label',title+' 自填主张');sel.setAttribute('aria-label',title);
  const sync=()=>{txt.hidden=sel.value!=='custom';txt.disabled=txt.hidden;txt.required=!txt.hidden;txt.setCustomValidity(!txt.hidden&&txt.value&&!txt.value.trim()?'请填写有效主张。':'');updateProgress();};
  sel.addEventListener('change',sync);txt.addEventListener('input',sync);
  const f={id,sel,txt,sync};fields.push(f);g.fields.push(f);group.append(sel,txt);g.body.append(group);
 }
 for(const entry of byKey.values())if(entry.fields.length){groups.push(entry);questions.append(entry.detail);}
 if(groups.length)groups[0].detail.open=true;
 updateProgress();
}
form.addEventListener('invalid',e=>{
 // Constraint validation emits one event per invalid field. Open and focus only
 // the first one so all six sections do not expand after a single click.
 e.preventDefault();
 if(firstInvalid)return;
 firstInvalid=true;setTimeout(()=>{firstInvalid=false;},0);
 selectView('register');
 const details=e.target.closest('details');if(details)details.open=true;
 status(e.target.validationMessage||'请检查这一项。',true);
 e.target.focus();
},true);
const buttons=p=>[...p.querySelectorAll('button')];
async function decide(where,value){
 const rs=buttons(where);rs.forEach(x=>x.disabled=true);
 try{const x=await api(review,value);await refresh();status(st(x.status));}catch(e){status(e.message,true);}finally{rs.forEach(x=>x.disabled=false);}
}
function renderReview(x){
 const queue=admin.querySelector('[data-queue]'),enabled=admin.querySelector('[data-active]');queue.replaceChildren();enabled.replaceChildren();
 if(!x.pending.length)queue.append(label('没有需要审核的申请。','p'));
 for(const item of x.pending){
  const box=document.createElement('article');box.className='xp-admin-card';box.append(label(item.name,'h4'),label(item.manifesto||'无公开政纲','p'));
  const notes=document.createElement('ul');for(const a of item.form.filter(t=>t.choice==='custom')){const t=PARTY_NAMES.get(a.id)??a.id;notes.append(label(t+'：'+a.text,'li'));}if(notes.childElementCount)box.append(notes);
  box.append(label('固定题标签：'+item.baseTags.join('、'),'p'));if(item.reuseName)box.append(label('复用已撤下的同名政党名称；通过后会分配新编号。','p'));
  if(item.needsAi&&item.aiTags===null){
   const retry=label('重新进行语义分析','button');retry.type='button';retry.addEventListener('click',()=>decide(box,{action:'analyze',id:item.id}));box.append(label('还没有 AI 建议，不能通过。','p'),retry);
  }else{
   box.append(label('AI 建议：'+((item.aiTags??[]).join('、')||'没有可明确归纳的标签'),'p'));
   const edit=document.createElement('textarea');edit.rows=4;edit.maxLength=1600;edit.setAttribute('aria-label','审核标签，每行一项');
   edit.value=[...new Set([...item.baseTags,...(item.aiTags??[])])].join('\n');box.append(label('最终标签：每行一个。可改、可加、可删，清空即不保留标签。','p'),edit);
   const yes=label(item.reuseName?'批准同名新党':'按这些标签通过','button'),no=label('驳回','button');yes.type='button';no.type='button';
   yes.addEventListener('click',()=>{if(confirm('通过「'+item.name+'」的政党登记？'))void decide(box,{action:'approve',id:item.id,tags:edit.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)});});
   no.addEventListener('click',()=>{if(confirm('驳回「'+item.name+'」的登记申请？'))void decide(box,{action:'reject',id:item.id,tags:[]});});const actions=document.createElement('div');actions.className='xp-actions';yes.className='xp-approve';no.className='xp-danger';actions.append(yes,no);box.append(actions);
  }
  queue.append(box);
 }
 for(const party of x.active){
  const row=document.createElement('div'),btn=label('撤下','button');row.className='xp-admin-row';btn.type='button';btn.className='xp-danger';
  btn.addEventListener('click',()=>{const r=prompt('撤下「'+party.name+'」的理由（旧记录保留）：');if(r&&confirm('确认撤下这个政党，不再进入新场次？'))void decide(row,{action:'archive',id:party.id,reason:r});});
  row.append(label(party.name+' '),btn);enabled.append(row);
 }
 if(x.archived.length)enabled.append(label('已撤下的记录','h4'));
 for(const old of x.archived){const row=document.createElement('div'),del=label('从撤下列表移除','button');
 row.className='xp-admin-row';del.type='button';del.addEventListener('click',()=>{if(confirm('从撤下列表移除「'+old.name+'」？此操作不会删除历史选票、席位或安全审计记录。'))void decide(row,{action:'hide-archive',id:old.id});});
 row.append(label(old.name+' '),del);enabled.append(row);}

}
async function refreshReview(){
 const current=++reviewLoad,queue=admin.querySelector('[data-queue]'),active=admin.querySelector('[data-active]');
 if(!queue.childElementCount)queue.append(label('正在读取站长审核队列…','p'));
 try{const data=await api(review);if(canReview&&current===reviewLoad)renderReview(data);}
 catch(e){
  if(!canReview||current!==reviewLoad)return;
  // Do not retain previously rendered restricted queue data if authorization is lost.
  active.replaceChildren();queue.replaceChildren(label(e.message,'p'));
  const retry=label('重新读取','button');retry.type='button';retry.addEventListener('click',()=>void refreshReview());queue.append(retry);
 }
}
function renderRoster(x){
 const presets=new Map((x.seedPositions??[]).map(p=>[p.id,p.answers]));
 const cards=x.parties.map((p,idx)=>{
  const li=label('','li','xp-party'),head=document.createElement('div'),names=document.createElement('div'),panel=document.createElement('section');
  const seed=presets.get(p.id),open=label('立场','button'),expanded=openedPositions.has(p.id),id='xp-position-'+(idx+1);
  li.dataset.seed=String(!!seed);head.className='xp-party-head';panel.className='xp-position';panel.id=id;panel.hidden=!expanded;
  names.append(label(p.name,'strong','xp-name'),label(seed?'创始政党':'已登记政党','span','xp-meta'));
  open.type='button';open.setAttribute('aria-expanded',String(expanded));open.setAttribute('aria-controls',id);open.setAttribute('aria-label','查看'+p.name+'立场');
  panel.setAttribute('aria-label',p.name+'立场');
  if(p.manifesto)panel.append(label(p.manifesto,'p'));
  if(seed){
   panel.append(label('以下为游戏设定，不是竞选承诺或投票结果。','p','xp-muted'));
   const dl=document.createElement('dl');
   for(const [key,title,choices] of x.questions){const pos=choices.find(z=>z[0]===seed[key]);if(pos)dl.append(label(title,'dt'),label(pos[1],'dd'));}
   panel.append(dl);
  }else if(p.tags?.length){
   const ul=label('','ul','xp-chips');ul.setAttribute('aria-label','登记立场标签');ul.append(...p.tags.map(t=>label(t,'li','xp-chip')));panel.append(ul);
  }else panel.append(label('尚未公开立场标签。','p','xp-muted'));
  open.addEventListener('click',()=>{
   panel.hidden=!panel.hidden;open.setAttribute('aria-expanded',String(!panel.hidden));
   open.textContent=panel.hidden?'立场':'收起';open.setAttribute('aria-label',(panel.hidden?'查看':'收起')+p.name+'立场');
   if(panel.hidden)openedPositions.delete(p.id);else openedPositions.add(p.id);
  });
  if(expanded){open.textContent='收起';open.setAttribute('aria-label','收起'+p.name+'立场');}
  head.append(names,open);li.append(head,panel);return li;
 });
 list.replaceChildren(...(cards.length?cards:[label('目前没有可显示的政党。','li','xp-empty')]));
}
async function refresh(){
 const x=await api(path);
 renderRoster(x);
 const version=x.questionnaireVersion??x.formVersion;
 const prevVersion=formVersion;
 if(Number.isSafeInteger(version)&&version>=2)formVersion=version;
 form.hidden=!x.canRegister;q('[data-signin]').hidden=!!x.canRegister;
 if(x.canRegister){
  if(fields.length&&prevVersion!==formVersion){questions.replaceChildren();fields.length=0;groups.length=0;PARTY_NAMES.clear();}
  for(const [id,name] of x.questions)PARTY_NAMES.set(id,name);
  makeQuestions(x.questions);
 }
 canReview=x.canReview===true;q('#xp-tab-admin').hidden=!canReview;
 if(!canReview){
  ++reviewLoad;admin.querySelector('[data-queue]').replaceChildren();admin.querySelector('[data-active]').replaceChildren();
  if(view==='admin')selectView('roster');
 }else if(view==='admin')await refreshReview();
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const btn=q('[data-register-submit]');if(btn.disabled||form.hidden||!fields.length)return;
 const d=new FormData(form),fieldsNow={name:String(d.get('name')??''),manifesto:String(d.get('manifesto')??''),answers:fields.map(f=>({id:f.id,choice:f.sel.value,text:f.sel.value==='custom'?f.txt.value:''}))};
 const k=JSON.stringify([formVersion,fieldsNow]);if(!pending||pending.k!==k)pending={k,id:crypto.randomUUID()};
 btn.disabled=true;status('正在登记…');
 try{
  const x=await api(path,{action:'register-party',formVersion,requestId:pending.id,...fieldsNow});
  pending=null;form.reset();for(const f of fields)f.sync();
  groups.forEach((g,i)=>{g.detail.open=i===0;});
  status(st(x.status));
  try{await refresh();}catch{status(st(x.status)+' 名册暂未刷新。');}
 }catch(e){status(e.message,true);}finally{btn.disabled=false;}
});
void refresh().catch(e=>{list.replaceChildren(label('暂时无法读取名册。','li','xp-empty'));status(e.message,true);});
})();