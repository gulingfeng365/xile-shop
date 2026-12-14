// Standalone extension of the existing Assembly page: public structure and
// a narrowly scoped authenticated draft notebook. No official election writes.
const BASE='https://xile-shop.pages.dev';
const CSS_PATH='/assembly-election-directory.css';
const JS_PATH='/assembly-election-directory.js';
const SCOPE='xile-chamber-structure-v1';
const OWNER_JS_PATH='/assembly-election-owner.js';
const OWNER_SCRIPT="(() => {\n'use strict';\nconst mount=document.getElementById('xcd-owner-mount');\nif(!mount||!globalThis.fetch||!globalThis.crypto?.randomUUID)return;\nvoid start().catch(()=>{mount.replaceChildren();});\nasync function start(){\nconst path='/api/world/chamber-drafts';\nconst opened=await fetch(path,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});\nif(!opened.ok)return;\nconst initial=await opened.json();\nif(initial?.ownerDrafts!==true||initial?.canPublish!==false||!Array.isArray(initial.drafts))return;\nconst template=document.createElement('template');template.innerHTML=\"<details class=\\\"as-panel\\\" id=\\\"xcd-owner-draft\\\" hidden>\\n <summary>全国议会选举 · 草案（仅站长）</summary>\\n <section class=\\\"as-panel\\\" aria-labelledby=\\\"xcd-official-federal-title\\\">\\n  <h3 id=\\\"xcd-official-federal-title\\\">正式发起全国议会选举</h3>\\n  <button class=\\\"as-button\\\" type=\\\"button\\\" disabled aria-describedby=\\\"xcd-official-federal-status\\\">发起正式选举</button>\\n  <p id=\\\"xcd-official-federal-status\\\" role=\\\"status\\\">正在核对正式发布条件。保存草案不会开放投票。</p>\\n </section>\\n <p>这里仅保存草案。不开启投票，不生成候选或名册，也不写入正式选举记录。</p>\\n <label>已存草案 <select id=\\\"xcd-draft-choice\\\"></select></label>\\n <form id=\\\"xcd-draft-form\\\">\\n  <p><label>草案标题 <input name=\\\"title\\\" maxlength=\\\"150\\\" required></label></p>\\n  <p><label>拟议开始（北京时间，可留空） <input type=\\\"datetime-local\\\" name=\\\"opens\\\"></label></p>\\n  <p><label>拟议截止（北京时间，可留空） <input type=\\\"datetime-local\\\" name=\\\"closes\\\"></label></p>\\n  <button type=\\\"submit\\\" class=\\\"as-button\\\">保存草案</button>\\n </form>\\n <p id=\\\"xcd-draft-status\\\" role=\\\"status\\\" aria-live=\\\"polite\\\"></p>\\n<section class=\\\"as-panel\\\" id=\\\"xcd-scope-lists\\\" aria-labelledby=\\\"xcd-scope-lists-title\\\" hidden>\\n <h3 id=\\\"xcd-scope-lists-title\\\">分级分区名单草案</h3>\\n <p>以下只准备名单；所选区划来自全国规划表，仍未生效。填写站内实际玩家 UID；政治 NPC 只接受另行核实的 PN 编号。找到身份不代表有参选资格。</p>\\n <form id=\\\"xcd-lists-form\\\">\\n  <label>议会层级 <select id=\\\"xcd-list-tier\\\"><option value=\\\"federal\\\">联邦议会</option><option value=\\\"state\\\">州议会</option><option value=\\\"city\\\">市议会</option><option value=\\\"district\\\">区议会</option></select></label>\\n  <label>筹设选区 <select id=\\\"xcd-list-territory\\\"></select></label>\\n  <fieldset id=\\\"xcd-list-parties\\\"><legend>本区政党名单草案</legend></fieldset>\\n  <fieldset><legend>本区独立候选名单草案</legend><label>身份编号（每行一项）<textarea id=\\\"xcd-list-independent\\\" rows=\\\"4\\\" maxlength=\\\"16000\\\"></textarea></label></fieldset>\\n  <button id=\\\"xcd-save-lists\\\" type=\\\"submit\\\" class=\\\"as-button\\\">保存此区名单草案</button>\\n </form>\\n <p id=\\\"xcd-lists-status\\\" role=\\\"status\\\" aria-live=\\\"polite\\\"></p>\\n <p id=\\\"xcd-lists-resolved\\\"></p>\\n</section></details>\";\nmount.replaceChildren(template.content);\nconst panel=document.getElementById('xcd-owner-draft');\nif(!panel)return;\nconst form=document.getElementById('xcd-draft-form'), status=document.getElementById('xcd-draft-status');\nconst picker=document.getElementById('xcd-draft-choice');\nconst title=form.elements.namedItem('title'),opens=form.elements.namedItem('opens'),closes=form.elements.namedItem('closes');\nconst submit=form.querySelector('button[type=\"submit\"]');\nlet selection=null, pending=null;\nconst drafts=new Map();\nfunction say(t){status.textContent=t;}\nfunction entry(text,value){const option=document.createElement('option');option.textContent=text;option.value=value;return option;}\nfunction choose(id){\n  selection=drafts.get(id)??null;\n  title.value=selection?.title??'';opens.value=selection?.opensBeijing??'';closes.value=selection?.closesBeijing??'';\n  picker.value=selection?.draftId??'';pending=null;\n  void loadScopeLists(selection?.draftId??null);\n}\nasync function refresh(restore,cache){\n  let body=cache;\n  if(!body){\n    const request=await fetch(path,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});\n    if(!request.ok){panel.hidden=true;return false;}\n    body=await request.json();\n  }\n  if(body?.ownerDrafts!==true||body?.canPublish!==false||!Array.isArray(body.drafts)){panel.hidden=true;return false;}\n  drafts.clear();picker.replaceChildren(entry('新建草案',''));\n  for(const draft of body.drafts){\n    if(draft?.state!=='draft'||typeof draft.title!=='string'||typeof draft.draftId!=='string'||!Number.isInteger(draft.revision))continue;\n    drafts.set(draft.draftId,draft);\n    picker.append(entry(draft.title+' · 第 '+draft.revision+' 版',draft.draftId));\n  }\n  panel.hidden=false;\n  const official=document.getElementById('xcd-official-federal-status');\n  if(official)official.textContent=body.officialPublication?.message??'正式发起暂未开放。草案可继续保存。';\n  choose(restore??'');\n  return true;\n}\npicker.addEventListener('change',()=>{choose(picker.value);say('');});\nform.addEventListener('submit',async e=>{\n  e.preventDefault();if(panel.hidden||submit.disabled)return;\n  const value={action:'save-draft',draftId:selection?.draftId??null,expectedRevision:selection?.revision??0,\n    title:title.value.trim(),opensBeijing:opens.value,closesBeijing:closes.value};\n  if(Boolean(value.opensBeijing)!==Boolean(value.closesBeijing)){say('开始和截止时间须同时留空，或同时填写。');return;}\n  const key=JSON.stringify(value);\n  if(!pending||pending.key!==key)pending={key,requestId:crypto.randomUUID()};\n  submit.disabled=true;picker.disabled=true;\n  try{\n    const reply=await fetch(path,{method:'POST',credentials:'same-origin',cache:'no-store',\n     headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...value,requestId:pending.requestId})});\n    const result=await reply.json();\n    if(reply.ok&&result?.ok&&result?.draft?.state==='draft'&&result?.canPublish===false){\n      const id=result.draft.draftId;\n      say('草案已保存。没有发起选举或开放投票。');pending=null;\n      try{await refresh(id);}catch{drafts.set(id,result.draft);selection=result.draft;}\n    }else if(result?.code==='DRAFT_REVISION_STALE'){\n      say('有新版本，重新载入原议会页面后再编辑。当前输入尚未覆盖已存版本。');\n    }else if(reply.status===404){panel.hidden=true;panel.open=false;}\n    else if(reply.status===400){say('请检查标题及北京时间，截止须晚于开始。');}\n    else{say('尚未确认保存；保持内容不变可重试。');}\n  }catch{say('连接中断。保持内容不变可重试，不会生成重复草案。');}\n  finally{submit.disabled=false;picker.disabled=false;}\n});\n\nconst listPanel=document.getElementById('xcd-scope-lists'), listTier=document.getElementById('xcd-list-tier'), listTerritory=document.getElementById('xcd-list-territory');\nconst listForm=document.getElementById('xcd-lists-form'), listParties=document.getElementById('xcd-list-parties'), listIndependent=document.getElementById('xcd-list-independent');\nconst listStatus=document.getElementById('xcd-lists-status'), listResolved=document.getElementById('xcd-lists-resolved'), listSubmit=document.getElementById('xcd-save-lists');\nconst partyFields=new Map(), listMap=new Map(), planMap=new Map();\nlet listBase=null, planVersion=null, listEpoch=0, listPending=null;\nconst locKey=(tier,id)=>tier+'|'+id;\nconst listMessage={\n  DRAFT_LISTS_NOT_ENABLED:'名单草案尚未启用。',\n  NPC_IDENTITY_NOT_AVAILABLE:'尚无已核准的政治 NPC 身份查询；未保存该编号。',\n  CANDIDATE_REFERENCE_NOT_FOUND:'有身份编号找不到现有玩家或经核验的 NPC，未保存。',\n  LIST_REVISION_STALE:'已有较新名单，请重开这份草案再编辑。当前输入没有覆盖旧名单。',\n  TERRITORY_PLAN_CHANGED:'政区筹设表已更新，重新打开草案后再选择。',\n  INVALID_DRAFT_LIST:'请检查编号格式、重复项与政党选项。',\n  INVALID_DRAFT_TERRITORY:'此政区不属于所选层级。'\n};\nconst lines=x=>x.split(/\\r?\\n/).map(t=>t.trim()).filter(Boolean);\nconst listSend=(payload)=>fetch(path,{method:'POST',credentials:'same-origin',cache:'no-store',\n headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload)}).then(r=>r.json());\nfunction listLabel(unit){\n const names=[unit.name];let up=unit.parentId;\n while(up&&names.length<4){const node=planMap.get(up);if(!node)break;names.unshift(node.name);up=node.parentId;}\n return names.join(' / ')+' · '+unit.id;\n}\nfunction setListRow(){\n listPending=null;\n const key=locKey(listTier.value,listTerritory.value), model=listMap.get(key);\n listIndependent.value=(model?.independents??[]).map(x=>x.ref).join('\\n');\n for(const [id,item] of partyFields){\n  const row=model?.parties?.find(x=>x.partyId===id);\n  item.box.checked=!!row;item.input.disabled=!row;item.input.value=(row?.candidates??[]).map(x=>x.ref).join('\\n');\n }\n const people=[...(model?.independents??[]),...(model?.parties??[]).flatMap(x=>x.candidates??[])];\n listResolved.textContent=people.length?'此版已找到 '+people.length+' 个身份引用（未核验参选资格）：'+\n  people.slice(0,20).map(x=>x.label+'（'+x.ref+'）').join('、')+(people.length>20?'…':''):'';\n listStatus.textContent=model?'此区名单草案第 '+model.revision+' 版。':'此区尚无名单草案。';\n listSubmit.disabled=!listTerritory.value;\n}\nfunction setListTerritories(){\n  listTerritory.replaceChildren();\n  for(const x of planMap.values())if(x.tier===listTier.value)listTerritory.append(entry(listLabel(x),x.id));\n  setListRow();\n}\nfunction setListParties(values){\n  for(const node of listParties.querySelectorAll('div'))node.remove();\n  partyFields.clear();\n  for(const x of values){\n   if(typeof x.id!=='string'||typeof x.label!=='string')continue;\n   const row=document.createElement('div'), head=document.createElement('label'), box=document.createElement('input');\n   box.type='checkbox';head.append(box,' '+x.label);\n   const caption=document.createElement('label'),input=document.createElement('textarea');\n   input.rows=3;input.maxLength=16000;input.disabled=true;caption.append(' 编号（每行一项） ',input);\n   box.addEventListener('change',()=>{input.disabled=!box.checked;});\n   row.append(head,caption);listParties.append(row);partyFields.set(x.id,{box,input});\n  }\n}\nasync function loadScopeLists(draftId){\n const mine=++listEpoch;listBase=draftId;listPending=null;listPanel.hidden=true;listSubmit.disabled=true;\n if(!draftId)return;\n try{\n  const m=await listSend({action:'load-lists',draftId});\n  if(mine!==listEpoch)return;\n  if(!m.ok||m.state!=='draft-lists'||m.canPublish!==false||!Array.isArray(m.parties)||!Array.isArray(m.territories)){\n   listPanel.hidden=false;listForm.hidden=true;listStatus.textContent=listMessage[m.code]??'名单草案暂不可用。';return;\n  }\n  listPanel.hidden=false;listForm.hidden=false;\n  listMap.clear();planMap.clear();planVersion=m.planVersion;\n  for(const row of m.lists??[])listMap.set(locKey(row.tier,row.territoryId),row);\n  for(const territory of m.territories)planMap.set(territory.id,territory);\n  setListParties(m.parties);setListTerritories();\n }catch{if(mine===listEpoch){listPanel.hidden=false;listForm.hidden=true;listStatus.textContent='名单草案暂不可用。';}}\n}\nlistTier.addEventListener('change',setListTerritories);\nlistTerritory.addEventListener('change',setListRow);\nlistForm.addEventListener('submit',async event=>{\n event.preventDefault();\n const draftId=listBase,tier=listTier.value,territoryId=listTerritory.value,mine=listEpoch;\n if(!draftId||!territoryId||listSubmit.disabled)return;\n const row=listMap.get(locKey(tier,territoryId));\n const partyLists=[...partyFields].filter(([,slot])=>slot.box.checked).map(([partyId,slot])=>({partyId,candidates:lines(slot.input.value)}));\n const value={action:'save-lists',draftId,tier,territoryId,expectedRevision:row?.revision??0,\n   planVersion,partyLists,independents:lines(listIndependent.value)};\n const body=JSON.stringify(value);\n if(listPending?.body!==body)listPending={body,requestId:crypto.randomUUID()};\n listSubmit.disabled=true;\n try{\n  const m=await listSend({...value,requestId:listPending.requestId});\n  if(mine!==listEpoch)return;\n  if(m.ok&&m.list?.state==='draft-lists'&&m.canPublish===false){\n   listMap.set(locKey(tier,territoryId),m.list);\n   if(listTier.value===tier&&listTerritory.value===territoryId){setListRow();listStatus.textContent='已保存独立名单版本，不会开放投票或写入候选提名。';}\n  }else if(listTier.value===tier&&listTerritory.value===territoryId){\n   listStatus.textContent=listMessage[m.code]??'未确认保存此区名单。';\n  }\n }catch{if(mine===listEpoch)listStatus.textContent='连接中断，请保持内容不变再试。';}\n finally{if(mine===listEpoch)listSubmit.disabled=!listTerritory.value;}\n});\n\nawait refresh('',initial);\n}\n})();";
const OWNER_MARKUP="<div id=\"xcd-owner-mount\"></div>";
const ASSETS='<link rel="stylesheet" href="'+CSS_PATH+'?v=1"><script defer src="'+JS_PATH+'?v=1"></script><script defer src="'+OWNER_JS_PATH+'?v=4"></script>';
const PRESIDENT_CARD="<section class=\"as-panel xcd\" id=\"xcd-presidential-election\" aria-labelledby=\"xcd-presidential-title\">\n <h2 id=\"xcd-presidential-title\">总统选举</h2>\n <p>总统选举与议会选举分开公告、分开投票、分开公布结果。议会选票和公投选票都不能替代总统选票。</p>\n <p>目前没有具备有效赛程与已核准候选名单的总统选举，投票未开放。</p>\n <p><a href=\"#xcd-title\">返回议会选举</a></p>\n</section>";
const TIER=[
 ['federal','联邦议会',500,150],['state','州议会',250,100],['city','市议会',150,50],['district','区议会',50,20],
];
const PARTIES=['民主联盟党','社会民主党','保守党'];
const CARD=`<section class="as-panel xcd" id="${SCOPE}" aria-labelledby="xcd-title">
 <h2 id="xcd-title">四级议会选举</h2>
 <p>正式全国议会选举只能由超级管理员发起。玩家与政治 NPC 符合本级资格后一人一票，从政党名单或独立候选名单中选一项。</p>
 <p><a href="/territories">全国政区表</a> · <a href="/territories/stations">规划投票站目录</a></p>
 <p><strong>总理产生：</strong>由议会中获得最多席位的政党产生总理。以正式确认的席位结果为准；如有并列，在处理规则明确前不指定人选。</p>
 <p><a href="#xcd-presidential-election">总统选举（独立入口）</a></p>
 <div class="xcd-tiers">${TIER.map(([tier,label,total,independent])=>`
  <article class="xcd-tier" data-election-tier="${tier}" aria-labelledby="xcd-${tier}">
   <h3 id="xcd-${tier}">${label}</h3>
   <p>法定 ${total} 席：政党名单 ${total-independent} 席，独立人士保留 ${independent} 席。</p>
   <div class="xcd-lists"><section><h4>政党名单</h4>
   ${tier==='federal'?'<p>初始政党：'+PARTIES.join('、')+'。</p>':''}
   <p>本级尚无获核准的参选政党名单。</p></section>
   <section><h4>独立候选名单</h4><p>本级尚无获核准的独立候选名单。</p></section></div>
  </article>`).join('')}</div>
 <p class="xcd-note">这是法定结构和名单栏目，不是选票。目前未开放新的正式议会选举。名单核准后，投票期间只更新参与人数；关票后锁定参与人数和投票率，逐站公布结果。</p>
</section>`;

const CSS=`#${SCOPE}{margin:1.25rem 0}#${SCOPE} h2{margin-top:0}
#${SCOPE} .xcd-tier{border:1px solid #c6d3c9;border-radius:10px;margin:0.8rem 0;padding:0.9rem;min-width:0}
#${SCOPE} .xcd-tier h3,#${SCOPE} .xcd-tier h4{margin:0 0 .45rem}
#${SCOPE} .xcd-lists{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(13rem,100%),1fr));gap:.8rem}
#${SCOPE} .xcd-lists section{background:#f3f7f1;color:#18332d;border-radius:6px;padding:.75rem}
#${SCOPE} .xcd-note{font-size:.92rem}
${TIER.map(([id])=>`main:has(#parliament [data-tier="${id}"][aria-pressed="true"]) #${SCOPE} .xcd-tier:not([data-election-tier="${id}"]){display:none}`).join('\n')}
`;

const SCRIPT=`(() => {
  'use strict';
  const container=document.getElementById('parliament');
  if(!container)return;
  const buttons=Array.from(container.querySelectorAll('[data-tier][aria-pressed]'));
  function readTier(){
    const requested=new URL(location.href).searchParams.get('tier');
    const button=buttons.find(b=>b.dataset.tier===requested);
    if(button&&button.getAttribute('aria-pressed')!=='true')button.click();
  }
  readTier();
  addEventListener('popstate',readTier);
})();`;

const headEnd=/<\/head>/i;
const board=/<(?:header|section)\b[^>]*\bid=(['"])proposal-board\1[^>]*>/i;
export function injectAssembly(html){
 if(typeof html!=='string'||html.length>250000||!html.includes('id="parliament"')||html.includes('id="'+SCOPE+'"')||
  !headEnd.test(html)||!board.test(html))return html;
 return html.replace(headEnd,m=>ASSETS+m).replace(board,m=>CARD+PRESIDENT_CARD+OWNER_MARKUP+m);
}

const assetHeaders=(type)=>({'content-type':type,'cache-control':'public,max-age=600','x-content-type-options':'nosniff'});
function nextHeaders(request,forHtml){
 const h=new Headers();
 // Public Pages assets never need cookies or Authorization: account and
 // ballots are loaded by their untouched same-origin /api routes.
 const names=forHtml?['Accept','Accept-Language']:['Accept','Accept-Language','If-None-Match','If-Modified-Since','Range','If-Range'];
 for(const name of names){const v=request.headers.get(name);if(v)h.set(name,v);}
 h.set('Accept-Encoding','identity');
 return h;
}
export function createAssemblyStructureWorker({fetchOrigin=fetch}={}){
 return {
  async fetch(request){
   const u=new URL(request.url);
   if(!/^\/assembly/.test(u.pathname))return new Response('Not found',{status:404});
   if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
   if(u.pathname===CSS_PATH)return new Response(request.method==='HEAD'?null:CSS,{headers:assetHeaders('text/css; charset=utf-8')});
   if(u.pathname===JS_PATH)return new Response(request.method==='HEAD'?null:SCRIPT,{headers:assetHeaders('application/javascript; charset=utf-8')});
   if(u.pathname===OWNER_JS_PATH)return new Response(request.method==='HEAD'?null:OWNER_SCRIPT,{headers:assetHeaders('application/javascript; charset=utf-8')});
   const isAssembly=u.pathname==='/assembly'||u.pathname==='/assembly/';
   const target=new URL(BASE);
   target.pathname=isAssembly?'/assembly':u.pathname;
   target.search=u.search;
   const origin=await fetchOrigin(target,{method:request.method,headers:nextHeaders(request,isAssembly),redirect:'manual'});
   if(!isAssembly)return origin;
   if(origin.status!==200||!(origin.headers.get('content-type')??'').toLowerCase().startsWith('text/html'))return origin;
   const headers=new Headers(origin.headers);
   headers.set('cache-control','no-store');headers.set('x-xile-view','chamber-structure-v1');
   for(const name of ['content-length','content-encoding','etag','last-modified','set-cookie'])headers.delete(name);
   if(request.method==='HEAD')return new Response(null,{status:200,headers});
   return new Response(injectAssembly(await origin.text()),{status:200,headers});
  }
 };
}
const assemblyBase=createAssemblyStructureWorker();
export default {fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname===DRAFT_PATH)return handleChamberDraft(request,env);
 return assemblyBase.fetch(request);
}};
// Mounted only on /api/world/chamber-drafts; cannot create anything except a draft.
export const DRAFT_PATH='/api/world/chamber-drafts';
const ENC=new TextEncoder();
const STAMP=/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const DRAFT=/^chamber-draft-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const HOUR=3600000;
const HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
 'Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
const response=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{...HEADERS,...headers}});
const bad=(code,status)=>response({ok:false,code},status);
const validOwner=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const dateToBeijing=ms=>Number.isSafeInteger(ms)?new Date(ms+8*HOUR).toISOString().slice(0,16):'';
const mapDraft=row=>({draftId:row.draft_id,revision:row.revision,title:row.title,
 opensBeijing:dateToBeijing(row.opens_utc_ms),closesBeijing:dateToBeijing(row.closes_utc_ms),
 savedAt:row.saved_utc,state:'draft',tier:'federal'});
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ENC.encode(v))),x=>x.toString(16).padStart(2,'0')).join('');
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
function token(req){
 const vals=(req.headers.get('Cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith('__Host-xile_session='));
 if(vals.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(vals[0]))return null;
 return vals[0].slice('__Host-xile_session='.length);
}
async function authenticate(req,accounts,ownerUid){
 const t=token(req);if(!t)return null;
 const hash=await digest(t);
 const eligible=async()=>{
  const a=await primary(accounts).prepare(`SELECT 1 AS ok FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')`).bind(hash,ownerUid).first();
  return a?.ok===1;
 };
 return (await eligible())?eligible:null;
}
function parseTime(value){
 if(value==='')return null;
 if(typeof value!=='string'||!STAMP.test(value)||Number(value.slice(0,4))<2000||Number(value.slice(0,4))>2199)throw Error('draft-time');
 const ms=Date.parse(value+':00+08:00');
 if(!Number.isSafeInteger(ms)||dateToBeijing(ms)!==value)throw Error('draft-time');
 return ms;
}
function parseDraft(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==7||
  !['action','draftId','expectedRevision','requestId','title','opensBeijing','closesBeijing'].every(k=>Object.hasOwn(value,k))
  ||value.action!=='save-draft'||typeof value.requestId!=='string'||!UUID.test(value.requestId)
  ||typeof value.title!=='string'||value.title.length>400)return null;
 const title=value.title.trim().normalize('NFC');
 if([...title].length<1||[...title].length>150||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(title))return null;
 const draftId=value.draftId, rev=value.expectedRevision;
 if((draftId===null&&rev!==0)||(draftId!==null&&(typeof draftId!=='string'||!DRAFT.test(draftId)||!Number.isInteger(rev)||rev<1||rev>=1000000)))return null;
 let opens,closes;
 try{opens=parseTime(value.opensBeijing);closes=parseTime(value.closesBeijing);}catch{return null;}
 if((opens===null)!==(closes===null)||(opens!==null&&opens>=closes))return null;
 return {draftId,rev,requestId:value.requestId,title,opens,closes};
}
async function readBody(request){
 const ct=(request.headers.get('Content-Type')??'').split(';')[0].trim().toLowerCase();
 if(ct!=='application/json')return null;
 const reader=request.body?.getReader();if(!reader)return null;
 let len=0,joined='';const dec=new TextDecoder('utf-8',{fatal:true});
 try{
  for(;;){const part=await reader.read();if(part.done)break;
   len+=part.value.byteLength;if(len>65536){await reader.cancel();return null;}
   joined+=dec.decode(part.value,{stream:true});
  }
  return JSON.parse(joined+dec.decode());
 }catch{return null;}
}
const readLatest=`SELECT r.draft_id,r.title,r.revision,r.opens_utc_ms,r.closes_utc_ms,r.saved_utc
 FROM xile_chamber_owner_draft_revision r WHERE r.owner_uid=? AND NOT EXISTS(
  SELECT 1 FROM xile_chamber_owner_draft_revision s WHERE s.owner_uid=r.owner_uid AND s.draft_id=r.draft_id AND s.revision>r.revision
 ) ORDER BY r.saved_utc DESC,r.draft_id LIMIT 30`;
const readRequest=`SELECT draft_id,title,revision,opens_utc_ms,closes_utc_ms,saved_utc,intent_sha256
 FROM xile_chamber_owner_draft_revision WHERE owner_uid=? AND request_id=?`;
const readHead=`SELECT COALESCE(MAX(revision),0) AS n FROM xile_chamber_owner_draft_revision WHERE owner_uid=? AND draft_id=?`;
const insert=`INSERT INTO xile_chamber_owner_draft_revision
 (owner_uid,draft_id,revision,request_id,intent_sha256,title,opens_utc_ms,closes_utc_ms)
 VALUES(?,?,?,?,?,?,?,?) RETURNING draft_id,title,revision,opens_utc_ms,closes_utc_ms,saved_utc`;

export async function handleChamberDraft(request,env){
 const url=new URL(request.url);
 if(url.origin!=='https://xn--fjqs1p.shop'||url.pathname!==DRAFT_PATH||url.search)return bad('NOT_FOUND',404);
 if(request.method!=='GET'&&request.method!=='POST')return response({ok:false,code:'METHOD_NOT_ALLOWED'},405,{'Allow':'GET, POST'});
 if(env?.CHAMBER_DRAFT_ENABLED!=='1'||typeof env?.ACCOUNTS?.prepare!=='function'||
   typeof env?.CHAMBER_DRAFTS?.prepare!=='function'||!validOwner(env.OWNER_UID))return bad('NOT_FOUND',404);
 if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)return bad('NOT_FOUND',404);
 if(request.headers.get('Sec-Fetch-Site')==='cross-site')return bad('NOT_FOUND',404);
 const owner=env.OWNER_UID;
 try{
  const check=await authenticate(request,env.ACCOUNTS,owner);
  if(!check)return bad('NOT_FOUND',404);
  const db=primary(env.CHAMBER_DRAFTS);
  if(request.method==='GET'){
   const a=await db.prepare(readLatest).bind(owner).all();
   if(!a?.success)return bad('DRAFT_UNAVAILABLE',503);
   if(!await check())return bad('NOT_FOUND',404);
   let officialPublication;
   try{officialPublication=await federalPublicationReadiness(db,env);}catch{officialPublication={available:false,message:'正式发布条件目前无法核实，发起按钮未开放。草案可继续保存。'};}
   if(!await check())return bad('NOT_FOUND',404);
   return response({ok:true,ownerDrafts:true,timeBasis:'server',timezone:'Asia/Shanghai',canPublish:false,officialPublication,
    drafts:a.results.map(mapDraft)});
  }
  const input=await readBody(request);
  if(input?.action==='load-lists'||input?.action==='save-lists')return await handleChamberDraftList(input,env,db,owner,check);
  const p=parseDraft(input);
  if(!p)return bad('INVALID_DRAFT',400);
  const intent=await digest(JSON.stringify(['chamber-owner-draft-v1',p.draftId,p.rev,p.title,p.opens,p.closes]));
  if(!await check())return bad('NOT_FOUND',404);
  const lookup=async()=>db.prepare(readRequest).bind(owner,p.requestId).first();
  const recent=await lookup();
  if(recent)return recent.intent_sha256===intent
   ?response({ok:true,draft:mapDraft(recent),replayed:true,canPublish:false}):bad('REQUEST_ID_MISMATCH',409);
  const id=p.draftId??'chamber-draft-'+crypto.randomUUID(),head=async()=>Number((await db.prepare(readHead).bind(owner,id).first())?.n);
  const latest=await head();
  if(latest!==p.rev)return latest===0&&p.draftId?bad('NOT_FOUND',404):bad('DRAFT_REVISION_STALE',409);
  if(!await check())return bad('NOT_FOUND',404);
  try{
   const saved=await db.prepare(insert).bind(owner,id,p.rev+1,p.requestId,intent,p.title,p.opens,p.closes).first();
   if(!saved)return bad('DRAFT_UNAVAILABLE',503);
   return response({ok:true,draft:mapDraft(saved),replayed:false,canPublish:false},p.draftId?200:201);
  }catch(error){
   const raced=await lookup();
   if(raced)return raced.intent_sha256===intent?response({ok:true,draft:mapDraft(raced),replayed:true,canPublish:false}):bad('REQUEST_ID_MISMATCH',409);
   if(/draft_revision_stale/.test(String(error))||p.rev!==await head())return bad('DRAFT_REVISION_STALE',409);
   throw error;
  }
 }catch{return bad('DRAFT_UNAVAILABLE',503);}
}
// Owner-only draft candidate preparation. These names never feed formal ballot
// or nomination tables; a found identity is not a finding of eligibility.
async function registeredPartiesForDraft(env){
 const rows=await env.XILE_CHAMBER_OPERATIONS?.partyDirectory?.();
 if(!Array.isArray(rows)||rows.length<3||rows.length>10_000||rows.some(p=>!PARTY_ID.test(p?.id??'')||!safeName(p.name)))
  throw Error('draft-party-registry-unavailable');
 return rows.map(x=>({id:x.id,label:x.name}));
}
const PARTY_ID=/^(?:democratic-alliance|social-democratic|conservative|party-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const LIST_TIERS=['federal','state','city','district'];
const P_ID=/^[A-Z0-9-]{1,64}$/;
const P_VERSION=/^[0-9]+(?:\.[0-9]+){1,4}$/;
const PLAYER=/^(?:UID:)?([1-9][0-9]{5,13})$/;
const POLITICAL_NPC=/^PN[0-9]{9}$/;
const safeName=v=>typeof v==='string'&&v.length>=1&&v.length<=100&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v);
const hasOwn=(a,k)=>Object.hasOwn(a,k);
const shape=(a,keys)=>a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>hasOwn(a,k));
const malformed=()=>bad('INVALID_DRAFT_LIST',400);
const P_URL='https://xn--fjqs1p.shop/api/world/territory-plan';
const verifiedPlan=async service=>{
 const r=await service.fetch(new Request(P_URL,{method:'GET',headers:{accept:'application/json'}}));
 if(!r?.ok)throw Error('draft-territory-service-unavailable');
 const text=await r.text();
 if(text.length>2_000_000)throw Error('draft-territory-package-too-large');
 const p=JSON.parse(text);
 if(p.scope!=='fictional-game'||p.status!=='public-planning'||p.effective!==false||!P_VERSION.test(p.version??'')||
   !Array.isArray(p.territories)||p.territories.length<1||p.territories.length>4096)throw Error('draft-territory-schema');
 const map=new Map();
 for(const x of p.territories){
  if(!P_ID.test(x?.id??'')||map.has(x.id)||!LIST_TIERS.includes(x.tier)||!safeName(x.name))throw Error('draft-territory-schema');
  map.set(x.id,{id:x.id,parentId:x.parentId,tier:x.tier,name:x.name});
 }
 for(const v of map.values()){
  const rank=LIST_TIERS.indexOf(v.tier);
  if(rank===0?v.parentId!==null:map.get(v.parentId)?.tier!==LIST_TIERS[rank-1])throw Error('draft-territory-parent');
 }
 if([...map.values()].filter(x=>x.tier==='federal').length!==1)throw Error('draft-territory-root');
 return {version:p.version,rows:[...map.values()],map};
};
function refs(items,max=400){
 if(!Array.isArray(items)||items.length>max)return null;
 const out=[];
 for(const v of items){
  if(typeof v!=='string'||v.length>40)return null;
  const x=v.trim().toUpperCase(),p=x.match(PLAYER);
  if(p&&Number.isSafeInteger(Number(p[1]))&&Number(p[1])>=100001)out.push('UID:'+p[1]);
  else if(POLITICAL_NPC.test(x))out.push(x);
  else return null;
 }
 return out;
}
function parseLists(v){
 if(!shape(v,['action','draftId','tier','territoryId','expectedRevision','requestId','planVersion','partyLists','independents'])||
 v.action!=='save-lists'||!DRAFT.test(v.draftId??'')||!LIST_TIERS.includes(v.tier)||!P_ID.test(v.territoryId??'')||
 !UUID.test(v.requestId??'')||!P_VERSION.test(v.planVersion??'')||!Number.isInteger(v.expectedRevision)||
 v.expectedRevision<0||v.expectedRevision>=1_000_000||!Array.isArray(v.partyLists)||v.partyLists.length>800)return null;
 const seen=new Set(),parties=[];
 for(const p of v.partyLists){
  if(!shape(p,['partyId','candidates'])||!PARTY_ID.test(p.partyId??'')||seen.has(p.partyId))return null;
  const ids=refs(p.candidates);if(ids===null)return null;
  seen.add(p.partyId);parties.push({partyId:p.partyId,candidates:ids});
 }
 const independent=refs(v.independents),all=independent===null?[]:[...independent,...parties.flatMap(p=>p.candidates)];
 if(independent===null||all.length>800||new Set(all).size!==all.length)return null;
 const original=['democratic-alliance','social-democratic','conservative'];
 const order=id=>{const i=original.indexOf(id);return i<0?3:i;};
 parties.sort((a,b)=>order(a.partyId)-order(b.partyId)||(a.partyId<b.partyId?-1:a.partyId>b.partyId?1:0));
 return {draftId:v.draftId,tier:v.tier,territoryId:v.territoryId,rev:v.expectedRevision,version:v.planVersion,
  requestId:v.requestId,parties,independent,all};
}
const listLatest=`SELECT q.* FROM xile_chamber_owner_list_revision q WHERE q.owner_uid=? AND q.draft_id=? AND NOT EXISTS (
 SELECT 1 FROM xile_chamber_owner_list_revision newer WHERE newer.owner_uid=q.owner_uid AND newer.draft_id=q.draft_id
 AND newer.tier=q.tier AND newer.territory_id=q.territory_id AND newer.revision>q.revision
) ORDER BY q.tier,q.territory_id LIMIT 4096`;
const listHead=`SELECT COALESCE(MAX(revision),0) AS n FROM xile_chamber_owner_list_revision WHERE owner_uid=? AND draft_id=? AND tier=? AND territory_id=?`;
const listRequest=`SELECT * FROM xile_chamber_owner_list_revision WHERE owner_uid=? AND request_id=?`;
const listInsert=`INSERT INTO xile_chamber_owner_list_revision (owner_uid,draft_id,tier,territory_id,revision,
 request_id,intent_sha256,plan_version,territory_label,party_lists,independents)
 VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING *`;
const draftReadList=row=>({draftId:row.draft_id,tier:row.tier,territoryId:row.territory_id,territoryLabel:row.territory_label,
 planVersion:row.plan_version,revision:row.revision,parties:JSON.parse(row.party_lists),independents:JSON.parse(row.independents),
 state:'draft-lists',savedAt:row.saved_utc});
async function lookupListRows(refs,env){
 const players=refs.filter(x=>x.startsWith('UID:'));
 const npcs=refs.filter(x=>!x.startsWith('UID:'));
 const records=new Map();
 if(players.length){
  const sql=`SELECT CAST(j.value AS TEXT) reference,u.username AS label FROM json_each(?) j
   JOIN player_uids p ON p.public_uid=CAST(substr(j.value,5) AS INTEGER)-100000 JOIN users u ON u.id=p.user_id`;
  const r=await primary(env.ACCOUNTS).prepare(sql).bind(JSON.stringify(players)).all();
  if(!r?.success)throw Error('draft-player-identity-unavailable');
  for(const p of r.results)if(safeName(p.label))records.set(p.reference,
   {ref:p.reference,label:p.label,source:'existing-player-account-reference',eligibility:'not-verified'});
 }
 if(npcs.length){
  if(typeof env.CHAMBER_DRAFT_CANDIDATES?.resolveDraftNpcs!=='function')return {records,unavailable:true};
  const v=await env.CHAMBER_DRAFT_CANDIDATES.resolveDraftNpcs(npcs);
  if(!Array.isArray(v)||v.length>npcs.length)throw Error('draft-npc-identity-response');
  const expected=new Set(npcs);
  for(const p of v){
   if(p?.source!=='signed-political-npc-identity'||!expected.has(p.reference)||records.has(p.reference)||!safeName(p.label)||
     typeof p.snapshotRevision!=='string'||p.snapshotRevision.length<1||p.snapshotRevision.length>64)throw Error('draft-npc-unverified-identity');
   records.set(p.reference,{ref:p.reference,label:p.label,source:p.source,snapshotRevision:p.snapshotRevision,eligibility:'not-verified'});
  }
 }
 return {records};
}
async function handleChamberDraftList(input,env,db,owner,check){
 if(env.CHAMBER_DRAFT_LISTS_ENABLED!=='1'||typeof env.CHAMBER_DRAFT_TERRITORIES?.fetch!=='function')
  return bad('DRAFT_LISTS_NOT_ENABLED',503);
 if(!await check())return bad('NOT_FOUND',404);
 if(input.action==='load-lists'){
  if(!shape(input,['action','draftId'])||!DRAFT.test(input.draftId??''))return malformed();
  if(Number((await db.prepare(readHead).bind(owner,input.draftId).first())?.n)<1)return bad('NOT_FOUND',404);
  const [plan,data,parties]=await Promise.all([verifiedPlan(env.CHAMBER_DRAFT_TERRITORIES),
   db.prepare(listLatest).bind(owner,input.draftId).all(),registeredPartiesForDraft(env)]);
  if(!data?.success)return bad('DRAFT_UNAVAILABLE',503);
  if(!await check())return bad('NOT_FOUND',404);
  return response({ok:true,state:'draft-lists',canPublish:false,parties,planVersion:plan.version,
   territories:plan.rows,lists:data.results.map(draftReadList),
   canResolveNpcs:typeof env.CHAMBER_DRAFT_CANDIDATES?.resolveDraftNpcs==='function'});
 }
 const p=parseLists(input);
 if(!p)return malformed();
 if(Number((await db.prepare(readHead).bind(owner,p.draftId).first())?.n)<1)return bad('NOT_FOUND',404);
 const intent=await digest(JSON.stringify(['chamber-draft-lists-v1',p.draftId,p.tier,p.territoryId,p.rev,p.version,p.parties,p.independent]));
 const lookup=async()=>db.prepare(listRequest).bind(owner,p.requestId).first();
 const replayed=row=>row.intent_sha256===intent
  ?response({ok:true,list:draftReadList(row),replayed:true,canPublish:false}):bad('REQUEST_ID_MISMATCH',409);
 const prior=await lookup();if(prior)return replayed(prior);
 const registered=new Set((await registeredPartiesForDraft(env)).map(x=>x.id));
 if(p.parties.some(x=>!registered.has(x.partyId)))return malformed();
 const plan=await verifiedPlan(env.CHAMBER_DRAFT_TERRITORIES);
 if(p.version!==plan.version)return bad('TERRITORY_PLAN_CHANGED',409);
 const location=plan.map.get(p.territoryId);
 if(!location||location.tier!==p.tier)return bad('INVALID_DRAFT_TERRITORY',400);
 const args=[owner,p.draftId,p.tier,p.territoryId];
 const latest=async()=>Number((await db.prepare(listHead).bind(...args).first())?.n);
 if(await latest()!==p.rev)return bad('LIST_REVISION_STALE',409);
 const people=await lookupListRows(p.all,env);
 if(people.unavailable)return bad('NPC_IDENTITY_NOT_AVAILABLE',409);
 if(people.records.size!==p.all.length)return bad('CANDIDATE_REFERENCE_NOT_FOUND',400);
 const parties=p.parties.map(x=>({...x,candidates:x.candidates.map(id=>people.records.get(id))}));
 const independents=p.independent.map(id=>people.records.get(id));
 if(!await check())return bad('NOT_FOUND',404);
 try{
  const saved=await db.prepare(listInsert).bind(...args,p.rev+1,p.requestId,intent,p.version,location.name,
   JSON.stringify(parties),JSON.stringify(independents)).first();
  if(!saved)return bad('DRAFT_UNAVAILABLE',503);
  return response({ok:true,list:draftReadList(saved),replayed:false,canPublish:false},p.rev?200:201);
 }catch(error){
  const race=await lookup();if(race)return replayed(race);
  if(/list_revision_stale/.test(String(error))||p.rev!==await latest())return bad('LIST_REVISION_STALE',409);
  throw error;
 }
}
const FEDERAL_READY_SQL=`SELECT
 EXISTS(SELECT 1 FROM xile_official_territory_version v
  WHERE EXISTS(SELECT 1 FROM xile_official_territory_approval a WHERE a.revision=v.revision AND a.role='territory-registrar')
  AND EXISTS(SELECT 1 FROM xile_official_territory_approval a WHERE a.revision=v.revision AND a.role='election-auditor')) geography,
 EXISTS(SELECT 1 FROM xile_chamber_contest c JOIN xile_chamber_ballot_basis b USING(contest_id)
  JOIN xile_chamber_ballot_seal s USING(contest_id)
  WHERE c.tier='federal' AND b.npc_registered>0 AND b.party_choices+b.independent_choices>0
  AND (SELECT count(*) FROM xile_chamber_release_pin p WHERE p.contest_id=c.contest_id AND p.kind IN ('eligibility','slate'))=2
  AND NOT EXISTS(SELECT 1 FROM xile_chamber_contest_stop stop WHERE stop.contest_id=c.contest_id)) sealed`;
async function federalPublicationReadiness(db,env){
 const row=await db.prepare(FEDERAL_READY_SQL).first();
 if(!row)throw Error('federal-approval-status-unavailable');
 const missing=[];
 if(row.geography!==1)missing.push('正式政区审批尚未齐备');
 if(row.sealed!==1)missing.push('未核验正式候选名单和签名选民名册');
 if(!env.XILE_CHAMBER_OPERATIONS)missing.push('正式发布服务尚未接通');
 return {available:false,message:missing.length?'暂不可正式发起：'+missing.join('；')+'。草案仍可保存。':'数据库准备项已找到；仍须通过正式签名发布服务核验后才能开放发起。'};
}
